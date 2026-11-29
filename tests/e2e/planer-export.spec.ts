// planner-export (Phase 6): draft only on click (save, reopen, delete), project file export/import,
// submit dialog up to "Was wird übertragen?" and sending (request body checked via page.route, plus one run
// against the real POST /api/planner/submit), field errors from the answer, internal viewer
// /planer/ansehen/ with JSON and GLB. Zero foreign requests, no CSP violations.
// Screenshots for the report: E2E_SCREENSHOTS=1 writes docs/agent-reports/screenshots/6-planner-export-*.png.
import { readFileSync, writeFileSync } from 'node:fs';
import { expect, test, type Page, type Request } from '@playwright/test';

const SCREENSHOTS = process.env.E2E_SCREENSHOTS === '1';
const ENTWURF = 'raumstrom-raumplaner-entwurf';

async function beobachten(page: Page, baseURL: string) {
  const fremd: string[] = [];
  const csp: string[] = [];
  const fehler: string[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (['http:', 'https:'].includes(u.protocol) && u.origin !== new URL(baseURL).origin) fremd.push(r.url());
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
  return async () => {
    expect(fremd, 'Fremd-Requests').toEqual([]);
    expect(csp, 'CSP-Meldungen').toEqual([]);
    expect(await page.evaluate(() => (window as unknown as { __csp?: string[] }).__csp ?? [])).toEqual([]);
    expect(fehler, 'Skriptfehler').toEqual([]);
  };
}

async function mitVorlage(page: Page, vorlage = '2-zimmer') {
  await page.goto('/raumplaner/');
  await expect(page.locator('[data-planer-host]')).toHaveAttribute('data-planer-zustand', 'bereit');
  await page.click(`[data-vorlage="${vorlage}"]`);
  const tour = page.locator('.planer-tour button');
  if (await tour.isVisible()) await tour.click();
}

async function bild(page: Page, name: string) {
  if (!SCREENSHOTS) return;
  await page.screenshot({ path: `docs/agent-reports/screenshots/6-planner-export-${name}-${page.viewportSize()!.width}.png` });
}

interface Teil {
  name: string;
  dateiname: string | null;
  typ: string | null;
  daten: Buffer;
}

/** Minimal multipart/form-data parser for the captured request. */
function teile(req: Request): Teil[] {
  const typ = req.headers()['content-type'] ?? '';
  const grenze = /boundary=(.+)$/.exec(typ)?.[1];
  const body = req.postDataBuffer();
  if (!grenze || !body) return [];
  const trenner = Buffer.from(`--${grenze}`);
  const aus: Teil[] = [];
  let pos = body.indexOf(trenner);
  while (pos >= 0) {
    const start = pos + trenner.length;
    if (body.subarray(start, start + 2).toString() === '--') break;
    const naechster = body.indexOf(trenner, start);
    const stueck = body.subarray(start + 2, naechster - 2);
    const kopfEnde = stueck.indexOf('\r\n\r\n');
    const kopf = stueck.subarray(0, kopfEnde).toString();
    aus.push({
      name: /name="([^"]*)"/.exec(kopf)?.[1] ?? '',
      dateiname: /filename="([^"]*)"/.exec(kopf)?.[1] ?? null,
      typ: /Content-Type: (.+)/i.exec(kopf)?.[1]?.trim() ?? null,
      daten: stueck.subarray(kopfEnde + 4),
    });
    pos = naechster;
  }
  return aus;
}

async function fuelleFormular(page: Page) {
  const d = page.locator('dialog.anfrage-dialog');
  await d.getByLabel('Name').first().fill('Erika Muster');
  await d.getByLabel('E-Mail').fill('erika@example.org');
  await d.getByLabel('PLZ und Ort des Objekts').fill('12345 Musterstadt');
  await d.getByLabel('Objektart').selectOption('wohnung');
  await d.getByLabel('Nachricht').fill('Bitte das Bad zuerst.');
  await d.locator('#planer-anfrage-kenntnisnahme').check();
}

test.describe('Raumplaner: Export und Absenden', () => {
  test('Entwurf nur auf Klick speichern, wieder öffnen und löschen', async ({ page, baseURL }) => {
    const pruefen = await beobachten(page, baseURL!);
    await mitVorlage(page);
    // nothing is stored automatically
    expect(await page.evaluate((k) => localStorage.getItem(k), ENTWURF)).toBeNull();
    await expect(page.locator('[data-planer-entwurf="loeschen"]')).toBeDisabled();
    await page.click('[data-planer-entwurf="speichern"]');
    await expect(page.locator('[data-planer-entwurf-info]')).toBeVisible();
    const gespeichert = await page.evaluate((k) => localStorage.getItem(k), ENTWURF);
    expect(JSON.parse(gespeichert!).projekt.version).toBe(2);
    await bild(page, 'projektleiste');

    await page.reload();
    await expect(page.locator('[data-planer-host]')).toHaveAttribute('data-planer-zustand', 'bereit');
    await page.click('[data-planer-entwurf="oeffnen"]');
    await expect(page.locator('svg polygon.raum')).toHaveCount(5);
    const tour = page.locator('.planer-tour button');
    if (await tour.isVisible()) await tour.click();

    page.once('dialog', (d) => void d.accept());
    await page.click('[data-planer-entwurf="loeschen"]');
    await expect(page.locator('[data-planer-entwurf-info]')).toHaveCount(0);
    expect(await page.evaluate((k) => localStorage.getItem(k), ENTWURF)).toBeNull();
    await pruefen();
  });

  test('Projektdatei exportieren und auf dem Startbildschirm wieder öffnen', async ({ page, baseURL }, info) => {
    const pruefen = await beobachten(page, baseURL!);
    await mitVorlage(page, '3-zimmer');
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-planer-export]')]);
    expect(download.suggestedFilename()).toMatch(/^raumplan-.+-\d{4}-\d{2}-\d{2}\.json$/);
    const pfad = info.outputPath('projekt.json');
    await download.saveAs(pfad);
    const json = JSON.parse(readFileSync(pfad, 'utf8'));
    expect(json.version).toBe(2);
    expect(json.raeume.length).toBeGreaterThan(2);

    await page.goto('/raumplaner/');
    await expect(page.locator('[data-planer-host]')).toHaveAttribute('data-planer-zustand', 'bereit');
    await page.waitForSelector('[data-planer-start-import]', { state: 'attached' });
    await page.locator('[data-planer-start-import]').setInputFiles({ name: 'projekt.json', mimeType: 'application/json', buffer: readFileSync(pfad) });
    await expect(page.locator('svg polygon.raum')).toHaveCount(json.raeume.length);
    await expect(page.locator('[data-planer-meldung]')).toContainText('geöffnet');
    await pruefen();
  });

  test('Absenden: Zusammenfassung „Was wird übertragen?", Upload, Antwort; Viewer zeigt JSON und GLB', async ({ page, baseURL }) => {
    test.setTimeout(180_000);
    const pruefen = await beobachten(page, baseURL!);
    let anfrage: Request | null = null;
    await page.route('**/api/planner/submit', async (route) => {
      anfrage = route.request();
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
    });
    // designed project (materials per room, wall tiles in the bath), opened like a customer's project file
    await mitVorlage(page);
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-planer-export]')]);
    const projekt = JSON.parse(readFileSync(await download.path(), 'utf8'));
    for (const r of projekt.raeume) {
      r.gestaltung.wand = { material: 'putz.kalk', farbe: '#ede7dc' };
      r.gestaltung.boden = r.name === 'Bad' ? { material: 'fliese.beton', format: '60x60', muster: 'kreuzfuge', farbe: '#a8a59f' } : { material: 'boden.parkett' };
      if (r.name === 'Bad') r.gestaltung.fliesen = { material: 'fliese.glaenzend', format: '30x60', muster: 'halbverband', farbe: '#f2f0eb', fliesenhoehe: 'halbhoch' };
    }
    await page.goto('/raumplaner/');
    await page.waitForSelector('[data-planer-start-import]', { state: 'attached' });
    await page.locator('[data-planer-start-import]').setInputFiles({ name: 'projekt.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(projekt)) });
    await expect(page.locator('[data-planer-senden]')).toBeEnabled();
    const tour = page.locator('.planer-tour button');
    if (await tour.isVisible()) await tour.click();
    await page.click('[data-planer-senden]');
    const d = page.locator('dialog.anfrage-dialog');
    await expect(d).toBeVisible();
    await bild(page, 'formular');

    // client-side checks first
    await d.locator('[data-anfrage-weiter]').click();
    await expect(d.locator('[data-anfrage-fehler]')).toContainText('Bitte prüfen Sie 5 Angaben');
    await expect(d.locator('#planer-anfrage-name')).toHaveAttribute('aria-invalid', 'true');

    await fuelleFormular(page);
    await d.locator('[data-anfrage-weiter]').click();
    await expect(d.locator('[data-anfrage-uebersicht]')).toBeVisible({ timeout: 120_000 });
    const zeilen = d.locator('[data-anfrage-dateien] li');
    await expect(zeilen).toHaveCount(7);
    await expect(zeilen.nth(0)).toContainText('raumplan.glb');
    await expect(zeilen.nth(2)).toContainText('raumplan-zusammenfassung.pdf');
    await expect(zeilen.nth(3)).toContainText('Iso-Ansicht');
    await expect(d.locator('[data-anfrage-summe]')).toContainText('höchstens 24 MB');
    // nothing sent yet
    expect(anfrage).toBeNull();
    await bild(page, 'zusammenfassung');

    await d.locator('[data-anfrage-absenden]').click();
    await expect(d.locator('[data-anfrage-fertig]')).toBeVisible({ timeout: 60_000 });
    await bild(page, 'gesendet');

    const req = anfrage as Request | null;
    expect(req).not.toBeNull();
    expect(req!.headers()['accept']).toBe('application/json');
    const t = teile(req!);
    expect(t.map((x) => x.name)).toEqual([
      'name', 'email', 'telefon', 'ort', 'objektart', 'zeitraum', 'nachricht', 'kenntnisnahme', 'altcha', 'csrf', 'website',
      'modell', 'projekt', 'zusammenfassung', 'renders', 'renders', 'renders', 'renders',
    ]);
    const feld = (n: string) => t.find((x) => x.name === n)!;
    expect(feld('kenntnisnahme').daten.toString()).toBe('ja');
    expect(feld('altcha').daten.length).toBeGreaterThan(20);
    expect(feld('csrf').daten.length).toBeGreaterThan(10);
    expect(feld('website').daten.toString()).toBe('');
    const glb = feld('modell').daten;
    expect(glb.subarray(0, 4).toString()).toBe('glTF');
    expect(glb.readUInt32LE(8)).toBe(glb.length);
    const gltf = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString());
    expect(gltf.extensionsRequired).toContain('EXT_meshopt_compression');
    const pdf = feld('zusammenfassung').daten;
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdf.subarray(-1024).toString('latin1')).toContain('%%EOF');
    expect(JSON.parse(feld('projekt').daten.toString()).version).toBe(2);
    const renders = t.filter((x) => x.name === 'renders');
    expect(renders.map((r) => r.dateiname)).toEqual(['iso.webp', 'draufsicht.webp', 'perspektive-1.webp', 'perspektive-2.webp']);
    for (const r of renders) {
      expect(r.daten.subarray(0, 4).toString()).toBe('RIFF');
      expect(r.daten.subarray(8, 12).toString()).toBe('WEBP');
      expect(r.daten.length).toBeLessThan(2 * 1024 * 1024);
    }
    if (SCREENSHOTS && test.info().project.name === 'chromium') renders.forEach((r, i) => writeFileSync(`docs/agent-reports/screenshots/6-planner-export-render-${i + 1}-${r.dateiname!.replace('.webp', '')}.webp`, r.daten));
    await pruefen();

    // internal viewer: the GLB and the project JSON of this request, opened locally
    const pruefenViewer = await beobachten(page, baseURL!);
    const uploads: string[] = [];
    page.on('request', (r) => {
      if (r.method() !== 'GET') uploads.push(`${r.method()} ${r.url()}`);
    });
    await page.goto('/planer/ansehen/');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    await page.setInputFiles('[data-viewer-datei]', { name: 'raumplan.glb', mimeType: 'model/gltf-binary', buffer: glb });
    await expect(page.locator('[data-viewer]')).toHaveAttribute('data-viewer-zustand', 'bereit');
    await expect(page.locator('[data-viewer]')).toHaveAttribute('data-viewer-art', 'glb');
    await expect(page.locator('[data-viewer-info]')).toContainText('putz.kalk');
    await expect(page.locator('[data-viewer-info]')).toContainText('fliese.glaenzend');
    await bild(page, 'viewer-glb');
    await page.setInputFiles('[data-viewer-datei]', { name: 'raumplan-projekt.json', mimeType: 'application/json', buffer: feld('projekt').daten });
    await expect(page.locator('[data-viewer]')).toHaveAttribute('data-viewer-art', 'json');
    await expect(page.locator('[data-viewer-info]')).toContainText('Wohnzimmer');
    await bild(page, 'viewer-json');
    expect(uploads, 'Viewer lädt nichts hoch').toEqual([]);
    await pruefenViewer();
  });

  test('Feldfehler aus der Server-Antwort erscheinen am Feld', async ({ page, baseURL }) => {
    test.setTimeout(180_000);
    const pruefen = await beobachten(page, baseURL!);
    await page.route('**/api/planner/submit', (route) =>
      route.fulfill({ status: 422, contentType: 'application/json', body: JSON.stringify({ ok: false, fehler: { email: 'Diese E-Mail-Adresse ist nicht erreichbar.' } }) }),
    );
    await mitVorlage(page, '1-zimmer');
    await page.click('[data-planer-senden]');
    await fuelleFormular(page);
    const d = page.locator('dialog.anfrage-dialog');
    await d.locator('[data-anfrage-weiter]').click();
    await expect(d.locator('[data-anfrage-absenden]')).toBeVisible({ timeout: 120_000 });
    await d.locator('[data-anfrage-absenden]').click();
    await expect(d.locator('#planer-anfrage-email-fehler')).toHaveText('Diese E-Mail-Adresse ist nicht erreichbar.');
    await expect(d.locator('#planer-anfrage-email')).toHaveAttribute('aria-invalid', 'true');
    await expect(d.locator('[data-anfrage-fehler]')).toContainText('Bitte prüfen Sie die markierten Angaben.');
    await bild(page, 'feldfehler');
    await pruefen();
  });

  test('Absenden gegen die echte Route: Server nimmt alle erzeugten Dateien an', async ({ page, baseURL }) => {
    test.setTimeout(180_000);
    const pruefen = await beobachten(page, baseURL!);
    await mitVorlage(page, '1-zimmer');
    await page.click('[data-planer-senden]');
    await fuelleFormular(page);
    const d = page.locator('dialog.anfrage-dialog');
    await d.locator('[data-anfrage-weiter]').click();
    await expect(d.locator('[data-anfrage-absenden]')).toBeVisible({ timeout: 120_000 });
    const [antwort] = await Promise.all([page.waitForResponse((r) => r.url().endsWith('/api/planner/submit'), { timeout: 120_000 }), d.locator('[data-anfrage-absenden]').click()]);
    const json = (await antwort.json()) as { ok: boolean; fehler?: Record<string, string>; nachricht?: string };
    // 200: mailed (Mailpit with SMTP running). 502: every check passed, only the SMTP delivery failed
    // (E2E_MAILPIT=extern with an HTTP-only stub). Never a field error or 4xx for the generated files.
    expect(json.fehler, JSON.stringify(json)).toBeUndefined();
    expect([200, 502], JSON.stringify(json)).toContain(antwort.status());
    if (antwort.status() === 200) await expect(d.locator('[data-anfrage-fertig]')).toBeVisible();
    else await expect(d.locator('[data-anfrage-fehler]')).toContainText('konnte gerade nicht gesendet werden');
    await pruefen();
  });
});
