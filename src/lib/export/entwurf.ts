// Draft on this device (Briefing 7.4): only after an explicit click on "Entwurf auf diesem Gerät
// speichern", never automatically. localStorage access can throw (private mode, blocked storage, quota),
// so every access is wrapped. The floor plan image is not stored (project JSON only).
import { type Projekt, parseProjekt } from '../geometry/index.ts';

export const ENTWURF_SCHLUESSEL = 'raumstrom-raumplaner-entwurf';

export interface Speicher {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

/** window.localStorage or null (the getter itself throws when storage is blocked). */
export function lokalerSpeicher(): Speicher | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

interface Gespeichert {
  art: 'raumstrom-entwurf';
  gespeichertAm: string;
  projekt: unknown;
}

export type EntwurfErgebnis = { ok: true; gespeichertAm: string } | { ok: false; fehler: string };

export function speichereEntwurf(p: Projekt, speicher: Speicher | null = lokalerSpeicher(), jetzt = new Date()): EntwurfErgebnis {
  if (!speicher) return { ok: false, fehler: 'Ihr Browser erlaubt hier kein lokales Speichern. Exportieren Sie das Projekt stattdessen als Datei.' };
  const daten: Gespeichert = { art: 'raumstrom-entwurf', gespeichertAm: jetzt.toISOString(), projekt: p };
  try {
    speicher.setItem(ENTWURF_SCHLUESSEL, JSON.stringify(daten));
    return { ok: true, gespeichertAm: daten.gespeichertAm };
  } catch {
    return { ok: false, fehler: 'Der Entwurf konnte nicht gespeichert werden (Speicher voll oder gesperrt). Exportieren Sie das Projekt stattdessen als Datei.' };
  }
}

export type EntwurfLaden = { ok: true; projekt: Projekt; gespeichertAm: string } | { ok: false; fehler: string } | null;

/** null: no draft stored. */
export function ladeEntwurf(speicher: Speicher | null = lokalerSpeicher()): EntwurfLaden {
  if (!speicher) return null;
  let text: string | null;
  try {
    text = speicher.getItem(ENTWURF_SCHLUESSEL);
  } catch {
    return null;
  }
  if (!text) return null;
  try {
    const d = JSON.parse(text) as Partial<Gespeichert>;
    if (d?.art !== 'raumstrom-entwurf' || typeof d.gespeichertAm !== 'string') return { ok: false, fehler: 'Der gespeicherte Entwurf ist unlesbar.' };
    const r = parseProjekt(d.projekt);
    return r.ok ? { ok: true, projekt: r.projekt, gespeichertAm: d.gespeichertAm } : { ok: false, fehler: 'Der gespeicherte Entwurf passt nicht zu dieser Version des Raumplaners.' };
  } catch {
    return { ok: false, fehler: 'Der gespeicherte Entwurf ist unlesbar.' };
  }
}

/** Date of the stored draft without parsing the whole project (start screen), or null. */
export function entwurfDatum(speicher: Speicher | null = lokalerSpeicher()): string | null {
  const r = ladeEntwurf(speicher);
  return r?.ok ? r.gespeichertAm : null;
}

export function loescheEntwurf(speicher: Speicher | null = lokalerSpeicher()): boolean {
  if (!speicher) return false;
  try {
    speicher.removeItem(ENTWURF_SCHLUESSEL);
    return true;
  } catch {
    return false;
  }
}

/** "29.11.2026, 14:05" */
export const datumZeit = (iso: string) =>
  new Date(iso).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
