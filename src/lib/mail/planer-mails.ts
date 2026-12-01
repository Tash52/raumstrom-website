// Mails for a room planner submission. Plain text only. Same header rules as kontakt-mails.ts:
// From is always MAIL_FROM (own domain), the customer appears only as Reply-To in the mail to RAUMSTROM,
// the subject is fixed text plus a fixed label. Attachment names are assigned by the server (ANHANG).
// The confirmation to the customer contains fixed text and the PDF summary the server generated itself
// from the checked project, without the customer message and with shortened names (planer-pdf.ts,
// SECURITY-REPORT P6-H-1/P6-L-2; Briefing 7.4: confirmation with the PDF, no advertising).
import type { SendMailOptions } from 'nodemailer';
import { ANHANG, type Objektart } from '../../components/forms/planer-schnittstelle.ts';
import type { Projekt } from '../geometry/index.ts';
import type { Firma } from '../schemas/index.ts';
import { isPlaceholder } from '../schemas/shared.ts';
import type { PlanerDaten } from '../security/planer-validierung.ts';
import type { NeuesBild } from '../uploads/bild.ts';
import { anzeigeName } from './kontakt-mails.ts';

export const OBJEKTART_TEXT: Record<Objektart, string> = { wohnung: 'Wohnung', haus: 'Haus', gewerbe: 'Gewerbe' };

const zeigbar = (v: string | undefined) => Boolean(v) && !isPlaceholder(v);
const zahl = (n: number) => new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n);

export interface PlanerAnhaenge {
  modell: Buffer;
  projektText: string;
  zusammenfassung: Buffer;
  renders: NeuesBild[];
  fotos: NeuesBild[];
}

export interface PlanerMailKontext {
  firma: Firma;
  mailFrom: string;
  empfaenger: string;
  eingang: Date;
}

/** Room names are free text from the project: single line, no control characters, shortened. */
function einzeilig(s: string, max = 80): string {
  return Array.from(s.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim()).slice(0, max).join('');
}

export function planerAnfrageMail(daten: PlanerDaten, projekt: Projekt, a: PlanerAnhaenge, k: PlanerMailKontext): SendMailOptions {
  const zeit = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Berlin' }).format(k.eingang);
  const flaeche = projekt.raeume.reduce((s, r) => s + r.flaeche, 0);
  const raeume = projekt.raeume.slice(0, 50).map((r) => `- ${einzeilig(r.name) || 'Raum'}: ${zahl(r.flaeche)} m²`);
  if (projekt.raeume.length > 50) raeume.push(`- … und ${projekt.raeume.length - 50} weitere`);
  const zeilen = [
    `Neue Anfrage über den Raumplaner (${zeit} Uhr)`,
    '',
    `Name: ${daten.name}`,
    `E-Mail: ${daten.email}`,
    `Telefon: ${daten.telefon || '–'}`,
    `PLZ/Ort des Objekts: ${daten.ort}`,
    `Objektart: ${OBJEKTART_TEXT[daten.objektart]}`,
    `Gewünschter Zeitraum: ${daten.zeitraum || '–'}`,
    '',
    'Nachricht:',
    daten.nachricht || '–',
    '',
    `Räume (${projekt.raeume.length}, zusammen ${zahl(flaeche)} m², lichte Fläche laut Planer, ohne Gewähr):`,
    ...(raeume.length ? raeume : ['- keine geschlossenen Räume erkannt']),
    `Elektro-Punkte: ${projekt.elektro.length}`,
    '',
    'Anhänge:',
    `- ${ANHANG.modell} (3D-Modell, im internen Viewer /planer/ansehen öffnen)`,
    `- ${a.renders.map((r) => r.dateiname).join(', ')} (Ansichten, vom Server neu kodiert)`,
    `- ${ANHANG.zusammenfassung} (Zusammenfassung, vom Server aus der Projektdatei erstellt)`,
    `- ${ANHANG.projekt} (Projektdatei, im Planer bzw. Viewer wieder einlesbar)`,
    a.fotos.length ? `- ${a.fotos.map((f) => f.dateiname).join(', ')} (Fotos, neu kodiert, Metadaten entfernt)` : '- Fotos: keine',
    '',
    'Datenschutzhinweise zur Kenntnis genommen: ja',
    'Die Planung ist eine unverbindliche Visualisierung des Kunden, Maße ohne Gewähr.',
    '',
    'Antworten Sie direkt auf diese E-Mail, um der anfragenden Person zu schreiben.',
    'Bitte löschen Sie die Anfrage, sobald sie erledigt ist und keine Aufbewahrungspflicht besteht.',
  ];
  return {
    from: { name: `${k.firma.name} Website`, address: k.mailFrom },
    to: k.empfaenger,
    replyTo: { name: anzeigeName(daten.name), address: daten.email },
    subject: `Neue Raumplaner-Anfrage: ${OBJEKTART_TEXT[daten.objektart]}`,
    text: zeilen.join('\n'),
    attachments: [
      { filename: ANHANG.modell, content: a.modell, contentType: 'model/gltf-binary' },
      ...a.renders.map((r) => ({ filename: r.dateiname, content: r.inhalt, contentType: r.typ })),
      { filename: ANHANG.zusammenfassung, content: a.zusammenfassung, contentType: 'application/pdf' },
      { filename: ANHANG.projekt, content: Buffer.from(a.projektText, 'utf8'), contentType: 'application/json' },
      ...a.fotos.map((f) => ({ filename: f.dateiname, content: f.inhalt, contentType: f.typ })),
    ],
    headers: { 'X-Auto-Response-Suppress': 'All' },
    disableFileAccess: true,
    disableUrlAccess: true,
  };
}

/** Confirmation to the customer: fixed text plus the server-generated PDF summary (copy without message). */
export function planerBestaetigungMail(an: string, zusammenfassung: Buffer, k: Pick<PlanerMailKontext, 'firma' | 'mailFrom'>): SendMailOptions {
  const { firma } = k;
  const kontakt = [
    zeigbar(firma.kontakt.telefon_anzeige) ? `Telefon: ${firma.kontakt.telefon_anzeige}` : null,
    zeigbar(firma.kontakt.email) ? `E-Mail: ${firma.kontakt.email}` : null,
    `Web: https://${firma.domain}/`,
  ].filter(Boolean);
  const text = [
    'Guten Tag,',
    '',
    `vielen Dank für Ihre Planung mit dem Raumplaner von ${firma.name}. Wir haben sie erhalten und melden uns bei Ihnen.`,
    '',
    'Im Anhang finden Sie die Zusammenfassung Ihrer Planung. Sie ist eine unverbindliche Visualisierung, die Maße sind ohne Gewähr, sie ist kein Angebot.',
    '',
    'Diese Nachricht wurde automatisch versendet. Falls Sie keine Planung gesendet haben, können Sie diese E-Mail ignorieren.',
    '',
    'Freundliche Grüße',
    firma.name,
    ...kontakt,
    '',
    `Datenschutz: https://${firma.domain}/datenschutz/`,
  ].join('\n');
  return {
    from: { name: firma.name, address: k.mailFrom },
    to: an,
    ...(zeigbar(firma.kontakt.email) ? { replyTo: firma.kontakt.email } : {}),
    subject: `Ihre Planung bei ${firma.name}`,
    text,
    attachments: [{ filename: ANHANG.zusammenfassung, content: zusammenfassung, contentType: 'application/pdf' }],
    headers: { 'Auto-Submitted': 'auto-replied', 'X-Auto-Response-Suppress': 'All' },
    disableFileAccess: true,
    disableUrlAccess: true,
  };
}
