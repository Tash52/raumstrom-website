import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import {
  ELEKTRO_GEWERKE_NAV,
  VERSICHERUNG_LEER,
  featuresSchema,
  firmaSchema,
  gewerkeSchema,
  isPlaceholder,
  leistungSchema,
  legalSchema,
  orPlaceholder,
  ratgeberSchema,
  trendSchema,
} from '../../src/lib/schemas/index.ts';
import { z } from 'zod';

const load = (name: string) => parse(readFileSync(`src/content/settings/${name}.yaml`, 'utf8'));

describe('Einstellungen im Repo', () => {
  it('firma.yaml, features.yaml, gewerke.yaml sind gültig', () => {
    expect(firmaSchema.safeParse(load('firma')).success).toBe(true);
    expect(featuresSchema.safeParse(load('features')).success).toBe(true);
    expect(gewerkeSchema.safeParse(load('gewerke')).success).toBe(true);
  });

  it('Gewerke-Matrix nach Betreiber-Entscheidungen (Briefing Abschnitt 2, 02.12.2026)', () => {
    const { gewerke, hwk_pruefung_verzicht } = gewerkeSchema.parse(load('gewerke'));
    const by = Object.fromEntries(gewerke.map((g) => [g.id, g.ausfuehrung]));
    const eigen = ['demontage-entkernung', 'trockenbau', 'bodenbelag', 'koordination', 'pruefservice-dguv-v3', ...ELEKTRO_GEWERKE_NAV];
    for (const id of eigen) expect(by[id], id).toBe('eigen');
    for (const id of ['parkett', 'sanitaer-heizung', 'fliesen-bad', 'putz-stuck', 'malerarbeiten']) expect(by[id], id).toBe('partner');
    // Waiver is recorded honestly: nothing is marked as checked by the HWK.
    expect(hwk_pruefung_verzicht).toBe(true);
    expect(gewerke.every((g) => !g.hinweis_hwk_geprueft)).toBe(true);
  });

  it('Firmendaten nach Betreiber-Antworten vom 02.12.2026', () => {
    const firma = firmaSchema.parse(load('firma'));
    expect(firma.domain).toBe('raumstrom.de');
    expect(firma.rechtsform).toBe('GbR');
    expect(firma.gesellschafter).toEqual([
      { name: 'Christian Maul', vertretungsberechtigt: true },
      { name: 'Jernar Kassimov', vertretungsberechtigt: true },
    ]);
    expect(firma.register).toEqual({ art: '', gericht: '', nummer: '' });
    expect(firma.kontakt.email).toBe('info@raumstrom.de');
    expect(firma.kontakt.anfragen_empfaenger).toBe('info@raumstrom.de');
    expect(firma.versicherung).toEqual(VERSICHERUNG_LEER);
    expect(firma.handwerk.installateurverzeichnis_bestaetigt).toBe(false);
    expect(firma.einzugsgebiet.orte.map((o) => o.slug)).toEqual(
      expect.arrayContaining(['schweinfurt', 'bad-kissingen', 'wuerzburg', 'kitzingen']),
    );
    expect(firma.einzugsgebiet.orte).toHaveLength(11);
    expect(firma.einzugsgebiet.orte.every((o) => o.bestaetigt)).toBe(true);
  });

  it('Team ist zum Launch ausgeblendet', () => {
    expect(featuresSchema.parse(load('features')).team_anzeigen).toBe(false);
    const { team_anzeigen, ...ohne } = load('features');
    expect(team_anzeigen).toBe(false);
    expect(featuresSchema.parse(ohne).team_anzeigen).toBe(false);
  });
});

describe('Leere Angaben (Keystatic lässt leere Textfelder beim Speichern weg)', () => {
  const firma = () => structuredClone(load('firma'));

  it('fehlende Schlüssel für Register, Steuer, Eintragung, Berufsbezeichnung und Versicherung gelten als leer', () => {
    const f = firma();
    f.register = {};
    f.steuer = {};
    delete f.handwerk.eintragung;
    delete f.handwerk.berufsbezeichnung;
    delete f.handwerk.installateurverzeichnis_bestaetigt;
    f.versicherung = {};
    const r = firmaSchema.parse(f);
    expect(r.register).toEqual({ art: '', gericht: '', nummer: '' });
    expect(r.steuer).toEqual({ ust_idnr: '', w_idnr: '' });
    expect([r.handwerk.eintragung, r.handwerk.berufsbezeichnung, r.handwerk.installateurverzeichnis_bestaetigt]).toEqual(['', '', false]);
    expect(r.versicherung).toEqual(VERSICHERUNG_LEER);
    const g = firma();
    delete g.versicherung;
    expect(firmaSchema.parse(g).versicherung).toEqual(VERSICHERUNG_LEER);
  });

  it('Versicherung: ganz oder gar nicht', () => {
    const voll = { art: 'Betriebshaftpflichtversicherung', versicherer: 'X AG', anschrift: 'Weg 1, 12345 Ort', geltungsraum: 'Deutschland' };
    const f = firma();
    f.versicherung = voll;
    expect(firmaSchema.parse(f).versicherung).toEqual(voll);
    f.versicherung = { ...voll, versicherer: '[[PLATZHALTER: Versicherer]]' };
    expect(firmaSchema.safeParse(f).success).toBe(true);
    f.versicherung = { ...voll, versicherer: '' };
    expect(firmaSchema.safeParse(f).success).toBe(false);
    f.versicherung = { art: 'Betriebshaftpflichtversicherung' };
    expect(firmaSchema.safeParse(f).success).toBe(false);
  });

  it('Ratgeber ohne Autor: Feld fehlt, null oder leer', () => {
    const base = { titel: 'T', meta_title: 'T', meta_description: 'D' };
    expect(ratgeberSchema.parse(base).autor).toBeUndefined();
    expect(ratgeberSchema.parse({ ...base, autor: null }).autor).toBeNull();
    expect(ratgeberSchema.parse({ ...base, autor: '' }).autor).toBe('');
    expect(ratgeberSchema.parse({ ...base, autor: 'jernar-kassimov' }).autor).toBe('jernar-kassimov');
    expect(ratgeberSchema.safeParse({ ...base, autor: 'Jernar Kassimov' }).success).toBe(false);
  });
});

describe('Platzhalter', () => {
  it('erkennt nur das exakte Format', () => {
    expect(isPlaceholder('[[PLATZHALTER: Telefon]]')).toBe(true);
    expect(isPlaceholder('[[PLATZHALTER]]')).toBe(false);
    expect(isPlaceholder('PLATZHALTER: Telefon')).toBe(false);
  });
  it('orPlaceholder akzeptiert Wert oder Platzhalter, sonst nichts', () => {
    const s = orPlaceholder(z.email());
    expect(s.safeParse('info@raumstrom.de').success).toBe(true);
    expect(s.safeParse('[[PLATZHALTER: E-Mail]]').success).toBe(true);
    expect(s.safeParse('keine-mail').success).toBe(false);
  });
});

describe('Negativbeispiele', () => {
  const firma = () => structuredClone(load('firma'));

  it('lehnt ungültige Kontaktdaten ab', () => {
    const f = firma();
    f.kontakt.email = 'kaputt';
    expect(firmaSchema.safeParse(f).success).toBe(false);
    const g = firma();
    g.adresse.plz = '123';
    expect(firmaSchema.safeParse(g).success).toBe(false);
    const h = firma();
    h.handwerk.berufsrecht_url = 'http://www.gesetze-im-internet.de/hwo/';
    expect(firmaSchema.safeParse(h).success).toBe(false);
  });

  it('lehnt doppelte Gewerke-IDs und unbekannte Ausführung ab', () => {
    const g = load('gewerke');
    expect(gewerkeSchema.safeParse({ gewerke: [...g.gewerke, g.gewerke[0]] }).success).toBe(false);
    expect(gewerkeSchema.safeParse({ gewerke: [{ ...g.gewerke[0], ausfuehrung: 'subunternehmer' }] }).success).toBe(false);
  });

  it('begrenzt SEO-Titel und -Beschreibung', () => {
    const base = { titel: 'Trockenbau', meta_title: 'x'.repeat(60), meta_description: 'y'.repeat(155), kurzbeschreibung: 'k', saeule: 'modernisieren', zielgruppen: ['zuhause'] };
    expect(leistungSchema.safeParse(base).success).toBe(true);
    expect(leistungSchema.safeParse({ ...base, meta_title: 'x'.repeat(61) }).success).toBe(false);
    expect(leistungSchema.safeParse({ ...base, meta_description: 'y'.repeat(156) }).success).toBe(false);
    expect(leistungSchema.parse(base).entwurf).toBe(true);
  });

  it('Rechtstexte sind standardmäßig Entwurf', () => {
    expect(legalSchema.parse({ titel: 'Impressum', seite: 'impressum', stand: '2026-11-18' }).entwurf).toBe(true);
    expect(legalSchema.safeParse({ titel: 'X', seite: 'blog', stand: '2026-11-18' }).success).toBe(false);
  });

  it('Trend: Farben als Hex, Datum ISO', () => {
    const t = {
      name: 'Japandi', beschreibung: 'b', gueltig_ab: '2026-09-01', saison: '2026/27', trend_quelle_notiz: 'n', aktiv: true,
      wandfarben: [{ name: 'Sandbeige', hex: '#D8CBB5' }],
      putz_tapete: { art: 'putz', beschreibung: 'Kalkputz' },
      boden: { material: 'parkett', farbton: { name: 'Eiche hell', hex: '#C8A97E' } },
      deckenlicht: { art: 'Spots', farbtemperatur_k: 2700 },
      elektro_vorschlag: { paket: 'Komfort', punkte: ['USB-C-Steckdosen'] },
    };
    expect(trendSchema.safeParse(t).success).toBe(true);
    expect(trendSchema.safeParse({ ...t, wandfarben: [{ name: 'x', hex: 'red' }] }).success).toBe(false);
    expect(trendSchema.safeParse({ ...t, gueltig_ab: '01.09.2026' }).success).toBe(false);
  });
});
