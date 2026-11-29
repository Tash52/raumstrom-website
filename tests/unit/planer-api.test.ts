// backend-api: POST /api/planner/submit flow with a fake mailer (no SMTP), validation, byte budget and
// admission (N-4), real MIME build of the mails via nodemailer's stream transport.
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { solveChallenge } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/pbkdf2';
import nodemailer, { type SendMailOptions } from 'nodemailer';
import { ANHANG, FELD, LIMITS } from '../../src/components/forms/planer-schnittstelle.ts';
import { altchaSchluessel, erzeugeChallenge } from '../../src/lib/security/altcha.ts';
import { PLANER_MAX_BODY, type ApiKontext } from '../../src/lib/security/api.ts';
import { erzeugeCsrfToken } from '../../src/lib/security/csrf.ts';
import { verarbeitePlaner } from '../../src/lib/security/planer-ablauf.ts';
import { PLANER_MELDUNG, pruefePlanerDateiLimits, validierePlaner, zerlegePlaner } from '../../src/lib/security/planer-validierung.ts';
import { ableiten } from '../../src/lib/security/schluessel.ts';
import { aussichtslos, Annahme, ByteBudget, type Lesevorgang } from '../../src/lib/security/speicher.ts';
import type { Firma } from '../../src/lib/schemas/index.ts';
import { minimalesGlb, minimalesPdf, minimalesProjekt } from '../fixtures/backend-api/planer-dateien.ts';

const SECRET = 'unit-test-secret-0123456789abcdef0123456789';
const firma = parse(readFileSync(new URL('../../src/content/settings/firma.yaml', import.meta.url), 'utf8')) as Firma;
const KOSTEN_TEST = { cost: 10, counterMin: 50, counterMax: 200 } as const;

function kontext(): ApiKontext {
  return {
    env: {
      TRUST_PROXY: false,
      ALTCHA_HMAC_KEY: SECRET,
      CSRF_SECRET: SECRET,
      SMTP_HOST: '127.0.0.1',
      SMTP_PORT: 1025,
      SMTP_SECURE: false,
      SMTP_USER: 'u',
      SMTP_PASS: 'p',
      MAIL_FROM: 'anfrage@raumstrom.de',
      MAIL_TO_STAGING: 'eingang@raumstrom.test',
    },
    csrfKey: ableiten(SECRET, 'csrf'),
    clientKey: ableiten(SECRET, 'client'),
    mailKey: ableiten(SECRET, 'mail'),
    altcha: altchaSchluessel(SECRET),
  };
}

async function altchaPayload(k: ApiKontext) {
  const challenge = await erzeugeChallenge(k.altcha, Date.now(), KOSTEN_TEST);
  const solution = await solveChallenge({ challenge, deriveKey });
  return Buffer.from(JSON.stringify({ challenge, solution })).toString('base64');
}

const render = (w = 640, h = 480, fmt: 'png' | 'webp' | 'jpeg' = 'png') => sharp({ create: { width: w, height: h, channels: 3, background: '#d8d2c4' } })[fmt]().toBuffer();
const datei = (b: Buffer, name: string, type = 'application/octet-stream') => new File([new Uint8Array(b)], name, { type });

interface Teile {
  modell?: File[];
  projekt?: File[];
  zusammenfassung?: File[];
  renders?: File[];
  fotos?: File[];
}
async function standardTeile(): Promise<Required<Teile>> {
  const r = await render();
  return {
    modell: [datei(minimalesGlb(), 'raumplan.glb', 'model/gltf-binary')],
    projekt: [datei(Buffer.from(JSON.stringify(minimalesProjekt())), 'projekt.json', 'application/json')],
    zusammenfassung: [datei(minimalesPdf(), 'z.pdf', 'application/pdf')],
    renders: [0, 1, 2, 3].map((i) => datei(r, `r${i}.png`, 'image/png')),
    fotos: [],
  };
}

let ip = 0;
async function senden(felder: Record<string, string> = {}, teile: Teile = {}, opts: { headers?: Record<string, string>; ohneAltcha?: boolean; sende?: (m: SendMailOptions) => Promise<void> } = {}) {
  const k = kontext();
  const f = new FormData();
  const basis: Record<string, string> = {
    name: 'Erika Muster',
    email: 'erika@beispiel.de',
    ort: '97421 Schweinfurt',
    objektart: 'wohnung',
    kenntnisnahme: 'ja',
    website: '',
    csrf: erzeugeCsrfToken(k.csrfKey),
    ...(opts.ohneAltcha ? {} : { altcha: await altchaPayload(k) }),
    ...felder,
  };
  for (const [n, v] of Object.entries(basis)) f.set(n, v);
  const t = { ...(await standardTeile()), ...teile };
  for (const feld of ['modell', 'projekt', 'zusammenfassung', 'renders', 'fotos'] as const) for (const d of t[feld]) f.append(feld, d);
  const req = new Request('http://localhost/api/planner/submit', {
    method: 'POST',
    body: f,
    headers: { origin: 'http://127.0.0.1:4399', host: '127.0.0.1:4399', 'sec-fetch-site': 'same-origin', accept: 'application/json', ...opts.headers },
  });
  const mails: SendMailOptions[] = [];
  ip += 1;
  const e = await verarbeitePlaner(req, { kontext: k, firma, sende: opts.sende ?? (async (m) => void mails.push(m)), socketAdresse: `192.0.2.${ip}` });
  return { e, mails };
}

describe('POST /api/planner/submit (Ablauf mit Test-Mailer)', () => {
  it('success: mail to RAUMSTROM with all attachments, confirmation only with the PDF', async () => {
    const foto = datei(await sharp({ create: { width: 3000, height: 2000, channels: 3, background: '#3d6300' } }).jpeg().withExif({ IFD0: { Make: 'Geheim' } }).toBuffer(), 'IMG.svg', 'image/svg+xml');
    const { e, mails } = await senden({ nachricht: 'Bad neu.\r\nBitte melden.', telefon: '+49 9721 123' }, { fotos: [foto] });
    expect(e).toEqual({ status: 200, ok: true });
    expect(mails).toHaveLength(2);
    const [an, best] = mails as [SendMailOptions, SendMailOptions];
    expect(an.from).toEqual({ name: 'RAUMSTROM Website', address: 'anfrage@raumstrom.de' });
    expect(an.to).toBe('eingang@raumstrom.test');
    expect(an.replyTo).toEqual({ name: 'Erika Muster', address: 'erika@beispiel.de' });
    expect(an.subject).toBe('Neue Raumplaner-Anfrage: Wohnung');
    expect(an.text).toContain('PLZ/Ort des Objekts: 97421 Schweinfurt');
    expect(an.text).toContain('Bad neu.\nBitte melden.');
    const anh = an.attachments as { filename: string; contentType: string; content: Buffer }[];
    expect(anh.map((a) => a.filename)).toEqual([ANHANG.modell, ANHANG.render(0), ANHANG.render(1), ANHANG.render(2), ANHANG.render(3), ANHANG.zusammenfassung, ANHANG.projekt, ANHANG.foto(0)]);
    expect(anh.find((a) => a.filename === 'foto-1.webp')!.contentType).toBe('image/webp');
    const fotoMeta = await sharp(anh.find((a) => a.filename === 'foto-1.webp')!.content).metadata();
    expect(fotoMeta.format).toBe('webp');
    expect(Math.max(fotoMeta.width!, fotoMeta.height!)).toBe(LIMITS.foto.zielKante);
    expect(fotoMeta.exif).toBeUndefined();
    expect((await sharp(anh[1]!.content).metadata()).format).toBe('webp');
    expect(JSON.parse(anh.find((a) => a.filename === ANHANG.projekt)!.content.toString()).version).toBe(2);
    // confirmation: no Reply-To customer, only the PDF, no customer text
    expect(best.to).toBe('erika@beispiel.de');
    expect(best.from).toEqual({ name: 'RAUMSTROM', address: 'anfrage@raumstrom.de' });
    expect((best.attachments as { filename: string }[]).map((a) => a.filename)).toEqual([ANHANG.zusammenfassung]);
    expect(String(best.text)).not.toContain('Bad neu');
  });

  it('builds valid MIME (nodemailer stream transport) without customer data in headers except Reply-To', async () => {
    const t = nodemailer.createTransport({ streamTransport: true, buffer: true });
    const roh: string[] = [];
    const { e } = await senden({ name: 'Erika "X" <boese@evil.test>' }, {}, { sende: async (m) => void roh.push((await t.sendMail(m)).message.toString()) });
    expect(e.status).toBe(200);
    const kopf = roh[0]!.split('\r\n\r\n')[0]!;
    expect(kopf).toMatch(/^From: RAUMSTROM Website <anfrage@raumstrom\.de>$/m);
    expect(kopf).toMatch(/^Reply-To: "Erika X boese evil\.test" <erika@beispiel\.de>$/m);
    expect(kopf).not.toContain('evil.test>');
    expect(roh[0]).toContain('filename=raumplan.glb');
  });

  it('406 without Accept, 403 origin, 415 type, 413 size, 405 is the route', async () => {
    const k = kontext();
    const d = { kontext: k, firma, sende: async () => {}, socketAdresse: '198.51.100.50' };
    const h = { origin: 'http://a', host: 'a', accept: 'application/json', 'content-type': 'multipart/form-data; boundary=x' };
    const r = (headers: Record<string, string>) => new Request('http://a/', { method: 'POST', body: 'x', headers });
    expect((await verarbeitePlaner(r({ ...h, accept: 'text/html' }), d)).status).toBe(406);
    expect((await verarbeitePlaner(r({ ...h, origin: 'https://evil.test' }), d)).status).toBe(403);
    expect((await verarbeitePlaner(r({ ...h, 'content-type': 'application/json' }), d)).status).toBe(415);
    expect((await verarbeitePlaner(r({ ...h, 'content-length': String(PLANER_MAX_BODY + 1) }), d)).status).toBe(413);
  });

  it('CSRF, ALTCHA (403) and honeypot', async () => {
    expect((await senden({ csrf: 'v1.x.y.z' })).e).toMatchObject({ status: 403, nachricht: PLANER_MELDUNG.csrf });
    expect((await senden({}, {}, { ohneAltcha: true })).e).toMatchObject({ status: 403, nachricht: PLANER_MELDUNG.altcha });
    const h = await senden({ website: 'spam' });
    expect(h.e).toEqual({ status: 200, ok: true });
    expect(h.mails).toHaveLength(0);
  });

  it('field errors (422) for text and missing parts; unknown fields 400', async () => {
    const { e } = await senden({ name: 'E', ort: '', objektart: 'schloss', kenntnisnahme: '' }, { renders: [] });
    expect(e.status).toBe(422);
    if (!e.ok) expect(Object.keys(e.fehler ?? {}).sort()).toEqual(['kenntnisnahme', 'name', 'objektart', 'ort', 'renders']);
    expect((await senden({ extra: 'x' })).e.status).toBe(400);
  });

  it('rejects broken files with a message under the file field', async () => {
    const pdfMitJs = Buffer.from('%PDF-1.7\n1 0 obj << /OpenAction << /S /JavaScript /JS (app.alert(1)) >> >> endobj\n%%EOF\n');
    expect((await senden({}, { zusammenfassung: [datei(pdfMitJs, 'z.pdf')] })).e).toMatchObject({ status: 422, fehler: { zusammenfassung: PLANER_MELDUNG.zusammenfassung } });
    expect((await senden({}, { modell: [datei(Buffer.from('glTF kaputt.....xxxx'), 'm.glb')] })).e).toMatchObject({ status: 422, fehler: { modell: PLANER_MELDUNG.modell } });
    const v1 = { ...minimalesProjekt(), version: 1 };
    expect((await senden({}, { projekt: [datei(Buffer.from(JSON.stringify(v1)), 'p.json')] })).e).toMatchObject({ status: 422, fehler: { projekt: PLANER_MELDUNG.projekt } });
  });

  it('renders: only PNG/WebP within 320-2048 px; SVG/JPEG/too large rejected', async () => {
    const t = await standardTeile();
    const mit = (b: Buffer) => [b, ...t.renders.slice(1)].map((x, i) => (x instanceof File ? x : datei(x, `r${i}`)));
    expect((await senden({}, { renders: mit(await render(4000, 300)) })).e).toMatchObject({ status: 422, fehler: { renders: PLANER_MELDUNG.renders } });
    expect((await senden({}, { renders: mit(await render(200, 150)) })).e).toMatchObject({ status: 422 });
    expect((await senden({}, { renders: mit(await render(640, 480, 'jpeg')) })).e).toMatchObject({ status: 422 });
    expect((await senden({}, { renders: mit(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')) })).e).toMatchObject({ status: 422 });
    expect((await senden({}, { renders: mit(await render(2048, 320, 'webp')) })).e.status).toBe(200);
  });

  it('SMTP failure gives 502 without details', async () => {
    const { e } = await senden({}, {}, { sende: async () => Promise.reject(Object.assign(new Error('550 user@x'), { code: 'EENVELOPE' })) });
    expect(e).toMatchObject({ status: 502 });
    expect(JSON.stringify(e)).not.toContain('550');
  });
});

describe('Planer-Validierung', () => {
  it('splits FormData strictly', () => {
    const f = new FormData();
    f.set('name', 'A');
    f.append('renders', new File(['x'], 'a'));
    expect(zerlegePlaner(f)?.dateien.renders).toHaveLength(1);
    f.append('name', 'B');
    expect(zerlegePlaner(f)).toBeNull();
    const g = new FormData();
    g.set('modell', 'text statt datei');
    expect(zerlegePlaner(g)).toBeNull();
  });
  it('text rules', () => {
    const ok = { name: 'Erika', email: 'e@beispiel.de', ort: '97421 Schweinfurt', objektart: 'haus', kenntnisnahme: 'ja' };
    expect(validierePlaner(ok).ok).toBe(true);
    expect(validierePlaner({ ...ok, name: 'Eri\nka' })).toMatchObject({ ok: false, fehler: { name: PLANER_MELDUNG.name } });
    expect(validierePlaner({ ...ok, nachricht: 'x'.repeat(LIMITS.text.nachricht.max + 1) })).toMatchObject({ ok: false });
    expect(validierePlaner({ ...ok, zeitraum: 'Frühjahr 2027', nachricht: 'Zeile 1\nZeile 2' }).ok).toBe(true);
    expect(validierePlaner({ ...ok, email: 'e@beispiel.de\r\nBcc: x@y.z' }).ok).toBe(false);
  });
  it('file limits incl. total size', () => {
    const f = (n: number) => new File([new Uint8Array(n)], 'x');
    const basis = { modell: [f(10)], projekt: [f(10)], zusammenfassung: [f(10)], renders: [f(10), f(10), f(10), f(10)], fotos: [] as File[] };
    expect(pruefePlanerDateiLimits(basis)).toEqual({});
    expect(pruefePlanerDateiLimits({ ...basis, renders: [f(10)] })).toHaveProperty('renders');
    expect(pruefePlanerDateiLimits({ ...basis, modell: [f(LIMITS.modell.maxBytes + 1)] })).toHaveProperty('modell');
    expect(pruefePlanerDateiLimits({ ...basis, fotos: Array.from({ length: 6 }, () => f(1)) })).toEqual({ fotos: PLANER_MELDUNG.fotosAnzahl });
    const MiB = 1024 * 1024;
    const voll = { modell: [f(8 * MiB)], projekt: [f(2 * MiB)], zusammenfassung: [f(4 * MiB)], renders: [f(2 * MiB), f(2 * MiB), f(2 * MiB), f(2 * MiB)], fotos: [f(3 * MiB)] };
    expect(pruefePlanerDateiLimits(voll)).toEqual({ fotos: PLANER_MELDUNG.dateienGesamt });
    expect(FELD.renders).toBe('renders');
  });
});

describe('Byte-Budget und Annahme (N-4)', () => {
  it('per client: one maximum body at a time, and a window', () => {
    let t = 0;
    const b = new ByteBudget({ maxGleichzeitig: 100, maxProFenster: 250, fensterMs: 60_000, uhr: () => t });
    const a = b.belege('c1', 80);
    expect(a.frei).toBeTypeOf('function');
    expect(b.belege('c1', 30)).toMatchObject({ grund: 'gleichzeitig' });
    expect(b.belege('c2', 100).frei).toBeTypeOf('function');
    a.frei?.();
    a.frei?.(); // idempotent
    expect(b.belege('c1', 100).frei).toBeTypeOf('function'); // window: 180
    expect(b.groesse).toBe(2);
    expect(b.belege('c1', 0).frei).toBeTypeOf('function');
    const voll = new ByteBudget({ maxGleichzeitig: 100, maxProFenster: 150, fensterMs: 60_000, uhr: () => t });
    voll.belege('c', 100).frei?.();
    expect(voll.belege('c', 60)).toMatchObject({ grund: 'fenster' });
    t = 60_001;
    expect(voll.belege('c', 60).frei).toBeTypeOf('function');
  });

  it('hopeless readers are displaceable even when fast', () => {
    const v: Lesevorgang = { start: 0, bytes: 300 * 7, verdraengt: false, erwartet: 22_000, fristBis: 55_000 };
    // 300 bytes/ms*... here 0.3 B/ms over 7000 ms: rest 19900 B needs 66 s > 48 s left
    expect(aussichtslos({ ...v, bytes: 2_100 }, 7_000)).toBe(true);
    expect(aussichtslos({ ...v, bytes: 10_000 }, 7_000)).toBe(false);
    expect(aussichtslos({ start: 0, bytes: 0, verdraengt: false }, 7_000)).toBe(false);

    let t = 0;
    const pool = new Annahme({ maxSlots: 1, maxBytes: 1000, schonfristMs: 5_000, verdraengenUnterBytesProS: 10, uhr: () => t });
    const erster = pool.belege(1000)!;
    let abgebrochen = false;
    Object.assign(erster.vorgang, { erwartet: 1000, fristBis: 55_000, bytes: 200, abbrechen: () => (abgebrochen = true) });
    t = 10_000; // 20 B/s (above the 10 B/s floor) but 800 B left need 40 s, only 45 s left -> fine
    expect(pool.belege(1000)).toBeNull();
    t = 20_000; // 10 B/s... 200 B in 20 s = 10 B/s, 800 B need 80 s > 35 s -> hopeless
    const zweiter = pool.belege(1000);
    expect(zweiter).not.toBeNull();
    expect(abgebrochen).toBe(true);
    expect(erster.vorgang.verdraengt).toBe(true);
  });
});
