// Modus B (Grundriss-KI, optional): suggestion in normalised image coordinates -> walls, openings and
// room names in plan metres (pure, no DOM, no three.js). Contract of the suggestion:
// src/components/forms/grundriss-ki-schnittstelle.ts (x = 0 left … 1 right, y = 0 top … 1 bottom of the
// image the browser sent; opening width relative to the image width).
//
// The model's lines are approximate, so they are cleaned before they become a wall graph:
// 1. map through the calibration (ursprung + px · meterProPixel), drop very short lines;
// 2. straighten lines within a few degrees of horizontal/vertical;
// 3. close the gap of a door/window that lies between two collinear wall ends;
// 4. merge wall ends that lie close together (corners keep the axis of their straight walls);
// 5. extend or trim loose wall ends along their own direction onto a nearby wall (T-junctions, corners);
// 6. build the graph with the editor's operations (fuegeWandHinzu: docking, splitting, crossings), merge
//    collinear pieces, detect rooms, place openings (platziereOeffnung), name the rooms.
// The result replaces the walls of the project (one undo step in the store). It stays a suggestion that
// the customer checks and corrects in Modus A.
import { KI_LIMITS, type GrundrissVorschlag } from '../../components/forms/grundriss-ki-schnittstelle.ts';
import { OEFFNUNG_STANDARD, platziereOeffnung } from './oeffnungen.ts';
import { type Grundriss, type OeffnungArt, type Projekt, type WandArt, WANDDICKE, leeresProjekt } from './projekt.ts';
import { mitRaeumen, raumSucher } from './raeume.ts';
import { type Punkt, abstand, mal, minus, normiert, projiziere, schnittGeraden, skalar } from './vektor.ts';
import { fuegeWandHinzu, verschmelzeKollineare, waendeAnKnoten } from './waende.ts';

export type { GrundrissVorschlag };

/** Wall ends closer than this are joined; loose ends are extended or trimmed by up to this (metres). */
export const KI_FANG = 0.2;
/** Lines within this angle of horizontal/vertical are straightened (degrees). */
export const KI_GERADE_GRAD = 4;
/** Lines shorter than this are dropped (metres). */
export const KI_MIN_WAND = 0.1;
/** An opening is placed on the nearest wall within this distance of its centre (metres). */
export const KI_OEFFNUNG_RADIUS = 0.35;
/** Plausible opening widths in metres; the model's width is clamped into this range. */
export const KI_BREITE: Record<OeffnungArt, { min: number; max: number }> = {
  tuer: { min: 0.6, max: 2.5 },
  fenster: { min: 0.4, max: 4 },
};
const NAME_MAX = 40;

export interface KiOptionen {
  fang?: number;
  geradeGrad?: number;
}

export interface KiStrecke {
  a: Punkt;
  b: Punkt;
  art: WandArt;
}

export interface KiImPlan {
  waende: KiStrecke[];
  oeffnungen: { art: OeffnungArt; punkt: Punkt; breite: number }[];
  raeume: { name: string; punkt: Punkt }[];
}

export interface KiUebernahme {
  projekt: Projekt;
  /** Counts in the resulting project. */
  waende: number;
  oeffnungen: number;
  raeume: number;
  /** Room names taken over from the suggestion (in order). */
  raumNamen: string[];
  /** Entries of the suggestion that could not be used (too short, no wall nearby, no room at the point). */
  uebersprungen: { waende: number; oeffnungen: number; raeume: number };
}

// ---------- validation ----------

const zahl01 = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= 1;
const istObjekt = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** Room name for the plan: no control characters, single spaces, at most 40 characters ('' = unusable). */
export function bereinigeRaumName(roh: string): string {
  return Array.from(roh.replace(/[\p{C}]/gu, ' ').replace(/\s+/g, ' ').trim())
    .slice(0, NAME_MAX)
    .join('')
    .trim();
}

/**
 * Checks the suggestion from the server answer (defensive: the server validates already). Returns null
 * if anything does not match the contract (numbers outside 0–1, unknown kinds, too many entries).
 */
export function pruefeVorschlag(roh: unknown): GrundrissVorschlag | null {
  if (!istObjekt(roh)) return null;
  const { waende, oeffnungen, raeume } = roh;
  if (!Array.isArray(waende) || !Array.isArray(oeffnungen) || !Array.isArray(raeume)) return null;
  if (waende.length > KI_LIMITS.maxWaende || oeffnungen.length > KI_LIMITS.maxOeffnungen || raeume.length > KI_LIMITS.maxRaeume) return null;
  const v: GrundrissVorschlag = { waende: [], oeffnungen: [], raeume: [] };
  for (const w of waende) {
    if (!istObjekt(w) || !zahl01(w.x1) || !zahl01(w.y1) || !zahl01(w.x2) || !zahl01(w.y2) || (w.art !== 'aussen' && w.art !== 'innen')) return null;
    v.waende.push({ x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2, art: w.art });
  }
  for (const o of oeffnungen) {
    if (!istObjekt(o) || !zahl01(o.x) || !zahl01(o.y) || !zahl01(o.breite) || (o.art !== 'tuer' && o.art !== 'fenster')) return null;
    v.oeffnungen.push({ art: o.art, x: o.x, y: o.y, breite: o.breite });
  }
  for (const r of raeume) {
    if (!istObjekt(r) || typeof r.name !== 'string' || r.name.length > 200 || !zahl01(r.x) || !zahl01(r.y)) return null;
    v.raeume.push({ name: r.name, x: r.x, y: r.y });
  }
  return v;
}

// ---------- image -> plan ----------

type Lage = Pick<Grundriss, 'breitePx' | 'hoehePx' | 'meterProPixel' | 'ursprung'>;

/** Normalised image point (0–1) -> plan metres through the calibration. */
export const bildZuPlan = (g: Lage, x: number, y: number): Punkt => ({
  x: g.ursprung.x + x * g.breitePx * g.meterProPixel,
  y: g.ursprung.y + y * g.hoehePx * g.meterProPixel,
});

/** Raw mapping of the suggestion into plan metres (no cleaning yet). */
export function vorschlagImPlan(v: GrundrissVorschlag, g: Lage): KiImPlan {
  const bildBreiteM = g.breitePx * g.meterProPixel;
  return {
    waende: v.waende.map((w) => ({ a: bildZuPlan(g, w.x1, w.y1), b: bildZuPlan(g, w.x2, w.y2), art: w.art })),
    oeffnungen: v.oeffnungen.map((o) => ({ art: o.art, punkt: bildZuPlan(g, o.x, o.y), breite: o.breite * bildBreiteM })),
    raeume: v.raeume.map((r) => ({ name: bereinigeRaumName(r.name), punkt: bildZuPlan(g, r.x, r.y) })),
  };
}

// ---------- cleaning ----------

type Richtung = 'h' | 'v' | 's';
const richtung = (s: KiStrecke): Richtung => (s.a.y === s.b.y ? 'h' : s.a.x === s.b.x ? 'v' : 's');

/** Straighten a line within `grad` degrees of horizontal or vertical (around its centre). */
export function begradige(s: KiStrecke, grad = KI_GERADE_GRAD): KiStrecke {
  const d = minus(s.b, s.a);
  const w = Math.abs((Math.atan2(d.y, d.x) * 180) / Math.PI); // 0 … 180
  if (Math.min(w, 180 - w) <= grad) {
    const y = (s.a.y + s.b.y) / 2;
    return { ...s, a: { x: s.a.x, y }, b: { x: s.b.x, y } };
  }
  if (Math.abs(90 - w) <= grad) {
    const x = (s.a.x + s.b.x) / 2;
    return { ...s, a: { x, y: s.a.y }, b: { x, y: s.b.y } };
  }
  return s;
}

const COS_10 = Math.cos((10 * Math.PI) / 180);

/**
 * Doors and windows often interrupt the drawn wall line. If an opening lies off every wall but between
 * two collinear wall ends that face each other, the gap is closed with a wall of the same kind.
 */
export function schliesseLuecken(waende: KiStrecke[], oeffnungen: KiImPlan['oeffnungen'], fang = KI_FANG): KiStrecke[] {
  const neu: KiStrecke[] = [];
  const enden = waende.flatMap((s, i) => [
    { p: s.a, i, aussen: normiert(minus(s.a, s.b)) },
    { p: s.b, i, aussen: normiert(minus(s.b, s.a)) },
  ]);
  for (const o of oeffnungen) {
    const alle = [...waende, ...neu];
    if (alle.some((s) => projiziere(o.punkt, s.a, s.b).abstand <= fang)) continue;
    const reichweite = Math.max(o.breite, 0.5) / 2 + fang;
    const nah = enden.filter((e) => abstand(e.p, o.punkt) <= reichweite);
    let best: { a: Punkt; b: Punkt; art: WandArt; l: number } | null = null;
    for (const e1 of nah) {
      for (const e2 of nah) {
        if (e2.i <= e1.i) continue;
        const d = minus(e2.p, e1.p);
        const l = Math.hypot(d.x, d.y);
        if (l < KI_MIN_WAND) continue;
        const u = mal(d, 1 / l);
        if (skalar(e1.aussen, u) < COS_10 || skalar(e2.aussen, mal(u, -1)) < COS_10) continue;
        if (projiziere(o.punkt, e1.p, e2.p).abstand > fang) continue;
        if (!best || l < best.l) {
          const art: WandArt = waende[e1.i]!.art === 'aussen' || waende[e2.i]!.art === 'aussen' ? 'aussen' : 'innen';
          best = { a: e1.p, b: e2.p, art, l };
        }
      }
    }
    if (best) neu.push({ a: best.a, b: best.b, art: best.art });
  }
  return [...waende, ...neu];
}

/**
 * Join wall ends within `fang`. A joined corner takes its x from the vertical walls and its y from the
 * horizontal walls that meet there, so straight walls stay straight; otherwise the mean is used.
 */
export function vereineEnden(waende: KiStrecke[], fang = KI_FANG): KiStrecke[] {
  const pkt = waende.flatMap((s, i) => [
    { i, ende: 'a' as const, p: s.a, r: richtung(s) },
    { i, ende: 'b' as const, p: s.b, r: richtung(s) },
  ]);
  const eltern = pkt.map((_, i) => i);
  const wurzel = (i: number): number => {
    while (eltern[i] !== i) {
      eltern[i] = eltern[eltern[i]!]!;
      i = eltern[i]!;
    }
    return i;
  };
  for (let i = 0; i < pkt.length; i++) {
    for (let j = i + 1; j < pkt.length; j++) {
      if (abstand(pkt[i]!.p, pkt[j]!.p) <= fang) eltern[wurzel(i)] = wurzel(j);
    }
  }
  const gruppen = new Map<number, typeof pkt>();
  pkt.forEach((x, i) => {
    const w = wurzel(i);
    if (!gruppen.has(w)) gruppen.set(w, []);
    gruppen.get(w)!.push(x);
  });
  const mittel = (werte: number[]) => werte.reduce((s, x) => s + x, 0) / werte.length;
  const aus = waende.map((s) => ({ ...s }));
  for (const g of gruppen.values()) {
    if (g.length < 2) continue;
    const v = g.filter((x) => x.r === 'v');
    const h = g.filter((x) => x.r === 'h');
    const ziel = { x: mittel((v.length ? v : g).map((x) => x.p.x)), y: mittel((h.length ? h : g).map((x) => x.p.y)) };
    for (const x of g) aus[x.i]![x.ende] = ziel;
  }
  return aus.filter((s) => abstand(s.a, s.b) >= KI_MIN_WAND);
}

const schluessel = (p: Punkt) => `${Math.round(p.x * 1000)}|${Math.round(p.y * 1000)}`;

/**
 * Loose wall ends (no other wall end at the same point) are moved along their own direction onto the
 * nearest wall within `fang`: short walls are extended to a wall they almost touch (T-junction, corner),
 * walls that overshoot a wall slightly are trimmed back to it. The wall keeps its direction.
 */
export function verlaengereEnden(waende: KiStrecke[], fang = KI_FANG): KiStrecke[] {
  const aus = waende.map((s) => ({ ...s }));
  const zaehle = () => {
    const n = new Map<string, number>();
    for (const s of aus) for (const p of [s.a, s.b]) n.set(schluessel(p), (n.get(schluessel(p)) ?? 0) + 1);
    return n;
  };
  for (let i = 0; i < aus.length; i++) {
    for (const ende of ['a', 'b'] as const) {
      const anzahl = zaehle();
      const s = aus[i]!;
      const p = s[ende];
      if ((anzahl.get(schluessel(p)) ?? 0) > 1) continue;
      const anderes = ende === 'a' ? s.b : s.a;
      const r = normiert(minus(p, anderes));
      const laenge = abstand(p, anderes);
      let best: { ziel: Punkt; d: number; ecke?: { j: number; ende: 'a' | 'b' } } | null = null;
      for (let j = 0; j < aus.length; j++) {
        if (j === i) continue;
        const t = aus[j]!;
        const st = minus(t.b, t.a);
        const lt = Math.hypot(st.x, st.y);
        if (lt < 1e-9) continue;
        const x = schnittGeraden(p, r, t.a, st);
        if (!x) continue;
        const d = skalar(minus(x, p), r); // > 0 extends, < 0 trims
        if (Math.abs(d) > fang || laenge + d < KI_MIN_WAND) continue;
        const u = skalar(minus(x, t.a), st) / (lt * lt);
        const rand = fang / lt;
        if (u < -rand || u > 1 + rand) continue;
        let ziel = x;
        let ecke: { j: number; ende: 'a' | 'b' } | undefined;
        if (u < 0 || u > 1) {
          // beyond the end of the other wall: a corner. A loose end there is moved to the corner as well,
          // otherwise this end docks onto that end.
          const tEnde = u < 0 ? 'a' : 'b';
          if ((anzahl.get(schluessel(t[tEnde])) ?? 0) > 1) ziel = t[tEnde];
          else ecke = { j, ende: tEnde };
        }
        if (!best || Math.abs(d) < Math.abs(best.d)) best = { ziel, d, ...(ecke ? { ecke } : {}) };
      }
      if (!best) continue;
      s[ende] = best.ziel;
      if (best.ecke) aus[best.ecke.j]![best.ecke.ende] = best.ziel;
    }
  }
  return aus.filter((s) => abstand(s.a, s.b) >= KI_MIN_WAND);
}

/** Steps 1–5: cleaned wall lines in plan metres, plus openings and room points. */
export function bereinigeVorschlag(v: GrundrissVorschlag, g: Lage, o: KiOptionen = {}): KiImPlan & { verworfen: number } {
  const fang = o.fang ?? KI_FANG;
  const roh = vorschlagImPlan(v, g);
  const lang = roh.waende.filter((s) => abstand(s.a, s.b) >= KI_MIN_WAND);
  const gerade = lang.map((s) => begradige(s, o.geradeGrad ?? KI_GERADE_GRAD));
  const geschlossen = schliesseLuecken(gerade, roh.oeffnungen, fang);
  const waende = verlaengereEnden(vereineEnden(geschlossen, fang), fang);
  return { ...roh, waende, verworfen: roh.waende.length - lang.length };
}

// ---------- suggestion -> project ----------

function eindeutig(basis: string, vergeben: ReadonlySet<string>): string {
  if (!vergeben.has(basis)) return basis;
  for (let i = 2; ; i++) {
    const n = `${basis.slice(0, NAME_MAX - String(i).length - 1)} ${i}`;
    if (!vergeben.has(n)) return n;
  }
}

/**
 * Applies the suggestion to the project: walls, openings and rooms are REPLACED (the floor plan
 * placement, name, heights, ceiling/floor electrical points and furniture stay). Needs `p.grundriss`.
 * Pure; the store wraps it in `aendere` (one undo step, room detection).
 */
export function wendeVorschlagAn(p: Projekt, v: GrundrissVorschlag, o: KiOptionen = {}): KiUebernahme {
  const g = p.grundriss;
  if (!g) throw new Error('Kein Grundriss');
  const plan = bereinigeVorschlag(v, g, o);
  let q: Projekt = {
    ...p,
    knoten: [],
    waende: [],
    oeffnungen: [],
    raeume: [],
    wandSeiten: [],
    elektro: p.elektro.filter((e) => e.ort !== 'wand'),
  };
  // long walls first: shorter pieces then dock onto them
  const sortiert = [...plan.waende].sort((x, y) => abstand(y.a, y.b) - abstand(x.a, x.b));
  for (const s of sortiert) q = fuegeWandHinzu(q, s.a, s.b, { dicke: WANDDICKE[s.art], art: s.art }, 0.02).projekt;
  // a straight wall the model split into pieces (or a closed gap) becomes one wall again
  for (const k of [...q.knoten]) {
    if (q.knoten.some((x) => x.id === k.id) && waendeAnKnoten(q, k.id).length === 2) q = verschmelzeKollineare(q, k.id);
  }
  q = mitRaeumen(q);

  let oeffnungen = 0;
  for (const x of plan.oeffnungen) {
    const grenzen = KI_BREITE[x.art];
    const breite = Number.isFinite(x.breite) && x.breite > 0 ? Math.min(Math.max(x.breite, grenzen.min), grenzen.max) : OEFFNUNG_STANDARD[x.art].breite;
    const r = platziereOeffnung(q, x.art, x.punkt, Math.max(KI_OEFFNUNG_RADIUS, KI_FANG), { breite: Number(breite.toFixed(3)) });
    if (!r.ok) continue;
    q = r.projekt;
    oeffnungen++;
  }

  const suche = raumSucher(q);
  const umbenannt = new Map<string, string>();
  const vergeben = new Set<string>();
  for (const r of plan.raeume) {
    const raum = r.name ? suche(r.punkt) : undefined;
    if (!raum || umbenannt.has(raum.id)) continue;
    const name = eindeutig(r.name, vergeben);
    vergeben.add(name);
    umbenannt.set(raum.id, name);
  }
  // rooms without a name from the suggestion keep their suggested name, numbered if it is taken
  const raeume = q.raeume.map((raum) => {
    const n = umbenannt.get(raum.id);
    if (n) return { ...raum, name: n };
    const name = eindeutig(raum.name, vergeben);
    vergeben.add(name);
    return name === raum.name ? raum : { ...raum, name };
  });
  q = { ...q, raeume };

  return {
    projekt: q,
    waende: q.waende.length,
    oeffnungen,
    raeume: q.raeume.length,
    raumNamen: q.raeume.filter((r) => umbenannt.has(r.id)).map((r) => r.name),
    uebersprungen: { waende: plan.verworfen, oeffnungen: plan.oeffnungen.length - oeffnungen, raeume: plan.raeume.length - umbenannt.size },
  };
}

/** Preview for the 2D editor: the suggestion as it would be taken over, on an empty plan. */
export function kiVorschau(v: GrundrissVorschlag, g: Grundriss, o: KiOptionen = {}): KiUebernahme {
  return wendeVorschlagAn({ ...leeresProjekt(), grundriss: g }, v, o);
}

