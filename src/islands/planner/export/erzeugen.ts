// Generates all files of a planner request in the browser (Briefing 7.4): GLB, four renders, PDF summary,
// project JSON, plus the optional photos (downscaled). Nothing is uploaded here.
import type { Projekt } from '../../../lib/geometry/index.ts';
import type { PlanerDateien } from '../../../lib/export/anfrage.ts';
import { LIMITS } from '../../../components/forms/planer-schnittstelle.ts';
import { verkleinereBild } from '../../../components/forms/bild-verkleinern.ts';
import { erzeugeZusammenfassung } from '../../../lib/export/pdf/zusammenfassung.ts';
import { projektBytes } from '../../../lib/export/projekt-datei.ts';
import regularUrl from '../../../lib/export/schriften/archivo-regular.ttf?url';
import boldUrl from '../../../lib/export/schriften/archivo-bold.ttf?url';

export type Schritt = 'modell' | 'ansichten' | 'pdf' | 'fotos';

export const SCHRITT_TEXT: Record<Schritt, string> = {
  modell: '3D-Modell wird erstellt …',
  ansichten: 'Ansichten werden gerendert …',
  pdf: 'PDF-Zusammenfassung wird erstellt …',
  fotos: 'Fotos werden verkleinert …',
};

async function ladeSchrift(url: string): Promise<Uint8Array> {
  const r = await fetch(url, { credentials: 'same-origin' });
  if (!r.ok) throw new Error('Schrift fehlt');
  return new Uint8Array(await r.arrayBuffer());
}

let schriften: Promise<{ regular: Uint8Array; bold: Uint8Array }> | null = null;

export async function erzeugePdf(p: Projekt, nachricht: string): Promise<Uint8Array> {
  schriften ??= Promise.all([ladeSchrift(regularUrl), ladeSchrift(boldUrl)]).then(([regular, bold]) => ({ regular, bold }));
  const s = await schriften.catch((e) => {
    schriften = null;
    throw e;
  });
  return erzeugeZusammenfassung({ projekt: p, nachricht, schriften: s });
}

export async function erzeugeDateien(
  p: Projekt,
  eingabe: { nachricht: string; fotos: readonly File[]; webgl: boolean; leicht: boolean },
  melde: (schritt: Schritt, anteil: number) => void,
): Promise<PlanerDateien> {
  melde('modell', 0);
  const { exportiereGlb } = await import('./modell.ts');
  const glb = await exportiereGlb(p);
  const modell = new File([glb as BlobPart], 'raumplan.glb', { type: 'model/gltf-binary' });
  melde('ansichten', 0);
  const { erzeugeRenders } = await import('./renders.ts');
  const renders = await erzeugeRenders(p, { webgl: eingabe.webgl, leicht: eingabe.leicht, fortschritt: (a) => melde('ansichten', a) });
  melde('pdf', 0);
  const pdf = await erzeugePdf(p, eingabe.nachricht);
  const zusammenfassung = new File([pdf as BlobPart], 'raumplan-zusammenfassung.pdf', { type: 'application/pdf' });
  const projekt = new File([projektBytes(p) as BlobPart], 'raumplan-projekt.json', { type: 'application/json' });
  const fotos: File[] = [];
  for (const [i, f] of eingabe.fotos.entries()) {
    melde('fotos', i / Math.max(1, eingabe.fotos.length));
    fotos.push(await verkleinereBild(f, { maxKante: LIMITS.foto.zielKante }));
  }
  return { modell, projekt, zusammenfassung, renders, fotos };
}
