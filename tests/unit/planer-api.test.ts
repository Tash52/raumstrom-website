// backend-api: POST /api/planner/submit flow with a fake mailer (no SMTP), validation, byte budget and
// admission (N-4), real MIME build of the mails via nodemailer's stream transport.
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { solveChallenge } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/pbkdf2';
import nodemailer, { type SendMailOptions } from 'nodemailer';
import { ANHANG, FELD, LIMITS, MAX_TEILE } from '../../src/components/forms/planer-schnittstelle.ts';
import { PDF_FREITEXT, pdfProjekt } from '../../src/lib/mail/planer-pdf.ts';
import { boundaryAus, leseBody, TeilZaehler } from '../../src/lib/security/body.ts';
import { pdfKlartext } from './export/hilfen.ts';
/** PDF names for active or external content (the server-made PDF must contain none). */
const VERBOTEN = ['/JavaScript', '/JS', '/OpenAction', '/AA', '/Launch', '/EmbeddedFile', '/EmbeddedFiles', '/FileAttachment', '/RichMedia', '/XFA', '/URI', '/SubmitForm', '/GoToR', '/GoToE', '/AcroForm', '/Annots', '/ImportData', '/ResetForm', '/Rendition', '/Movie', '/Sound', '/3D', '/Encrypt'];
import { altchaSchluessel, erzeugeChallenge } from '../../src/lib/security/altcha.ts';
import { PLANER_MAX_BODY, type ApiKontext } from '../../src/lib/security/api.ts';
import { erzeugeCsrfToken } from '../../src/lib/security/csrf.ts';
import { verarbeitePlaner } from '../../src/lib/security/planer-ablauf.ts';
import { verarbeiteKontakt } from '../../src/lib/security/kontakt-ablauf.ts';
import { KONTAKT_MAX_TEILE } from '../../src/lib/security/api.ts';
import { PLANER_MELDUNG, pruefePlanerDateiLimits, validierePlaner, zerlegePlaner } from '../../src/lib/security/planer-validierung.ts';
import { ableiten } from '../../src/lib/security/schluessel.ts';
import { aussichtslos, Annahme, ByteBudget, SpeicherBudget, type Lesevorgang } from '../../src/lib/security/speicher.ts';
import type { Firma } from '../../src/lib/schemas/index.ts';
import { minimalesGlb, minimalesPdf, minimalesProjekt } from '../fixtures/backend-api/planer-dateien.ts';

const SECRET = 'unit-test-secret-0123456789abcdef0123456789';
const firma = parse(readFileSync(new URL('../../src/content/settings/firma.yaml', import.meta.url), 'utf8')) as Firma;
const KOSTEN_TEST = { cost: 10, counterMin: 50, counterMax: 200 } as const;

/** staging: like the E2E build (MAIL_TO_STAGING wins); false = production build. */
function kontext(staging = true): ApiKontext {
  return {
    staging,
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
  /** No longer part of the contract (P6-H-1); only sent to check the 400. */
  zusammenfassung?: File[];
  renders?: File[];
  fotos?: File[];
}
async function standardTeile(): Promise<Required<Teile>> {
  const r = await render();
  return {
    modell: [datei(minimalesGlb(), 'raumplan.glb', 'model/gltf-binary')],
    projekt: [datei(Buffer.from(JSON.stringify(minimalesProjekt())), 'projekt.json', 'application/json')],
    zusammenfassung: [],
    renders: [0, 1, 2, 3].map((i) => datei(r, `r${i}.png`, 'image/png')),
    fotos: [],
  };
}

let ip = 0;
async function senden(
  felder: Record<string, string> = {},
  teile: Teile = {},
  opts: { headers?: Record<string, string>; ohneAltcha?: boolean; sende?: (m: SendMailOptions) => Promise<void>; projekt?: unknown; staging?: boolean; firma?: Firma } = {},
) {
  const k = kontext(opts.staging);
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
  const t = { ...(await standardTeile()), ...(opts.projekt ? { projekt: [datei(Buffer.from(JSON.stringify(opts.projekt)), 'p.json')] } : {}), ...teile };
  for (const feld of ['modell', 'projekt', 'zusammenfassung', 'renders', 'fotos'] as const) for (const d of t[feld]) f.append(feld, d);
  const req = new Request('http://localhost/api/planner/submit', {
    method: 'POST',
    body: f,
    headers: { origin: 'http://127.0.0.1:4399', host: '127.0.0.1:4399', 'sec-fetch-site': 'same-origin', accept: 'application/json', ...opts.headers },
  });
  const mails: SendMailOptions[] = [];
  ip += 1;
  const e = await verarbeitePlaner(req, { kontext: k, firma: opts.firma ?? firma, sende: opts.sende ?? (async (m) => void mails.push(m)), socketAdresse: `192.0.2.${ip}` });
  return { e, mails };
}

describe('POST /api/planner/submit (Ablauf mit Test-Mailer)', () => {
  it('success: mail to RAUMSTROM with all attachments, confirmation only with the server-made PDF', async () => {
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
    // PDF summary generated by the server (P6-H-1): passive, with the message for RAUMSTROM only
    const pdfAn = anh.find((a) => a.filename === ANHANG.zusammenfassung)!.content;
    const pdfKopie = (best.attachments as { content: Buffer }[])[0]!.content;
    for (const pdf of [pdfAn, pdfKopie]) {
      expect(pdf.subarray(0, 5).toString('latin1')).toBe('%PDF-');
      expect(pdf.subarray(-6).toString('latin1')).toContain('%%EOF');
      const klar = pdfKlartext(pdf);
      for (const n of VERBOTEN) expect(new RegExp(`${n.replace('/', '\\/')}(?![A-Za-z0-9])`).test(klar), n).toBe(false);
    }
    const hex = (t: string) => Buffer.from(t, 'latin1').toString('hex');
    expect(pdfKlartext(pdfAn)).toContain(hex('Bad neu.'));
    expect(pdfKlartext(pdfKopie)).not.toContain(hex('Bad neu.'));
    expect(pdfKlartext(pdfKopie)).not.toContain(hex('Ihre Nachricht'));
    expect(pdfKlartext(pdfAn)).toContain(hex('Ihre Nachricht'));
  });

  it('recipient per build (P10): staging to MAIL_TO_STAGING despite a real address, production only firma.yaml', async () => {
    const echt = { ...firma, kontakt: { ...firma.kontakt, anfragen_empfaenger: 'anfragen@raumstrom.de' } };
    const platzhalter = { ...firma, kontakt: { ...firma.kontakt, anfragen_empfaenger: '[[PLATZHALTER: Empfänger]]' } };
    const staging = await senden({ email: 'p10-staging@beispiel.de' }, {}, { firma: echt });
    expect(staging.e).toEqual({ status: 200, ok: true });
    expect(staging.mails[0]!.to).toBe('eingang@raumstrom.test');
    const prod = await senden({ email: 'p10-prod@beispiel.de' }, {}, { firma: echt, staging: false });
    expect(prod.e).toEqual({ status: 200, ok: true });
    expect(prod.mails[0]!.to).toBe('anfragen@raumstrom.de');
    expect(prod.mails.map((m) => m.to)).not.toContain('eingang@raumstrom.test');
    const ohne = await senden({ email: 'p10-ohne@beispiel.de' }, {}, { firma: platzhalter, staging: false });
    expect(ohne.e).toMatchObject({ status: 503, ok: false });
    expect(ohne.mails).toHaveLength(0);
  });
  it('a client PDF part (former contract field zusammenfassung) is rejected with 400', async () => {
    const { e, mails } = await senden({}, { zusammenfassung: [datei(minimalesPdf(), 'z.pdf', 'application/pdf')] });
    expect(e.status).toBe(400);
    expect(mails).toHaveLength(0);
  });

  it('free text in the PDF is cut to one short line', async () => {
    const p = minimalesProjekt();
    const lang = { ...p, name: 'Projekt '.repeat(10), raeume: p.raeume.map((r) => ({ ...r, name: 'Rufen Sie 0800 an:\nhttps://evil.example/'.padEnd(60, 'x') })) };
    const k = pdfProjekt(lang);
    expect(Array.from(k.name).length).toBeLessThanOrEqual(PDF_FREITEXT.projektName);
    for (const r of k.raeume) {
      expect(Array.from(r.name).length).toBeLessThanOrEqual(PDF_FREITEXT.raumName);
      expect(r.name).not.toMatch(/[\n\r]/);
    }
    expect(lang.raeume[0]!.name.length).toBe(60); // input unchanged
    expect((await senden({}, {}, { projekt: lang })).e.status).toBe(200);
  });

  it('part limit: too many multipart parts end with 400 before CSRF (P6-M-1)', async () => {
    const k = kontext();
    const teil = '--zz\r\nContent-Disposition: form-data; name="fotos"; filename=""\r\nContent-Type: application/octet-stream\r\n\r\n\r\n';
    const body = teil.repeat(50_000) + '--zz--\r\n';
    const req = new Request('http://localhost/api/planner/submit', {
      method: 'POST',
      body,
      headers: { origin: 'http://127.0.0.1:4399', host: '127.0.0.1:4399', 'sec-fetch-site': 'same-origin', accept: 'application/json', 'content-type': 'multipart/form-data; boundary=zz' },
    });
    const t0 = Date.now();
    const e = await verarbeitePlaner(req, { kontext: k, firma, sende: async () => {}, socketAdresse: '192.0.2.250' });
    expect(e.status).toBe(400);
    expect(Date.now() - t0).toBeLessThan(500);
    // exactly at the limit the body is parsed (and fails later at CSRF)
    const genau = teil.repeat(MAX_TEILE) + '--zz--\r\n';
    const r2 = new Request('http://localhost/api/planner/submit', {
      method: 'POST',
      body: genau,
      headers: { origin: 'http://127.0.0.1:4399', host: '127.0.0.1:4399', 'sec-fetch-site': 'same-origin', accept: 'application/json', 'content-type': 'multipart/form-data; boundary=zz' },
    });
    expect((await verarbeitePlaner(r2, { kontext: k, firma, sende: async () => {}, socketAdresse: '192.0.2.251' })).status).toBe(403);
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
    expect((await senden({}, { modell: [datei(Buffer.from('glTF kaputt.....xxxx'), 'm.glb')] })).e).toMatchObject({ status: 422, fehler: { modell: PLANER_MELDUNG.modell } });
    const v1 = { ...minimalesProjekt(), version: 1 };
    expect((await senden({}, { projekt: [datei(Buffer.from(JSON.stringify(v1)), 'p.json')] })).e).toMatchObject({ status: 422, fehler: { projekt: PLANER_MELDUNG.projekt } });
    // P6-L-2: schema-valid but unknown catalogue id (would land word for word in the PDF), no mail is sent
    const fremd = minimalesProjekt();
    fremd.raeume[0]!.gestaltung.boden = { material: 'ihr-konto-ist-gesperrt.bitte-anrufen-0900-123456' };
    const r = await senden({}, {}, { projekt: fremd });
    expect(r.e).toMatchObject({ status: 422, fehler: { projekt: PLANER_MELDUNG.projekt } });
    expect(r.mails).toHaveLength(0);
    const paket = minimalesProjekt();
    paket.raeume[0]!.stilpaket = 'japandi'; // no stilpakete passed -> fail-secure
    expect((await senden({}, {}, { projekt: paket })).e).toMatchObject({ status: 422, fehler: { projekt: PLANER_MELDUNG.projekt } });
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
    const basis = { modell: [f(10)], projekt: [f(10)], renders: [f(10), f(10), f(10), f(10)], fotos: [] as File[] };
    expect(pruefePlanerDateiLimits(basis)).toEqual({});
    expect(pruefePlanerDateiLimits({ ...basis, renders: [f(10)] })).toHaveProperty('renders');
    expect(pruefePlanerDateiLimits({ ...basis, modell: [f(LIMITS.modell.maxBytes + 1)] })).toHaveProperty('modell');
    expect(pruefePlanerDateiLimits({ ...basis, fotos: Array.from({ length: 6 }, () => f(1)) })).toEqual({ fotos: PLANER_MELDUNG.fotosAnzahl });
    const MiB = 1024 * 1024;
    const voll = { modell: [f(8 * MiB)], projekt: [f(2 * MiB)], renders: [f(2 * MiB), f(2 * MiB), f(2 * MiB), f(2 * MiB)], fotos: [f(6 * MiB), f(2 * MiB)] };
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

describe('Teil-Zähler (P6-M-1)', () => {
  it('parses the boundary parameter strictly', () => {
    expect(boundaryAus('multipart/form-data; boundary=----abc123')).toBe('----abc123');
    expect(boundaryAus('multipart/form-data; boundary="a b"; charset=x')).toBe('a b');
    expect(boundaryAus('multipart/form-data; boundary=')).toBeNull();
    expect(boundaryAus(`multipart/form-data; boundary=${'x'.repeat(71)}`)).toBeNull();
    expect(boundaryAus('multipart/form-data')).toBeNull();
  });
  it('counts delimiters across chunk borders', () => {
    const body = Buffer.from('--b\r\nX: 1\r\n\r\nA\r\n--b\r\nX: 2\r\n\r\nB\r\n--b--\r\n');
    for (let schnitt = 1; schnitt < 6; schnitt++) {
      const z = new TeilZaehler('b');
      expect(z.fehler).toBeNull();
      for (let i = 0; i < body.length; i += schnitt) z.zaehle(body.subarray(i, i + schnitt));
      expect(z.anzahl, String(schnitt)).toBe(3);
      expect(z.teile).toBe(2);
    }
  });
  it('contact form: 400 above KONTAKT_MAX_TEILE, before CSRF', async () => {
    const teil = '--zz\r\nContent-Disposition: form-data; name="fotos"; filename=""\r\nContent-Type: application/octet-stream\r\n\r\n\r\n';
    const anfrage = (n: number) =>
      new Request('http://localhost/api/contact', {
        method: 'POST',
        body: teil.repeat(n) + '--zz--\r\n',
        headers: { origin: 'http://127.0.0.1:4399', host: '127.0.0.1:4399', 'sec-fetch-site': 'same-origin', accept: 'application/json', 'content-type': 'multipart/form-data; boundary=zz' },
      });
    const d = (i: number) => ({ kontext: kontext(), firma, anliegen: new Map<string, string>(), sende: async () => {}, socketAdresse: `192.0.2.${230 + i}` });
    expect(KONTAKT_MAX_TEILE).toBe(16);
    expect((await verarbeiteKontakt(anfrage(40_000), d(0))).status).toBe(400);
    expect((await verarbeiteKontakt(anfrage(KONTAKT_MAX_TEILE), d(1))).status).toBe(403);
  });

  it('leseBody stops early above the limit', async () => {
    const teil = '--q\r\nContent-Disposition: form-data; name="a"\r\n\r\nx\r\n';
    const ok = await leseBody(new Request('http://a/', { method: 'POST', body: teil.repeat(3) + '--q--' }), { maxBytes: 1e6, maxDauerMs: 5000, minBytesProS: 0, schonfristMs: 5000 }, undefined, { boundary: 'q', max: 3 });
    expect(ok.ok).toBe(true);
    const zuViel = await leseBody(new Request('http://a/', { method: 'POST', body: teil.repeat(4) + '--q--' }), { maxBytes: 1e6, maxDauerMs: 5000, minBytesProS: 0, schonfristMs: 5000 }, undefined, { boundary: 'q', max: 3 });
    expect(zuViel).toEqual({ ok: false, grund: 'teile' });
  });
});

describe('Globales Speicherbudget (P6-M-2)', () => {
  it('pools share the budget; reservations last until freiSpeicher; slow readers of other pools are displaced', () => {
    let t = 0;
    const g = new SpeicherBudget(100);
    const a = new Annahme({ maxSlots: 4, maxBytes: 100, schonfristMs: 5_000, verdraengenUnterBytesProS: 10, uhr: () => t, global: g });
    const b = new Annahme({ maxSlots: 4, maxBytes: 100, schonfristMs: 5_000, verdraengenUnterBytesProS: 10, uhr: () => t, global: g });
    const x = a.belege(60)!;
    expect(g.belegt).toBe(60);
    expect(b.belege(50)).toBeNull(); // global full, the reader is within its grace period
    x.vorgang.bytes = 60;
    x.frei(); // read done: no longer displaceable, still counted
    t = 10_000;
    expect(b.belege(50)).toBeNull();
    x.freiSpeicher();
    x.freiSpeicher(); // idempotent
    expect(g.belegt).toBe(0);
    const langsam = a.belege(60)!;
    let abgebrochen = false;
    langsam.vorgang.abbrechen = () => (abgebrochen = true);
    t = 20_000; // 0 B in 10 s: slow
    const neu = b.belege(50);
    expect(neu).not.toBeNull();
    expect(abgebrochen).toBe(true);
    expect(langsam.vorgang.verdraengt).toBe(true);
    expect(g.belegt).toBe(50);
    expect(a.laufend).toBe(0);
  });
});

