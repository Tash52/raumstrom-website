// planner-export (Phase 6): draft only on click (save, reopen, delete), project file export/import,
// submit dialog up to "Was wird übertragen?" and sending (request body checked via page.route, plus one run
// against the real POST /api/planner/submit up to the mail in Mailpit), field errors from the answer,
// typing after an error report keeps the focus in the field, internal viewer /planer/ansehen/ with JSON
// and GLB (oversized/foreign files and GLB bombs rejected before loading, no horizontal overflow at
// 320–414 px), room labels clear of each other and of wall lengths at 390 px. Zero foreign requests,
// no CSP violations.
// The PDF summary is not uploaded (the server builds it); the browser offers it as a local download.
// Screenshots for the report: E2E_SCREENSHOTS=1 writes docs/agent-reports/screenshots/6-planner-export-*.png.
import { readFileSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext, type Page, type Request } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { MAILPIT_API, TEST_EMPFAENGER } from './mailpit/umgebung.ts';
import { minimalesGlb, minimalesProjekt } from '../fixtures/backend-api/planer-dateien.ts';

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

async function fuelleFormular(page: Page, opt: { email?: string; nachricht?: string } = {}) {
  const d = page.locator('dialog.anfrage-dialog');
  await d.getByLabel('Name').first().fill('Erika Muster');
  await d.getByLabel('E-Mail').fill(opt.email ?? 'erika@example.org');
  await d.getByLabel('PLZ und Ort des Objekts').fill('12345 Musterstadt');
  await d.getByLabel('Objektart').selectOption('wohnung');
  await d.getByLabel('Nachricht').fill(opt.nachricht ?? 'Bitte das Bad zuerst.');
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

  test('Startbildschirm: Überschriften ohne Sprung (h1 → h2 → h3), axe heading-order ohne Befund (P9)', async ({ page, baseURL }) => {
    const pruefen = await beobachten(page, baseURL!);
    await page.goto('/raumplaner/');
    await expect(page.locator('[data-planer-host]')).toHaveAttribute('data-planer-zustand', 'bereit');
    await expect(page.getByRole('heading', { level: 2, name: 'Weiterplanen' })).toBeVisible();
    const ebenen = await page.locator('main :is(h1, h2, h3, h4, h5, h6)').evaluateAll((hs) => hs.map((h) => Number(h.tagName[1])));
    expect(ebenen[0]).toBe(1);
    for (let i = 1; i < ebenen.length; i++) expect(ebenen[i]! - ebenen[i - 1]!, `Sprung bei Überschrift ${i}: ${ebenen.join(',')}`).toBeLessThanOrEqual(1);
    const axe = await new AxeBuilder({ page }).withRules(['heading-order']).analyze();
    expect(axe.violations).toEqual([]);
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
    await expect(d.locator('[data-anfrage-fehler]')).toBeFocused();
    // typing into a marked field: the first key clears its error, the focus must stay in the field (B1)
    await d.locator('#planer-anfrage-name').click();
    await page.keyboard.type('Erika Muster');
    await expect(d.locator('#planer-anfrage-name')).toHaveValue('Erika Muster');
    await expect(d.locator('#planer-anfrage-name')).toBeFocused();
    await expect(d.locator('#planer-anfrage-name')).not.toHaveAttribute('aria-invalid', 'true');
    await page.keyboard.press('Tab');
    await expect(d.locator('#planer-anfrage-email')).toBeFocused();
    await page.keyboard.type('erika@example.org');
    await expect(d.locator('#planer-anfrage-email')).toHaveValue('erika@example.org');
    await expect(d.locator('#planer-anfrage-email')).toBeFocused();

    await fuelleFormular(page);
    await d.locator('[data-anfrage-weiter]').click();
    await expect(d.locator('[data-anfrage-uebersicht]')).toBeVisible({ timeout: 120_000 });
    const zeilen = d.locator('[data-anfrage-dateien] li');
    await expect(zeilen).toHaveCount(6);
    await expect(zeilen.nth(0)).toContainText('raumplan.glb');
    await expect(zeilen.nth(1)).toContainText('raumplan-projekt.json');
    await expect(zeilen.nth(2)).toContainText('Iso-Ansicht');
    await expect(d.locator('[data-anfrage-dateien]')).not.toContainText('.pdf');
    await expect(d.locator('[data-anfrage-pdf-hinweis]')).toContainText('RAUMSTROM erstellt sie');
    const [pdfDownload] = await Promise.all([page.waitForEvent('download'), d.locator('[data-anfrage-pdf]').click()]);
    expect(pdfDownload.suggestedFilename()).toBe('raumplan-zusammenfassung.pdf');
    expect(readFileSync(await pdfDownload.path()).subarray(0, 5).toString()).toBe('%PDF-');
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
      'modell', 'projekt', 'renders', 'renders', 'renders', 'renders',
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
    // checked before loading: oversized and foreign files are rejected with a message
    await page.setInputFiles('[data-viewer-datei]', { name: 'gross.glb', mimeType: 'model/gltf-binary', buffer: Buffer.concat([glb.subarray(0, 12), Buffer.alloc(9 * 1024 * 1024)]) });
    await expect(page.locator('[data-viewer]')).toHaveAttribute('data-viewer-zustand', 'fehler');
    await expect(page.locator('[data-viewer-status]')).toContainText('zu groß');
    // GLB bomb: huge accessor.count (three would allocate gigabytes), container otherwise valid
    const jl = glb.readUInt32LE(12);
    const bj = JSON.parse(glb.subarray(20, 20 + jl).toString());
    bj.accessors[0].count = 2 ** 28;
    let neuJson = Buffer.from(JSON.stringify(bj));
    neuJson = Buffer.concat([neuJson, Buffer.alloc((4 - (neuJson.length % 4)) % 4, 0x20)]);
    const kopf = Buffer.alloc(20);
    kopf.write('glTF', 0, 'latin1');
    kopf.writeUInt32LE(2, 4);
    kopf.writeUInt32LE(glb.length - jl + neuJson.length, 8);
    kopf.writeUInt32LE(neuJson.length, 12);
    kopf.writeUInt32LE(0x4e4f534a, 16);
    const bombe = Buffer.concat([kopf, neuJson, glb.subarray(20 + jl)]);
    await page.setInputFiles('[data-viewer-datei]', { name: 'bombe.glb', mimeType: 'model/gltf-binary', buffer: bombe });
    await expect(page.locator('[data-viewer-status]')).toHaveText(/entspricht nicht dem Raumplaner-Export|überschreitet die Grenzen/);
    await expect(page.locator('[data-viewer]')).toHaveAttribute('data-viewer-zustand', 'fehler');
    expect(uploads, 'Viewer lädt nichts hoch').toEqual([]);
    await pruefenViewer();
  });

  test('Raumlabels überdecken sich bei 390 px nicht (2D und Ansicht)', async ({ page, baseURL }) => {
    test.setTimeout(90_000);
    const pruefen = await beobachten(page, baseURL!);
    await page.setViewportSize({ width: 390, height: 844 });
    await mitVorlage(page);
    const ueberlappungen = async (selektor: string) =>
      page.locator(selektor).evaluateAll((els) => {
        const r = els.filter((e) => getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none').map((e) => e.getBoundingClientRect());
        let n = 0;
        for (let i = 0; i < r.length; i++)
          for (let j = i + 1; j < r.length; j++) if (r[i]!.left < r[j]!.right && r[i]!.right > r[j]!.left && r[i]!.top < r[j]!.bottom && r[i]!.bottom > r[j]!.top) n++;
        return { n, sichtbar: r.length };
      });
    const zweiD = await ueberlappungen('svg .raum-text');
    expect(zweiD.n, '2D-Raumlabels').toBe(0);
    expect(zweiD.sichtbar).toBeGreaterThan(0);
    // H1: wall lengths keep clear of room labels (and of each other)
    const mitMassen = await ueberlappungen('svg .raum-text, svg text.mass');
    expect(mitMassen.n, '2D-Raumlabels und Wandlängen').toBe(0);
    expect(mitMassen.sichtbar - zweiD.sichtbar, 'Wandlängen sichtbar').toBeGreaterThan(0);
    await page.click('[data-gestalt-modus="ansicht"]');
    await expect(page.locator('[data-planer-3d]')).toHaveAttribute('data-planer-3d', 'bereit', { timeout: 30_000 });
    await page.locator('[data-gestalt-masse]').check();
    await expect(page.locator('.planer-mass-raum').first()).toBeAttached();
    await page.locator('[data-planer-3d]').scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    const dreiD = await ueberlappungen('.planer-mass-label');
    expect(dreiD.n, 'Ansicht-Labels').toBe(0);
    expect(dreiD.sichtbar).toBeGreaterThan(0);
    await bild(page, 'labels');
    await pruefen();
  });

  test('Viewer lehnt eine GLB mit 6000 Accessoren auf einer bufferView ab, ohne zu hängen (P6-L-3)', async ({ page, baseURL }) => {
    const pruefen = await beobachten(page, baseURL!);
    // auditor pattern: 7.6 MiB, every accessor spans the whole 6.8 MiB view, each with its own mesh and node
    const N = 6000;
    const count = Math.floor((6.8 * 1024 * 1024) / 12);
    const json = {
      asset: { version: '2.0' },
      buffers: [{ byteLength: count * 12 }],
      bufferViews: [{ buffer: 0, byteLength: count * 12 }],
      accessors: Array.from({ length: N }, () => ({ bufferView: 0, componentType: 5126, count, type: 'VEC3' })),
      meshes: Array.from({ length: N }, (_, i) => ({ primitives: [{ attributes: { POSITION: i } }] })),
      nodes: Array.from({ length: N }, (_, i) => ({ mesh: i })),
      scenes: [{ nodes: Array.from({ length: N }, (_, i) => i) }],
      scene: 0,
    };
    let j = Buffer.from(JSON.stringify(json));
    j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 0x20)]);
    const kopf = Buffer.alloc(20);
    kopf.write('glTF', 0, 'latin1');
    kopf.writeUInt32LE(2, 4);
    kopf.writeUInt32LE(20 + j.length + 8 + count * 12, 8);
    kopf.writeUInt32LE(j.length, 12);
    kopf.writeUInt32LE(0x4e4f534a, 16);
    const bin = Buffer.alloc(8);
    bin.writeUInt32LE(count * 12, 0);
    bin.writeUInt32LE(0x004e4942, 4);
    const bombe = Buffer.concat([kopf, j, bin, Buffer.alloc(count * 12)]);
    await page.goto('/planer/ansehen/');
    await expect(page.locator('[data-viewer]')).toBeAttached();
    const start = Date.now();
    await page.setInputFiles('[data-viewer-datei]', { name: 'bombe-accessoren.glb', mimeType: 'model/gltf-binary', buffer: bombe });
    await expect(page.locator('[data-viewer]')).toHaveAttribute('data-viewer-zustand', 'fehler', { timeout: 10_000 });
    await expect(page.locator('[data-viewer-status]')).toHaveText(/entspricht nicht dem Raumplaner-Export|überschreitet die Grenzen/);
    // the tab still answers right away
    const t = Date.now();
    expect(await page.evaluate(() => 1 + 1)).toBe(2);
    expect(Date.now() - t, 'Tab reagiert').toBeLessThan(1000);
    expect(Date.now() - start, 'Ablehnung ohne Hängen').toBeLessThan(10_000);
    await pruefen();
  });

  test('Viewer ohne horizontalen Überlauf bei 320–414 px, leer und mit geladener Datei (WCAG 1.4.10, P10)', async ({ browser, baseURL }, info) => {
    // Fixed viewports without a device profile: with isMobile the layout viewport grows with the content and
    // hides the overflow (side finding in docs/agent-reports/10-design-system.md). Explicit options, because
    // browser.newContext() inherits the project's device settings. One project is enough.
    test.skip(info.project.name !== 'chromium', 'feste Viewports ohne Geräteprofil, ein Projekt genügt');
    test.setTimeout(90_000);
    const projekt = minimalesProjekt();
    // long words without a break opportunity in the info list and the status line
    projekt.name = 'Dachgeschosswohnungsrenovierungsplanungsentwurfsfassung';
    const json = Buffer.from(JSON.stringify(projekt));
    const dateiname = 'raumplan_dachgeschosswohnung_musterstrasse_entwurf_2026_12_03';
    for (const viewport of [{ width: 320, height: 640 }, { width: 375, height: 667 }, { width: 414, height: 736 }]) {
      const ctx = await browser.newContext({ viewport, isMobile: false, hasTouch: false, deviceScaleFactor: 1, baseURL });
      const page = await ctx.newPage();
      const pruefen = await beobachten(page, baseURL!);
      const ohneUeberlauf = async (zustand: string) => {
        const m = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth, screen: screen.width }));
        expect(m.scroll, `${zustand} bei ${viewport.width} px: scrollWidth ≤ clientWidth`).toBeLessThanOrEqual(m.client);
        expect(m.scroll, `${zustand} bei ${viewport.width} px: scrollWidth ≤ screen.width`).toBeLessThanOrEqual(m.screen);
        // the 3D stage follows the column instead of widening it
        const canvas = await page.locator('[data-viewer-buehne] canvas').boundingBox();
        expect(canvas!.x + canvas!.width, `${zustand} bei ${viewport.width} px: Canvas`).toBeLessThanOrEqual(m.client);
      };
      await page.goto('/planer/ansehen/');
      await expect(page.locator('[data-viewer]')).toHaveAttribute('data-viewer-zustand', 'leer');
      await ohneUeberlauf('leer');
      await page.setInputFiles('[data-viewer-datei]', { name: `${dateiname}.json`, mimeType: 'application/json', buffer: json });
      await expect(page.locator('[data-viewer]')).toHaveAttribute('data-viewer-art', 'json');
      await expect(page.locator('[data-viewer-info]')).toContainText(projekt.name);
      await ohneUeberlauf('Projekt-JSON');
      await page.setInputFiles('[data-viewer-datei]', { name: `${dateiname}.glb`, mimeType: 'model/gltf-binary', buffer: minimalesGlb() });
      await expect(page.locator('[data-viewer]')).toHaveAttribute('data-viewer-art', 'glb');
      await expect(page.locator('[data-viewer-status]')).toContainText(`${dateiname}.glb geöffnet`);
      await ohneUeberlauf('GLB');
      await pruefen();
      await ctx.close();
    }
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

  test('Weitergabe-Hinweis als eigener Absatz vor dem Pflicht-Häkchen, Häkchen nur Kenntnisnahme (P10)', async ({ page, baseURL }) => {
    const pruefen = await beobachten(page, baseURL!);
    await mitVorlage(page, '1-zimmer');
    await page.click('[data-planer-senden]');
    const d = page.locator('dialog.anfrage-dialog');
    const hinweis = d.locator('#planer-anfrage-weitergabe');
    await expect(hinweis).toBeVisible();
    await expect(hinweis).toHaveText(
      'Betrifft Ihre Planung Gewerke, die unsere Meister-Partnerbetriebe ausführen, geben wir Ihre Angaben, den Raumplan und Ihre Fotos schon zur Angebotskalkulation an den jeweiligen Partnerbetrieb weiter. Mehr dazu in der Datenschutzerklärung (öffnet in neuem Tab).',
    );
    const link = hinweis.getByRole('link', { name: 'Datenschutzerklärung (öffnet in neuem Tab)' });
    await expect(link).toHaveAttribute('href', '/datenschutz/#weitergabe-an-meister-partnerbetriebe');
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener');
    // own paragraph right before the checkbox, not inside its label; the checkbox points to it
    const haekchen = d.locator('#planer-anfrage-kenntnisnahme');
    expect(await hinweis.evaluate((p) => p.nextElementSibling?.contains(document.getElementById('planer-anfrage-kenntnisnahme')) ?? false)).toBe(true);
    expect(await hinweis.evaluate((p) => Boolean(p.closest('label')))).toBe(false);
    await expect(haekchen).toHaveAttribute('aria-describedby', /(^| )planer-anfrage-weitergabe( |$)/);
    await expect(haekchen).toHaveAccessibleDescription(/Betrifft Ihre Planung Gewerke/);
    const label = d.locator('label[for="planer-anfrage-kenntnisnahme"]');
    await expect(label).toHaveText('Ich habe die Datenschutzerklärung (öffnet in neuem Tab) zur Kenntnis genommen. (Pflichtfeld)');
    // the error stays referenced next to the notice
    await d.locator('[data-anfrage-weiter]').click();
    await expect(haekchen).toHaveAttribute('aria-describedby', 'planer-anfrage-weitergabe planer-anfrage-kenntnisnahme-fehler');
    await haekchen.check();
    await expect(haekchen).toHaveAttribute('aria-describedby', 'planer-anfrage-weitergabe');
    const { violations } = await new AxeBuilder({ page }).include('dialog.anfrage-dialog').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    await bild(page, 'weitergabe');
    await pruefen();
  });

  test('Absenden während der laufenden ALTCHA-Prüfung wartet sie ab, statt eine zweite zu starten (P10)', async ({ page, baseURL }) => {
    test.setTimeout(180_000);
    const pruefen = await beobachten(page, baseURL!);
    // the first challenge (the widget's own proof, started on focus) is held until after the click on
    // "Absenden"; a second verify() would fetch a second challenge and abort the running proof
    let challenges = 0;
    let freigeben = () => {};
    const frei = new Promise<void>((r) => (freigeben = r));
    await page.route('**/api/altcha', async (route) => {
      challenges++;
      if (challenges === 1) await frei;
      await route.continue();
    });
    let anfrage: Request | null = null;
    await page.route('**/api/planner/submit', async (route) => {
      anfrage = route.request();
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
    });
    await mitVorlage(page, '1-zimmer');
    await page.click('[data-planer-senden]');
    await fuelleFormular(page);
    const d = page.locator('dialog.anfrage-dialog');
    await expect(d.locator('altcha-widget')).toBeAttached();
    await d.locator('#planer-anfrage-nachricht').focus(); // focus inside the form starts the proof (auto: 'onfocus')
    await expect.poll(() => challenges).toBe(1);
    const zustand = d.locator('altcha-widget [data-state]').first();
    await expect(zustand).toHaveAttribute('data-state', 'verifying');

    await d.locator('[data-anfrage-weiter]').click();
    await expect(d.locator('[data-anfrage-absenden]')).toBeVisible({ timeout: 120_000 });
    // the notice is repeated right before "Absenden"
    await expect(d.locator('#planer-anfrage-weitergabe-senden')).toBeVisible();
    await expect(d.locator('#planer-anfrage-weitergabe-senden')).toContainText('den Raumplan und Ihre Fotos schon zur Angebotskalkulation');
    await d.locator('#planer-anfrage-weitergabe-senden').scrollIntoViewIfNeeded();
    await bild(page, 'weitergabe-senden');
    await expect(zustand).toHaveAttribute('data-state', 'verifying');
    await d.locator('[data-anfrage-absenden]').click();
    await expect(d.locator('[data-anfrage-upload]')).toContainText('Spam-Schutz wird geprüft');
    await page.waitForTimeout(500);
    expect(challenges, 'kein zweiter Nachweis während der laufenden Prüfung').toBe(1);
    await expect(zustand).toHaveAttribute('data-state', 'verifying');
    expect(anfrage).toBeNull();

    freigeben();
    await expect(d.locator('[data-anfrage-fertig]')).toBeVisible({ timeout: 60_000 });
    expect(challenges).toBe(1);
    const t = teile(anfrage as unknown as Request);
    expect(t.find((x) => x.name === 'altcha')!.daten.length).toBeGreaterThan(20);
    await pruefen();
  });

  test('Erneutes Absenden nach Fehlerantwort: Widget zurückgesetzt, genau ein neuer Nachweis, kein ALTCHA-Fehler (P10)', async ({ page, baseURL }) => {
    test.setTimeout(180_000);
    const pruefen = await beobachten(page, baseURL!);
    // without `debug` ALTCHA logs only failed runs ("… verification failed Error: Failed to find solution.")
    const altchaMeldungen: string[] = [];
    page.on('console', (m) => {
      if (m.text().includes('ALTCHA')) altchaMeldungen.push(m.text());
    });
    let challenges = 0;
    await page.route('**/api/altcha', async (route) => {
      challenges++;
      await route.continue();
    });
    // first attempt: server "unavailable" (answered in the browser); the payload counts as used
    const anfragen: Request[] = [];
    await page.route('**/api/planner/submit', async (route) => {
      anfragen.push(route.request());
      if (anfragen.length === 1) await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ ok: false, nachricht: 'Gerade nicht erreichbar.' }) });
      else await route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
    });
    await mitVorlage(page, '1-zimmer');
    await page.click('[data-planer-senden]');
    await fuelleFormular(page);
    const d = page.locator('dialog.anfrage-dialog');
    const zustand = d.locator('altcha-widget [data-state]').first();
    await d.locator('[data-anfrage-weiter]').click();
    await expect(d.locator('[data-anfrage-absenden]')).toBeVisible({ timeout: 120_000 });
    await expect(zustand).toHaveAttribute('data-state', 'verified', { timeout: 30_000 });
    expect(challenges).toBe(1);

    // double click: one send at a time
    await d.locator('[data-anfrage-absenden]').dblclick();
    await expect(d.locator('[data-anfrage-fehler]')).toContainText('Gerade nicht erreichbar.');
    expect(anfragen).toHaveLength(1);
    // the used payload is gone: the widget was reset and waits for the next attempt
    await expect(zustand).toHaveAttribute('data-state', 'unverified');
    expect(challenges).toBe(1);

    await d.locator('[data-anfrage-absenden]').click();
    await expect(d.locator('[data-anfrage-fertig]')).toBeVisible({ timeout: 60_000 });
    await page.waitForTimeout(1_500); // an aborted run would end with an error only now
    expect(anfragen).toHaveLength(2);
    expect(challenges, 'genau ein neuer Nachweis').toBe(2);
    const payload = (r: Request) => teile(r).find((x) => x.name === 'altcha')!.daten.toString();
    expect(payload(anfragen[1]!).length).toBeGreaterThan(20);
    expect(payload(anfragen[1]!)).not.toBe(payload(anfragen[0]!));
    expect.soft(altchaMeldungen).toEqual([]);
    await expect.soft(zustand).toHaveAttribute('data-state', 'verified', { timeout: 1_000 });
    await expect.soft(page.locator('.altcha-error')).toHaveCount(0, { timeout: 1_000 });
    await pruefen();
  });

  test('Absenden gegen die echte Route: 200, Mail an RAUMSTROM mit den im Browser erzeugten Dateien', async ({ page, baseURL, request }, info) => {
    test.setTimeout(180_000);
    const pruefen = await beobachten(page, baseURL!);
    const marker = randomUUID();
    const email = `e2e-${marker.slice(0, 8)}@example.org`;
    // own client address (TRUST_PROXY in E2E) so the in-memory limits of other tests do not interfere
    await page.setExtraHTTPHeaders({ 'x-forwarded-for': `10.77.${info.project.name === 'chromium' ? 1 : 2}.${(Date.now() >> 8) & 255}` });
    await mitVorlage(page, '1-zimmer');
    await page.click('[data-planer-senden]');
    await fuelleFormular(page, { email, nachricht: `Kennung ${marker}` });
    const d = page.locator('dialog.anfrage-dialog');
    await d.locator('[data-anfrage-weiter]').click();
    await expect(d.locator('[data-anfrage-absenden]')).toBeVisible({ timeout: 120_000 });
    const [antwort] = await Promise.all([page.waitForResponse((r) => r.url().endsWith('/api/planner/submit'), { timeout: 120_000 }), d.locator('[data-anfrage-absenden]').click()]);
    const json = (await antwort.json()) as { ok: boolean; fehler?: Record<string, string>; nachricht?: string };
    // E2E always runs with an SMTP server (Mailpit in CI, or E2E_MAILPIT=extern): only 200 counts
    expect(antwort.status(), JSON.stringify(json)).toBe(200);
    expect(json).toEqual({ ok: true });
    await expect(d.locator('[data-anfrage-fertig]')).toBeVisible();

    const [anfrage] = await mails(request, `to:"${TEST_EMPFAENGER}" ${marker}`);
    const namen = anfrage!.Attachments.map((a) => a.FileName);
    expect(namen.filter((n) => n.endsWith('.glb'))).toHaveLength(1);
    expect(namen.filter((n) => n.endsWith('.webp'))).toHaveLength(4);
    expect(namen.filter((n) => n.endsWith('.json'))).toHaveLength(1);
    // the PDF in the mail is the server's own (generated from the project JSON), not an upload
    expect(namen.filter((n) => n.endsWith('.pdf'))).toHaveLength(1);
    const [best] = await mails(request, `to:"${email}"`);
    expect(best!.Text).not.toContain(marker);
    await pruefen();
  });
});

interface MailpitNachricht {
  Text: string;
  Attachments: { FileName: string; ContentType: string }[];
}

async function mails(request: APIRequestContext, query: string): Promise<MailpitNachricht[]> {
  let liste: { ID: string }[] = [];
  await expect
    .poll(
      async () => {
        const r = await request.get(`${MAILPIT_API}/api/v1/search`, { params: { query } });
        liste = ((await r.json()) as { messages: { ID: string }[] }).messages ?? [];
        return liste.length;
      },
      { timeout: 20_000 },
    )
    .toBe(1);
  return Promise.all(liste.map(async (m) => (await (await request.get(`${MAILPIT_API}/api/v1/message/${m.ID}`)).json()) as MailpitNachricht));
}
