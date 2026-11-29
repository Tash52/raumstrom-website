// Camera set-ups of the four renders (RENDER_ANSICHTEN: iso, draufsicht, perspektive-1, perspektive-2).
// Pure TS (no three.js): positions in three.js world coordinates (plan x -> x, height -> y, plan y -> z).
import { RENDER_ANSICHTEN, type RenderAnsicht } from '../../components/forms/planer-schnittstelle.ts';
import { type Projekt, type Punkt, abstand, knotenMap, punktImPolygon, raumHoehe, raumPolygon, schwerpunkt } from '../geometry/index.ts';

export type Vec3 = [number, number, number];

export type Kamera =
  | { id: RenderAnsicht; art: 'perspektive'; position: Vec3; ziel: Vec3; fov: number; decken: boolean }
  | { id: RenderAnsicht; art: 'ortho'; mitte: Vec3; halbeBreite: number; halbeHoehe: number; hoehe: number; decken: false };

export const AUGENHOEHE_RENDER = 1.6;

function grenzen(p: Projekt) {
  if (!p.knoten.length) return { min: { x: 0, y: 0 }, max: { x: 5, y: 4 } };
  return {
    min: { x: Math.min(...p.knoten.map((k) => k.x)), y: Math.min(...p.knoten.map((k) => k.y)) },
    max: { x: Math.max(...p.knoten.map((k) => k.x)), y: Math.max(...p.knoten.map((k) => k.y)) },
  };
}

/** View from a room corner across the room (eye height), or null if the room is degenerate. */
function raumBlick(poly: Punkt[], hoehe: number, ecke: Punkt): { position: Vec3; ziel: Vec3 } | null {
  const m = schwerpunkt(poly);
  const d = abstand(ecke, m);
  if (d < 0.5) return null;
  // step from the corner towards the centre: about 0.45 m, at most a fifth of the way
  let t = Math.min(0.2, 0.45 / d);
  let pos = { x: ecke.x + (m.x - ecke.x) * t, y: ecke.y + (m.y - ecke.y) * t };
  while (!punktImPolygon(pos, poly) && t < 0.9) {
    t += 0.1;
    pos = { x: ecke.x + (m.x - ecke.x) * t, y: ecke.y + (m.y - ecke.y) * t };
  }
  if (!punktImPolygon(pos, poly)) pos = m;
  const ziel = { x: pos.x + (m.x - pos.x) * 2, y: pos.y + (m.y - pos.y) * 2 };
  const auge = Math.min(AUGENHOEHE_RENDER, hoehe - 0.3);
  return { position: [pos.x, auge, pos.y], ziel: [ziel.x, auge * 0.7, ziel.y] };
}

/** Cameras for the given image aspect (width / height), in the order of RENDER_ANSICHTEN. */
export function renderKameras(p: Projekt, aspekt = 4 / 3): Kamera[] {
  const g = grenzen(p);
  const cx = (g.min.x + g.max.x) / 2;
  const cz = (g.min.y + g.max.y) / 2;
  const bx = g.max.x - g.min.x;
  const bz = g.max.y - g.min.y;
  const groesse = Math.hypot(bx, bz, p.standardHoehe);
  const d = Math.max(6, groesse * 1.05) / Math.min(1, Math.max(0.62, aspekt / 1.3));
  const iso: Kamera = { id: 'iso', art: 'perspektive', position: [cx + d * 0.55, d * 0.85, cz + d * 0.75], ziel: [cx, 0, cz], fov: 50, decken: false };
  const rand = 0.6;
  let hb = bx / 2 + rand;
  let hh = bz / 2 + rand;
  if (hb / hh < aspekt) hb = hh * aspekt;
  else hh = hb / aspekt;
  const drauf: Kamera = { id: 'draufsicht', art: 'ortho', mitte: [cx, 0, cz], halbeBreite: hb, halbeHoehe: hh, hoehe: p.standardHoehe + 20, decken: false };

  const km = knotenMap(p);
  const raeume = [...p.raeume].sort((a, b) => b.flaeche - a.flaeche);
  const blicke: Array<{ position: Vec3; ziel: Vec3 }> = [];
  const ersterRaum = raeume[0];
  if (ersterRaum) {
    const poly = raumPolygon(p, ersterRaum.knoten, km);
    const m = schwerpunkt(poly);
    const ecke1 = poly.reduce((a, b) => (abstand(b, m) > abstand(a, m) ? b : a));
    const b1 = raumBlick(poly, raumHoehe(p, ersterRaum), ecke1);
    if (b1) blicke.push(b1);
    const zweiter = raeume[1];
    if (zweiter) {
      const poly2 = raumPolygon(p, zweiter.knoten, km);
      const m2 = schwerpunkt(poly2);
      const b2 = raumBlick(poly2, raumHoehe(p, zweiter), poly2.reduce((a, b) => (abstand(b, m2) > abstand(a, m2) ? b : a)));
      if (b2) blicke.push(b2);
    }
    if (blicke.length < 2) {
      const ecke2 = poly.reduce((a, b) => (abstand(b, ecke1) > abstand(a, ecke1) ? b : a));
      const b2 = raumBlick(poly, raumHoehe(p, ersterRaum), ecke2);
      if (b2) blicke.push(b2);
    }
  }
  // no rooms (or degenerate ones): views from the other sides
  const ersatz: Array<{ position: Vec3; ziel: Vec3 }> = [
    { position: [cx - d * 0.6, d * 0.7, cz - d * 0.7], ziel: [cx, 0, cz] },
    { position: [cx + d * 0.75, d * 0.45, cz - d * 0.6], ziel: [cx, 0, cz] },
  ];
  while (blicke.length < 2) blicke.push(ersatz[blicke.length]!);
  const innen = Boolean(ersterRaum);
  const persp = blicke.map((b, i): Kamera => ({
    id: RENDER_ANSICHTEN[2 + i]!.id,
    art: 'perspektive',
    position: b.position,
    ziel: b.ziel,
    fov: innen && b !== ersatz[0] && b !== ersatz[1] ? 70 : 50,
    decken: innen && b !== ersatz[0] && b !== ersatz[1],
  }));
  return [iso, drauf, ...persp];
}
