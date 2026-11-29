// Floor plan with electrical symbols as a list of drawing primitives (pure TS). Used by the PDF summary
// and by the 2D fallback renders (canvas, when WebGL is unavailable). Target coordinates: x right, y down,
// in the unit of the target (PDF points or canvas pixels).
import { type Projekt, type Punkt, beschriftungsPunkt, formatFlaeche, knotenMap, raumPolygon, wandKoerper } from '../geometry/index.ts';
import { type ElektroKategorie, elektroTypVon } from '../electro/index.ts';

export type Primitiv =
  | { art: 'polygon'; punkte: Punkt[]; fuellung?: string; linie?: string; breite?: number }
  | { art: 'linie'; punkte: Punkt[]; linie: string; breite: number }
  | { art: 'kreis'; mitte: Punkt; r: number; fuellung: string; linie: string; breite: number }
  | { art: 'text'; text: string; x: number; y: number; groesse: number; farbe: string; fett?: boolean; ausrichtung?: 'links' | 'mitte' };

export interface Rahmen {
  x: number;
  y: number;
  breite: number;
  hoehe: number;
}

/** Category colours of the symbols (same as the 3D view). */
export const KATEGORIE_FARBE: Record<ElektroKategorie | 'unbekannt', string> = {
  steckdose: '#3d6300',
  schalter: '#2f3e4e',
  daten: '#5d4a8a',
  licht: '#8a5f00',
  sonstiges: '#8a3b2e',
  unbekannt: '#555555',
};

const FARBE = { raum: '#f1ede4', raumLinie: '#d6cfc0', wand: '#3a3a38', text: '#1f1f1d', grau: '#5c5a55', weiss: '#ffffff' };

export interface Grundriss {
  primitive: Primitiv[];
  /** Plan metres -> target units. */
  massstab: number;
  /** Symbols used (for the legend), in catalogue order of first use. */
  legende: Array<{ kurz: string; name: string; kategorie: ElektroKategorie | 'unbekannt' }>;
}

/** Bounding box of everything drawn (nodes and electrical points), in plan metres. */
export function planGrenzen(p: Projekt): { min: Punkt; max: Punkt } | null {
  const pkt: Punkt[] = [...p.knoten, ...p.elektro.map((e) => ({ x: e.x, y: e.y }))];
  if (!pkt.length) return null;
  const min = { x: Math.min(...pkt.map((q) => q.x)), y: Math.min(...pkt.map((q) => q.y)) };
  const max = { x: Math.max(...pkt.map((q) => q.x)), y: Math.max(...pkt.map((q) => q.y)) };
  return { min, max };
}

/**
 * Plan fitted into the frame (centred, uniform scale). `symbol` is the radius of the electrical symbols
 * and `schrift` the base font size, both in target units.
 */
export function zeichneGrundriss(p: Projekt, rahmen: Rahmen, opt: { symbol?: number; schrift?: number } = {}): Grundriss {
  const primitive: Primitiv[] = [];
  const legende: Grundriss['legende'] = [];
  const g = planGrenzen(p);
  if (!g) return { primitive, massstab: 1, legende };
  const rand = 0.4; // metres around the drawing (wall thickness, symbols)
  const bw = g.max.x - g.min.x + 2 * rand;
  const bh = g.max.y - g.min.y + 2 * rand;
  const s = Math.min(rahmen.breite / bw, rahmen.hoehe / bh);
  const ox = rahmen.x + (rahmen.breite - bw * s) / 2 - (g.min.x - rand) * s;
  const oy = rahmen.y + (rahmen.hoehe - bh * s) / 2 - (g.min.y - rand) * s;
  const t = (q: Punkt): Punkt => ({ x: ox + q.x * s, y: oy + q.y * s });
  const schrift = opt.schrift ?? 7;
  const r = opt.symbol ?? 6;
  const km = knotenMap(p);

  // rooms
  for (const raum of p.raeume) {
    const poly = raumPolygon(p, raum.knoten, km);
    primitive.push({ art: 'polygon', punkte: poly.map(t), fuellung: FARBE.raum, linie: FARBE.raumLinie, breite: 0.5 });
  }

  // walls with openings
  for (const k of wandKoerper(p)) {
    const d = { x: Math.cos(k.winkel), y: Math.sin(k.winkel) };
    const n = { x: -d.y, y: d.x };
    const punkt = (u: number, v: number): Punkt => t({ x: k.a.x + d.x * u + n.x * v, y: k.a.y + d.y * u + n.y * v });
    const h = k.dicke / 2;
    primitive.push({ art: 'polygon', punkte: [punkt(0, h), punkt(k.laenge, h), punkt(k.laenge, -h), punkt(0, -h)], fuellung: FARBE.wand });
    for (const o of k.oeffnungen) {
      const u0 = o.von;
      const u1 = o.von + o.breite;
      primitive.push({ art: 'polygon', punkte: [punkt(u0, h * 1.05), punkt(u1, h * 1.05), punkt(u1, -h * 1.05), punkt(u0, -h * 1.05)], fuellung: FARBE.weiss });
      if (o.art === 'fenster') {
        primitive.push({ art: 'linie', punkte: [punkt(u0, h), punkt(u1, h)], linie: FARBE.wand, breite: 0.6 });
        primitive.push({ art: 'linie', punkte: [punkt(u0, 0), punkt(u1, 0)], linie: FARBE.wand, breite: 0.6 });
        primitive.push({ art: 'linie', punkte: [punkt(u0, -h), punkt(u1, -h)], linie: FARBE.wand, breite: 0.6 });
      } else {
        // leaf open at 90° on the swing side, quarter arc to the closing edge
        const seite = o.aufschlag === 'links' ? 1 : -1;
        const angel = o.anschlag === 'links' ? u0 : u1;
        const ende = o.anschlag === 'links' ? u1 : u0;
        const v0 = seite * h;
        primitive.push({ art: 'linie', punkte: [punkt(angel, v0), punkt(angel, v0 + seite * o.breite)], linie: FARBE.wand, breite: 0.8 });
        const bogen: Punkt[] = [];
        for (let i = 0; i <= 12; i++) {
          const w = (i / 12) * (Math.PI / 2);
          bogen.push(punkt(angel + (ende - angel) * Math.sin(w), v0 + seite * o.breite * Math.cos(w)));
        }
        primitive.push({ art: 'linie', punkte: bogen, linie: FARBE.grau, breite: 0.4 });
      }
    }
  }

  // room labels
  for (const raum of p.raeume) {
    const lp = t(beschriftungsPunkt(raumPolygon(p, raum.knoten, km)));
    primitive.push({ art: 'text', text: raum.name, x: lp.x, y: lp.y, groesse: schrift, farbe: FARBE.text, fett: true, ausrichtung: 'mitte' });
    primitive.push({ art: 'text', text: formatFlaeche(raum.flaeche), x: lp.x, y: lp.y + schrift * 1.2, groesse: schrift * 0.85, farbe: FARBE.grau, ausrichtung: 'mitte' });
  }

  // electrical symbols (catalogue short codes)
  const gesehen = new Set<string>();
  for (const e of p.elektro) {
    const typ = elektroTypVon(e.typ);
    const kat = typ?.kategorie ?? 'unbekannt';
    const kurz = typ?.kurz ?? '?';
    const m = t({ x: e.x, y: e.y });
    primitive.push({ art: 'kreis', mitte: m, r, fuellung: FARBE.weiss, linie: KATEGORIE_FARBE[kat], breite: e.ort === 'wand' ? 1 : 1.6 });
    primitive.push({ art: 'text', text: kurz, x: m.x, y: m.y + r * 0.32, groesse: r * (kurz.length > 3 ? 0.62 : kurz.length > 2 ? 0.75 : 0.9), farbe: KATEGORIE_FARBE[kat], fett: true, ausrichtung: 'mitte' });
    if (!gesehen.has(e.typ)) {
      gesehen.add(e.typ);
      legende.push({ kurz, name: typ?.name ?? e.typ, kategorie: kat });
    }
  }

  // scale bar 1 m
  const sx = rahmen.x;
  const sy = rahmen.y + rahmen.hoehe - 4;
  primitive.push({ art: 'linie', punkte: [{ x: sx, y: sy }, { x: sx + s, y: sy }], linie: FARBE.text, breite: 1.2 });
  primitive.push({ art: 'linie', punkte: [{ x: sx, y: sy - 3 }, { x: sx, y: sy + 3 }], linie: FARBE.text, breite: 0.8 });
  primitive.push({ art: 'linie', punkte: [{ x: sx + s, y: sy - 3 }, { x: sx + s, y: sy + 3 }], linie: FARBE.text, breite: 0.8 });
  primitive.push({ art: 'text', text: '1 m', x: sx + s + 4, y: sy + schrift * 0.35, groesse: schrift * 0.9, farbe: FARBE.text });

  return { primitive, massstab: s, legende };
}
