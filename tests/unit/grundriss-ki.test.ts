// backend-api: Modus B (Mistral) with a mocked fetch. No real API call is ever made in tests.
import sharp from 'sharp';
import { describe, expect, it, vi } from 'vitest';
import { solveChallenge } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/pbkdf2';
import { altchaSchluessel, erzeugeChallenge } from '../../src/lib/security/altcha.ts';
import type { ApiKontext } from '../../src/lib/security/api.ts';
import { erzeugeCsrfToken } from '../../src/lib/security/csrf.ts';
import { kiAktiv, verarbeiteGrundrissKi } from '../../src/lib/security/grundriss-ablauf.ts';
import { ableiten } from '../../src/lib/security/schluessel.ts';
import { analysiereGrundriss, anfrageKoerper, MISTRAL_EU_URL } from '../../src/lib/uploads/grundriss-ki.ts';

const SECRET = 'unit-test-secret-0123456789abcdef0123456789';
const KEY = 'mistral-test-key-0123456789';

function kontext(mitKey = true): ApiKontext {
  return {
    env: {
      TRUST_PROXY: false,
      ALTCHA_HMAC_KEY: SECRET,
      CSRF_SECRET: SECRET,
      SMTP_HOST: 'x',
      SMTP_PORT: 1025,
      SMTP_SECURE: false,
      SMTP_USER: 'u',
      SMTP_PASS: 'p',
      MAIL_FROM: 'anfrage@raumstrom.de',
      ...(mitKey ? { MISTRAL_API_KEY: KEY } : {}),
    },
    csrfKey: ableiten(SECRET, 'csrf'),
    clientKey: ableiten(SECRET, 'client'),
    mailKey: ableiten(SECRET, 'mail'),
    staging: false,
    altcha: altchaSchluessel(SECRET),
  };
}

const VORSCHLAG = {
  waende: [{ x1: 0.1, y1: 0.1, x2: 0.9, y2: 0.1, art: 'aussen' }],
  oeffnungen: [{ art: 'tuer', x: 0.5, y: 0.1, breite: 0.08 }],
  raeume: [{ name: 'Wohnzimmer <script>', x: 0.5, y: 0.5 }],
};
const antwort = (content: unknown, status = 200) => new Response(JSON.stringify({ choices: [{ message: { content: typeof content === 'string' ? content : JSON.stringify(content) } }] }), { status, headers: { 'content-type': 'application/json' } });
const jpeg = () => sharp({ create: { width: 2400, height: 1200, channels: 3, background: '#ffffff' } }).jpeg().withExif({ IFD0: { Artist: 'Geheim' } }).toBuffer();

describe('Mistral-Client (gemockt)', () => {
  it('sends the image as data URL with json_schema to the EU endpoint and validates the answer', async () => {
    const f = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => antwort(VORSCHLAG));
    const r = await analysiereGrundriss(Buffer.from('abc'), { apiKey: KEY, fetch: f as typeof fetch });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.vorschlag.raeume[0]!.name).toBe('Wohnzimmer script');
    const [url, init] = f.mock.calls[0]!;
    expect(url).toBe(MISTRAL_EU_URL);
    expect(String(url)).toMatch(/^https:\/\/api\.eu\.mistral\.ai\//);
    expect(init!.redirect).toBe('error');
    expect((init!.headers as Record<string, string>).authorization).toBe(`Bearer ${KEY}`);
    const body = JSON.parse(String(init!.body));
    expect(body.response_format).toMatchObject({ type: 'json_schema', json_schema: { name: 'grundriss_vorschlag', strict: true } });
    expect(body.messages[1].content[1]).toEqual({ type: 'image_url', image_url: 'data:image/jpeg;base64,YWJj' });
    expect(anfrageKoerper(Buffer.alloc(0)).temperature).toBe(0);
  });

  it('rejects invalid model output, HTTP errors and timeouts (fallback to Modus A)', async () => {
    const mit = (res: Response) => analysiereGrundriss(Buffer.from('x'), { apiKey: KEY, fetch: (async () => res) as typeof fetch });
    expect(await mit(antwort({ ...VORSCHLAG, waende: [{ x1: 5, y1: 0, x2: 1, y2: 1, art: 'aussen' }] }))).toEqual({ ok: false, grund: 'schema' });
    expect(await mit(antwort('kein json'))).toEqual({ ok: false, grund: 'antwort' });
    expect(await mit(antwort({ waende: Array.from({ length: 301 }, () => VORSCHLAG.waende[0]), oeffnungen: [], raeume: [] }))).toEqual({ ok: false, grund: 'schema' });
    expect(await mit(new Response('{"message":"Unauthorized key …"}', { status: 401 }))).toEqual({ ok: false, grund: 'http' });
    const langsam = (async (_u: unknown, init?: RequestInit) =>
      new Promise((_, rej) => init!.signal!.addEventListener('abort', () => rej(init!.signal!.reason)))) as unknown as typeof fetch;
    expect(await analysiereGrundriss(Buffer.from('x'), { apiKey: KEY, fetch: langsam, timeoutMs: 50 })).toEqual({ ok: false, grund: 'zeit' });
    expect(await analysiereGrundriss(Buffer.from('x'), { apiKey: KEY, fetch: (async () => Promise.reject(new TypeError('fetch failed'))) as typeof fetch })).toEqual({ ok: false, grund: 'netz' });
  });
});

describe('POST /api/floorplan/analyze', () => {
  let ip = 0;
  async function senden(o: { aktiv?: boolean; mitKey?: boolean; felder?: Record<string, string>; bild?: Buffer | null; fetch?: typeof fetch } = {}) {
    const k = kontext(o.mitKey ?? true);
    const challenge = await erzeugeChallenge(k.altcha, Date.now(), { cost: 10, counterMin: 50, counterMax: 200 });
    const altcha = Buffer.from(JSON.stringify({ challenge, solution: await solveChallenge({ challenge, deriveKey }) })).toString('base64');
    const f = new FormData();
    for (const [n, v] of Object.entries({ csrf: erzeugeCsrfToken(k.csrfKey), altcha, einwilligung_ki: 'ja', ...o.felder })) f.set(n, v);
    if (o.bild !== null) f.set('grundriss', new File([new Uint8Array(o.bild ?? (await jpeg()))], 'plan.jpg'));
    const req = new Request('http://a/api/floorplan/analyze', { method: 'POST', body: f, headers: { origin: 'http://a', host: 'a', accept: 'application/json' } });
    const mock = o.fetch ?? vi.fn(async () => antwort(VORSCHLAG));
    ip += 1;
    const e = await verarbeiteGrundrissKi(req, { kontext: k, aktiv: o.aktiv ?? true, domain: 'raumstrom.de', socketAdresse: `203.0.113.${ip}`, fetch: mock as typeof fetch });
    return { e, mock };
  }

  it('off unless feature flag AND key (404, no call)', async () => {
    expect(kiAktiv(false, KEY)).toBe(false);
    expect(kiAktiv(true, undefined)).toBe(false);
    expect(kiAktiv(true, '')).toBe(false);
    expect(kiAktiv(true, KEY)).toBe(true);
    for (const o of [{ aktiv: false }, { mitKey: false }]) {
      const { e, mock } = await senden(o);
      expect(e.status).toBe(404);
      expect(mock).not.toHaveBeenCalled();
    }
  });

  it('success: image re-encoded without metadata, at most 1600 px', async () => {
    let gesendet: Buffer | undefined;
    const f = (async (_u: unknown, init?: RequestInit) => {
      gesendet = Buffer.from(JSON.parse(String(init!.body)).messages[1].content[1].image_url.split(',')[1], 'base64');
      return antwort(VORSCHLAG);
    }) as typeof fetch;
    const { e } = await senden({ fetch: f });
    expect(e.status).toBe(200);
    expect(e.body.ok && e.body.vorschlag.waende).toHaveLength(1);
    const m = await sharp(gesendet!).metadata();
    expect(m.width).toBe(1600);
    expect(m.exif).toBeUndefined();
  });

  it('consent, CSRF, image type; model failure -> 502 fallback', async () => {
    expect((await senden({ felder: { einwilligung_ki: '' } })).e).toMatchObject({ status: 422, body: { fehler: { einwilligung: expect.any(String) } } });
    expect((await senden({ felder: { csrf: 'x' } })).e.status).toBe(403);
    const svg = await senden({ bild: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>') });
    expect(svg.e.status).toBe(422);
    expect(svg.mock).not.toHaveBeenCalled();
    expect((await senden({ fetch: (async () => antwort('{"waende":1}')) as typeof fetch })).e.status).toBe(502);
  });
});
