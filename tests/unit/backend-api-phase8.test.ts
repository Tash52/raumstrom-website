// backend-api, Phase 8: open points from Phase 6.
// - P6-N-3: undici ends header lines at a bare CR, so "\r\r\r\n" closes a part header for the parser but is
//   no CRLF CRLF for TeilZaehler; a header block left open at the body end hid further delimiters (28 parts
//   instead of 16 reached CSRF). Bare CR/LF in header blocks and an open block at the end are now rejected.
// - P6-I-2: a chunked body over the adapter limit (astro bodySizeLimit) answers 413, not 400.
// - P6-I-5: the Mistral answer is read as a bounded stream, also without Content-Length.
import { createServer, request as httpRequest } from 'node:http';
import type { AddressInfo } from 'node:net';
import { readFileSync } from 'node:fs';
import { createRequest } from 'astro/app/node';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { altchaSchluessel } from '../../src/lib/security/altcha.ts';
import type { ApiKontext } from '../../src/lib/security/api.ts';
import { formDataAus, leseBody, TeilZaehler } from '../../src/lib/security/body.ts';
import { verarbeiteGrundrissKi } from '../../src/lib/security/grundriss-ablauf.ts';
import { verarbeiteKontakt } from '../../src/lib/security/kontakt-ablauf.ts';
import { verarbeitePlaner } from '../../src/lib/security/planer-ablauf.ts';
import { ableiten } from '../../src/lib/security/schluessel.ts';
import { analysiereGrundriss, leseBegrenzt } from '../../src/lib/uploads/grundriss-ki.ts';
import type { Firma } from '../../src/lib/schemas/index.ts';

const SECRET = 'unit-test-secret-0123456789abcdef0123456789';
const firma = parse(readFileSync(new URL('../../src/content/settings/firma.yaml', import.meta.url), 'utf8')) as Firma;
const kontext = (): ApiKontext => ({
  env: { TRUST_PROXY: false, ALTCHA_HMAC_KEY: SECRET, CSRF_SECRET: SECRET, SMTP_HOST: '127.0.0.1', SMTP_PORT: 1025, SMTP_SECURE: false, SMTP_USER: 'u', SMTP_PASS: 'p', MAIL_FROM: 'anfrage@raumstrom.de', MAIL_TO_STAGING: 'eingang@raumstrom.test', MISTRAL_API_KEY: 'mistral-test-key-0123456789' },
  csrfKey: ableiten(SECRET, 'csrf'),
  clientKey: ableiten(SECRET, 'client'),
  mailKey: ableiten(SECRET, 'mail'),
  // Staging build (like E2E): MAIL_TO_STAGING is the recipient.
  staging: true,
  altcha: altchaSchluessel(SECRET),
});
const MiB = 1024 * 1024;

/**
 * Auditor pattern (P6-N-3): `sichtbar` well-formed parts, then `versteckt` parts whose header ends with
 * "\r\r\r\n" (undici: header line, CR, then CRLF). The counter waited for CRLF CRLF, the open block stayed
 * below 1 KiB and was never checked at the end, so the delimiters inside it were not counted.
 */
const teil = (i: number, ende: string) => `--zz\r\nContent-Disposition: form-data; name="${i.toString(36)}"${ende}x\r\n`;
const angriff = (versteckt: number, sichtbar = 16) =>
  Array.from({ length: sichtbar }, (_, i) => teil(i, '\r\n\r\n')).join('') +
  Array.from({ length: versteckt }, (_, i) => teil(sichtbar + i, '\r\r\r\n')).join('') +
  '--zz--\r\n';

const pruefe = (body: string | Buffer, schnitt = 65536, max = 16) => {
  const b = typeof body === 'string' ? Buffer.from(body, 'latin1') : body;
  const z = new TeilZaehler('zz', max);
  for (let i = 0; i < b.length && !z.fehler; i += schnitt) z.zaehle(b.subarray(i, i + schnitt));
  z.ende();
  return z;
};
const strom = (b: Buffer, schnitt = 65536) =>
  new Request('http://a/', {
    method: 'POST',
    duplex: 'half',
    body: new ReadableStream<Uint8Array>({
      start(c) {
        for (let i = 0; i < b.length; i += schnitt) c.enqueue(b.subarray(i, i + schnitt));
        c.close();
      },
    }),
  } as RequestInit);
const GRENZEN = { maxBytes: 25 * MiB, maxDauerMs: 5000, minBytesProS: 0, schonfristMs: 5000 };

describe('TeilZaehler: bare CR/LF and open header block at the end (P6-N-3)', () => {
  it('the auditor body: undici sees 28 parts, the counter rejects it at every chunk size', async () => {
    const body = angriff(12);
    // the hidden tail (from the 17th delimiter on) stays below the 1 KiB header block limit
    expect(body.length - body.indexOf('\r\r\r\n') + 60).toBeLessThan(1024);
    // relevance: the parser really accepts this as 28 fields
    expect([...(await formDataAus(new Uint8Array(Buffer.from(body, 'latin1')), 'zz')).keys()]).toHaveLength(28);
    for (const schnitt of [1, 2, 3, 5, 64, 1000, 65536]) expect(pruefe(body, schnitt).fehler, String(schnitt)).toBe('kopf');
  });

  it('a single short part with an open header block at the end is rejected by ende()', () => {
    const body = '--zz\r\nContent-Disposition: form-data; name="a"\r\r\r\nx\r\n--zz--\r\n';
    const z = new TeilZaehler('zz');
    z.zaehle(Buffer.from(body.slice(0, 44), 'latin1'));
    expect(z.fehler).toBeNull();
    z.zaehle(Buffer.from(body.slice(44), 'latin1'));
    expect(z.ende()).toBe('kopf');
  });

  it.each([
    ['\\r\\r\\n', '\r\r\n\r\n'],
    ['\\r\\r\\r\\n', '\r\r\r\n\r\n'],
    ['bare CR inside a line', '\rX: y\r\n\r\n'],
    ['bare LF line end', '\nX: y\r\n\r\n'],
    ['LF only', '\n\n'],
    ['CRLF then LF', '\r\n\n'],
    ['LF then CRLF', '\n\r\n'],
  ])('header line end %s -> kopf (also split at every byte)', (_name, ende) => {
    const body = `--zz\r\nContent-Disposition: form-data; name="a"${ende}x\r\n--zz--\r\n`;
    for (const schnitt of [1, 2, 3, 7, 65536]) expect(pruefe(body, schnitt).fehler, String(schnitt)).toBe('kopf');
  });

  it('end states: truncated after a delimiter, no delimiter, empty body', () => {
    expect(pruefe('--zz').fehler).toBe('kopf');
    expect(pruefe('--zz\r\nContent-Disposition: form-data; name="a"\r\n').fehler).toBe('kopf');
    expect(pruefe('--z').fehler).toBe('kopf');
    expect(pruefe('').fehler).toBe('kopf');
    // well-formed: close delimiter, with and without trailing CRLF
    expect(pruefe('--zz\r\nContent-Disposition: form-data; name="a"\r\n\r\nx\r\n--zz--').fehler).toBeNull();
    expect(pruefe('--zz\r\nContent-Disposition: form-data; name="a"\r\n\r\nx\r\n--zz--\r\n').fehler).toBeNull();
  });

  it('the part limit is exact again: 16 parts pass, 17 fail with "teile"', () => {
    const teil = (i: number) => `--zz\r\nContent-Disposition: form-data; name="${i}"\r\n\r\nx\r\n`;
    const body = (k: number) => Array.from({ length: k }, (_, i) => teil(i)).join('') + '--zz--\r\n';
    for (const schnitt of [1, 3, 65536]) {
      expect(pruefe(body(16), schnitt).fehler).toBeNull();
      expect(pruefe(body(16), schnitt).teile).toBe(16);
      expect(pruefe(body(17), schnitt).fehler).toBe('teile');
    }
  });

  it('browser bodies still pass (CRLF in values and file names, split at every byte)', async () => {
    const f = new FormData();
    f.append('nachricht', 'Zeile 1\r\nZeile 2\rZeile 3\n--zz');
    f.append('fotos', new File([new Uint8Array(500)], 'a\r\nb\rc.jpg', { type: 'image/jpeg' }));
    const r = new Response(f);
    const boundary = /boundary=(.+)$/.exec(r.headers.get('content-type')!)![1]!;
    const body = Buffer.from(await r.arrayBuffer());
    for (const schnitt of [1, 2, 5, 65536]) {
      const z = new TeilZaehler(boundary, 16);
      for (let i = 0; i < body.length && !z.fehler; i += schnitt) z.zaehle(body.subarray(i, i + schnitt));
      expect(z.ende(), String(schnitt)).toBeNull();
      expect(z.teile).toBe(2);
    }
  });

  it('leseBody: the auditor body ends with "kopf"', async () => {
    const r = await leseBody(strom(Buffer.from(angriff(12), 'latin1'), 100), GRENZEN, undefined, { boundary: 'zz', max: 16 });
    expect(r).toEqual({ ok: false, grund: 'kopf' });
  });
});

describe('Endpoints: 400 before CSRF for the P6-N-3 body', () => {
  let ip = 0;
  const kopf = { origin: 'http://127.0.0.1:4399', host: '127.0.0.1:4399', 'sec-fetch-site': 'same-origin', accept: 'application/json', 'content-type': 'multipart/form-data; boundary=zz' };
  const req = (pfad: string, body: string) => new Request(`http://localhost${pfad}`, { method: 'POST', body: Buffer.from(body, 'latin1'), headers: kopf });
  const kontakt = (body: string) => verarbeiteKontakt(req('/api/contact', body), { kontext: kontext(), firma, anliegen: new Map(), sende: async () => {}, socketAdresse: `192.0.2.${++ip}` });
  const planer = (body: string) => verarbeitePlaner(req('/api/planner/submit', body), { kontext: kontext(), firma, sende: async () => {}, socketAdresse: `192.0.2.${++ip}` } as Parameters<typeof verarbeitePlaner>[1]);
  const modusB = (body: string) => verarbeiteGrundrissKi(req('/api/floorplan/analyze', body), { kontext: kontext(), aktiv: true, domain: '127.0.0.1:4399', socketAdresse: `198.51.100.${++ip}`, fetch: (async () => new Response('{}')) as typeof fetch });

  it('contact (16), planner (22) and Modus B (4) answer 400, a well-formed control reaches CSRF (403)', async () => {
    for (const lauf of [kontakt, planer, modusB]) {
      expect((await lauf(angriff(12))).status, lauf.name).toBe(400);
      expect((await lauf(angriff(2, 1))).status, lauf.name).toBe(400);
    }
    const ok = '--zz\r\nContent-Disposition: form-data; name="name"\r\n\r\nx\r\n--zz--\r\n';
    expect((await kontakt(ok)).status).toBe(403);
    expect((await planer(ok)).status).toBe(403);
  });
});

describe('Adapter body limit -> 413 (P6-I-2)', () => {
  /** Real Astro request from a Node request with a small bodySizeLimit, read with leseBody. */
  const mitAstro = async (limit: number, senden: number, maxBytes: number) => {
    const server = createServer(async (req, res) => {
      const request = createRequest(req, { bodySizeLimit: limit });
      const r = await leseBody(request, { ...GRENZEN, maxBytes });
      res.end(JSON.stringify(r.ok ? { ok: true, laenge: r.daten.byteLength } : r));
    });
    await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
    try {
      const { port } = server.address() as AddressInfo;
      return await new Promise<unknown>((ok, fehler) => {
        const c = httpRequest({ host: '127.0.0.1', port, method: 'POST', path: '/', headers: { 'transfer-encoding': 'chunked' } }, (res) => {
          let s = '';
          res.on('data', (d) => (s += d));
          res.on('end', () => ok(JSON.parse(s)));
        });
        c.on('error', fehler);
        for (let i = 0; i < senden; i += 1000) c.write(Buffer.alloc(Math.min(1000, senden - i), 0x61));
        c.end();
      });
    } finally {
      server.close();
    }
  };

  it('chunked over the adapter limit (same as our own limit) -> zu-gross, at the limit -> ok', async () => {
    expect(await mitAstro(5000, 6000, 5000)).toEqual({ ok: false, grund: 'zu-gross' });
    expect(await mitAstro(5000, 5000, 5000)).toEqual({ ok: true, laenge: 5000 });
    // our own limit below the adapter limit (contact): zu-gross as before
    expect(await mitAstro(5000, 6000, 3000)).toEqual({ ok: false, grund: 'zu-gross' });
  });

  it('other stream errors stay "abbruch"', async () => {
    const req = new Request('http://a/', {
      method: 'POST',
      duplex: 'half',
      body: new ReadableStream({ pull: (c) => c.error(new Error('socket hang up')) }),
    } as RequestInit);
    expect(await leseBody(req, { ...GRENZEN, maxBytes: 100 })).toEqual({ ok: false, grund: 'abbruch' });
  });

  it('planner endpoint: adapter error -> 413', async () => {
    async function* quelle() {
      yield Buffer.from('--zz\r\nContent-Disposition: form-data; name="a"\r\n\r\n', 'latin1');
      throw new Error('Body size limit exceeded: received more than 26214400 bytes');
    }
    const req = new Request('http://localhost/api/planner/submit', {
      method: 'POST',
      duplex: 'half',
      body: quelle() as unknown as BodyInit,
      headers: { origin: 'http://127.0.0.1:4399', host: '127.0.0.1:4399', 'sec-fetch-site': 'same-origin', accept: 'application/json', 'content-type': 'multipart/form-data; boundary=zz' },
    } as RequestInit);
    const r = await verarbeitePlaner(req, { kontext: kontext(), firma, sende: async () => {}, socketAdresse: '203.0.113.9' } as Parameters<typeof verarbeitePlaner>[1]);
    expect(r.status).toBe(413);
  });
});

describe('Mistral answer read with a size limit (P6-I-5)', () => {
  /** Stream without Content-Length that counts how many chunks were pulled. */
  const endlos = (chunk: number, anzahl: number) => {
    let gezogen = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(c) {
        if (gezogen >= anzahl) return c.close();
        gezogen++;
        c.enqueue(new Uint8Array(chunk).fill(0x20));
      },
    }, { highWaterMark: 0 });
    return { res: new Response(body, { headers: { 'content-type': 'application/json' } }), gezogen: () => gezogen };
  };

  it('without Content-Length: stops at the first chunk over the limit', async () => {
    const s = endlos(64 * 1024, 10_000);
    expect(s.res.headers.get('content-length')).toBeNull();
    expect(await leseBegrenzt(s.res)).toBeNull();
    // 512 KiB limit -> 9 chunks of 64 KiB, not 625 MiB
    expect(s.gezogen()).toBeLessThanOrEqual(10);
  });

  it('declared Content-Length over the limit or invalid -> null without reading', async () => {
    const s = endlos(1024, 10);
    const res = new Response(s.res.body, { headers: { 'content-length': String(600 * 1024) } });
    expect(await leseBegrenzt(res)).toBeNull();
    expect(s.gezogen()).toBeLessThanOrEqual(1);
    expect(await leseBegrenzt(new Response('{}', { headers: { 'content-length': 'abc' } }))).toBeNull();
  });

  it('within the limit: text; exactly at the limit ok, one byte over null; invalid UTF-8 null', async () => {
    expect(await leseBegrenzt(new Response('{"a":"ä"}'))).toBe('{"a":"ä"}');
    expect(await leseBegrenzt(new Response('x'.repeat(100)), 100)).toHaveLength(100);
    expect(await leseBegrenzt(new Response('x'.repeat(101)), 100)).toBeNull();
    expect(await leseBegrenzt(new Response(new Uint8Array([0x7b, 0xff, 0x7d])))).toBeNull();
  });

  it('analysiereGrundriss: oversized streamed answer -> "antwort"', async () => {
    const s = endlos(64 * 1024, 10_000);
    const r = await analysiereGrundriss(Buffer.from('x'), { apiKey: 'mistral-test-key-0123456789', fetch: (async () => s.res) as typeof fetch });
    expect(r).toEqual({ ok: false, grund: 'antwort' });
    expect(s.gezogen()).toBeLessThanOrEqual(10);
  });
});
