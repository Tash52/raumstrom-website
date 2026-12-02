// backend-api, Phase 6 Fix-Runde 2: strict multipart boundary (P6-N-1). The part counter and undici must use
// the same boundary; ambiguous Content-Types are rejected before a single body byte is read.
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { altchaSchluessel } from '../../src/lib/security/altcha.ts';
import type { ApiKontext } from '../../src/lib/security/api.ts';
import { boundaryAus, formDataAus, multipartKopf } from '../../src/lib/security/body.ts';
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

/** Variants from the audit (n4.ts) and further ambiguous forms. */
const ABGELEHNT = [
  'multipart/form-data; boundary="z\\z"',
  'multipart/form-data; boundary="z\\"z"',
  'multipart/form-data; boundary=q"; boundary=zz',
  'multipart/form-data; boundary=zz; boundary=zz',
  'multipart/form-data; boundary=aa; BOUNDARY=zz',
  'multipart/form-data; boundary = zz',
  'multipart/form-data; boundary =zz',
  'multipart/form-data; boundary= zz',
  'multipart/form-data; boundary=',
  'multipart/form-data; boundary=""',
  'multipart/form-data; boundary="zz ',
  'multipart/form-data; boundary="zz "',
  'multipart/form-data; boundary=zz;',
  'multipart/form-data; boundary=zz, multipart/form-data; boundary=yy',
  'multipart/form-data; boundary=zäz',
  'multipart/form-data; boundary="zäz"',
  'multipart/form-data; boundary="z\tz"',
  `multipart/form-data; boundary=${'x'.repeat(71)}`,
  'multipart/form-data; charset="a\\"b"; boundary=zz',
  'multipart/form-data',
];

describe('boundaryAus strict (P6-N-1)', () => {
  it('accepts browser, undici and RFC 2046 forms', () => {
    expect(boundaryAus('multipart/form-data; boundary=----WebKitFormBoundaryAbC123')).toBe('----WebKitFormBoundaryAbC123');
    expect(boundaryAus('multipart/form-data; boundary=----formdata-undici-012345678901')).toBe('----formdata-undici-012345678901');
    expect(boundaryAus('Multipart/Form-Data; BOUNDARY=zz')).toBe('zz');
    expect(boundaryAus('multipart/form-data;boundary=zz')).toBe('zz');
    expect(boundaryAus('multipart/form-data;\tboundary=zz\t')).toBe('zz');
    expect(boundaryAus('multipart/form-data; boundary="zz"')).toBe('zz');
    expect(boundaryAus('multipart/form-data; boundary="a b"; charset=x')).toBe('a b');
    expect(boundaryAus("multipart/form-data; boundary=\"'()+_,-./:=?\"")).toBe("'()+_,-./:=?");
    expect(boundaryAus(`multipart/form-data; boundary=${'x'.repeat(70)}`)).toBe('x'.repeat(70));
  });
  it.each(ABGELEHNT)('rejects %s', (ct) => {
    expect(boundaryAus(ct)).toBeNull();
  });
  it('the parser gets the checked boundary, never the client header', async () => {
    expect(multipartKopf('zz')).toBe('multipart/form-data; boundary=zz');
    expect(multipartKopf('a b')).toBe('multipart/form-data; boundary="a b"');
    expect(() => multipartKopf('z\\z')).toThrow();
    for (const b of ['zz', 'a b', "'()+_,-./:=?"]) {
      const body = new TextEncoder().encode(`--${b}\r\nContent-Disposition: form-data; name="a"\r\n\r\n1\r\n--${b}--\r\n`);
      const f = await formDataAus(body, boundaryAus(multipartKopf(b))!);
      expect(f.get('a'), b).toBe('1');
    }
  });
});

describe('Endpoints reject ambiguous boundaries before reading (P6-N-1)', () => {
  let ip = 0;
  /** Body that records whether anyone pulled from it. */
  const anfrage = (pfad: string, ct: string) => {
    const zustand = { gelesen: false };
    const body = new ReadableStream<Uint8Array>({
      pull(c) {
        zustand.gelesen = true;
        c.enqueue(new TextEncoder().encode('--zz\r\n'));
        c.close();
      },
    }, { highWaterMark: 0 });
    const req = new Request(`http://localhost${pfad}`, {
      method: 'POST',
      body,
      duplex: 'half',
      headers: { origin: 'http://127.0.0.1:4399', host: '127.0.0.1:4399', 'sec-fetch-site': 'same-origin', accept: 'application/json', 'content-type': ct, 'content-length': '6' },
    } as RequestInit);
    return { req, zustand };
  };
  const varianten = ['multipart/form-data; boundary="z\\z"', 'multipart/form-data; boundary=q"; boundary=zz', 'multipart/form-data; boundary=aa; BOUNDARY=zz', 'multipart/form-data; boundary = zz'];

  it.each(varianten)('contact: %s -> 400', async (ct) => {
    const { req, zustand } = anfrage('/api/contact', ct);
    const r = await verarbeiteKontakt(req, { kontext: kontext(), firma, anliegen: new Map(), sende: async () => {}, socketAdresse: `192.0.2.${++ip}` });
    expect([400, 415]).toContain(r.status);
    expect(zustand.gelesen).toBe(false);
  });
  it.each(varianten)('planner: %s -> 400', async (ct) => {
    const { req, zustand } = anfrage('/api/planner/submit', ct);
    const r = await verarbeitePlaner(req, { kontext: kontext(), firma, sende: async () => {}, socketAdresse: `192.0.2.${++ip}` } as Parameters<typeof verarbeitePlaner>[1]);
    expect([400, 415]).toContain(r.status);
    expect(zustand.gelesen).toBe(false);
  });
  it.each(varianten)('Modus B: %s -> 400', async (ct) => {
    const { req, zustand } = anfrage('/api/floorplan/analyze', ct);
    const e = await verarbeiteGrundrissKi(req, { kontext: kontext(), aktiv: true, domain: '127.0.0.1:4399', socketAdresse: `198.51.100.${++ip}`, fetch: (async () => new Response('{}')) as typeof fetch });
    expect([400, 415]).toContain(e.status);
    expect(zustand.gelesen).toBe(false);
  });

  it('control: a valid boundary is read (the probe works)', async () => {
    const { req, zustand } = anfrage('/api/contact', 'multipart/form-data; boundary=zz');
    await verarbeiteKontakt(req, { kontext: kontext(), firma, anliegen: new Map(), sende: async () => {}, socketAdresse: `192.0.2.${++ip}` });
    expect(zustand.gelesen).toBe(true);
  });

  it('accepted spellings are counted with the same boundary (BOUNDARY=, quoted) -> 400 teile before CSRF', async () => {
    const teil = '--zz\r\nContent-Disposition: form-data; name="fotos"; filename=""\r\nContent-Type: application/octet-stream\r\n\r\n\r\n';
    for (const ct of ['multipart/form-data; BOUNDARY=zz', 'multipart/form-data; boundary="zz"', 'multipart/form-data;\tboundary=zz ']) {
      const viele = teil.repeat(2000) + '--zz--\r\n';
      const k = new Request('http://localhost/api/contact', { method: 'POST', body: viele, headers: { origin: 'http://127.0.0.1:4399', host: '127.0.0.1:4399', 'sec-fetch-site': 'same-origin', accept: 'application/json', 'content-type': ct } });
      const p = new Request('http://localhost/api/planner/submit', { method: 'POST', body: viele, headers: { origin: 'http://127.0.0.1:4399', host: '127.0.0.1:4399', 'sec-fetch-site': 'same-origin', accept: 'application/json', 'content-type': ct } });
      const rk = await verarbeiteKontakt(k, { kontext: kontext(), firma, anliegen: new Map(), sende: async () => {}, socketAdresse: `192.0.2.${++ip}` });
      const rp = await verarbeitePlaner(p, { kontext: kontext(), firma, sende: async () => {}, socketAdresse: `192.0.2.${++ip}` } as Parameters<typeof verarbeitePlaner>[1]);
      expect(rk.status, ct).toBe(400);
      expect(rp.status, ct).toBe(400);
      // Few parts with the same spelling get past the counter and fail only at CSRF (403): parser saw the parts.
      const wenige = teil.repeat(3) + '--zz--\r\n';
      const k2 = new Request('http://localhost/api/contact', { method: 'POST', body: wenige, headers: { origin: 'http://127.0.0.1:4399', host: '127.0.0.1:4399', 'sec-fetch-site': 'same-origin', accept: 'application/json', 'content-type': ct } });
      expect((await verarbeiteKontakt(k2, { kontext: kontext(), firma, anliegen: new Map(), sende: async () => {}, socketAdresse: `192.0.2.${++ip}` })).status, ct).toBe(403);
    }
  });
});
