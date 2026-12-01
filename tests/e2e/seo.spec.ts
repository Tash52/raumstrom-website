// seo-specialist (phase 7): meta tags, JSON-LD, robots/llms/sitemap, OG images, cross links, drafts noindex.
// Runs against the staging build (npm run build:staging): robots.txt disallows everything there; the
// production variant is covered by tests/unit/seo-seiten.test.ts.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { DIST } from './lauf.ts';

const CLIENT = path.join(DIST, 'client');

function htmlDateien(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) {
    const p = path.join(dir, n);
    if (statSync(p).isDirectory()) {
      if (['_astro', 'pdfjs', 'textures', 'og', 'fonts'].includes(n)) continue;
      htmlDateien(p, out);
    } else if (n.endsWith('.html')) out.push(p);
  }
  return out;
}
const seitenPfad = (datei: string) => '/' + path.relative(CLIENT, datei).replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, '');
const seiten = () => htmlDateien(CLIENT).map((datei) => ({ datei, pfad: seitenPfad(datei), html: readFileSync(datei, 'utf8') }));
const meta = (html: string, name: string) => html.match(new RegExp(`<meta[^>]*(?:name|property)="${name}"[^>]*content="([^"]*)"`))?.[1];
const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const jsonLd = (html: string) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]!) as Record<string, any>);
const knoten = (html: string) => jsonLd(html).flatMap((d) => (d['@graph'] ? (d['@graph'] as Record<string, any>[]) : [d]));
const istNoindex = (html: string) => /<meta name="robots" content="noindex"/.test(html);

test('Jede Seite: Title ≤ 60, Description ≤ 155, eine H1, Canonical, OG/Twitter, kein Platzhalter im Head', () => {
  const alle = seiten();
  expect(alle.length).toBeGreaterThan(15);
  for (const { pfad, html } of alle) {
    const head = html.slice(0, html.indexOf('</head>'));
    const title = decode(head.match(/<title>([^<]*)<\/title>/)?.[1] ?? '');
    const beschreibung = decode(meta(head, 'description') ?? '');
    expect(title.length, `${pfad} title`).toBeGreaterThan(0);
    expect(title.length, `${pfad} title "${title}"`).toBeLessThanOrEqual(60);
    expect(beschreibung.length, `${pfad} description`).toBeGreaterThan(0);
    expect(beschreibung.length, `${pfad} description`).toBeLessThanOrEqual(155);
    expect((html.match(/<h1[\s>]/g) ?? []).length, `${pfad} H1`).toBe(1);
    expect(head, `${pfad} Platzhalter`).not.toContain('PLATZHALTER');
    const canonical = head.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
    if (pfad === '/404') {
      // The 404 page answers 404 itself: no canonical, no og:url, noindex.
      expect(canonical, '404 canonical').toBeUndefined();
      expect(meta(head, 'og:url'), '404 og:url').toBeUndefined();
      expect(istNoindex(html), '404 noindex').toBe(true);
    } else {
      expect(canonical, `${pfad} canonical`).toBeTruthy();
      expect(new URL(canonical!).pathname, `${pfad} canonical`).toBe(pfad);
      expect(canonical).toMatch(/^https:\/\/[^/]+\//);
      expect(meta(head, 'og:url'), `${pfad} og:url`).toBe(canonical);
    }
    expect(decode(meta(head, 'og:title') ?? ''), `${pfad} og:title`).toBe(title);
    expect(meta(head, 'og:image'), `${pfad} og:image`).toMatch(/^https:\/\/[^/]+\/og\/.+\.png$/);
    expect(meta(head, 'twitter:card'), pfad).toBe('summary_large_image');
    expect(meta(head, 'twitter:image'), pfad).toBe(meta(head, 'og:image'));
  }
});

test('JSON-LD: gültig, @context, keine Platzhalter, keine Bewertungen/Qualifikationen, nur erlaubte Typen', () => {
  const erlaubt = new Set(['HomeAndConstructionBusiness', 'WebSite', 'BreadcrumbList', 'Service', 'FAQPage', 'Article', 'WebPage']);
  const verboten = /aggregateRating|"review"|hasCredential|openingHours|Meister(?!-Partnerbetrieb)|Innung|Fachbetrieb/;
  let anzahl = 0;
  for (const { pfad, html } of seiten()) {
    const bloecke = jsonLd(html);
    anzahl += bloecke.length;
    for (const b of bloecke) {
      expect(b['@context'], pfad).toBe('https://schema.org');
      const text = JSON.stringify(b);
      expect(text, `${pfad} Platzhalter`).not.toContain('PLATZHALTER');
      expect(text, pfad).not.toMatch(verboten);
      for (const k of b['@graph'] ?? [b]) expect(erlaubt.has(k['@type']), `${pfad}: ${k['@type']}`).toBe(true);
      // absolute URLs on the own domain only
      for (const u of (text.match(/https?:\/\/[^"]+/g) ?? []).filter((x) => x !== 'https://schema.org')) expect(new URL(u).hostname, `${pfad} ${u}`).toBe(new URL(meta(html, 'og:url')!).hostname);
    }
  }
  expect(anzahl).toBeGreaterThan(10);
});

test('Start: Betrieb mit @id, Logo (erreichbar), WebSite; keine Platzhalter-Felder', async ({ request }) => {
  const html = readFileSync(path.join(CLIENT, 'index.html'), 'utf8');
  const k = knoten(html);
  const betrieb = k.find((n) => n['@type'] === 'HomeAndConstructionBusiness')!;
  expect(betrieb['@id']).toMatch(/\/#organisation$/);
  expect(betrieb.name).toBe('RAUMSTROM');
  expect(k.some((n) => n['@type'] === 'WebSite')).toBe(true);
  const res = await request.get(new URL(betrieb.logo.url).pathname);
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toContain('image/png');
  expect(Array.isArray(betrieb.areaServed)).toBe(true);
  // firma.yaml still holds placeholders: these properties must be absent, not empty
  for (const feld of ['address', 'telephone', 'email', 'legalName']) {
    const echt = !JSON.stringify(betrieb[feld] ?? '').includes('PLATZHALTER');
    expect(echt).toBe(true);
  }
});

test('Leistung: Service + FAQPage nur bei sichtbarer FAQ, Breadcrumb = sichtbare Brotkrumen', async ({ page }) => {
  for (const { pfad, html } of seiten().filter((s) => /^\/leistungen\/[^/]+\/$/.test(s.pfad))) {
    const k = knoten(html);
    const service = k.find((n) => n['@type'] === 'Service');
    expect(service, pfad).toBeTruthy();
    expect(service!.provider['@id'], pfad).toMatch(/#organisation$/);
    // visible FAQ entries; those still holding a placeholder are (deliberately) left out of the markup
    const eintraege = html.match(/<details class="faq-eintrag"[\s\S]*?<\/details>/g) ?? [];
    const sichtbareFaq = eintraege.filter((e) => !e.includes('PLATZHALTER')).length;
    const faq = k.find((n) => n['@type'] === 'FAQPage');
    if (sichtbareFaq === 0) expect(faq, pfad).toBeUndefined();
    else expect(faq!.mainEntity.length, pfad).toBe(sichtbareFaq);
  }
  await page.goto('/leistungen/wallbox/');
  const sichtbar = await page.locator('nav.brot li').allInnerTexts();
  const bc = knoten(await page.content()).find((n) => n['@type'] === 'BreadcrumbList')!;
  expect(bc.itemListElement.map((i: any) => i.name)).toEqual(sichtbar.map((t) => t.trim()));
});

test('Keine CSP-Meldung durch JSON-LD, keine Fremd-Requests', async ({ page, baseURL }) => {
  const meldungen: string[] = [];
  const fremd: string[] = [];
  page.on('console', (m) => /Content.Security.Policy/i.test(m.text()) && meldungen.push(m.text()));
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (!['data:', 'blob:'].includes(u.protocol) && u.origin !== new URL(baseURL!).origin) fremd.push(r.url());
  });
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => {
      (window as any).__csp = ((window as any).__csp ?? []).concat(`${e.violatedDirective}: ${e.blockedURI}`);
    });
  });
  const pfade = ['/', '/leistungen/wallbox/', '/leistungen/', ...seiten().filter((s) => /^\/(region|ratgeber)\/[^/]+\/$/.test(s.pfad)).slice(0, 3).map((s) => s.pfad)];
  for (const p of pfade) {
    await page.goto(p, { waitUntil: 'networkidle' });
    expect(await page.locator('script[type="application/ld+json"]').count(), p).toBeGreaterThan(0);
    expect(await page.evaluate(() => (window as any).__csp ?? []), p).toEqual([]);
  }
  expect(meldungen).toEqual([]);
  expect(fremd).toEqual([]);
});

test('robots.txt und llms.txt kommen aus site/firma', async ({ request }) => {
  const robots = await request.get('/robots.txt');
  expect(robots.status()).toBe(200);
  expect(robots.headers()['content-type']).toContain('text/plain');
  const r = await robots.text();
  expect(r).toContain('User-agent: *');
  expect(r).toContain('Disallow: /'); // staging build; production variant: unit test
  const llms = await request.get('/llms.txt');
  expect(llms.status()).toBe(200);
  const t = await llms.text();
  expect(t).toMatch(/^# RAUMSTROM\n/);
  expect(t).toContain('## Leistungen');
  expect(t).not.toContain('PLATZHALTER');
  for (const u of t.match(/\]\((https:\/\/[^)]+)\)/g) ?? []) {
    const pfad = new URL(u.slice(2, -1)).pathname;
    expect((await request.get(pfad)).status(), pfad).toBe(200);
  }
});

test('Sitemap: indexierbare Seiten ja, noindex-Seiten nein, absolute URLs', async ({ request }) => {
  const index = await (await request.get('/sitemap-index.xml')).text();
  const locs = [...index.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!);
  expect(locs.length).toBeGreaterThan(0);
  const urls: string[] = [];
  for (const l of locs) urls.push(...[...(await (await request.get(new URL(l).pathname)).text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!));
  const pfade = new Set(urls.map((u) => new URL(u).pathname));
  for (const u of urls) expect(u).toMatch(/^https:\/\/[^/]+\/.*\/$|^https:\/\/[^/]+\/$/);
  for (const s of seiten()) {
    if (s.pfad === '/404') {
      expect(pfade.has('/404/'), '404 nicht in Sitemap').toBe(false);
      continue;
    }
    expect(pfade.has(s.pfad), `${s.pfad} (noindex: ${istNoindex(s.html)})`).toBe(!istNoindex(s.html));
  }
  expect(pfade.has('/planer/ansehen/')).toBe(false);
});

test('/planer/ansehen/ ist noindex, Hilfsseiten ebenso', () => {
  for (const p of ['planer/ansehen', 'kontakt/danke', 'kontakt/fehler']) {
    expect(istNoindex(readFileSync(path.join(CLIENT, p, 'index.html'), 'utf8')), p).toBe(true);
  }
});

test('Entwürfe (Ratgeber, Regionen) im Staging: Banner und noindex, nicht in llms.txt', async ({ request }) => {
  const entwuerfe = seiten().filter((s) => /^\/(region|ratgeber)\//.test(s.pfad));
  const draft = entwuerfe.filter((s) => s.html.includes('data-entwurf'));
  for (const s of draft) expect(istNoindex(s.html), s.pfad).toBe(true);
  const llms = await (await request.get('/llms.txt')).text();
  for (const s of draft) expect(llms).not.toContain(s.pfad);
  // draft regions: every one has own content (no placeholder-only page)
  for (const s of entwuerfe.filter((e) => e.pfad.startsWith('/region/') && e.pfad !== '/region/')) {
    expect(s.html, s.pfad).toMatch(/class="prose korpus[ "]/);
  }
});

test('OG-Bilder: jede referenzierte Datei existiert und ist 1200 x 630 PNG', async ({ request }) => {
  const bilder = new Set(seiten().map((s) => new URL(meta(s.html, 'og:image')!).pathname));
  expect(bilder.size).toBeGreaterThan(5);
  for (const b of bilder) {
    const res = await request.get(b);
    expect(res.status(), b).toBe(200);
    expect(res.headers()['content-type'], b).toContain('image/png');
    const buf = await res.body();
    expect(buf.subarray(1, 4).toString(), b).toBe('PNG');
    expect([buf.readUInt32BE(16), buf.readUInt32BE(20)], b).toEqual([1200, 630]);
  }
});

test('Querverweise führen nur auf erzeugte Seiten', async ({ request }) => {
  const alle = seiten();
  const vorhanden = new Set(alle.map((s) => s.pfad));
  let geprueft = 0;
  for (const s of alle) {
    for (const block of s.html.match(/<ul class="querverweise[\s\S]*?<\/ul>/g) ?? []) {
      for (const h of block.matchAll(/href="([^"]+)"/g)) {
        geprueft++;
        expect(vorhanden.has(h[1]!), `${s.pfad} -> ${h[1]}`).toBe(true);
      }
    }
  }
  expect(geprueft).toBeGreaterThan(0);
  // existing region/ratgeber pages answer 200 (live server)
  for (const p of [...vorhanden].filter((x) => /^\/(region|ratgeber)\/./.test(x)).slice(0, 4)) expect((await request.get(p)).status(), p).toBe(200);
});

test('Regional- und Ratgeberseiten (Staging-Entwürfe): axe 0 Verstöße, eine H1', async ({ page }) => {
  const pfade = seiten().filter((s) => /^\/(region|ratgeber)\/[^/]+\/$/.test(s.pfad)).map((s) => s.pfad);
  expect(pfade.length).toBeGreaterThan(0);
  for (const p of [pfade[0]!, pfade[pfade.length - 1]!]) {
    await page.goto(p);
    expect(await page.locator('h1').count(), p).toBe(1);
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`), p).toEqual([]);
  }
});
