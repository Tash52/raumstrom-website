// Modus B (Grundriss-KI): evaluation of the server answer and the user-facing texts (pure, no DOM).
// Contract: src/components/forms/grundriss-ki-schnittstelle.ts. 404 means "Modus B is off" (flag or key
// missing): the planner falls back to drawing by hand without an error dialog.
import { KI_LIMITS, type GrundrissVorschlag } from '../../../components/forms/grundriss-ki-schnittstelle.ts';
import { pruefeVorschlag } from '../../../lib/geometry/index.ts';

const MB = Math.round(KI_LIMITS.maxBytes / 1024 / 1024);

export const KI_TEXT = {
  nichtVerfuegbar: 'Die automatische Erkennung ist derzeit nicht verfügbar. Bitte zeichnen Sie die Wände selbst nach.',
  einwilligung: 'Bitte bestätigen Sie die Einwilligung, damit das Bild zur Erkennung übermittelt werden darf.',
  sicherheit: 'Die Sicherheitsprüfung ist abgelaufen oder fehlgeschlagen. Bitte versuchen Sie es erneut.',
  spamschutz: 'Der Spam-Schutz konnte nicht geprüft werden. Bitte versuchen Sie es erneut.',
  spamschutzLaeuft: 'Der Spam-Schutz ist noch nicht fertig. Bitte senden Sie das Bild in einigen Sekunden erneut.',
  gross: `Das Bild ist zu groß für die automatische Erkennung (höchstens ${MB} MB).`,
  bild: 'Das Bild konnte für die Erkennung nicht verarbeitet werden. Bitte zeichnen Sie die Wände selbst nach.',
  ausgelastet: 'Die automatische Erkennung ist gerade nicht möglich. Bitte versuchen Sie es später erneut oder zeichnen Sie die Wände selbst nach.',
  fehlgeschlagen: 'Der Grundriss konnte nicht automatisch erkannt werden. Bitte zeichnen Sie die Wände selbst nach.',
  zeit: 'Die automatische Erkennung hat zu lange gedauert. Bitte versuchen Sie es später erneut oder zeichnen Sie die Wände selbst nach.',
  netz: 'Die Verbindung ist fehlgeschlagen. Bitte prüfen Sie Ihre Internetverbindung und versuchen Sie es erneut.',
  langsam: 'Die Verbindung ist zu langsam, um das Bild zu senden. Bitte versuchen Sie es später erneut oder zeichnen Sie die Wände selbst nach.',
  leer: 'Im Bild wurden keine Wände erkannt. Bitte zeichnen Sie die Wände selbst nach.',
  abgebrochen: 'Die Erkennung wurde abgebrochen.',
} as const;

export type KiAuswertung =
  | { ok: true; vorschlag: GrundrissVorschlag }
  /** `nicht-verfuegbar`: hide Modus B; `einwilligung`: show at the checkbox; `fehler`: show, retry allowed. */
  | { ok: false; art: 'nicht-verfuegbar' | 'einwilligung' | 'fehler'; text: string };

const fehler = (text: string): KiAuswertung => ({ ok: false, art: 'fehler', text });

/** Maps HTTP status and JSON body of POST /api/floorplan/analyze to a result (unit-tested). */
export function werteKiAntwortAus(status: number, json: unknown): KiAuswertung {
  const body = (typeof json === 'object' && json !== null ? json : {}) as { ok?: unknown; vorschlag?: unknown; fehler?: Record<string, unknown> };
  if (status === 200 && body.ok === true) {
    const v = pruefeVorschlag(body.vorschlag);
    if (!v) return fehler(KI_TEXT.fehlgeschlagen);
    if (!v.waende.length) return fehler(KI_TEXT.leer);
    return { ok: true, vorschlag: v };
  }
  switch (status) {
    case 404:
      return { ok: false, art: 'nicht-verfuegbar', text: KI_TEXT.nichtVerfuegbar };
    case 403:
      // CSRF token, ALTCHA or origin: a new attempt fetches fresh tokens
      return fehler(KI_TEXT.sicherheit);
    case 413:
      return fehler(KI_TEXT.gross);
    case 422:
      if (body.fehler && 'einwilligung' in body.fehler) return { ok: false, art: 'einwilligung', text: KI_TEXT.einwilligung };
      return fehler(KI_TEXT.bild);
    case 408:
    case 504:
      return fehler(KI_TEXT.zeit);
    case 429:
    case 503:
      return fehler(KI_TEXT.ausgelastet);
    default:
      return fehler(KI_TEXT.fehlgeschlagen);
  }
}

/** Text for a request that did not get an answer (network, client timeout, slow upload, user abort). */
export function kiVerbindungsText(grund: 'netz' | 'zeit' | 'zu-langsam' | 'abgebrochen'): string {
  return { netz: KI_TEXT.netz, zeit: KI_TEXT.zeit, 'zu-langsam': KI_TEXT.langsam, abgebrochen: KI_TEXT.abgebrochen }[grund];
}

const zahlwort = (n: number, eins: string, mehr: string) => `${n} ${n === 1 ? eins : mehr}`;

/** "7 Wände, 1 Tür, 2 Fenster, 2 Räume" */
export function kiZusammenfassung(z: { waende: number; tueren: number; fenster: number; raeume: number }): string {
  return [
    zahlwort(z.waende, 'Wand', 'Wände'),
    zahlwort(z.tueren, 'Tür', 'Türen'),
    zahlwort(z.fenster, 'Fenster', 'Fenster'),
    zahlwort(z.raeume, 'Raum', 'Räume'),
  ].join(', ');
}
