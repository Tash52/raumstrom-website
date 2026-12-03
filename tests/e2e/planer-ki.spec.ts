// planner-geometry (Phase 10): Modus B (Grundriss-KI) in the room planner.
//
// The repository keeps features.floorplan_ai: false (operator decision), so the build under test renders
// /raumplaner/ without data-planer-ki. Why the tests still cover the active UI without changing the flag:
// - "Flag aus" runs against the real build: no trace in the page, no request to /api/floorplan or /api/altcha.
// - "Flag an" patches the HTML of /raumplaner/ in the browser (page.route) by exactly the attribute the page
//   renders with the flag on (data-planer-ki="an"). It is an attribute, not a script, so the server's CSP
//   (hashes) stays valid and is still enforced. No test page or staging variant is needed in the repo.
// - The analysis endpoint is mocked with page.route (no Mistral call, no key); CSRF and ALTCHA come from the
//   real server. One test leaves the endpoint unmocked: the real server has the flag off and answers 404,
//   which must fall back to drawing by hand without an error dialog.
import { expect, test, type Page, type Request } from '@playwright/test';
import sharp from 'sharp';

async function beobachten(page: Page, baseURL: string) {
  const fremd: string[] = [];
  const csp: string[] = [];
  const fehler: string[] = [];
  const api: string[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (['http:', 'https:'].includes(u.protocol) && u.origin !== new URL(baseURL).origin) fremd.push(r.url());
    if (u.pathname.startsWith('/api/')) api.push(`${r.method()} ${u.pathname}`);
  });
  page.on('console', (m) => {
    if (/Content Security Policy|Refused to/i.test(m.text())) csp.push(m.text());
  });
  page.on('pageerror', (e) => fehler.push(e.message));
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => {
      const w = window as unknown as { __csp: string[] };
      (w.__csp ??= []).push(`${e.violatedDirective} ${e.blockedURI}`);
    });
  });
  return {
    api,
    async pruefen() {
      expect(fremd, 'Fremd-Requests').toEqual([]);
      expect(csp, 'CSP-Meldungen').toEqual([]);
      expect(await page.evaluate(() => (window as unknown as { __csp?: string[] }).__csp ?? [])).toEqual([]);
      expect(fehler, 'Skriptfehler').toEqual([]);
    },
  };
}

/** Serves /raumplaner/ as the page renders it with features.floorplan_ai: true. */
async function mitKiFlag(page: Page) {
  await page.route('**/raumplaner/', async (route) => {
    if (route.request().resourceType() !== 'document') return route.continue();
    const r = await route.fetch({ headers: { ...route.request().headers(), 'accept-encoding': 'identity' } });
    const html = await r.text();
    expect(html).not.toContain('data-planer-ki');
    const headers = { ...r.headers() };
    delete headers['content-length'];
    delete headers['content-encoding'];
    await route.fulfill({ status: r.status(), headers, body: html.replace('data-planer-host ', 'data-planer-host data-planer-ki="an" ') });
  });
}

async function oeffnen(page: Page) {
  await page.goto('/raumplaner/');
  await expect(page.locator('[data-planer-host]')).toHaveAttribute('data-planer-zustand', 'bereit');
}

/** 800 × 600 px plan: outer rectangle 100..700 × 100..500 px with a partition at x = 400. */
async function grundrissPng() {
  const svg = '<svg width="800" height="600"><rect x="100" y="100" width="600" height="400" fill="none" stroke="black" stroke-width="12"/><line x1="400" y1="100" x2="400" y2="500" stroke="black" stroke-width="6"/></svg>';
  return sharp({ create: { width: 800, height: 600, channels: 3, background: '#ffffff' } })
    .composite([{ input: Buffer.from(svg) }])
    .png()
    .toBuffer();
}

async function hochladen(page: Page) {
  await page.setInputFiles('[data-planer-datei]', { name: 'grundriss.png', mimeType: 'image/png', buffer: await grundrissPng() });
  await expect(page.locator('[data-planer-editor]')).toBeVisible();
  // the short guide opens once the editor is shown (effect after render): wait for it, then close it
  await page.locator('.planer-tour button').click();
  await expect(page.locator('.planer-tour')).toHaveCount(0);
}

/** Two points 1 m apart (estimated scale), real length 100 cm: 0.015 m per pixel, image 12 m × 9 m. */
async function kalibrieren(page: Page) {
  await page.locator('[data-planer-editor]').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.locator('#planer-kalibrier-laenge')).toBeFocused();
  await page.fill('#planer-kalibrier-laenge', '100');
  await page.press('#planer-kalibrier-laenge', 'Enter');
  await expect(page.locator('[data-planer-kalibrierung]')).toContainText('Maßstab festgelegt');
}

/** Suggestion for grundrissPng() in normalised image coordinates (contract GrundrissVorschlag). */
const VORSCHLAG = {
  waende: [
    { x1: 0.125, y1: 1 / 6, x2: 0.875, y2: 1 / 6, art: 'aussen' },
    { x1: 0.875, y1: 1 / 6, x2: 0.875, y2: 5 / 6, art: 'aussen' },
    { x1: 0.875, y1: 5 / 6, x2: 0.125, y2: 5 / 6, art: 'aussen' },
    { x1: 0.125, y1: 5 / 6, x2: 0.125, y2: 1 / 6, art: 'aussen' },
    { x1: 0.5, y1: 1 / 6, x2: 0.5, y2: 5 / 6, art: 'innen' },
  ],
  oeffnungen: [
    { art: 'tuer', x: 0.5, y: 0.5, breite: 0.075 },
    { art: 'fenster', x: 0.3125, y: 1 / 6, breite: 0.1 },
  ],
  raeume: [
    { name: 'Wohnzimmer', x: 0.3, y: 0.5 },
    { name: 'Schlafzimmer', x: 0.7, y: 0.5 },
  ],
};

type Antwort = { status: number; body: unknown };

/** Mocks POST /api/floorplan/analyze with the given answers in order; records the requests. */
async function mockeAnalyse(page: Page, antworten: Antwort[]) {
  const anfragen: Request[] = [];
  await page.route('**/api/floorplan/analyze', async (route) => {
    anfragen.push(route.request());
    const a = antworten[Math.min(anfragen.length - 1, antworten.length - 1)]!;
    await route.fulfill({ status: a.status, contentType: 'application/json', body: JSON.stringify(a.body) });
  });
  return anfragen;
}

const ki = (page: Page) => page.locator('[data-planer-ki-phase]');

/** Holds the first ALTCHA challenge request until `freigeben()`; counts all of them. */
async function challengeHalten(page: Page) {
  let abrufe = 0;
  let freigeben!: () => void;
  const frei = new Promise<void>((r) => (freigeben = r));
  await page.route('**/api/altcha', async (route) => {
    abrufe += 1;
    if (abrufe === 1) await frei;
    await route.continue();
  });
  return { abrufe: () => abrufe, freigeben };
}

/** ALTCHA logs only failed runs ("verification failed Error: Failed to find solution."), so every message counts. */
function altchaMeldungen(page: Page): string[] {
  const m: string[] = [];
  page.on('console', (c) => {
    if (c.text().includes('ALTCHA')) m.push(c.text());
  });
  return m;
}

test.describe('Raumplaner: Grundriss-KI (Modus B)', () => {
  // Own client address per test and repetition (the E2E server runs with TRUST_PROXY=true): the per-client
  // limits (ALTCHA 30 challenges per 10 min) then do not add up across tests, projects or --repeat-each.
  test.beforeEach(async ({ page }, info) => {
    let h = 11;
    for (const c of `ki:${info.project.name}:${info.title}:${info.repeatEachIndex}:${info.retry}`) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    await page.setExtraHTTPHeaders({ 'x-forwarded-for': `198.18.${(h >>> 8) & 255}.${(h & 255) || 1}` });
  });

  test('Flag aus (Build): keine Spur und keine Anfrage nach Upload und Kalibrierung', async ({ page, baseURL }) => {
    const b = await beobachten(page, baseURL!);
    const html = await (await page.request.get('/raumplaner/')).text();
    expect(html).not.toContain('data-planer-ki');
    await oeffnen(page);
    await expect(page.locator('[data-planer-start]')).not.toContainText('KI-Funktion');
    await hochladen(page);
    await kalibrieren(page);
    await expect(page.locator('[data-planer-kalibrierung]')).toBeVisible();
    await expect(ki(page)).toHaveCount(0);
    await expect(page.locator('[data-planer-ki]')).toHaveCount(0);
    await expect(page.locator('.planer')).not.toContainText(/automatisch erkennen|KI-Funktion|Mistral/);
    await page.waitForTimeout(500);
    expect(b.api.filter((x) => /floorplan|altcha|csrf/.test(x))).toEqual([]);
    await b.pruefen();
  });

  test('Flag an: Hinweis, Einwilligung, Senden, Vorschlag im Plan, Übernahme als ein Schritt', async ({ page, baseURL, isMobile }) => {
    test.slow();
    const b = await beobachten(page, baseURL!);
    await mitKiFlag(page);
    const anfragen = await mockeAnalyse(page, [{ status: 200, body: { ok: true, vorschlag: VORSCHLAG } }]);
    await oeffnen(page);
    await expect(page.locator('[data-planer-host]')).toHaveAttribute('data-planer-ki', 'an');
    await expect(page.locator('[data-planer-start]')).toContainText('Nur wenn Sie danach die automatische Erkennung (KI-Funktion) ausdrücklich starten');
    await hochladen(page);

    // visible right after the upload, marked as AI function
    await expect(ki(page)).toHaveAttribute('data-planer-ki-phase', 'bereit');
    await expect(ki(page).locator('h3')).toContainText('KI-Funktion');
    await kalibrieren(page);

    // keyboard: start -> focus on the consent checkbox
    await page.locator('[data-planer-ki-start]').focus();
    await page.keyboard.press('Enter');
    await expect(ki(page)).toHaveAttribute('data-planer-ki-phase', 'einwilligung');
    const box = page.locator('[data-planer-ki-einwilligung]');
    await expect(box).toBeFocused();
    await expect(ki(page)).toContainText('Mistral AI');
    await expect(ki(page)).toContainText('in der EU');
    const link = ki(page).locator('a[href="/datenschutz/"]');
    await expect(link).toBeVisible();

    // sending without consent: error at the checkbox, nothing sent
    await page.locator('[data-planer-ki-senden]').click();
    await expect(page.locator('#planer-ki-einwilligung-fehler')).toBeVisible();
    await expect(box).toHaveAttribute('aria-invalid', 'true');
    await expect(box).toBeFocused();
    expect(anfragen).toHaveLength(0);

    // tap targets: 44 px on touch (checkbox row, buttons, standalone link), 24 px otherwise
    const mindest = isMobile ? 44 : 24;
    for (const ziel of [ki(page).locator('.planer-ki-check'), page.locator('[data-planer-ki-senden]'), link]) {
      expect((await ziel.boundingBox())!.height, await ziel.evaluate((e) => e.className)).toBeGreaterThanOrEqual(mindest);
    }

    await page.keyboard.press('Space');
    await expect(box).toBeChecked();
    await page.locator('[data-planer-ki-senden]').press('Enter');

    // suggestion arrives: summary, dashed preview over the plan, live region
    await expect(ki(page)).toHaveAttribute('data-planer-ki-phase', 'vorschlag', { timeout: 30_000 });
    await expect(page.locator('[data-planer-ki-zusammenfassung]')).toHaveText('7 Wände, 1 Tür, 1 Fenster, 2 Räume');
    await expect(page.locator('[data-planer-ki-status]')).toContainText('Vorschlag erhalten');
    await expect(page.locator('[data-planer-ki-ergebnis] h4')).toBeFocused();
    const vorschau = page.locator('[data-planer-ki-vorschau]');
    await expect(vorschau.locator('.ki-wand-achse')).toHaveCount(7);
    await expect(vorschau.locator('.ki-raum')).toHaveText(['Wohnzimmer', 'Schlafzimmer']);
    await expect(page.locator('[data-planer-editor] line.wand')).toHaveCount(0);

    // the request: contract fields, JPEG without anything else, JSON expected
    expect(anfragen).toHaveLength(1);
    const anfrage = anfragen[0]!;
    expect(anfrage.method()).toBe('POST');
    expect(anfrage.headers()['accept']).toContain('application/json');
    expect(anfrage.headers()['content-type']).toMatch(/^multipart\/form-data; boundary=/);
    const roh = anfrage.postDataBuffer()!;
    const text = roh.toString('latin1');
    expect(text).toMatch(/name="einwilligung_ki"\r\n\r\nja\r\n/);
    expect(text).toMatch(/name="altcha"\r\n\r\n[^\r\n]{20,}\r\n/);
    expect(text).toMatch(/name="csrf"\r\n\r\n[^\r\n]{20,}\r\n/);
    expect(text).toMatch(/name="grundriss"; filename="grundriss.jpg"\r\nContent-Type: image\/jpeg\r\n\r\n/);
    const start = text.indexOf('\r\n\r\n', text.indexOf('name="grundriss"')) + 4;
    expect([roh[start], roh[start + 1], roh[start + 2]]).toEqual([0xff, 0xd8, 0xff]);
    expect((text.match(/Content-Disposition/g) ?? []).length).toBe(4);
    const jpeg = roh.subarray(start, text.lastIndexOf('\r\n--'));
    const meta = await sharp(jpeg).metadata();
    expect([meta.format, meta.width, meta.height, meta.exif]).toEqual(['jpeg', 800, 600, undefined]);

    // take over: one undo step, rooms detected with the suggested names
    await page.locator('[data-planer-ki-uebernehmen]').click();
    const editor = page.locator('[data-planer-editor]');
    await expect(editor.locator('line.wand')).toHaveCount(7);
    await expect(editor.locator('polygon.raum')).toHaveCount(2);
    await expect(editor.locator('g.oeffnung.tuer')).toHaveCount(1);
    await expect(editor.locator('g.oeffnung.fenster')).toHaveCount(1);
    await expect(page.locator('[data-planer-raeume]')).toContainText('Wohnzimmer');
    await expect(page.locator('[data-planer-raeume]')).toContainText('Schlafzimmer');
    await expect(page.locator('[data-planer-meldung]')).toContainText('Vorschlag übernommen');
    await expect(vorschau).toHaveCount(0);
    await expect(ki(page)).toHaveAttribute('data-planer-ki-phase', 'bereit');
    await expect(editor).toBeFocused();
    await page.keyboard.press('Control+z');
    await expect(editor.locator('line.wand')).toHaveCount(0);
    await page.keyboard.press('Control+y');
    await expect(editor.locator('line.wand')).toHaveCount(7);
    await expect(page.locator('.planer')).not.toContainText(/kamera/i);
    await b.pruefen();
  });

  test('Flag an, Server ohne Modus B: 404 führt ohne Fehlerdialog zurück zum Nachzeichnen', async ({ page, baseURL }) => {
    test.slow();
    const b = await beobachten(page, baseURL!);
    await mitKiFlag(page);
    await oeffnen(page);
    await hochladen(page);
    await kalibrieren(page);
    await page.locator('[data-planer-ki-start]').click();
    await page.locator('[data-planer-ki-einwilligung]').check();
    const antwort = page.waitForResponse((r) => r.url().endsWith('/api/floorplan/analyze'));
    await page.locator('[data-planer-ki-senden]').click();
    expect((await antwort).status()).toBe(404);
    await expect(ki(page)).toHaveCount(0);
    await expect(page.locator('[data-planer-meldung]')).toContainText('Die automatische Erkennung ist derzeit nicht verfügbar. Bitte zeichnen Sie die Wände selbst nach.');
    await expect(page.locator('.planer [role="alert"]')).toHaveCount(0);
    await expect(page.locator('[data-planer-editor]')).toBeFocused();
    await b.pruefen();
  });

  test('Fehlerfälle: 429 und 504 verständlich, Einwilligung bleibt, erneuter Versuch klappt; Verwerfen', async ({ page, baseURL }) => {
    test.slow();
    const b = await beobachten(page, baseURL!);
    await mitKiFlag(page);
    const anfragen = await mockeAnalyse(page, [
      { status: 429, body: { ok: false, nachricht: 'x' } },
      { status: 504, body: { ok: false, nachricht: 'x' } },
      { status: 200, body: { ok: true, vorschlag: VORSCHLAG } },
    ]);
    await oeffnen(page);
    await hochladen(page);
    await kalibrieren(page);
    await page.locator('[data-planer-ki-start]').click();
    await page.locator('[data-planer-ki-einwilligung]').check();
    const fehler = page.locator('[data-planer-ki-fehler]');

    await page.locator('[data-planer-ki-senden]').click();
    await expect(fehler).toHaveText('Die automatische Erkennung ist gerade nicht möglich. Bitte versuchen Sie es später erneut oder zeichnen Sie die Wände selbst nach.', { timeout: 30_000 });
    await expect(fehler).toHaveAttribute('role', 'alert');
    await expect(fehler).toBeFocused();
    await expect(page.locator('[data-planer-ki-einwilligung]')).toBeChecked();

    await page.locator('[data-planer-ki-senden]').click();
    await expect(fehler).toHaveText('Die automatische Erkennung hat zu lange gedauert. Bitte versuchen Sie es später erneut oder zeichnen Sie die Wände selbst nach.', { timeout: 30_000 });

    await page.locator('[data-planer-ki-senden]').click();
    await expect(ki(page)).toHaveAttribute('data-planer-ki-phase', 'vorschlag', { timeout: 30_000 });
    await expect(fehler).toHaveCount(0);
    expect(anfragen).toHaveLength(3);
    // every attempt with fresh single-use tokens
    const werte = (r: Request, feld: string) => new RegExp(`name="${feld}"\\r\\n\\r\\n([^\\r\\n]+)`).exec(r.postDataBuffer()!.toString('latin1'))?.[1];
    expect(new Set(anfragen.map((r) => werte(r, 'csrf'))).size).toBe(3);
    expect(new Set(anfragen.map((r) => werte(r, 'altcha'))).size).toBe(3);

    await page.locator('[data-planer-ki-verwerfen]').click();
    await expect(page.locator('[data-planer-ki-vorschau]')).toHaveCount(0);
    await expect(page.locator('[data-planer-editor] line.wand')).toHaveCount(0);
    await expect(page.locator('[data-planer-ki-start]')).toBeFocused();
    await b.pruefen();
  });

  // Nachtrag Phase 10: the widget starts the proof by itself once the focus enters the form (auto: 'onfocus');
  // a second verify() during that run aborts it (error state, popover in <body>). Sending awaits the running
  // proof through the shared helper (components/forms/altcha-nachweis.ts) and never restarts it, not even after
  // its 30 s wait: then a notice asks to send again. The first challenge request is held so the proof is
  // still running; the page clock jumps over the 30 s (time runs normally otherwise).
  test('Spam-Schutz: laufender Nachweis wird abgewartet, nach 30 s Hinweis statt Neustart, Abbrechen sofort', async ({ page, baseURL }) => {
    test.slow();
    const b = await beobachten(page, baseURL!);
    const meldungen = altchaMeldungen(page);
    await mitKiFlag(page);
    const anfragen = await mockeAnalyse(page, [{ status: 200, body: { ok: true, vorschlag: VORSCHLAG } }]);
    const halten = await challengeHalten(page);
    await page.clock.install();
    await oeffnen(page);
    await hochladen(page);
    await kalibrieren(page);
    await page.locator('[data-planer-ki-start]').click();
    const zustand = page.locator('[data-planer-ki-phase] altcha-widget [data-state]');
    await expect(zustand).toHaveCount(1);
    // focus moves inside the form: the widget starts its own run (challenge held)
    await ki(page).locator('a[href="/datenschutz/"]').focus();
    await page.locator('[data-planer-ki-einwilligung]').check();
    await expect(zustand).toHaveAttribute('data-state', 'verifying');
    expect(halten.abrufe()).toBe(1);

    // send while the proof is running, then abort: no waiting for the proof
    await page.locator('[data-planer-ki-senden]').click();
    await expect(ki(page)).toHaveAttribute('data-planer-ki-phase', 'senden');
    await expect(page.locator('[data-planer-ki-status]')).toHaveText('Spam-Schutz wird geprüft …');
    await page.locator('[data-planer-ki-abbrechen]').click();
    await expect(ki(page)).toHaveAttribute('data-planer-ki-phase', 'einwilligung', { timeout: 2_000 });
    await expect(page.locator('[data-planer-ki-status]')).toHaveText('Die Erkennung wurde abgebrochen.');

    // send again, the wait runs out (30 s): notice, the running proof is left alone (no second challenge)
    await page.locator('[data-planer-ki-senden]').click();
    await expect(ki(page)).toHaveAttribute('data-planer-ki-phase', 'senden');
    await page.waitForTimeout(300); // a verify() would fetch its own challenge right away
    await page.clock.fastForward(31_000);
    const fehler = page.locator('[data-planer-ki-fehler]');
    await expect(fehler).toHaveText('Der Spam-Schutz ist noch nicht fertig. Bitte senden Sie das Bild in einigen Sekunden erneut.');
    await expect(fehler).toBeFocused();
    await expect(ki(page)).toHaveAttribute('data-planer-ki-phase', 'einwilligung');
    await expect(page.locator('[data-planer-ki-einwilligung]')).toBeChecked();
    await page.waitForTimeout(300);
    expect(halten.abrufe()).toBe(1);
    await expect(zustand).toHaveAttribute('data-state', 'verifying');
    expect(anfragen).toHaveLength(0);

    // the same run finishes; the next attempt takes its proof
    halten.freigeben();
    await expect(zustand).toHaveAttribute('data-state', 'verified', { timeout: 30_000 });
    await page.locator('[data-planer-ki-senden]').click();
    await expect(ki(page)).toHaveAttribute('data-planer-ki-phase', 'vorschlag', { timeout: 30_000 });
    expect(anfragen).toHaveLength(1);
    expect(anfragen[0]!.postDataBuffer()!.toString('latin1')).toMatch(/name="altcha"\r\n\r\n[^\r\n]{20,}\r\n/);
    expect(halten.abrufe()).toBe(1);
    expect(meldungen).toEqual([]);
    await expect(page.locator('.altcha-error')).toHaveCount(0);
    await b.pruefen();
  });

  test('Ohne Kalibrierung: erst Maßstab festlegen, danach geht es mit der Einwilligung weiter', async ({ page, baseURL }) => {
    const b = await beobachten(page, baseURL!);
    await mitKiFlag(page);
    const anfragen = await mockeAnalyse(page, [{ status: 200, body: { ok: true, vorschlag: VORSCHLAG } }]);
    await oeffnen(page);
    await hochladen(page);
    // skip the calibration first
    await page.getByRole('button', { name: 'Überspringen und ohne Maßstab zeichnen' }).click();
    await expect(ki(page)).toContainText('Dafür legen Sie zuerst den Maßstab fest.');
    await page.locator('[data-planer-ki-start]').click();
    await expect(page.locator('[data-werkzeug="massstab"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-planer-meldung]')).toContainText('Legen Sie zuerst den Maßstab fest');
    await expect(page.locator('[data-planer-editor]')).toBeFocused();
    await expect(ki(page)).toHaveAttribute('data-planer-ki-phase', 'bereit');
    await kalibrieren(page);
    await expect(ki(page)).toHaveAttribute('data-planer-ki-phase', 'einwilligung');
    await expect(page.locator('[data-planer-ki-einwilligung]')).toBeFocused();
    await expect(page.locator('[data-planer-ki-einwilligung]')).not.toBeChecked();
    expect(anfragen).toHaveLength(0);
    await b.pruefen();
  });
});
