// Project JSON as a file (export/import, Briefing 7.4). Versioned schema from lib/geometry
// (serialisiere/parseProjekt, v1 is migrated on import). The floor plan image is never part of the file.
import { LIMITS } from '../../components/forms/planer-schnittstelle.ts';
import { type LadeErgebnis, type Projekt, parseProjekt, serialisiere } from '../geometry/index.ts';

export const PROJEKT_MIME = 'application/json';

/** File-name safe date stamp, e.g. 2026-11-29. */
export const datumStempel = (d = new Date()) => d.toISOString().slice(0, 10);

export function projektDateiName(p: Projekt, d = new Date()): string {
  const name = p.name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  return `raumplan-${name || 'projekt'}-${datumStempel(d)}.json`;
}

/** UTF-8 bytes of the project JSON (v2, compact, no BOM). */
export function projektBytes(p: Projekt): Uint8Array {
  return new TextEncoder().encode(serialisiere(p));
}

/** Parse imported text: strips a BOM, checks the size, then JSON.parse + parseProjekt. */
export function leseProjektText(text: string): LadeErgebnis {
  const t = text.replace(/^﻿/, '');
  if (new TextEncoder().encode(t).length > LIMITS.projekt.maxBytes) return { ok: false, fehler: ['Die Datei ist zu groß für eine Projektdatei.'] };
  if (!t.trimStart().startsWith('{')) return { ok: false, fehler: ['Die Datei ist keine Projektdatei des Raumplaners.'] };
  let roh: unknown;
  try {
    roh = JSON.parse(t);
  } catch {
    return { ok: false, fehler: ['Die Datei ist kein gültiges JSON.'] };
  }
  return parseProjekt(roh);
}

export async function leseProjektDatei(datei: Blob): Promise<LadeErgebnis> {
  if (datei.size > LIMITS.projekt.maxBytes) return { ok: false, fehler: ['Die Datei ist zu groß für eine Projektdatei.'] };
  return leseProjektText(await datei.text());
}
