// Checks a file dropped into the viewer /planer/ansehen/ before three.js parses it (P6-L-3). Pure TS
// (no three, no DOM besides Blob): reuses the server's checkers from src/lib/uploads/ and the contract
// limits, plus the GLB memory bounds of the planner export (glbSpeicherGrenzen).
import type { Projekt } from '../../lib/geometry/index.ts';
import { leseProjektText } from '../../lib/export/projekt-datei.ts';
import { glbSpeicherGrenzen } from '../../lib/export/glb.ts';
import { LIMITS, SIGNATUR } from '../../components/forms/planer-schnittstelle.ts';
import { pruefeGlb } from '../../lib/uploads/glb.ts';
import { pruefeProjektJson } from '../../lib/uploads/projekt-json.ts';

const mib = (b: number) => `${Math.round(b / 1024 / 1024)} MB`;

/** Checked file, ready to load (nothing parsed by three yet). */
export type Geprueft = { art: 'glb'; daten: ArrayBuffer } | { art: 'json'; projekt: Projekt };

/** Size limit by type first (only the 4-byte signature is read), then the shared server checks. */
export async function pruefeDatei(datei: Blob): Promise<Geprueft> {
  const kopf = new Uint8Array(await datei.slice(0, 4).arrayBuffer());
  const istGlb = SIGNATUR.glb.magic.every((b, i) => kopf[i] === b);
  const max = istGlb ? LIMITS.modell.maxBytes : LIMITS.projekt.maxBytes;
  if (datei.size > max) throw new Error(`Die Datei ist zu groß (${istGlb ? 'GLB' : 'Projekt-JSON'} höchstens ${mib(max)}).`);
  const daten = new Uint8Array(await datei.arrayBuffer());
  if (istGlb) {
    const g = pruefeGlb(daten);
    if (!g.ok) throw new Error(`Das GLB entspricht nicht dem Raumplaner-Export (${g.grund}).`);
    const grenzen = glbSpeicherGrenzen(g.json, g.binBytes);
    if (grenzen.length) throw new Error(`Das GLB überschreitet die Grenzen des Raumplaner-Exports (${grenzen.slice(0, 3).join(', ')}).`);
    return { art: 'glb', daten: daten.buffer };
  }
  const r = pruefeProjektJson(daten);
  if (r.ok) return { art: 'json', projekt: r.projekt };
  // older project files (v1, local exports) are migrated by the planner's own import
  if (r.grund === 'version') {
    const alt = leseProjektText(new TextDecoder().decode(daten));
    if (alt.ok) return { art: 'json', projekt: alt.projekt };
    throw new Error(alt.fehler.slice(0, 3).join(' '));
  }
  throw new Error(r.grund === 'signatur' || r.grund === 'json' ? 'Die Datei ist weder ein GLB noch eine Projektdatei des Raumplaners.' : 'Die Projektdatei ist ungültig.');
}

