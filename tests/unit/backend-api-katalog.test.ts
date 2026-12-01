// backend-api, Phase 6 Fix-Runde 2: unknown catalogue ids are rejected before the PDF (P6-L-2).
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ELEKTRO_TYPEN } from '../../src/lib/electro/index.ts';
import { ladeVorlage, type Projekt } from '../../src/lib/geometry/index.ts';
import { FENSTER_STILE, GLAESER, MATERIALIEN, MOEBEL, standardRef, TUER_STILE, wendePaketAn, ZARGEN, type Stilpaket } from '../../src/lib/materials/index.ts';
import { unbekannteKatalogId } from '../../src/lib/uploads/projekt-katalog.ts';

const ORDNER = new URL('../../src/content/trends/', import.meta.url);
const PAKETE: Stilpaket[] = readdirSync(ORDNER)
  .filter((f) => f.endsWith('.json') && !f.startsWith('_'))
  .map((f) => ({ id: f.replace(/\.json$/, ''), ...JSON.parse(readFileSync(new URL(f, ORDNER), 'utf8')) }));
const IDS = new Set(PAKETE.map((p) => p.id));
const basis = (): Projekt => ladeVorlage('3-zimmer')!;
const klon = (p: Projekt): Projekt => structuredClone(p);
type Elektro = Projekt['elektro'][number];

describe('unbekannteKatalogId (P6-L-2)', () => {
  it('accepts every style package and every catalogue entry the planner can produce', () => {
    expect(PAKETE.length).toBeGreaterThan(0);
    for (const paket of PAKETE) expect(unbekannteKatalogId(wendePaketAn(basis(), paket, 'alle'), IDS), paket.id).toBeNull();
    const p = klon(basis());
    const r = p.raeume[0]!;
    for (const m of MATERIALIEN) {
      r.gestaltung.wand = standardRef(m.id);
      expect(unbekannteKatalogId(p, IDS), m.id).toBeNull();
    }
    const o = p.oeffnungen[0]!;
    for (const s of [...TUER_STILE, ...FENSTER_STILE]) {
      o.gestaltung = { stil: s.id, zarge: ZARGEN[0]!.id, glas: GLAESER[0]!.id };
      expect(unbekannteKatalogId(p, IDS), s.id).toBeNull();
    }
    p.elektro = ELEKTRO_TYPEN.map((t, i) => ({ id: `e${i + 1}`, typ: t.id, ort: 'decke', x: 1, y: 1 }) as unknown as Elektro);
    p.einrichtung = MOEBEL.map((m, i) => ({ id: `m${i + 1}`, typ: m.id, x: 1, y: 1, drehungGrad: 0, raumId: null }));
    expect(unbekannteKatalogId(p, IDS)).toBeNull();
  });

  it('rejects unknown ids in every place that reaches the PDF', () => {
    const FALSCH = 'ihr-konto-ist-gesperrt.bitte-anrufen-0900-123456';
    const fall = (fn: (p: Projekt) => void, ids: ReadonlySet<string> = IDS) => {
      const p = klon(basis());
      fn(p);
      return unbekannteKatalogId(p, ids);
    };
    const tapete = MATERIALIEN.find((m) => m.optionen.tapete)!.id;
    const fliese = MATERIALIEN.find((m) => m.kategorien.includes('fliesen'))!.id;
    expect(fall((p) => (p.raeume[0]!.gestaltung.boden = { material: FALSCH }))).toBe('raum-material');
    expect(fall((p) => (p.raeume[0]!.gestaltung.wand = { ...standardRef(tapete), muster: FALSCH }))).toBe('raum-material');
    expect(fall((p) => (p.raeume[0]!.gestaltung.fliesen = { ...standardRef(fliese), format: FALSCH }))).toBe('raum-material');
    expect(fall((p) => (p.raeume[0]!.stilpaket = FALSCH))).toBe('stilpaket');
    expect(fall((p) => (p.raeume[0]!.stilpaket = PAKETE[0]!.id), new Set())).toBe('stilpaket');
    expect(fall((p) => (p.wandSeiten = [{ wandId: p.waende[0]!.id, seite: 'links', wand: { material: FALSCH }, fliesen: null }]))).toBe('wandseite-material');
    expect(fall((p) => (p.oeffnungen[0]!.gestaltung = { stil: FALSCH }))).toBe('oeffnung-stil');
    expect(fall((p) => (p.oeffnungen[0]!.gestaltung = { fensterbank: { material: FALSCH } }))).toBe('fensterbank');
    expect(fall((p) => (p.elektro = [{ id: 'e1', typ: FALSCH, ort: 'decke', x: 1, y: 1 } as unknown as Elektro]))).toBe('elektro-typ');
    expect(fall((p) => (p.einrichtung = [{ id: 'm1', typ: FALSCH, x: 1, y: 1, drehungGrad: 0, raumId: null }]))).toBe('moebel-typ');
  });
});
