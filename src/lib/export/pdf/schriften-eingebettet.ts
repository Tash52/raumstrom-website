// Fonts for erzeugeZusammenfassung as bytes, bundled into the module (for the Node server, where no
// /_astro/ URL can be fetched and bundled code has no stable file path). Vite inlines the two subset
// TTFs (about 34 KB each) as data URLs; decoded once on first use. The browser keeps fetching the files
// via ?url (src/islands/planner/export/erzeugen.ts), so the planner bundle stays small.
import regularDaten from '../schriften/archivo-regular.ttf?inline';
import boldDaten from '../schriften/archivo-bold.ttf?inline';
import type { SchriftSchnitt } from './schrift.ts';

function dekodiere(datenUrl: string): Uint8Array {
  const komma = datenUrl.indexOf(',');
  if (!datenUrl.startsWith('data:') || komma < 0 || !datenUrl.slice(0, komma).endsWith(';base64')) throw new Error('Schrift nicht eingebettet');
  const bin = atob(datenUrl.slice(komma + 1));
  const aus = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) aus[i] = bin.charCodeAt(i);
  return aus;
}

let cache: Record<SchriftSchnitt, Uint8Array> | null = null;

/** Archivo regular/bold as TTF bytes (the same files the browser loads). */
export function eingebetteteSchriften(): Record<SchriftSchnitt, Uint8Array> {
  cache ??= { regular: dekodiere(regularDaten), bold: dekodiere(boldDaten) };
  return cache;
}
