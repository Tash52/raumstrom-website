// Server-side PDF summary of a planner submission (SECURITY-REPORT P6-H-1): the server never forwards a
// PDF from the client. It builds the summary itself from the checked, normalised project
// (pruefeProjektJson -> parseProjekt) with the planner's own writer (erzeugeZusammenfassung, passive
// content only: no links, annotations, forms, scripts or embedded files) and node:zlib.
// Free text from the project is cut to one short line (P6-L-2): the confirmation goes to an address the
// sender typed in, so it must not carry arbitrary text. The confirmation copy omits the customer message.
// Catalogue ids are checked before (uploads/projekt-katalog.ts): only catalogue names reach the PDF.
import { promisify } from 'node:util';
import { deflate } from 'node:zlib';
import type { SchriftSchnitt } from '../export/pdf/schrift.ts';
import { erzeugeZusammenfassung } from '../export/pdf/zusammenfassung.ts';
import type { Projekt } from '../geometry/index.ts';

const deflateAsync = promisify(deflate);

/** Character limits for free text from the project in the PDF. */
export const PDF_FREITEXT = { projektName: 40, raumName: 30 } as const;

/** Single line, without control/format characters, at most `max` characters (code points). */
export function kurzeZeile(s: string, max: number): string {
  return Array.from(s.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim())
    .slice(0, max)
    .join('')
    .trim();
}

/** Copy of the project with shortened free text (project and room names); nothing else changes. */
export function pdfProjekt(p: Projekt): Projekt {
  return {
    ...p,
    name: kurzeZeile(p.name, PDF_FREITEXT.projektName),
    raeume: p.raeume.map((r) => ({ ...r, name: kurzeZeile(r.name, PDF_FREITEXT.raumName) || 'Raum' })),
  };
}

export interface PlanerPdfOptionen {
  /**
   * Customer message for the mail to RAUMSTROM. Omitted (null) for the confirmation copy: the section
   * "Ihre Nachricht" is then left out entirely (mitNachricht: false).
   */
  nachricht: string | null;
  datum: Date;
  schriften: Record<SchriftSchnitt, Uint8Array>;
}

export async function erzeugePlanerPdf(projekt: Projekt, o: PlanerPdfOptionen): Promise<Buffer> {
  const pdf = await erzeugeZusammenfassung({
    projekt: pdfProjekt(projekt),
    nachricht: o.nachricht ?? '',
    mitNachricht: o.nachricht !== null,
    datum: o.datum,
    schriften: o.schriften,
    deflate: async (d) => new Uint8Array(await deflateAsync(d)),
  });
  return Buffer.from(pdf.buffer, pdf.byteOffset, pdf.byteLength);
}
