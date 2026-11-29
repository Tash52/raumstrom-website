// Shared fixtures for the export tests (planner-export, Phase 6).
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import {
  type Projekt,
  fuegeEinrichtungHinzu,
  fuegeElektroHinzu,
  gestalteRaeume,
  ladeVorlage,
  mitRaeumen,
  raumPolygon,
  schwerpunkt,
  setzeWandSeite,
} from '../../../src/lib/geometry/index.ts';
import { standardRef } from '../../../src/lib/materials/index.ts';

export const schriften = {
  regular: new Uint8Array(readFileSync('src/lib/export/schriften/archivo-regular.ttf')),
  bold: new Uint8Array(readFileSync('src/lib/export/schriften/archivo-bold.ttf')),
};

/** 2-room template with materials, wall tiles, an accent wall, electrical points and furniture. */
export function beispielProjekt(): Projekt {
  let p = ladeVorlage('2-zimmer')!;
  const [r1, r2] = p.raeume;
  p = gestalteRaeume(p, 'alle', { wand: standardRef('putz.kalk'), boden: standardRef('boden.parkett'), sockelleiste: standardRef('sockel.weiss') });
  p = gestalteRaeume(p, [r2!.id], { fliesen: { ...standardRef('fliese.matt'), fliesenhoehe: 'halbhoch' } });
  const w = p.waende[0]!;
  p = setzeWandSeite(p, w.id, 'links', { wand: { material: 'farbe.matt', farbe: '#7a8b6f' } });
  const m1 = schwerpunkt(raumPolygon(p, r1!.knoten));
  p = fuegeElektroHinzu(p, { typ: 'licht.decke', ort: 'decke', x: m1.x, y: m1.y })!.projekt;
  p = fuegeElektroHinzu(p, { typ: 'steckdose.2fach', ort: 'wand', wandId: w.id, seite: 'links', abstand: 0.6, hoehe: 0.3 })!.projekt;
  p = fuegeElektroHinzu(p, { typ: 'steckdose.2fach', ort: 'wand', wandId: w.id, seite: 'links', abstand: 1.6, hoehe: 0.3 })!.projekt;
  p = fuegeEinrichtungHinzu(p, { typ: 'moebel.sofa', x: m1.x + 0.3, y: m1.y + 0.3, drehungGrad: 0 }).projekt;
  return mitRaeumen(p);
}

/** PDF bytes with all FlateDecode streams inflated (for token checks like the server's). */
export function pdfKlartext(pdf: Uint8Array): string {
  const roh = Buffer.from(pdf).toString('latin1');
  let aus = roh;
  for (const m of roh.matchAll(/stream\n([\s\S]*?)\nendstream/g)) {
    try {
      aus += '\n' + inflateSync(Buffer.from(m[1]!, 'latin1')).toString('latin1');
    } catch {
      /* not compressed */
    }
  }
  return aus;
}
