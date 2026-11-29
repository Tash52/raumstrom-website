// Server-side validation of the planner submission (contract: src/components/forms/planer-schnittstelle.ts).
// Text fields like the contact form (control characters rejected, whitespace normalised); file parts only
// counted and size-checked here, their content is checked later (signature, structure, re-encoding).
import { z } from 'zod';
import { DATEIFELDER, FELD, KENNTNISNAHME_WERT, LIMITS, OBJEKTARTEN, TEXTFELDER, type PlanerFeld } from '../../components/forms/planer-schnittstelle.ts';

export type PlanerFehler = Partial<Record<PlanerFeld, string>>;

const STEUER_EINZEILIG = /[\p{Cc}\u2028\u2029\u202A-\u202E\u2066-\u2069]/u;
const STEUER_MEHRZEILIG = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u2028\u2029\u202A-\u202E\u2066-\u2069]/u;
const T = LIMITS.text;
const MiB = (b: number) => `${Math.round(b / 1024 / 1024)} MB`;

export const PLANER_MELDUNG = {
  name: `Bitte geben Sie Ihren Namen ein (${T.name.min} bis ${T.name.max} Zeichen).`,
  email: 'Bitte geben Sie eine gültige E-Mail-Adresse ein, zum Beispiel name@beispiel.de.',
  telefon: 'Bitte geben Sie die Telefonnummer nur mit Ziffern, Leerzeichen und + ( ) / - ein.',
  ort: `Bitte geben Sie Postleitzahl und Ort des Objekts ein (höchstens ${T.ort.max} Zeichen).`,
  objektart: 'Bitte wählen Sie die Objektart aus der Liste.',
  zeitraum: `Bitte geben Sie den Zeitraum mit höchstens ${T.zeitraum.max} Zeichen an.`,
  nachricht: `Ihre Nachricht darf höchstens ${T.nachricht.max} Zeichen lang sein.`,
  kenntnisnahme: 'Bitte bestätigen Sie, dass Sie die Datenschutzhinweise zur Kenntnis genommen haben.',
  modell: 'Das 3D-Modell konnte nicht übernommen werden. Bitte laden Sie den Planer neu und senden Sie erneut.',
  projekt: 'Die Projektdatei konnte nicht übernommen werden. Bitte laden Sie den Planer neu und senden Sie erneut.',
  zusammenfassung: 'Die PDF-Zusammenfassung konnte nicht übernommen werden. Bitte laden Sie den Planer neu und senden Sie erneut.',
  renders: 'Die Ansichten des Modells konnten nicht übernommen werden. Bitte laden Sie den Planer neu und senden Sie erneut.',
  fotos: 'Bitte wählen Sie nur Fotos im Format JPG, PNG, WebP oder HEIC aus.',
  fotosAnzahl: `Bitte wählen Sie höchstens ${LIMITS.foto.maxAnzahl} Fotos aus.`,
  fotosGroesse: `Ein Foto ist größer als ${MiB(LIMITS.foto.maxBytes)}. Bitte wählen Sie kleinere Dateien.`,
  fotosGesamt: `Alle Fotos zusammen dürfen höchstens ${MiB(LIMITS.foto.maxGesamtBytes)} groß sein.`,
  fotoDefekt: 'Ein Foto konnte nicht gelesen werden. Bitte wählen Sie eine andere Datei.',
  fotoZuGross: 'Ein Foto hat eine zu hohe Auflösung. Bitte wählen Sie eine kleinere Version.',
  dateienGesamt: `Alle Dateien zusammen dürfen höchstens ${MiB(LIMITS.maxDateienGesamtBytes)} groß sein. Bitte verkleinern Sie die Fotos oder lassen Sie sie weg.`,
  altcha: 'Der Spam-Schutz konnte nicht bestätigt werden. Bitte versuchen Sie es erneut.',
  csrf: 'Das Formular ist abgelaufen. Bitte senden Sie es erneut.',
} as const;

const einzeilig = (min: number, max: number, meldung: string) =>
  z
    .string({ error: meldung })
    .refine((s) => !STEUER_EINZEILIG.test(s), meldung)
    .transform((s) => s.trim().replace(/\s+/g, ' '))
    .pipe(z.string().min(min, meldung).max(max, meldung));

const optionalEinzeilig = (max: number, meldung: string) =>
  z
    .string()
    .optional()
    .refine((s) => s === undefined || !STEUER_EINZEILIG.test(s), meldung)
    .transform((s) => (s ?? '').trim().replace(/\s+/g, ' '))
    .pipe(z.string().max(max, meldung));

export const planerSchema = z.object({
  name: einzeilig(T.name.min, T.name.max, PLANER_MELDUNG.name),
  email: z
    .string({ error: PLANER_MELDUNG.email })
    .refine((s) => !STEUER_EINZEILIG.test(s), PLANER_MELDUNG.email)
    .transform((s) => s.trim())
    .pipe(z.email({ error: PLANER_MELDUNG.email }).min(T.email.min, PLANER_MELDUNG.email).max(T.email.max, PLANER_MELDUNG.email)),
  telefon: optionalEinzeilig(T.telefon.max, PLANER_MELDUNG.telefon).refine((s) => s === '' || /^\+?[0-9 ()/.-]{3,40}$/.test(s), PLANER_MELDUNG.telefon),
  ort: einzeilig(T.ort.min, T.ort.max, PLANER_MELDUNG.ort),
  objektart: z.enum(OBJEKTARTEN, { error: PLANER_MELDUNG.objektart }),
  zeitraum: optionalEinzeilig(T.zeitraum.max, PLANER_MELDUNG.zeitraum),
  nachricht: z
    .string()
    .optional()
    .transform((s) => (s ?? '').replace(/\r\n?/g, '\n').trim())
    .pipe(z.string().max(T.nachricht.max, PLANER_MELDUNG.nachricht).refine((s) => !STEUER_MEHRZEILIG.test(s), PLANER_MELDUNG.nachricht)),
  kenntnisnahme: z.literal(KENNTNISNAHME_WERT, { error: PLANER_MELDUNG.kenntnisnahme }),
});
export type PlanerDaten = z.output<typeof planerSchema>;

export interface PlanerDateien {
  modell: File[];
  projekt: File[];
  zusammenfassung: File[];
  renders: File[];
  fotos: File[];
}
export interface PlanerRoh {
  felder: Record<string, string>;
  dateien: PlanerDateien;
}

const TEXT = new Set<string>(TEXTFELDER);
const DATEI = new Set<string>(DATEIFELDER);

/**
 * Splits FormData into single text values and file lists. Unknown fields, repeated text fields, files in
 * text fields and text in file fields are rejected (null): the planner client never sends them.
 */
export function zerlegePlaner(form: FormData): PlanerRoh | null {
  const felder: Record<string, string> = {};
  const dateien: PlanerDateien = { modell: [], projekt: [], zusammenfassung: [], renders: [], fotos: [] };
  for (const [name, wert] of form.entries()) {
    if (DATEI.has(name)) {
      if (typeof wert === 'string') return null;
      if (name === FELD.fotos && wert.size === 0 && wert.name === '') continue; // empty file input
      dateien[name as keyof PlanerDateien].push(wert);
      continue;
    }
    if (!TEXT.has(name) || typeof wert !== 'string' || name in felder) return null;
    felder[name] = wert;
  }
  return { felder, dateien };
}

/** Counts and sizes of the file parts (content is checked later). Messages under the file field. */
export function pruefePlanerDateiLimits(d: PlanerDateien): PlanerFehler {
  const f: PlanerFehler = {};
  const passt = (liste: File[], anzahl: number, max: number) => liste.length === anzahl && liste.every((x) => x.size > 0 && x.size <= max);
  if (!passt(d.modell, LIMITS.modell.anzahl, LIMITS.modell.maxBytes)) f.modell = PLANER_MELDUNG.modell;
  if (!passt(d.projekt, LIMITS.projekt.anzahl, LIMITS.projekt.maxBytes)) f.projekt = PLANER_MELDUNG.projekt;
  if (!passt(d.zusammenfassung, LIMITS.zusammenfassung.anzahl, LIMITS.zusammenfassung.maxBytes)) f.zusammenfassung = PLANER_MELDUNG.zusammenfassung;
  if (!passt(d.renders, LIMITS.render.anzahl, LIMITS.render.maxBytes)) f.renders = PLANER_MELDUNG.renders;
  if (d.fotos.length > LIMITS.foto.maxAnzahl) f.fotos = PLANER_MELDUNG.fotosAnzahl;
  else if (d.fotos.some((x) => x.size === 0)) f.fotos = PLANER_MELDUNG.fotoDefekt;
  else if (d.fotos.some((x) => x.size > LIMITS.foto.maxBytes)) f.fotos = PLANER_MELDUNG.fotosGroesse;
  else if (d.fotos.reduce((s, x) => s + x.size, 0) > LIMITS.foto.maxGesamtBytes) f.fotos = PLANER_MELDUNG.fotosGesamt;
  if (!Object.keys(f).length) {
    const gesamt = [...d.modell, ...d.projekt, ...d.zusammenfassung, ...d.renders, ...d.fotos].reduce((s, x) => s + x.size, 0);
    if (gesamt > LIMITS.maxDateienGesamtBytes) f.fotos = PLANER_MELDUNG.dateienGesamt;
  }
  return f;
}

export function validierePlaner(felder: Record<string, string>): { ok: true; daten: PlanerDaten } | { ok: false; fehler: PlanerFehler } {
  const r = planerSchema.safeParse(felder);
  if (r.success) return { ok: true, daten: r.data };
  const fehler: PlanerFehler = {};
  for (const issue of r.error.issues) {
    const feld = String(issue.path[0] ?? '') as PlanerFeld;
    if (feld in FELD && !fehler[feld]) fehler[feld] = (PLANER_MELDUNG as Record<string, string>)[feld] ?? 'Bitte prüfen Sie diese Angabe.';
  }
  return { ok: false, fehler };
}
