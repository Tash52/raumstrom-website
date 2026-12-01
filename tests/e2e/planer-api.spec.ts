// backend-api: POST /api/planner/submit end to end against the production build and Mailpit (Docker, STARTTLS).
// Small valid test files are built in code (tests/fixtures/backend-api/planer-dateien.ts). Every test uses its
// own X-Forwarded-For (server runs with TRUST_PROXY in E2E) so the in-memory limits do not interfere.
// The API is used directly here; the planner UI (planner-export) has its own flow test.
import { randomUUID } from 'node:crypto';
import { request as httpRequest } from 'node:http';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { solveChallenge, type Challenge } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/pbkdf2';
import sharp from 'sharp';
import { ANHANG, PLANER_ENDPOINT } from '../../src/components/forms/planer-schnittstelle.ts';
import { glbAus, minimalesGlb, minimalesPdf, minimalesProjekt } from '../fixtures/backend-api/planer-dateien.ts';
import { BASE_URL } from './lauf.ts';
import { MAILPIT_API, TEST_EMPFAENGER } from './mailpit/umgebung.ts';

const BASE = BASE_URL;
const kopf = (ip: string, extra: Record<string, string> = {}) => ({ origin: BASE, 'sec-fetch-site': 'same-origin', accept: 'application/json', 'x-forwarded-for': ip, ...extra });
const ipFuer = (titel: string, projekt: string) => {
  let h = 7;
  for (const c of `planer:${projekt}:${titel}`) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `10.${200 + ((h >> 16) & 31)}.${(h >> 8) & 255}.${h & 255}`;
};

async function csrf(request: APIRequestContext, ip: string): Promise<string> {
  const r = await request.get('/api/csrf', { headers: kopf(ip) });
  expect(r.status()).toBe(200);
  return ((await r.json()) as { token: string }).token;
}
async function altcha(request: APIRequestContext, ip: string): Promise<string> {
  const r = await request.get('/api/altcha', { headers: kopf(ip) });
  const challenge = (await r.json()) as Challenge;
  const solution = await solveChallenge({ challenge, deriveKey });
  return Buffer.from(JSON.stringify({ challenge, solution })).toString('base64');
}

type Teil = { name: string; mimeType: string; buffer: Buffer };
async function multipart(request: APIRequestContext, ip: string, felder: Record<string, string>, teile: Record<string, Teil[]>) {
  // Playwright's `multipart` option takes one value per key; repeated parts need a FormData.
  const f = new FormData();
  for (const [k, v] of Object.entries(felder)) f.append(k, v);
  for (const [k, liste] of Object.entries(teile)) for (const t of liste) f.append(k, new File([new Uint8Array(t.buffer)], t.name, { type: t.mimeType }));
  return request.post(PLANER_ENDPOINT, { headers: kopf(ip), multipart: f });
}

async function standard(request: APIRequestContext, ip: string, marker: string) {
  const render = await sharp({ create: { width: 800, height: 600, channels: 3, background: '#d8d2c4' } }).webp().toBuffer();
  const felder = {
    name: 'Erika Muster',
    email: `kunde-${marker}@beispiel.test`,
    ort: '97421 Schweinfurt',
    objektart: 'haus',
    zeitraum: 'Frühjahr 2027',
    nachricht: `Neues Bad und Küche. Kennung ${marker}`,
    kenntnisnahme: 'ja',
    website: '',
    csrf: await csrf(request, ip),
    altcha: await altcha(request, ip),
  };
  const teile: Record<string, Teil[]> = {
    modell: [{ name: 'raumplan.glb', mimeType: 'model/gltf-binary', buffer: minimalesGlb() }],
    projekt: [{ name: 'projekt.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(minimalesProjekt())) }],
    renders: ['iso', 'draufsicht', 'perspektive-1', 'perspektive-2'].map((id) => ({ name: `${id}.webp`, mimeType: 'image/webp', buffer: render })),
  };
  return { felder, teile };
}

interface MailpitNachricht {
  From: { Name: string; Address: string };
  To: { Address: string }[];
  ReplyTo: { Name: string; Address: string }[];
  Subject: string;
  Text: string;
  HTML: string;
  Attachments: { FileName: string; ContentType: string }[];
}
async function mails(request: APIRequestContext, query: string, anzahl: number): Promise<MailpitNachricht[]> {
  let liste: { ID: string }[] = [];
  await expect
    .poll(
      async () => {
        const r = await request.get(`${MAILPIT_API}/api/v1/search`, { params: { query } });
        liste = ((await r.json()) as { messages: { ID: string }[] }).messages ?? [];
        return liste.length;
      },
      { timeout: 15_000 },
    )
    .toBe(anzahl);
  return Promise.all(liste.map(async (m) => (await (await request.get(`${MAILPIT_API}/api/v1/message/${m.ID}`)).json()) as MailpitNachricht));
}
async function keineMails(request: APIRequestContext, marker: string) {
  await new Promise((r) => setTimeout(r, 500));
  const r = await request.get(`${MAILPIT_API}/api/v1/search`, { params: { query: marker } });
  expect(((await r.json()) as { messages_count: number }).messages_count).toBe(0);
}

test.describe('Planer-API (Produktions-Build + Mailpit)', () => {
  test('Erfolg: Anfrage mit allen Anhängen an RAUMSTROM, Bestätigung nur mit dem Server-PDF', async ({ request }, info) => {
    const ip = ipFuer(info.title, info.project.name);
    const marker = randomUUID();
    const { felder, teile } = await standard(request, ip, marker);
    const foto = await sharp({ create: { width: 3200, height: 2400, channels: 3, background: '#3d6300' } }).jpeg().withExif({ IFD0: { Make: 'E2E-Testkamera' } }).toBuffer();
    const r = await multipart(request, ip, felder, { ...teile, fotos: [{ name: 'IMG_1.jpg', mimeType: 'image/jpeg', buffer: foto }] });
    expect(r.status()).toBe(200);
    expect(r.headers()['content-type']).toContain('application/json');
    expect(r.headers()['cache-control']).toBe('no-store');
    expect(await r.json()).toEqual({ ok: true });

    const [anfrage] = await mails(request, `to:"${TEST_EMPFAENGER}" ${marker}`, 1);
    expect(anfrage!.From).toEqual({ Name: 'RAUMSTROM Website', Address: 'anfrage@raumstrom.de' });
    expect(anfrage!.ReplyTo).toEqual([{ Name: 'Erika Muster', Address: felder.email }]);
    expect(anfrage!.Subject).toBe('Neue Raumplaner-Anfrage: Haus');
    expect(anfrage!.HTML).toBe('');
    expect(anfrage!.Text).toContain('PLZ/Ort des Objekts: 97421 Schweinfurt');
    expect(anfrage!.Attachments.map((a) => a.FileName)).toEqual([
      ANHANG.modell,
      ANHANG.render(0),
      ANHANG.render(1),
      ANHANG.render(2),
      ANHANG.render(3),
      ANHANG.zusammenfassung,
      ANHANG.projekt,
      ANHANG.foto(0),
    ]);

    const [best] = await mails(request, `to:"${felder.email}"`, 1);
    expect(best!.From.Address).toBe('anfrage@raumstrom.de');
    expect(best!.ReplyTo.map((a) => a.Address)).not.toContain(felder.email);
    expect(best!.Attachments.map((a) => [a.FileName, a.ContentType])).toEqual([[ANHANG.zusammenfassung, 'application/pdf']]);
    expect(best!.Text).not.toContain(marker);
  });

  test('406 ohne Accept, 415 falscher Typ, 405 GET, 403 fremde Herkunft (ohne Mail)', async ({ request }, info) => {
    const ip = ipFuer(info.title, info.project.name);
    const ohneAccept = await request.post(PLANER_ENDPOINT, { headers: { origin: BASE, 'sec-fetch-site': 'same-origin', 'x-forwarded-for': ip }, multipart: { name: 'x' } });
    expect(ohneAccept.status()).toBe(406);
    expect((await ohneAccept.json()).ok).toBe(false);
    expect((await request.post(PLANER_ENDPOINT, { headers: kopf(ip, { 'content-type': 'application/json' }), data: '{}' })).status()).toBe(415);
    const get = await request.get(PLANER_ENDPOINT, { headers: kopf(ip) });
    expect(get.status()).toBe(405);
    expect(get.headers().allow).toBe('POST');
    const marker = randomUUID();
    const { felder } = await standard(request, ip, marker);
    const fremd = await request.post(PLANER_ENDPOINT, { headers: kopf(ip, { origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' }), multipart: { ...felder } });
    expect(fremd.status()).toBe(403);
    await keineMails(request, marker);
  });

  test('chunked Body über dem Limit → 413 (Planer: Adapter-Limit 25 MiB, Kontakt: eigenes Limit; P6-I-2)', async ({}, info) => {
    const ip = ipFuer(info.title, info.project.name);
    const sende = (pfad: string, mib: number, ipx: string) =>
      new Promise<{ status: number; typ: string; body: string }>((ok) => {
        const u = new URL(pfad, BASE);
        const req = httpRequest(
          { host: u.hostname, port: u.port, path: u.pathname, method: 'POST', headers: { ...kopf(ipx), 'content-type': 'multipart/form-data; boundary=zz', 'transfer-encoding': 'chunked' } },
          (res) => {
            let s = '';
            res.setEncoding('utf8');
            res.on('data', (d) => (s += d));
            res.on('end', () => ok({ status: res.statusCode ?? 0, typ: String(res.headers['content-type']), body: s }));
          },
        );
        // The server may close the socket after the early answer (server/early-close.mjs): EPIPE/ECONNRESET while
        // writing are expected; the answer has arrived by then (otherwise the test times out).
        req.on('error', () => {});
        req.write('--zz\r\nContent-Disposition: form-data; name="name"\r\n\r\n');
        const stueck = Buffer.alloc(256 * 1024, 0x61);
        let i = 0;
        const weiter = () => {
          while (i < mib * 4) {
            i++;
            if (!req.write(stueck)) return void req.once('drain', weiter);
          }
          req.end('\r\n--zz--\r\n');
        };
        weiter();
      });
    for (const [pfad, mib, ipx] of [[PLANER_ENDPOINT, 26, ip], ['/api/contact', 23, `${ip.split('.').slice(0, 3).join('.')}.${(Number(ip.split('.')[3]) + 1) & 255}`]] as const) {
      const r = await sende(pfad, mib, ipx);
      expect(r.status, pfad).toBe(413);
      expect(r.typ, pfad).toContain('application/json');
      expect(JSON.parse(r.body).ok, pfad).toBe(false);
    }
  });

  test('mitgesendetes Kunden-PDF wird mit 400 abgelehnt (P6-H-1, der Server erzeugt die Zusammenfassung)', async ({ request }, info) => {
    const ip = ipFuer(info.title, info.project.name);
    const marker = randomUUID();
    const { felder, teile } = await standard(request, ip, marker);
    const r = await multipart(request, ip, felder, { ...teile, zusammenfassung: [{ name: 'z.pdf', mimeType: 'application/pdf', buffer: minimalesPdf(`Kennung ${marker}`) }] });
    expect(r.status()).toBe(400);
    expect((await r.json()).ok).toBe(false);
    await keineMails(request, marker);
  });

  test('GLB mit externer URI wird mit Feldfehler abgelehnt', async ({ request }, info) => {
    const ip = ipFuer(info.title, info.project.name);
    const fall = async (ersetze: (t: Record<string, Teil[]>) => void, feld: string) => {
      const marker = randomUUID();
      const { felder, teile } = await standard(request, ip, marker);
      ersetze(teile);
      const r = await multipart(request, ip, felder, teile);
      expect(r.status(), feld).toBe(422);
      const body = (await r.json()) as { ok: boolean; fehler: Record<string, string> };
      expect(Object.keys(body.fehler)).toEqual([feld]);
      expect(JSON.stringify(body)).not.toMatch(/stack|Error|at /);
      await keineMails(request, marker);
    };
    await fall((t) => {
      t.modell = [{ name: 'm.glb', mimeType: 'model/gltf-binary', buffer: glbAus({ asset: { version: '2.0' }, buffers: [{ byteLength: 4, uri: 'https://evil.example/x.bin' }] }, null) }];
    }, 'modell');
  });
});
