// seo-specialist (phase 7): which regional/Ratgeber pages exist, robots.txt, llms.txt, OG image.
import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import type { Firma } from '../../src/lib/schemas/index.ts';
import { llmsTxt, robotsTxt } from '../../src/lib/seo/robots.ts';
import { hatEigenenInhalt, ratgeberErzeugt, ratgeberNoindex, regionErzeugt, regionNoindex, type RegionEintrag } from '../../src/lib/seo/seiten.ts';
import { karteAlsPng, logoAlsPng } from '../../src/lib/seo/og.ts';
import { ogParameter, ogPfad } from '../../src/lib/seo/og-pfade.ts';

const P = '[[PLATZHALTER: x]]';
const region = (id: string, o: Partial<RegionEintrag['data']> & { body?: string } = {}): RegionEintrag => ({
  id,
  body: o.body ?? 'Eigener Text.',
  data: { ort: id, besonderheiten: o.besonderheiten ?? 'Echte Besonderheit.', entwurf: o.entwurf ?? true },
});
const orte = [
  { slug: 'a', name: 'A', bestaetigt: true },
  { slug: 'b', name: 'B', bestaetigt: false },
];

describe('Regionalseiten (Vertrag)', () => {
  it('ohne eigenen Inhalt nie erzeugt (Doorway-Schutz)', () => {
    expect(hatEigenenInhalt(region('a', { body: '  ' }))).toBe(false);
    expect(hatEigenenInhalt(region('a', { besonderheiten: P }))).toBe(false);
    expect(regionErzeugt(region('a', { body: '', entwurf: false }), orte, false)).toBe(false);
    expect(regionErzeugt(region('a', { besonderheiten: P }), orte, true)).toBe(false);
  });

  it('Entwurf: nur Staging, dort noindex', () => {
    const r = region('a', { entwurf: true });
    expect(regionErzeugt(r, orte, false)).toBe(false);
    expect(regionErzeugt(r, orte, true)).toBe(true);
    expect(regionNoindex(r)).toBe(true);
  });

  it('veröffentlicht und bestätigt: erzeugt, indexierbar', () => {
    const r = region('a', { entwurf: false });
    expect(regionErzeugt(r, orte, false)).toBe(true);
    expect(regionNoindex(r)).toBe(false);
  });

  it('veröffentlicht, aber Ort nicht bestätigt: Produktion bricht ab, Staging erzeugt', () => {
    expect(() => regionErzeugt(region('b', { entwurf: false }), orte, false)).toThrow(/nicht bestätigt/);
    expect(() => regionErzeugt(region('unbekannt', { entwurf: false }), orte, false)).toThrow();
    expect(regionErzeugt(region('b', { entwurf: false }), orte, true)).toBe(true);
  });
});

describe('Ratgeber (Vertrag)', () => {
  const entwurf = { id: 'x', data: { entwurf: true } };
  const fertig = { id: 'y', data: { entwurf: false } };
  it('Produktion nur mit Flag und ohne Entwurf', () => {
    expect(ratgeberErzeugt(fertig, false, false)).toBe(false);
    expect(ratgeberErzeugt(entwurf, true, false)).toBe(false);
    expect(ratgeberErzeugt(fertig, true, false)).toBe(true);
  });
  it('Staging erzeugt alles, noindex solange Entwurf oder Flag aus', () => {
    expect(ratgeberErzeugt(entwurf, false, true)).toBe(true);
    expect(ratgeberNoindex(entwurf, true)).toBe(true);
    expect(ratgeberNoindex(fertig, false)).toBe(true);
    expect(ratgeberNoindex(fertig, true)).toBe(false);
  });
});

describe('robots.txt', () => {
  it('Produktion: erlaubt, /api/ gesperrt, absolute Sitemap-URL, noindex-Seiten nicht gesperrt', () => {
    const t = robotsTxt({ site: 'https://raumstrom.de', staging: false });
    expect(t).toContain('User-agent: *\nAllow: /\nDisallow: /api/');
    expect(t).toContain('Sitemap: https://raumstrom.de/sitemap-index.xml');
    expect(t).not.toContain('/planer/ansehen');
  });
  it('Staging sperrt alles', () => {
    const t = robotsTxt({ site: 'https://raumstrom.de', staging: true });
    expect(t).toContain('Disallow: /\n');
    expect(t).not.toContain('Sitemap');
  });
});

describe('llms.txt', () => {
  const firma = {
    name: 'RAUMSTROM',
    claim: 'Renoviert bis in die Leitung.',
    adresse: { strasse: P, plz: P, ort: P },
    kontakt: { telefon_anzeige: P, email: 'info@raumstrom.de' },
  } as unknown as Firma;
  it('Aufbau, keine Platzhalter, nur übergebene Seiten', () => {
    const t = llmsTxt({
      site: 'https://raumstrom.de',
      firma,
      beschreibung: 'Renovierung und Elektro.',
      leistungen: [{ titel: 'Wallbox', url: 'https://raumstrom.de/leistungen/wallbox/', text: 'Text\nzwei' }],
      ratgeber: [],
      regionen: [],
    });
    expect(t.startsWith('# RAUMSTROM\n\n> Renovierung und Elektro.')).toBe(true);
    expect(t).toContain('- [Wallbox](https://raumstrom.de/leistungen/wallbox/): Text zwei');
    expect(t).toContain('- E-Mail: info@raumstrom.de');
    expect(t).not.toContain('PLATZHALTER');
    expect(t).not.toContain('## Ratgeber');
    expect(t).not.toContain('Telefon');
    expect(t).not.toContain('Adresse');
  });
});

describe('OG-Bilder', () => {
  it('Pfade', () => {
    expect(ogPfad('leistung', 'wallbox')).toBe('/og/leistungen/wallbox.png');
    expect(ogParameter('region', 'werneck')).toBe('region/werneck');
  });
  it('Karte 1200 x 630 PNG, Logo 512 x 512 (lokale Schriften, ohne Netz)', async () => {
    const png = await karteAlsPng({ kicker: 'Ratgeber', titel: 'Was hinter der Wand im Altbau steckt: Leitungen, Putz und Überraschungen', fuss: 'raumstrom.de' });
    const m = await sharp(png).metadata();
    expect([m.format, m.width, m.height]).toEqual(['png', 1200, 630]);
    const l = await sharp(await logoAlsPng()).metadata();
    expect([l.width, l.height]).toEqual([512, 512]);
  });
});
