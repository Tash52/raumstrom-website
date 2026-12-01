// Minimal PDF 1.7 writer (no dependency): pages with vector graphics and text in two embedded TrueType
// fonts (Archivo regular/bold, WinAnsi). Deliberately produces only passive content: no links, no
// annotations, no forms, no JavaScript, no embedded files, no OpenAction. Runs in the browser and in the
// Node server (no DOM; CompressionStream only as the default deflate, injectable).
// Why not pdf-lib: it depends on pako (licence "MIT AND Zlib", outside the project's allow list).
import { METRIK, type SchriftSchnitt } from './schrift.ts';

export type Deflate = (daten: Uint8Array) => Promise<Uint8Array>;

export interface PdfSeite {
  breite: number;
  hoehe: number;
  /** Content stream operators (ASCII). Fonts: /F1 regular, /F2 bold. */
  inhalt: string;
}

export interface PdfEingabe {
  seiten: PdfSeite[];
  schriften: Record<SchriftSchnitt, Uint8Array>;
  titel: string;
  /** Creation date (default: now). */
  datum?: Date;
  /** Compressor for FlateDecode (zlib format). Default: CompressionStream('deflate') if available, else none. */
  deflate?: Deflate | null;
}

/** zlib (RFC 1950) via the Compression Streams API (browsers, Node >= 18). */
export async function deflateNativ(daten: Uint8Array): Promise<Uint8Array> {
  const strom = new Blob([daten as BlobPart]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(strom).arrayBuffer());
}

const ascii = (s: string) => new TextEncoder().encode(s);

/** PDF text string as hex (UTF-16BE with BOM, safe for any character in metadata). */
export function hexText(s: string): string {
  let h = 'FEFF';
  for (let i = 0; i < s.length; i++) h += s.charCodeAt(i).toString(16).padStart(4, '0').toUpperCase();
  return `<${h}>`;
}

function pdfDatum(d: Date): string {
  const z = (n: number) => String(n).padStart(2, '0');
  return `(D:${d.getUTCFullYear()}${z(d.getUTCMonth() + 1)}${z(d.getUTCDate())}${z(d.getUTCHours())}${z(d.getUTCMinutes())}${z(d.getUTCSeconds())}Z)`;
}

export async function schreibePdf(e: PdfEingabe): Promise<Uint8Array> {
  const deflate = e.deflate === undefined ? (typeof CompressionStream === 'function' ? deflateNativ : null) : e.deflate;
  const objekte: Uint8Array[] = []; // index = object number - 1
  const reserviere = () => {
    objekte.push(new Uint8Array());
    return objekte.length;
  };
  const setze = (nr: number, inhalt: string | Uint8Array[]) => {
    const teile = typeof inhalt === 'string' ? [ascii(inhalt)] : inhalt;
    const kopf = ascii(`${nr} 0 obj\n`);
    const fuss = ascii('\nendobj\n');
    const laenge = kopf.length + teile.reduce((s, t) => s + t.length, 0) + fuss.length;
    const out = new Uint8Array(laenge);
    let o = 0;
    for (const t of [kopf, ...teile, fuss]) {
      out.set(t, o);
      o += t.length;
    }
    objekte[nr - 1] = out;
  };
  const strom = async (nr: number, daten: Uint8Array, extra = '') => {
    const z = deflate ? await deflate(daten) : daten;
    const filter = deflate ? ' /Filter /FlateDecode' : '';
    setze(nr, [ascii(`<< /Length ${z.length}${filter}${extra} >>\nstream\n`), z, ascii('\nendstream')]);
  };

  const katalog = reserviere();
  const seitenBaum = reserviere();
  const info = reserviere();

  const schriftNr: Record<SchriftSchnitt, number> = { regular: 0, bold: 0 };
  for (const schnitt of ['regular', 'bold'] as const) {
    const m = METRIK[schnitt];
    const font = reserviere();
    const deskriptor = reserviere();
    const datei = reserviere();
    const daten = e.schriften[schnitt];
    await strom(datei, daten, ` /Length1 ${daten.length}`);
    setze(
      deskriptor,
      `<< /Type /FontDescriptor /FontName /${m.postscriptName} /Flags 32 /FontBBox [${m.bbox.join(' ')}] /ItalicAngle 0 /Ascent ${m.ascent} /Descent ${m.descent} /CapHeight ${m.capHeight} /StemV ${m.stemV} /FontFile2 ${datei} 0 R >>`,
    );
    setze(
      font,
      `<< /Type /Font /Subtype /TrueType /BaseFont /${m.postscriptName} /FirstChar ${m.ersteZeichen} /LastChar 255 /Widths [${m.breiten.join(' ')}] /Encoding /WinAnsiEncoding /FontDescriptor ${deskriptor} 0 R >>`,
    );
    schriftNr[schnitt] = font;
  }
  const ressourcen = `<< /Font << /F1 ${schriftNr.regular} 0 R /F2 ${schriftNr.bold} 0 R >> >>`;

  const kinder: number[] = [];
  for (const s of e.seiten) {
    const seite = reserviere();
    const inhalt = reserviere();
    await strom(inhalt, ascii(s.inhalt));
    setze(seite, `<< /Type /Page /Parent ${seitenBaum} 0 R /MediaBox [0 0 ${zahl(s.breite)} ${zahl(s.hoehe)}] /Resources ${ressourcen} /Contents ${inhalt} 0 R >>`);
    kinder.push(seite);
  }
  setze(seitenBaum, `<< /Type /Pages /Kids [${kinder.map((k) => `${k} 0 R`).join(' ')}] /Count ${kinder.length} >>`);
  setze(katalog, `<< /Type /Catalog /Pages ${seitenBaum} 0 R >>`);
  const datum = pdfDatum(e.datum ?? new Date());
  setze(info, `<< /Title ${hexText(e.titel)} /Producer ${hexText('RAUMSTROM Raumplaner')} /CreationDate ${datum} /ModDate ${datum} >>`);

  // assemble with cross-reference table
  const kopf = new Uint8Array([...ascii('%PDF-1.7\n%'), 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]);
  const offsets: number[] = [];
  let pos = kopf.length;
  for (const o of objekte) {
    offsets.push(pos);
    pos += o.length;
  }
  const xref =
    `xref\n0 ${objekte.length + 1}\n0000000000 65535 f \n` +
    offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('') +
    `trailer\n<< /Size ${objekte.length + 1} /Root ${katalog} 0 R /Info ${info} 0 R >>\nstartxref\n${pos}\n%%EOF\n`;
  const fuss = ascii(xref);
  const out = new Uint8Array(pos + fuss.length);
  out.set(kopf, 0);
  let o = kopf.length;
  for (const ob of objekte) {
    out.set(ob, o);
    o += ob.length;
  }
  out.set(fuss, o);
  return out;
}

/** Number for content streams (max. 2 decimals, no exponent). */
export function zahl(n: number): string {
  if (!Number.isFinite(n)) return '0';
  const r = Math.round(n * 100) / 100;
  return Object.is(r, -0) ? '0' : String(r);
}
