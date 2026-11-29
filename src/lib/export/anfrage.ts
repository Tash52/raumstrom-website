// Request to POST /api/planner/submit (contract: src/components/forms/planer-schnittstelle.ts).
// Pure helpers: client-side checks (same limits as the server), the multipart body in contract order,
// and the list shown under "Was wird übertragen?". No DOM besides File/FormData.
import {
  FELD,
  KENNTNISNAHME_WERT,
  LIMITS,
  OBJEKTARTEN,
  type Objektart,
  type PlanerAntwort,
  type PlanerFeld,
  RENDER_ANSICHTEN,
} from '../../components/forms/planer-schnittstelle.ts';

export interface PlanerAngaben {
  name: string;
  email: string;
  telefon: string;
  ort: string;
  objektart: Objektart | '';
  zeitraum: string;
  nachricht: string;
  kenntnisnahme: boolean;
  /** Honeypot, must stay empty. */
  website: string;
}

export const leereAngaben = (): PlanerAngaben => ({ name: '', email: '', telefon: '', ort: '', objektart: '', zeitraum: '', nachricht: '', kenntnisnahme: false, website: '' });

export interface PlanerDateien {
  modell: File;
  projekt: File;
  zusammenfassung: File;
  /** Exactly 4, in the order of RENDER_ANSICHTEN. */
  renders: File[];
  fotos: File[];
}

export type Fehler = Partial<Record<PlanerFeld, string>>;

export const OBJEKTART_NAME: Record<Objektart, string> = { wohnung: 'Wohnung', haus: 'Haus', gewerbe: 'Gewerbe' };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const mb = (b: number) => `${(b / 1024 / 1024).toLocaleString('de-DE', { maximumFractionDigits: 1 })} MB`;

/** Human-readable size: "512 KB", "3,4 MB". */
export function groesse(b: number): string {
  if (b < 1024 * 1024) return `${Math.max(1, Math.round(b / 1024)).toLocaleString('de-DE')} KB`;
  return mb(b);
}

/** Text fields (step 1). */
export function pruefeAngaben(a: PlanerAngaben): Fehler {
  const f: Fehler = {};
  const T = LIMITS.text;
  const name = a.name.trim();
  if (name.length < T.name.min) f.name = 'Bitte geben Sie Ihren Namen ein.';
  else if (name.length > T.name.max) f.name = `Bitte höchstens ${T.name.max} Zeichen.`;
  const email = a.email.trim();
  if (!email) f.email = 'Bitte geben Sie Ihre E-Mail-Adresse ein.';
  else if (email.length > T.email.max || !EMAIL.test(email)) f.email = 'Bitte prüfen Sie das Format, zum Beispiel name@beispiel.de.';
  if (a.telefon.trim().length > T.telefon.max) f.telefon = `Bitte höchstens ${T.telefon.max} Zeichen.`;
  const ort = a.ort.trim();
  if (ort.length < T.ort.min) f.ort = 'Bitte geben Sie Postleitzahl und Ort des Objekts an.';
  else if (ort.length > T.ort.max) f.ort = `Bitte höchstens ${T.ort.max} Zeichen.`;
  if (!OBJEKTARTEN.includes(a.objektart as Objektart)) f.objektart = 'Bitte wählen Sie die Objektart.';
  if (a.zeitraum.trim().length > T.zeitraum.max) f.zeitraum = `Bitte höchstens ${T.zeitraum.max} Zeichen.`;
  if (a.nachricht.trim().length > T.nachricht.max) f.nachricht = `Bitte höchstens ${T.nachricht.max} Zeichen.`;
  if (!a.kenntnisnahme) f.kenntnisnahme = 'Bitte bestätigen Sie, dass Sie den Datenschutzhinweis zur Kenntnis genommen haben.';
  return f;
}

/** Photos chosen by the customer (before or after downscaling). */
export function pruefeFotos(fotos: readonly File[]): string | null {
  const L = LIMITS.foto;
  if (fotos.length > L.maxAnzahl) return `Bitte wählen Sie höchstens ${L.maxAnzahl} Fotos aus.`;
  if (fotos.some((d) => d.type && !(L.typen as readonly string[]).includes(d.type))) return 'Bitte wählen Sie nur Bilder im Format JPG, PNG, WebP oder HEIC aus.';
  if (fotos.some((d) => d.size > L.maxBytes)) return `Ein Foto ist größer als ${mb(L.maxBytes)}. Bitte wählen Sie ein kleineres Bild.`;
  if (fotos.reduce((s, d) => s + d.size, 0) > L.maxGesamtBytes) return `Alle Fotos zusammen dürfen höchstens ${mb(L.maxGesamtBytes)} groß sein.`;
  return null;
}

/** Generated files and photos against the contract limits (step 2, before sending). */
export function pruefeDateien(d: PlanerDateien): Fehler {
  const f: Fehler = {};
  if (d.modell.size > LIMITS.modell.maxBytes) f.modell = `Das 3D-Modell ist mit ${groesse(d.modell.size)} zu groß (höchstens ${mb(LIMITS.modell.maxBytes)}).`;
  if (d.projekt.size > LIMITS.projekt.maxBytes) f.projekt = `Die Projektdatei ist zu groß (höchstens ${mb(LIMITS.projekt.maxBytes)}).`;
  if (d.zusammenfassung.size > LIMITS.zusammenfassung.maxBytes) f.zusammenfassung = `Die PDF-Zusammenfassung ist zu groß (höchstens ${mb(LIMITS.zusammenfassung.maxBytes)}).`;
  if (d.renders.length !== LIMITS.render.anzahl) f.renders = `Es werden genau ${LIMITS.render.anzahl} Ansichten benötigt.`;
  else if (d.renders.some((r) => r.size > LIMITS.render.maxBytes)) f.renders = `Eine Ansicht ist größer als ${mb(LIMITS.render.maxBytes)}.`;
  const foto = pruefeFotos(d.fotos);
  if (foto) f.fotos = foto;
  if (!Object.keys(f).length && gesamtBytes(d) > LIMITS.maxDateienGesamtBytes)
    f.fotos = `Alle Dateien zusammen sind größer als ${mb(LIMITS.maxDateienGesamtBytes)}. Bitte verkleinern Sie die Fotos oder lassen Sie einige weg.`;
  return f;
}

export function gesamtBytes(d: PlanerDateien): number {
  return [d.modell, d.projekt, d.zusammenfassung, ...d.renders, ...d.fotos].reduce((s, x) => s + x.size, 0);
}

/** multipart body: text fields, then the files in contract order (renders in RENDER_ANSICHTEN order). */
export function baueFormData(a: PlanerAngaben, d: PlanerDateien, sicherheit: { altcha: string; csrf: string }): FormData {
  const f = new FormData();
  f.append(FELD.name, a.name.trim());
  f.append(FELD.email, a.email.trim());
  f.append(FELD.telefon, a.telefon.trim());
  f.append(FELD.ort, a.ort.trim());
  f.append(FELD.objektart, a.objektart);
  f.append(FELD.zeitraum, a.zeitraum.trim());
  f.append(FELD.nachricht, a.nachricht.trim());
  if (a.kenntnisnahme) f.append(FELD.kenntnisnahme, KENNTNISNAHME_WERT);
  f.append(FELD.altcha, sicherheit.altcha);
  f.append(FELD.csrf, sicherheit.csrf);
  f.append(FELD.website, a.website);
  f.append(FELD.modell, d.modell, 'raumplan.glb');
  f.append(FELD.projekt, d.projekt, 'raumplan-projekt.json');
  f.append(FELD.zusammenfassung, d.zusammenfassung, 'raumplan-zusammenfassung.pdf');
  d.renders.forEach((r, i) => f.append(FELD.renders, r, `${RENDER_ANSICHTEN[i]!.id}.${r.type === 'image/png' ? 'png' : 'webp'}`));
  for (const x of d.fotos) f.append(FELD.fotos, x, x.name);
  return f;
}

export interface UebertragungsZeile {
  feld: PlanerFeld;
  titel: string;
  datei: string;
  bytes: number;
}

/** File list for "Was wird übertragen?". */
export function uebertragungsListe(d: PlanerDateien): UebertragungsZeile[] {
  return [
    { feld: 'modell', titel: '3D-Modell (GLB, Materialien als Katalog-Angaben)', datei: 'raumplan.glb', bytes: d.modell.size },
    { feld: 'projekt', titel: 'Projektdatei (Grundriss, Räume, Gestaltung, Elektro)', datei: 'raumplan-projekt.json', bytes: d.projekt.size },
    { feld: 'zusammenfassung', titel: 'PDF-Zusammenfassung', datei: 'raumplan-zusammenfassung.pdf', bytes: d.zusammenfassung.size },
    ...d.renders.map((r, i) => ({ feld: 'renders' as const, titel: RENDER_ANSICHTEN[i]!.label, datei: `${RENDER_ANSICHTEN[i]!.id}.${r.type === 'image/png' ? 'png' : 'webp'}`, bytes: r.size })),
    ...d.fotos.map((x, i) => ({ feld: 'fotos' as const, titel: `Foto ${i + 1}`, datei: x.name, bytes: x.size })),
  ];
}

/** Server answer -> field errors and general message (unknown fields are dropped). */
export function werteAntwortAus(status: number, antwort: unknown): { ok: true } | { ok: false; fehler: Fehler; nachricht: string } {
  const a = antwort as PlanerAntwort | null;
  if (status >= 200 && status < 300 && a && a.ok === true) return { ok: true };
  const fehler: Fehler = {};
  if (a && a.ok === false && a.fehler && typeof a.fehler === 'object') {
    for (const [k, v] of Object.entries(a.fehler)) if (k in FELD && typeof v === 'string') fehler[k as PlanerFeld] = v;
  }
  const standard =
    status === 413
      ? 'Die Dateien sind zusammen zu groß. Bitte verkleinern Sie die Fotos oder lassen Sie einige weg.'
      : status === 429
        ? 'Zu viele Anfragen in kurzer Zeit. Bitte versuchen Sie es in einigen Minuten erneut.'
        : status === 403
          ? 'Die Sicherheitsprüfung ist abgelaufen. Bitte senden Sie erneut.'
          : 'Ihre Planung konnte nicht gesendet werden. Bitte versuchen Sie es später erneut oder schreiben Sie uns direkt per E-Mail.';
  const nachricht = (a && a.ok === false && typeof a.nachricht === 'string' && a.nachricht) || (Object.keys(fehler).length ? 'Bitte prüfen Sie die markierten Angaben.' : standard);
  return { ok: false, fehler, nachricht };
}
