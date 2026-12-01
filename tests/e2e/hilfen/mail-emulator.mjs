// Mail emulator for E2E runs in containers without Docker (E2E_MAILPIT=emulator, started by
// tests/e2e/mailpit/global-setup.ts). Test tool only, never in production; CI uses real Mailpit.
// Based on the QA verifier's emulator (Phase 6), cleaned up. No dependencies, listens on 127.0.0.1 only.
//
// SMTP like compose.test.yml: STARTTLS mandatory before AUTH/MAIL (throwaway certificate, the app
// keeps TLS verification on via NODE_EXTRA_CA_CERTS), any login accepted.
// HTTP: the Mailpit API subset the specs use:
//   GET /api/v1/info, GET|DELETE /api/v1/messages, GET /api/v1/search?query=,
//   GET /api/v1/message/:id, /api/v1/message/:id/part/:partId, /api/v1/message/:id/raw, GET /readyz
// Search: free terms (subject, text, HTML, addresses) and to:/from:/subject: with optional quotes, AND.
// Header encoding, size limits and delivery of a real MTA are not emulated (CI covers them).
//
// CLI: node tests/e2e/hilfen/mail-emulator.mjs <smtpPort> <apiPort> <certDir>
import http from 'node:http';
import net from 'node:net';
import tls from 'node:tls';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const HOST = '127.0.0.1';
const MAX_NACHRICHTEN = 500; // like MP_MAX_MESSAGES
const MAX_BYTES = 64 * 1024 * 1024; // per message (Planer requests stay well below)
const MAX_ZEILE = 8 * 1024; // SMTP command line

// ---- MIME parsing (enough for nodemailer output) --------------------------------------------------------

function decodeWords(s) {
  return s
    .replace(/(=\?[^?]+\?[bBqQ]\?[^?]*\?=)\s+(?==\?)/g, '$1')
    .replace(/=\?([^?]+)\?([bBqQ])\?([^?]*)\?=/g, (_, cs, enc, txt) => {
      const buf =
        enc.toUpperCase() === 'B'
          ? Buffer.from(txt, 'base64')
          : Buffer.from(txt.replace(/_/g, ' ').replace(/=([0-9A-Fa-f]{2})/g, (_m, h) => String.fromCharCode(parseInt(h, 16))), 'latin1');
      return buf.toString(/utf-?8/i.test(cs) ? 'utf8' : 'latin1');
    });
}

function parseHeaders(block) {
  /** @type {Record<string, string[]>} */
  const h = {};
  for (const l of block.replace(/\r\n[ \t]+/g, ' ').split('\r\n')) {
    const i = l.indexOf(':');
    if (i < 0) continue;
    (h[l.slice(0, i).trim().toLowerCase()] ??= []).push(l.slice(i + 1).trim());
  }
  return h;
}

function param(v, name) {
  const m = new RegExp(`(?:^|;)\\s*${name}\\*?=("([^"]*)"|[^;\\s]+)`, 'i').exec(v || '');
  if (!m) return undefined;
  let r = m[2] ?? m[1];
  if (/^utf-8''/i.test(r)) r = decodeURIComponent(r.replace(/^utf-8''/i, ''));
  return decodeWords(r);
}

function decodeBody(raw, enc) {
  const e = (enc || '7bit').toLowerCase();
  if (e === 'base64') return Buffer.from(raw.replace(/\s+/g, ''), 'base64');
  if (e === 'quoted-printable') {
    const s = raw.replace(/=\r\n/g, '');
    const bytes = [];
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '=' && /^[0-9A-Fa-f]{2}$/.test(s.slice(i + 1, i + 3))) {
        bytes.push(parseInt(s.slice(i + 1, i + 3), 16));
        i += 2;
      } else bytes.push(s.charCodeAt(i) & 0xff);
    }
    return Buffer.from(bytes);
  }
  return Buffer.from(raw, 'latin1');
}

/** Leaf parts with PartIDs like Mailpit (1, 2, 2.1 …). */
function walk(raw, id, out) {
  const sep = raw.indexOf('\r\n\r\n');
  const head = parseHeaders(sep < 0 ? raw : raw.slice(0, sep));
  const body = sep < 0 ? '' : raw.slice(sep + 4);
  const ct = (head['content-type'] || ['text/plain'])[0];
  const type = ct.split(';')[0].trim().toLowerCase();
  if (type.startsWith('multipart/')) {
    const b = param(ct, 'boundary');
    if (!b) return;
    const teile = body.split(new RegExp(`(?:^|\\r\\n)--${b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
    let n = 0;
    for (const t of teile.slice(1)) {
      if (t.startsWith('--')) break;
      n++;
      walk(t.replace(/^[ \t]*\r\n/, ''), id ? `${id}.${n}` : String(n), out);
    }
    return;
  }
  const disp = (head['content-disposition'] || [''])[0];
  out.push({
    PartID: id || '1',
    type,
    disp,
    FileName: param(disp, 'filename') || param(ct, 'name') || '',
    data: decodeBody(body, (head['content-transfer-encoding'] || [''])[0]),
    charset: param(ct, 'charset') || 'utf-8',
  });
}

function adressen(v) {
  if (!v) return [];
  return decodeWords(v)
    .split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const m = /^(.*)<([^>]+)>$/.exec(s);
      return m ? { Name: m[1].trim().replace(/^"|"$/g, ''), Address: m[2].trim() } : { Name: '', Address: s };
    });
}

let seq = 0;
function parseMessage(raw, envelope) {
  const teile = [];
  walk(raw, '', teile);
  const sep = raw.indexOf('\r\n\r\n');
  const top = parseHeaders(sep < 0 ? raw : raw.slice(0, sep));
  let Text = '';
  let HTML = '';
  const Attachments = [];
  const Inline = [];
  for (const p of teile) {
    if (/attachment/i.test(p.disp) || (p.FileName && !p.type.startsWith('text/'))) {
      (/inline/i.test(p.disp) ? Inline : Attachments).push({ PartID: p.PartID, FileName: p.FileName, ContentType: p.type, Size: p.data.length, data: p.data });
      continue;
    }
    const txt = p.data.toString(/utf-?8/i.test(p.charset) ? 'utf8' : 'latin1');
    if (p.type === 'text/plain' && !Text) Text = txt.replace(/\r\n/g, '\n');
    else if (p.type === 'text/html' && !HTML) HTML = txt;
  }
  return {
    ID: `m${++seq}`,
    MessageID: (top['message-id'] || [''])[0].replace(/[<>]/g, ''),
    From: adressen((top.from || [''])[0])[0] || { Name: '', Address: '' },
    To: adressen((top.to || []).join(',')),
    Cc: adressen((top.cc || []).join(',')),
    Bcc: [],
    ReplyTo: adressen((top['reply-to'] || []).join(',')),
    ReturnPath: envelope.from,
    Subject: decodeWords((top.subject || [''])[0]),
    Date: new Date().toISOString(),
    Text,
    HTML,
    Attachments,
    Inline,
    raw,
    envelope,
  };
}

const ohneDaten = (liste) => liste.map(({ data: _d, ...a }) => a);
const oeffentlich = ({ raw: _r, envelope: _e, ...m }) => ({ ...m, Attachments: ohneDaten(m.Attachments), Inline: ohneDaten(m.Inline) });
const zusammenfassung = (m) => ({
  ID: m.ID,
  MessageID: m.MessageID,
  From: m.From,
  To: m.To,
  Cc: m.Cc,
  Bcc: [],
  ReplyTo: m.ReplyTo,
  Subject: m.Subject,
  Attachments: m.Attachments.length,
  Snippet: m.Text.slice(0, 200),
  Created: m.Date,
});

function passt(m, query) {
  const tokens = query.match(/(\w+:)?"[^"]*"|\S+/g) || [];
  return tokens.every((t) => {
    const mm = /^(to|from|subject):(.*)$/i.exec(t);
    if (mm) {
      const k = mm[1].toLowerCase();
      const v = mm[2].replace(/^"|"$/g, '').toLowerCase();
      if (k === 'to') return [...m.To, ...m.Cc].some((a) => `${a.Name} <${a.Address}>`.toLowerCase().includes(v)) || m.envelope.to.some((a) => a.toLowerCase().includes(v));
      if (k === 'from') return `${m.From.Name} <${m.From.Address}>`.toLowerCase().includes(v);
      return m.Subject.toLowerCase().includes(v);
    }
    const v = t.replace(/^"|"$/g, '').toLowerCase();
    return [m.Subject, m.Text, m.HTML, JSON.stringify([m.From, m.To, m.Cc, m.ReplyTo])].join('\n').toLowerCase().includes(v);
  });
}

// ---- SMTP -----------------------------------------------------------------------------------------------

function smtpSitzung(roh, { key, cert, ablegen, log }) {
  let sock = roh;
  let buf = '';
  let tlsAn = false;
  let imData = false;
  let auth = null; // null | 'login-user' | 'login-pass' | 'plain'
  let env = { from: '', to: [] };
  let zeilen = [];
  let groesse = 0;
  const send = (s) => sock.write(`${s}\r\n`);

  const zeileVerarbeiten = (line) => {
    if (imData) {
      if (line === '.') {
        imData = false;
        if (groesse > MAX_BYTES) send('552 Message too large');
        else {
          try {
            const m = parseMessage(zeilen.join('\r\n'), env);
            ablegen(m);
            log(`[mail-emulator] ${m.ID} an ${env.to.join(',')} „${m.Subject}" Anhänge: ${m.Attachments.map((a) => a.FileName).join(', ') || '-'}`);
            send('250 OK queued');
          } catch (e) {
            log(`[mail-emulator] Nachricht nicht lesbar: ${e instanceof Error ? e.message : e}`);
            send('554 Transaction failed');
          }
        }
        env = { from: '', to: [] };
        zeilen = [];
        groesse = 0;
        return;
      }
      groesse += line.length + 2;
      if (groesse <= MAX_BYTES) zeilen.push(line.startsWith('.') ? line.slice(1) : line);
      return;
    }
    if (auth) {
      if (auth === 'login-user') {
        auth = 'login-pass';
        send('334 UGFzc3dvcmQ6');
      } else {
        auth = null;
        send('235 Authentication successful');
      }
      return;
    }
    const teile = line.trim().split(/\s+/);
    const cmd = (teile[0] || '').toUpperCase();
    switch (cmd) {
      case 'EHLO':
      case 'HELO':
        env = { from: '', to: [] };
        sock.write(`250-localhost\r\n250-SIZE ${MAX_BYTES}\r\n250-8BITMIME\r\n${tlsAn ? '250-AUTH PLAIN LOGIN\r\n' : '250-STARTTLS\r\n'}250 SMTPUTF8\r\n`);
        return;
      case 'STARTTLS': {
        if (tlsAn) return send('503 TLS already active');
        send('220 Ready to start TLS');
        sock.removeListener('data', aufDaten);
        const t = new tls.TLSSocket(sock, { isServer: true, key, cert });
        t.on('error', () => t.destroy());
        t.on('data', aufDaten);
        sock = t;
        tlsAn = true;
        buf = ''; // never carry plaintext over into the TLS session
        env = { from: '', to: [] };
        return;
      }
      case 'AUTH':
        if (!tlsAn) return send('538 Encryption required');
        if (/^LOGIN$/i.test(teile[1] || '')) {
          if (teile[2]) {
            auth = 'login-pass';
            return send('334 UGFzc3dvcmQ6');
          }
          auth = 'login-user';
          return send('334 VXNlcm5hbWU6');
        }
        if (/^PLAIN$/i.test(teile[1] || '') && !teile[2]) {
          auth = 'plain';
          return send('334 ');
        }
        return send('235 Authentication successful');
      case 'MAIL':
        if (!tlsAn) return send('530 Must issue STARTTLS first');
        env = { from: (/<([^>]*)>/.exec(line) || [])[1] || '', to: [] };
        return send('250 OK');
      case 'RCPT':
        if (!tlsAn) return send('530 Must issue STARTTLS first');
        env.to.push((/<([^>]*)>/.exec(line) || [])[1] || '');
        return send('250 OK');
      case 'DATA':
        if (!tlsAn || env.to.length === 0) return send('503 Bad sequence of commands');
        imData = true;
        return send('354 End data with <CR><LF>.<CR><LF>');
      case 'RSET':
        env = { from: '', to: [] };
        return send('250 OK');
      case 'NOOP':
        return send('250 OK');
      case 'QUIT':
        send('221 Bye');
        sock.end();
        return;
      default:
        return send('502 Command not implemented');
    }
  };

  function aufDaten(chunk) {
    buf += chunk.toString('latin1');
    for (let i = buf.indexOf('\r\n'); i >= 0 && !sock.destroyed; i = buf.indexOf('\r\n')) {
      const line = buf.slice(0, i);
      buf = buf.slice(i + 2);
      const vorTls = tlsAn;
      zeileVerarbeiten(line);
      if (tlsAn !== vorTls) return; // STARTTLS: rest of the plaintext buffer is discarded
    }
    if (!imData && buf.length > MAX_ZEILE) {
      send('500 Line too long');
      sock.destroy();
    }
  }

  sock.on('data', aufDaten);
  sock.on('error', () => sock.destroy());
  send('220 localhost ESMTP RAUMSTROM-E2E-Mail-Emulator');
}

// ---- Start ----------------------------------------------------------------------------------------------

/**
 * Starts SMTP and HTTP on 127.0.0.1.
 * @param {{ smtpPort: number, apiPort: number, key: Buffer | string, cert: Buffer | string, log?: (s: string) => void }} opts
 * @returns {Promise<{ smtpPort: number, apiPort: number, close: () => Promise<void> }>}
 */
export async function starteMailEmulator({ smtpPort, apiPort, key, cert, log = () => {} }) {
  /** @type {ReturnType<typeof parseMessage>[]} */
  const store = [];
  const ablegen = (m) => {
    store.push(m);
    if (store.length > MAX_NACHRICHTEN) store.shift();
  };
  const sockets = new Set();
  const smtp = net.createServer((s) => {
    sockets.add(s);
    s.on('close', () => sockets.delete(s));
    smtpSitzung(s, { key, cert, ablegen, log });
  });

  const api = http.createServer((req, res) => {
    const u = new URL(req.url ?? '/', 'http://127.0.0.1');
    const json = (o, status = 200) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(o));
    };
    const finde = (id) => store.find((x) => x.ID === id);
    let m;
    if (req.method === 'DELETE' && u.pathname === '/api/v1/messages') {
      store.length = 0;
      return json({});
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return json({ error: 'method' }, 405);
    if (u.pathname === '/readyz') return json({ ok: true });
    if (u.pathname === '/api/v1/info') return json({ Version: 'raumstrom-e2e-emulator', Messages: store.length });
    if (u.pathname === '/api/v1/messages') {
      return json({ total: store.length, messages_count: store.length, messages: store.slice().reverse().map(zusammenfassung) });
    }
    if (u.pathname === '/api/v1/search') {
      const l = store.filter((x) => passt(x, u.searchParams.get('query') || '')).reverse();
      return json({ total: store.length, messages_count: l.length, messages: l.map(zusammenfassung) });
    }
    if ((m = /^\/api\/v1\/message\/([^/]+)\/part\/([^/]+)$/.exec(u.pathname))) {
      const msg = finde(m[1]);
      const teil = msg && [...msg.Attachments, ...msg.Inline].find((x) => x.PartID === m[2]);
      if (!teil) return json({ error: 'not found' }, 404);
      res.writeHead(200, { 'content-type': teil.ContentType });
      return res.end(teil.data);
    }
    if ((m = /^\/api\/v1\/message\/([^/]+)\/raw$/.exec(u.pathname))) {
      const msg = finde(m[1]);
      if (!msg) return json({ error: 'not found' }, 404);
      res.writeHead(200, { 'content-type': 'message/rfc822' });
      return res.end(Buffer.from(msg.raw, 'latin1'));
    }
    if ((m = /^\/api\/v1\/message\/([^/]+)$/.exec(u.pathname))) {
      const msg = finde(m[1]);
      return msg ? json(oeffentlich(msg)) : json({ error: 'not found' }, 404);
    }
    return json({ error: 'unknown' }, 404);
  });

  const lausche = (server, port) =>
    new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, HOST, () => resolve(/** @type {net.AddressInfo} */ (server.address()).port));
    });
  const echterSmtp = await lausche(smtp, smtpPort);
  let echteApi;
  try {
    echteApi = await lausche(api, apiPort);
  } catch (e) {
    smtp.close();
    throw e;
  }
  return {
    smtpPort: echterSmtp,
    apiPort: echteApi,
    close: async () => {
      for (const s of sockets) s.destroy();
      api.closeAllConnections();
      await Promise.all([new Promise((r) => smtp.close(() => r(undefined))), new Promise((r) => api.close(() => r(undefined)))]);
    },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const [smtpPort, apiPort, certDir] = process.argv.slice(2);
  if (!smtpPort || !apiPort || !certDir) {
    console.error('Aufruf: node tests/e2e/hilfen/mail-emulator.mjs <smtpPort> <apiPort> <certDir>');
    process.exit(2);
  }
  const e = await starteMailEmulator({
    smtpPort: Number(smtpPort),
    apiPort: Number(apiPort),
    key: readFileSync(path.join(certDir, 'key.pem')),
    cert: readFileSync(path.join(certDir, 'cert.pem')),
    log: (s) => console.log(s),
  });
  console.log(`[mail-emulator] SMTP 127.0.0.1:${e.smtpPort}, API http://127.0.0.1:${e.apiPort}`);
}
