// Catalogue check of a submitted project (SECURITY-REPORT P6-L-2). The schema only checks the shape of catalogue
// ids (`a.b-c`, <= 60 characters); unknown ids would reach the server-made PDF word for word (beschreibeRef,
// raumMaterialien, elektroStueckliste, legend), also in the confirmation copy to an address the sender typed in.
// So every id must exist in the planner's own catalogues (src/lib/materials, src/lib/electro, read-only use)
// and style packages must be known trend entries. The only remaining free text are the project and room names,
// cut by pdfProjekt (PDF_FREITEXT).
import type { MaterialRef, Projekt } from '../geometry/index.ts';
import { elektroTypVon } from '../electro/index.ts';
import { formatVon, materialVon, moebelVon, musterVon, stilVon, TAPETEN } from '../materials/index.ts';

const tapeteBekannt = (id: string) => TAPETEN.some((t) => t.id === id);

function refBekannt(ref: MaterialRef | null | undefined): boolean {
  if (!ref) return true;
  const m = materialVon(ref.material);
  if (!m) return false;
  if (ref.muster !== undefined && !(m.optionen.tapete ? tapeteBekannt(ref.muster) : musterVon(ref.muster))) return false;
  if (ref.format !== undefined && !formatVon(ref.format)) return false;
  return true;
}

/**
 * Name of the first unknown catalogue reference (for the log, never the value itself), or null if all are known.
 * `stilpakete`: ids of the trend entries (src/content/trends); a missing set accepts no style package.
 */
export function unbekannteKatalogId(p: Projekt, stilpakete: ReadonlySet<string> = new Set()): string | null {
  for (const r of p.raeume) {
    const g = r.gestaltung;
    if (![g.wand, g.boden, g.decke, g.fliesen, g.sockelleiste].every(refBekannt)) return 'raum-material';
    if (r.stilpaket !== null && !stilpakete.has(r.stilpaket)) return 'stilpaket';
  }
  for (const s of p.wandSeiten) if (!refBekannt(s.wand) || !refBekannt(s.fliesen)) return 'wandseite-material';
  for (const o of p.oeffnungen) {
    const g = o.gestaltung;
    if (!g) continue;
    for (const id of [g.stil, g.zarge, g.glas]) if (id !== undefined && !stilVon(id)) return 'oeffnung-stil';
    if (!refBekannt(g.fensterbank)) return 'fensterbank';
  }
  for (const e of p.elektro) if (!elektroTypVon(e.typ)) return 'elektro-typ';
  for (const m of p.einrichtung) if (!moebelVon(m.typ)) return 'moebel-typ';
  return null;
}
