// Archivo fonts for the server-side PDF summary (planer-pdf.ts). Bundled into the server build from the
// local files in src/lib/export/schriften/ (Vite `?inline`, no runtime file access, no network); the
// same files the planner uses in the browser. Licence: OFL (src/lib/export/schriften/OFL.txt).
import type { SchriftSchnitt } from '../export/pdf/schrift.ts';
import regularDaten from '../export/schriften/archivo-regular.ttf?inline';
import boldDaten from '../export/schriften/archivo-bold.ttf?inline';

/** `?inline` yields a base64 data URL; decode it to the font bytes. */
function bytesAus(dataUrl: string): Uint8Array {
  const komma = dataUrl.indexOf(',');
  if (!dataUrl.startsWith('data:') || komma < 0 || !dataUrl.slice(0, komma).endsWith(';base64')) throw new Error('Schrift nicht eingebettet');
  return new Uint8Array(Buffer.from(dataUrl.slice(komma + 1), 'base64'));
}

let geladen: Record<SchriftSchnitt, Uint8Array> | undefined;

export function serverSchriften(): Record<SchriftSchnitt, Uint8Array> {
  geladen ??= { regular: bytesAus(regularDaten), bold: bytesAus(boldDaten) };
  return geladen;
}
