// Modus B: suggestion of the floor plan AI (normalised image coordinates) -> project in plan metres.
import { describe, expect, it } from 'vitest';
import type { GrundrissVorschlag } from '../../../src/components/forms/grundriss-ki-schnittstelle.ts';
import {
  type Grundriss,
  type Projekt,
  KI_FANG,
  WANDDICKE,
  begradige,
  bereinigeRaumName,
  bereinigeVorschlag,
  bildZuPlan,
  fuegeElektroHinzu,
  fuegeEinrichtungHinzu,
  knotenMap,
  kiVorschau,
  leeresProjekt,
  mitRaeumen,
  oeffnungsLage,
  parseProjekt,
  pruefeVorschlag,
  serialisiere,
  wandLaenge,
  wendeVorschlagAn,
} from '../../../src/lib/geometry/index.ts';
import { AUSSEN, mitWaenden, rechteck } from './hilfen.ts';

/** 1000 × 800 px image at 1 cm per pixel: 10 m × 8 m, origin at (0, 0). */
const G: Grundriss = {
  quelle: 'bild',
  breitePx: 1000,
  hoehePx: 800,
  meterProPixel: 0.01,
  ursprung: { x: 0, y: 0 },
  deckkraft: 0.6,
  kalibriert: true,
  kalibrierung: { a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, laenge: 1 },
  seite: null,
};

const mitGrundriss = (g: Grundriss = G): Projekt => ({ ...leeresProjekt(), grundriss: g });

/** Metres -> normalised coordinates of G. */
const nx = (m: number) => m / 10;
const ny = (m: number) => m / 8;
const wand = (x1: number, y1: number, x2: number, y2: number, art: 'aussen' | 'innen' = 'aussen') => ({ x1: nx(x1), y1: ny(y1), x2: nx(x2), y2: ny(y2), art });

/** Rectangle 1..9 × 1..7 m with a partition at x = 5, a door in it and a window in the top wall. */
const ZWEI_RAEUME: GrundrissVorschlag = {
  waende: [wand(1, 1, 9, 1), wand(9, 1, 9, 7), wand(9, 7, 1, 7), wand(1, 7, 1, 1), wand(5, 1, 5, 7, 'innen')],
  oeffnungen: [
    { art: 'tuer', x: nx(5), y: ny(4), breite: nx(0.9) },
    { art: 'fenster', x: nx(3), y: ny(1), breite: nx(1.2) },
  ],
  raeume: [
    { name: 'Wohnzimmer', x: nx(3), y: ny(4) },
    { name: 'Schlafen', x: nx(7), y: ny(4) },
  ],
};

const achsparallel = (p: Projekt) => {
  const km = knotenMap(p);
  return p.waende.every((w) => {
    const a = km.get(w.von)!;
    const b = km.get(w.bis)!;
    return Math.abs(a.x - b.x) < 1e-6 || Math.abs(a.y - b.y) < 1e-6;
  });
};

describe('Vorschlag prüfen', () => {
  it('nimmt einen vertragsgemäßen Vorschlag an', () => {
    expect(pruefeVorschlag(ZWEI_RAEUME)).toEqual(ZWEI_RAEUME);
    expect(pruefeVorschlag({ waende: [], oeffnungen: [], raeume: [] })).toEqual({ waende: [], oeffnungen: [], raeume: [] });
  });

  it('lehnt Werte außerhalb 0–1, unbekannte Arten, fehlende Listen und zu viele Einträge ab', () => {
    const w = ZWEI_RAEUME.waende[0]!;
    expect(pruefeVorschlag({ ...ZWEI_RAEUME, waende: [{ ...w, x1: 1.2 }] })).toBeNull();
    expect(pruefeVorschlag({ ...ZWEI_RAEUME, waende: [{ ...w, x1: Number.NaN }] })).toBeNull();
    expect(pruefeVorschlag({ ...ZWEI_RAEUME, waende: [{ ...w, art: 'tragend' }] })).toBeNull();
    expect(pruefeVorschlag({ ...ZWEI_RAEUME, oeffnungen: [{ art: 'tor', x: 0.5, y: 0.5, breite: 0.1 }] })).toBeNull();
    expect(pruefeVorschlag({ ...ZWEI_RAEUME, raeume: [{ name: 3, x: 0.5, y: 0.5 }] })).toBeNull();
    expect(pruefeVorschlag({ waende: [], oeffnungen: [] })).toBeNull();
    expect(pruefeVorschlag(null)).toBeNull();
    expect(pruefeVorschlag('{"waende":[]}')).toBeNull();
    expect(pruefeVorschlag({ waende: Array.from({ length: 301 }, () => w), oeffnungen: [], raeume: [] })).toBeNull();
  });

  it('Raumnamen: Steuerzeichen entfernt, Leerraum vereinfacht, höchstens 40 Zeichen', () => {
    expect(bereinigeRaumName('  Bad\u0000\n mit\tWanne ')).toBe('Bad mit Wanne');
    expect(bereinigeRaumName('x'.repeat(80))).toHaveLength(40);
    expect(bereinigeRaumName('​ \u0007')).toBe('');
  });
});

describe('Umrechnung mit dem Kalibriermaßstab', () => {
  it('normierte Bildkoordinaten → Planmeter über Ursprung und Meter pro Pixel', () => {
    expect(bildZuPlan(G, 0.5, 0.5)).toEqual({ x: 5, y: 4 });
    expect(bildZuPlan({ ...G, ursprung: { x: 1, y: -2 }, meterProPixel: 0.02 }, 0.25, 1)).toEqual({ x: 6, y: 14 });
  });

  it('Wände, Öffnungen und Räume: Rechteck mit Trennwand, Tür und Fenster', () => {
    const r = wendeVorschlagAn(mitGrundriss(), ZWEI_RAEUME);
    const p = r.projekt;
    // outer rectangle split at the T-junctions of the partition: 2 + 2 + 1 + 1 + partition
    expect(r.waende).toBe(7);
    expect(p.knoten).toHaveLength(6);
    expect(achsparallel(p)).toBe(true);
    expect(p.waende.filter((w) => w.art === 'aussen').every((w) => w.dicke === WANDDICKE.aussen)).toBe(true);
    expect(p.waende.filter((w) => w.art === 'innen')).toHaveLength(1);
    expect(p.waende.find((w) => w.art === 'innen')!.dicke).toBe(WANDDICKE.innen);

    expect(r.raeume).toBe(2);
    expect(r.raumNamen).toEqual(['Wohnzimmer', 'Schlafen']);
    // clear area: (4 − 0.15 − 0.0575) × (6 − 0.3)
    for (const raum of p.raeume) expect(raum.flaeche).toBeCloseTo(3.7925 * 5.7, 2);

    expect(r.oeffnungen).toBe(2);
    const tuer = p.oeffnungen.find((o) => o.art === 'tuer')!;
    const fenster = p.oeffnungen.find((o) => o.art === 'fenster')!;
    expect(tuer.breite).toBeCloseTo(0.9, 3);
    expect(fenster.breite).toBeCloseTo(1.2, 3);
    expect(oeffnungsLage(p, tuer)!.mitte.x).toBeCloseTo(5, 6);
    expect(oeffnungsLage(p, tuer)!.mitte.y).toBeCloseTo(4, 6);
    expect(oeffnungsLage(p, fenster)!.mitte.x).toBeCloseTo(3, 6);
    expect(oeffnungsLage(p, fenster)!.mitte.y).toBeCloseTo(1, 6);
    expect(r.uebersprungen).toEqual({ waende: 0, oeffnungen: 0, raeume: 0 });
  });

  it('der Maßstab skaliert alles: doppelte Meter pro Pixel → doppelte Längen, Ursprung verschiebt', () => {
    const g2 = { ...G, meterProPixel: 0.02, ursprung: { x: -3, y: 2 } };
    const p = wendeVorschlagAn(mitGrundriss(g2), ZWEI_RAEUME).projekt;
    const km = knotenMap(p);
    const xs = p.knoten.map((k) => k.x);
    const ys = p.knoten.map((k) => k.y);
    expect(Math.min(...xs)).toBeCloseTo(-3 + 2, 6);
    expect(Math.max(...xs)).toBeCloseTo(-3 + 18, 6);
    expect(Math.min(...ys)).toBeCloseTo(2 + 2, 6);
    expect(Math.max(...ys)).toBeCloseTo(2 + 14, 6);
    const innen = p.waende.find((w) => w.art === 'innen')!;
    expect(wandLaenge(p, innen, km)).toBeCloseTo(12, 6);
    expect(p.oeffnungen.find((o) => o.art === 'tuer')!.breite).toBeCloseTo(1.8, 3);
  });

  it('die Vorschau ist dasselbe Ergebnis auf leerem Plan', () => {
    const v = kiVorschau(ZWEI_RAEUME, G);
    expect(v.waende).toBe(7);
    expect(v.projekt.raeume.map((r) => r.name)).toEqual(['Wohnzimmer', 'Schlafen']);
  });
});

describe('Bereinigung ungenauer Linien', () => {
  it('begradigt Linien nahe 0°/90°, schräge Wände bleiben schräg', () => {
    const h = begradige({ a: { x: 0, y: 0 }, b: { x: 4, y: 0.1 }, art: 'innen' });
    expect(h.a.y).toBeCloseTo(0.05, 9);
    expect(h.b.y).toBeCloseTo(0.05, 9);
    const v = begradige({ a: { x: 2, y: 0 }, b: { x: 2.1, y: 3 }, art: 'innen' });
    expect(v.a.x).toBeCloseTo(2.05, 9);
    const s = { a: { x: 0, y: 0 }, b: { x: 3, y: 3 }, art: 'innen' as const };
    expect(begradige(s)).toBe(s);
  });

  it('verrauschte Ecken, zu kurze und überstehende Wände ergeben trotzdem zwei geschlossene Räume', () => {
    const v: GrundrissVorschlag = {
      waende: [
        wand(0.95, 1.03, 9.06, 0.98), // top, ~0.3° and ends off by a few cm
        wand(9.02, 0.94, 8.97, 7.08), // right, overshoots both corners
        wand(9.1, 7.0, 1.0, 7.05), // bottom, 10 cm past the corner
        wand(1.04, 6.93, 0.98, 1.1), // left, stops 10 cm short of the top
        wand(5.03, 1.15, 4.98, 6.86, 'innen'), // partition 15 cm short of both outer walls
      ],
      oeffnungen: [],
      raeume: [
        { name: 'Küche', x: nx(3), y: ny(4) },
        { name: 'Bad', x: nx(7), y: ny(4) },
      ],
    };
    const r = wendeVorschlagAn(mitGrundriss(), v);
    expect(r.raeume).toBe(2);
    expect(r.raumNamen).toEqual(['Küche', 'Bad']);
    expect(achsparallel(r.projekt)).toBe(true);
    expect(r.projekt.knoten).toHaveLength(6);
    expect(r.waende).toBe(7);
    // no stubs: every node is a corner or a T-junction
    for (const k of r.projekt.knoten) expect(r.projekt.waende.filter((w) => w.von === k.id || w.bis === k.id).length).toBeGreaterThanOrEqual(2);
  });

  it('schließt die Lücke einer Tür zwischen zwei Wandstücken und setzt die Tür hinein', () => {
    const v: GrundrissVorschlag = {
      waende: [wand(1, 1, 7, 1), wand(7, 1, 7, 6), wand(7, 6, 4.5, 6), wand(3.5, 6, 1, 6), wand(1, 6, 1, 1)],
      oeffnungen: [{ art: 'tuer', x: nx(4), y: ny(6), breite: nx(0.9) }],
      raeume: [{ name: 'Flur', x: nx(4), y: ny(3) }],
    };
    const r = wendeVorschlagAn(mitGrundriss(), v);
    expect(r.raeume).toBe(1);
    expect(r.raumNamen).toEqual(['Flur']);
    // the three bottom pieces become one wall again
    expect(r.waende).toBe(4);
    expect(r.oeffnungen).toBe(1);
    const tuer = r.projekt.oeffnungen[0]!;
    expect(oeffnungsLage(r.projekt, tuer)!.mitte.x).toBeCloseTo(4, 6);
    expect(oeffnungsLage(r.projekt, tuer)!.mitte.y).toBeCloseTo(6, 6);
  });

  it('verbindet Wandenden innerhalb des Fangradius, weiter entfernte bleiben getrennt', () => {
    const nah = bereinigeVorschlag({ waende: [wand(1, 1, 4, 1), wand(4 + KI_FANG * 0.9, 1, 4 + KI_FANG * 0.9, 4)], oeffnungen: [], raeume: [] }, G);
    expect(nah.waende[0]!.b).toEqual(nah.waende[1]!.a);
    // corner takes x from the vertical wall, y from the horizontal one: both stay straight
    expect(nah.waende[0]!.b.y).toBeCloseTo(1, 9);
    expect(nah.waende[1]!.b.x).toBeCloseTo(nah.waende[1]!.a.x, 9);
    const fern = bereinigeVorschlag({ waende: [wand(1, 1, 4, 1), wand(5, 1.5, 5, 4)], oeffnungen: [], raeume: [] }, G);
    expect(fern.waende[0]!.b).not.toEqual(fern.waende[1]!.a);
  });

  it('zu kurze Linien, Öffnungen ohne Wand und Raumpunkte außerhalb werden übersprungen und gezählt', () => {
    const v: GrundrissVorschlag = {
      waende: [...ZWEI_RAEUME.waende, wand(2, 3, 2.05, 3, 'innen')],
      oeffnungen: [...ZWEI_RAEUME.oeffnungen, { art: 'fenster', x: nx(3), y: ny(4), breite: nx(1) }],
      raeume: [...ZWEI_RAEUME.raeume, { name: 'Garten', x: nx(0.5), y: ny(0.5) }, { name: 'Doppelt', x: nx(3.5), y: ny(3) }, { name: '   ', x: nx(7), y: ny(5) }],
    };
    const r = wendeVorschlagAn(mitGrundriss(), v);
    expect(r.uebersprungen).toEqual({ waende: 1, oeffnungen: 1, raeume: 3 });
    expect(r.raumNamen).toEqual(['Wohnzimmer', 'Schlafen']);
  });

  it('gleiche Namen werden nummeriert, auch gegenüber automatisch benannten Räumen', () => {
    const v: GrundrissVorschlag = {
      waende: [...ZWEI_RAEUME.waende],
      oeffnungen: [],
      raeume: [
        { name: 'Zimmer', x: nx(3), y: ny(4) },
        { name: 'Zimmer', x: nx(7), y: ny(4) },
      ],
    };
    expect(wendeVorschlagAn(mitGrundriss(), v).projekt.raeume.map((r) => r.name)).toEqual(['Zimmer', 'Zimmer 2']);
    const einer = wendeVorschlagAn(mitGrundriss(), { ...v, raeume: [{ name: 'Zimmer', x: nx(7), y: ny(4) }] });
    const namen = einer.projekt.raeume.map((r) => r.name);
    expect(new Set(namen).size).toBe(2);
    expect(namen).toContain('Zimmer');
  });

  it('schräge Wände bleiben erhalten (45°)', () => {
    const v: GrundrissVorschlag = { waende: [wand(1, 1, 6, 1), wand(6, 1, 6, 6), wand(6, 6, 1, 1)], oeffnungen: [], raeume: [] };
    const r = wendeVorschlagAn(mitGrundriss(), v);
    expect(r.waende).toBe(3);
    expect(r.raeume).toBe(1);
    expect(achsparallel(r.projekt)).toBe(false);
  });

  it('leerer Vorschlag ergibt einen leeren Plan', () => {
    const r = wendeVorschlagAn(mitGrundriss(), { waende: [], oeffnungen: [], raeume: [] });
    expect(r.waende + r.oeffnungen + r.raeume).toBe(0);
  });
});

describe('Übernahme ins Projekt', () => {
  it('ersetzt Wände, behält Grundriss, Name, Deckenpunkte und Möbel; Wandpunkte entfallen', () => {
    let p = mitWaenden(rechteck(0, 0, 3, 3), AUSSEN, { ...mitGrundriss(), name: 'Wohnung Mainfranken', standardHoehe: 2.6 });
    const w = p.waende[0]!;
    p = fuegeElektroHinzu(p, { typ: 'steckdose.1fach', ort: 'wand', wandId: w.id, seite: 'links', abstand: 1, hoehe: 0.3 })!.projekt;
    p = fuegeElektroHinzu(p, { typ: 'licht.deckenauslass', ort: 'decke', x: 1.5, y: 1.5 })!.projekt;
    p = fuegeEinrichtungHinzu(p, { typ: 'moebel.sofa', x: 3, y: 4, drehungGrad: 0 }).projekt;
    p = mitRaeumen(p);

    const neu = mitRaeumen(wendeVorschlagAn(p, ZWEI_RAEUME).projekt, p);
    expect(neu.name).toBe('Wohnung Mainfranken');
    expect(neu.standardHoehe).toBe(2.6);
    expect(neu.grundriss).toEqual(p.grundriss);
    expect(neu.waende).toHaveLength(7);
    expect(neu.elektro.map((e) => e.ort)).toEqual(['decke']);
    expect(neu.einrichtung).toHaveLength(1);
    // the sofa at (3, 4) now stands in the new living room
    expect(neu.einrichtung[0]!.raumId).toBe(neu.raeume.find((r) => r.name === 'Wohnzimmer')!.id);
    // store step (mitRaeumen after aendere) keeps the names; result is a valid v2 project
    expect(neu.raeume.map((r) => r.name)).toEqual(['Wohnzimmer', 'Schlafen']);
    const geladen = parseProjekt(serialisiere(neu));
    expect(geladen.ok).toBe(true);
  });

  it('ohne Grundriss gibt es nichts umzurechnen', () => {
    expect(() => wendeVorschlagAn(leeresProjekt(), ZWEI_RAEUME)).toThrow();
  });
});
