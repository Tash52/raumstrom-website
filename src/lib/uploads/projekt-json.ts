// Check of the project JSON from the room planner (contract: SIGNATUR.json, LIMITS.projekt).
// Strict UTF-8 without BOM, first non-whitespace byte "{", JSON.parse (size limited by the caller),
// version exactly PROJEKT_VERSION (v1 is not migrated on submit, the client always exports v2),
// then parseProjekt (zod schema + references). The mail gets the normalised serialisation, so unknown
// properties never reach RAUMSTROM.
import { LIMITS, SIGNATUR } from '../../components/forms/planer-schnittstelle.ts';
import { parseProjekt, serialisiere, type Projekt } from '../geometry/index.ts';

export type ProjektFehler = 'signatur' | 'json' | 'version' | 'schema' | 'umfang';
export type ProjektErgebnis = { ok: true; projekt: Projekt; text: string } | { ok: false; grund: ProjektFehler };

const LEER = new Set([0x20, 0x09, 0x0a, 0x0d]);

export function pruefeProjektJson(daten: Uint8Array): ProjektErgebnis {
  if (daten.length > LIMITS.projekt.maxBytes) return { ok: false, grund: 'umfang' };
  if (daten[0] === 0xef && daten[1] === 0xbb && daten[2] === 0xbf) return { ok: false, grund: 'signatur' };
  let i = 0;
  while (i < daten.length && LEER.has(daten[i]!)) i++;
  if (daten[i] !== SIGNATUR.json.erstesZeichen) return { ok: false, grund: 'signatur' };
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(daten);
  } catch {
    return { ok: false, grund: 'signatur' };
  }
  let roh: unknown;
  try {
    roh = JSON.parse(text);
  } catch {
    return { ok: false, grund: 'json' };
  }
  if ((roh as { version?: unknown }).version !== LIMITS.projekt.version) return { ok: false, grund: 'version' };
  const r = parseProjekt(roh);
  if (!r.ok) return { ok: false, grund: 'schema' };
  return { ok: true, projekt: r.projekt, text: serialisiere(r.projekt) };
}
