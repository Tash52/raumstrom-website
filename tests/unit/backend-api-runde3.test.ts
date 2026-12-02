// backend-api, Phase 6 Fix-Runde 3: bounded part headers before authentication (P6-N-2). The streaming
// checker in TeilZaehler limits each header block (1 KiB, 4 lines), the sum of all blocks, transport padding
// and preamble while reading, so the synchronous undici parser never sees bloated headers before CSRF.
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { altchaSchluessel } from '../../src/lib/security/altcha.ts';
import type { ApiKontext } from '../../src/lib/security/api.ts';
import { formDataAus, KOPF_GRENZEN, leseBody, TeilZaehler } from '../../src/lib/security/body.ts';
import { verarbeiteGrundrissKi } from '../../src/lib/security/grundriss-ablauf.ts';
import { verarbeiteKontakt } from '../../src/lib/security/kontakt-ablauf.ts';
import { verarbeitePlaner } from '../../src/lib/security/planer-ablauf.ts';
import { ableiten } from '../../src/lib/security/schluessel.ts';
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
const n = (mb: number) => mb * MiB - 200;
/** Auditor variants (r2.ts/r3.ts), 20-24 MiB each. */
const ANGRIFF: Record<string, (mb: number) => string> = {
  header: (mb) => `--zz\r\nContent-Disposition: form-data; name="name"\r\n${'X-A: b\r\n'.repeat(Math.floor(n(mb) / 8))}\r\nx\r\n--zz--\r\n`,
  name: (mb) => `--zz\r\nContent-Disposition: form-data; name="${'%22'.repeat(Math.floor(n(mb) / 3))}"\r\n\r\nx\r\n--zz--\r\n`,
  ctype: (mb) => `--zz\r\nContent-Disposition: form-data; name="fotos"; filename="f"\r\nContent-Type: image/jpeg${'; a=b'.repeat(Math.floor(n(mb) / 6))}\r\n\r\nx\r\n--zz--\r\n`,
  filename: (mb) => `--zz\r\nContent-Disposition: form-data; name="fotos"; filename="${'a'.repeat(n(mb))}"\r\n\r\nx\r\n--zz--\r\n`,
  'teile-1mib-kopf': () => `--zz\r\nContent-Disposition: form-data; name="a"\r\n${'X-A: b\r\n'.repeat(131072)}\r\nx\r\n`.repeat(14) + '--zz--\r\n',
  padding: (mb) => `--zz${' '.repeat(n(mb))}\r\nContent-Disposition: form-data; name="a"\r\n\r\nx\r\n--zz--\r\n`,
  preamble: (mb) => `${'\r\n'.repeat(Math.floor(n(mb) / 2))}--zz\r\nContent-Disposition: form-data; name="a"\r\n\r\nx\r\n--zz--\r\n`,
};

const pruefe = (body: Buffer | string, boundary = 'zz', schnitt = 65536, max = Infinity) => {
  const b = typeof body === 'string' ? Buffer.from(body, 'latin1') : body;
  const z = new TeilZaehler(boundary, max);
  for (let i = 0; i < b.length && !z.fehler; i += schnitt) z.zaehle(b.subarray(i, i + schnitt));
  return z;
};

describe('TeilZaehler: header blocks (P6-N-2)', () => {
  it.each(Object.keys(ANGRIFF))('rejects %s within the first 64 KiB chunks, in < 50 ms', (art) => {
    const body = Buffer.from(ANGRIFF[art]!(24), 'latin1');
    const z = new TeilZaehler('zz');
    const t = performance.now();
    let gelesen = 0;
    for (let i = 0; i < body.length && !z.fehler; i += 65536) {
      z.zaehle(body.subarray(i, i + 65536));
      gelesen = i + 65536;
    }
    expect(z.fehler).toBe('kopf');
    expect(gelesen).toBeLessThanOrEqual(2 * 65536);
    expect(performance.now() - t).toBeLessThan(50);
  });

  it('accepts what browsers and undici send, also split at every byte', async () => {
    const f = new FormData();
    f.append('name', 'Erika Muster');
    f.append('nachricht', 'Zeile 1\r\nZeile 2 --zz');
    // 255 characters of 3-byte UTF-8, the longest file name a file system hands out
    f.append('fotos', new File([new Uint8Array(3000)], `${'ä'.repeat(251)}.jpg`, { type: 'image/heic' }));
    f.append('fotos', new File([new Uint8Array(10)], 'x"y\n.jpg', { type: 'image/jpeg' }));
    f.append('leer', '');
    const r = new Response(f);
    const boundary = /boundary=(.+)$/.exec(r.headers.get('content-type')!)![1]!;
    const body = Buffer.from(await r.arrayBuffer());
    for (const schnitt of [1, 2, 3, 7, 64, 65536]) {
      const z = pruefe(body, boundary, schnitt);
      expect(z.fehler, String(schnitt)).toBeNull();
      expect(z.teile).toBe(5);
    }
    expect([...(await formDataAus(new Uint8Array(body), boundary)).keys()]).toHaveLength(5);
  });

  it('limits: block size, lines, sum, delimiter inside a block, transfer encoding', () => {
    const teil = (kopf: string) => `--zz\r\n${kopf}\r\n\r\nx\r\n`;
    const cd = 'Content-Disposition: form-data; name="a"';
    const ok = (s: string) => pruefe(s + '--zz--\r\n', 'zz', 5).fehler;
    expect(ok(teil(cd))).toBeNull();
    // exactly at the limit / one byte above (block = CRLF + header + CRLF CRLF)
    const rand = KOPF_GRENZEN.maxBytes - 6 - cd.length;
    expect(ok(teil(cd + 'x'.repeat(rand)))).toBeNull();
    expect(ok(teil(cd + 'x'.repeat(rand + 1)))).toBe('kopf');
    expect(ok(teil([cd, 'A: 1', 'B: 2', 'C: 3'].join('\r\n')))).toBeNull();
    expect(ok(teil([cd, 'A: 1', 'B: 2', 'C: 3', 'D: 4'].join('\r\n')))).toBe('kopf');
    expect(ok(teil(`${cd}\nA: 1\nB: 2\nC: 3\nD: 4`))).toBe('kopf');
    expect(ok(teil(`${cd}; x="--zz"`))).toBe('kopf');
    expect(ok(teil(`${cd}\r\nContent-Transfer-Encoding: base64`))).toBe('kopf');
    expect(ok(teil(`${cd}\r\ncontent-TRANSFER-encoding : base64`))).toBe('kopf');
    // sum of all blocks: 20 parts with 900-byte blocks exceed 16 KiB
    expect(ok(teil(cd + 'x'.repeat(850)).repeat(17))).toBeNull();
    expect(ok(teil(cd + 'x'.repeat(850)).repeat(20))).toBe('kopf');
    // padding after a delimiter, also after the last one
    expect(ok(`--zz \r\n${cd}\r\n\r\nx\r\n`)).toBe('kopf');
    // part limit still in the same counter
    expect(pruefe(teil(cd).repeat(4) + '--zz--\r\n', 'zz', 3, 3).fehler).toBe('teile');
    expect(pruefe(teil(cd).repeat(3) + '--zz--\r\n', 'zz', 3, 3).fehler).toBeNull();
  });

  it('whatever passes the checker, undici parses in linear time (random bodies, random chunking)', async () => {
    let seed = 7;
    const zufall = (k: number) => ((seed = (seed * 1103515245 + 12345) >>> 0) % k);
    const bausteine = ['--zz', '\r\n', '\r\n\r\n', 'Content-Disposition: form-data; name="a"', '; filename="f"', 'X: y', '--', 'z', 'x'.repeat(300)];
    for (let lauf = 0; lauf < 400; lauf++) {
      let s = '--zz';
      for (let i = zufall(30); i > 0; i--) s += bausteine[zufall(bausteine.length)];
      const ganz = pruefe(s, 'zz', s.length + 1);
      const stueckweise = pruefe(s, 'zz', 1 + zufall(9));
      expect(stueckweise.fehler, s).toBe(ganz.fehler);
      expect(stueckweise.anzahl, s).toBe(ganz.anzahl);
    }
  });

  it('leseBody stops with "kopf" after the first chunks', async () => {
    let gezogen = 0;
    const body = Buffer.from(ANGRIFF.name!(20), 'latin1');
    const strom = new ReadableStream<Uint8Array>({
      pull(c) {
        if (gezogen >= body.length) return c.close();
        c.enqueue(body.subarray(gezogen, gezogen + 65536));
        gezogen += 65536;
      },
    }, { highWaterMark: 0 });
    const req = new Request('http://a/', { method: 'POST', body: strom, duplex: 'half' } as RequestInit);
    const r = await leseBody(req, { maxBytes: 25 * MiB, maxDauerMs: 5000, minBytesProS: 0, schonfristMs: 5000 }, undefined, { boundary: 'zz', max: 16 });
    expect(r).toEqual({ ok: false, grund: 'kopf' });
    expect(gezogen).toBeLessThanOrEqual(3 * 65536);
  });
});

describe('Endpoints: 400 before CSRF for bloated part headers (P6-N-2)', () => {
  let ip = 0;
  const kopf = { origin: 'http://127.0.0.1:4399', host: '127.0.0.1:4399', 'sec-fetch-site': 'same-origin', accept: 'application/json', 'content-type': 'multipart/form-data; boundary=zz' };
  const req = (pfad: string, body: string) => new Request(`http://localhost${pfad}`, { method: 'POST', body: Buffer.from(body, 'latin1'), headers: kopf });
  const kontakt = (body: string) => verarbeiteKontakt(req('/api/contact', body), { kontext: kontext(), firma, anliegen: new Map(), sende: async () => {}, socketAdresse: `192.0.2.${++ip}` });
  const planer = (body: string) => verarbeitePlaner(req('/api/planner/submit', body), { kontext: kontext(), firma, sende: async () => {}, socketAdresse: `192.0.2.${++ip}` } as Parameters<typeof verarbeitePlaner>[1]);
  const modusB = (body: string) => verarbeiteGrundrissKi(req('/api/floorplan/analyze', body), { kontext: kontext(), aktiv: true, domain: '127.0.0.1:4399', socketAdresse: `198.51.100.${++ip}`, fetch: (async () => new Response('{}')) as typeof fetch });

  it.each(['header', 'name', 'ctype'])('%s: contact, planner and Modus B -> 400 in < 300 ms each', async (art) => {
    for (const [lauf, mb] of [[kontakt, 20], [planer, 24], [modusB, 9]] as const) {
      const body = ANGRIFF[art]!(mb);
      const t = performance.now();
      const r = await lauf(body);
      expect(r.status, `${art} ${lauf.name}`).toBe(400);
      expect(performance.now() - t).toBeLessThan(300);
    }
  });

  it('control: small valid headers still reach CSRF (403)', async () => {
    const body = '--zz\r\nContent-Disposition: form-data; name="name"\r\n\r\nx\r\n--zz--\r\n';
    expect((await kontakt(body)).status).toBe(403);
    expect((await planer(body)).status).toBe(403);
    expect((await modusB(body.replace('name="name"', 'name="csrf"'))).status).toBe(403);
  });
});
