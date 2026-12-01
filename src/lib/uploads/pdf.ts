// NOT USED FOR UPLOADS (SECURITY-REPORT P6-H-1, P6-L-1): since phase 6 fix round the server never accepts
// or forwards a client PDF; it generates the summary itself (src/lib/mail/planer-pdf.ts). This checker is
// kept only as a test-time guard that the planner's own PDF writer stays passive
// (tests/unit/export/server-pruefung.test.ts). It is a blocklist and known to be bypassable
// (comment lines, ID…EI, /FileAttachment without /Type): never use it as a security boundary again.
//
// Former description: check of the PDF summary from the room planner. A PDF cannot be re-encoded, and it is sent back to the
// address entered by the customer (confirmation mail, decision of the orchestrator), so the server only
// accepts passive PDFs: no scripts, actions, links, forms, attachments, multimedia or encryption.
//
// How it works:
// - Signature: "%PDF-" at offset 0 and "%%EOF" within the last 1024 bytes (PDF_SIGNATUR below).
// - A small PDF lexer walks the whole file (names, strings, hex strings, comments, dictionaries, arrays).
//   Every name token is decoded (`#xx` hex escapes, e.g. `/J#61vaScript`) and compared case-insensitively
//   with VERBOTEN. Names inside strings or comments are not names and do not count (no false positives
//   from the customer's message text).
// - Streams: the dictionary before `stream` decides. Streams that may contain PDF objects (object streams:
//   /Type /ObjStm or a /First key) are always inflated and scanned with the same lexer. Other streams
//   are scanned too (content streams), except image XObjects, embedded font programs, XMP metadata and
//   cross-reference streams, which are binary or XML and cannot carry actions.
//   Scanned streams must be unfiltered or /FlateDecode only (no predictor); any other filter chain,
//   external stream data (/F, /FFilter) or broken Flate data is rejected rather than skipped.
// - Decompression is bounded per stream and in total (bombs), and so are nesting depth and stream count.
//
// Limits (documented in docs/agent-reports/6-backend-api.md):
// - A reader that repairs heavily broken files could find objects the lexer reads differently; the lexer
//   is strict where it matters (unterminated strings/dicts and unmatched `stream` are rejected).
// - Streams marked as image/font/XMP/XRef (without /First) are not scanned; a lax reader would have to
//   parse such a stream as an object stream for this to matter, which needs /First.
// - Encrypted PDFs are rejected (/Encrypt), since their strings and streams cannot be inspected.
// - The check finds forbidden *names*; it does not render the PDF. Visible text (e.g. a URL written as
//   text) is not a link and is allowed.
import { promisify } from 'node:util';
import { inflate as inflateCb } from 'node:zlib';
/** Formerly SIGNATUR.pdf in the planner contract. */
const PDF_SIGNATUR = { magic: [0x25, 0x50, 0x44, 0x46, 0x2d], ende: [0x25, 0x25, 0x45, 0x4f, 0x46], endeSuchBytes: 1024 } as const;
/** Formerly LIMITS.zusammenfassung.verboten in the planner contract. */
const VERTRAG_VERBOTEN = ['/JavaScript', '/JS', '/OpenAction', '/AA', '/Launch', '/EmbeddedFile', '/RichMedia', '/XFA', '/URI', '/SubmitForm', '/GoToR'] as const;

const inflate = promisify(inflateCb);

/**
 * Forbidden names: the contract list (VERTRAG_VERBOTEN) plus further active or external
 * content (decision of the orchestrator for phase 6) and /Encrypt.
 */
export const VERBOTEN: readonly string[] = [
  ...VERTRAG_VERBOTEN,
  '/GoToE',
  '/EmbeddedFiles',
  '/AcroForm',
  '/ImportData',
  '/ResetForm',
  '/Rendition',
  '/Movie',
  '/Sound',
  '/Encrypt',
];
const VERBOTEN_KLEIN = new Set(VERBOTEN.map((n) => n.slice(1).toLowerCase()));

export const PDF_GRENZEN = {
  /** Inflated bytes per stream and in total. */
  maxStreamBytes: 16 * 1024 * 1024,
  maxGesamtBytes: 32 * 1024 * 1024,
  maxStreams: 5_000,
  maxTiefe: 64,
} as const;

export type PdfFehler = 'signatur' | 'aktiv' | 'filter' | 'defekt' | 'umfang';
export type PdfErgebnis = { ok: true } | { ok: false; grund: PdfFehler; /** the forbidden name (for tests and the log), never content */ name?: string };

class Abbruch extends Error {
  readonly grund: PdfFehler;
  readonly pdfName: string | undefined;
  constructor(grund: PdfFehler, pdfName?: string) {
    super(grund);
    this.grund = grund;
    this.pdfName = pdfName;
  }
}

// PDF character classes (ISO 32000-1, 7.2.2)
const istLeer = (c: number) => c === 0x00 || c === 0x09 || c === 0x0a || c === 0x0c || c === 0x0d || c === 0x20;
const istTrenner = (c: number) => c === 0x28 || c === 0x29 || c === 0x3c || c === 0x3e || c === 0x5b || c === 0x5d || c === 0x7b || c === 0x7d || c === 0x2f || c === 0x25;
const istHex = (c: number) => (c >= 0x30 && c <= 0x39) || (c >= 0x41 && c <= 0x46) || (c >= 0x61 && c <= 0x66);

type Wert = { t: 'name'; v: string } | { t: 'zahl'; v: number } | { t: 'dict'; v: Map<string, Wert> } | { t: 'array'; v: Wert[] } | { t: 'sonst' };

type Token =
  | { t: 'name'; v: string }
  | { t: 'zahl'; v: number }
  | { t: 'wort'; v: string }
  | { t: 'string' }
  | { t: 'dict<' }
  | { t: 'dict>' }
  | { t: '[' }
  | { t: ']' };

interface Kontext {
  gesamt: number;
  streams: number;
}

class Lexer {
  pos: number;
  readonly b: Uint8Array;
  readonly ende: number;
  constructor(b: Uint8Array, start: number, ende: number) {
    this.b = b;
    this.pos = start;
    this.ende = ende;
  }

  /** Next token; null at the end. Names are checked here, so every name in the file passes this point. */
  naechstes(): Token | null {
    const { b, ende } = this;
    for (;;) {
      while (this.pos < ende && istLeer(b[this.pos]!)) this.pos++;
      if (this.pos >= ende) return null;
      const c = b[this.pos]!;
      if (c === 0x25) {
        // comment up to end of line
        while (this.pos < ende && b[this.pos] !== 0x0a && b[this.pos] !== 0x0d) this.pos++;
        continue;
      }
      if (c === 0x2f) return this.#name();
      if (c === 0x28) return this.#literal();
      if (c === 0x3c) {
        if (b[this.pos + 1] === 0x3c) {
          this.pos += 2;
          return { t: 'dict<' };
        }
        return this.#hex();
      }
      if (c === 0x3e) {
        if (b[this.pos + 1] === 0x3e) {
          this.pos += 2;
          return { t: 'dict>' };
        }
        throw new Abbruch('defekt');
      }
      if (c === 0x5b || c === 0x5d) {
        this.pos++;
        return { t: c === 0x5b ? '[' : ']' };
      }
      if (c === 0x7b || c === 0x7d || c === 0x29) {
        // PostScript calculator braces (functions) or a stray ")" – skip
        this.pos++;
        continue;
      }
      const start = this.pos;
      while (this.pos < ende && !istLeer(b[this.pos]!) && !istTrenner(b[this.pos]!)) this.pos++;
      const wort = String.fromCharCode(...b.subarray(start, Math.min(this.pos, start + 64)));
      if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(wort)) return { t: 'zahl', v: Number(wort) };
      return { t: 'wort', v: wort };
    }
  }

  #name(): Token {
    const { b, ende } = this;
    this.pos++; // "/"
    const bytes: number[] = [];
    while (this.pos < ende) {
      const c = b[this.pos]!;
      if (istLeer(c) || istTrenner(c)) break;
      if (c === 0x23 && this.pos + 2 < ende && istHex(b[this.pos + 1]!) && istHex(b[this.pos + 2]!)) {
        bytes.push(Number.parseInt(String.fromCharCode(b[this.pos + 1]!, b[this.pos + 2]!), 16));
        this.pos += 3;
        continue;
      }
      bytes.push(c);
      this.pos++;
      if (bytes.length > 256) throw new Abbruch('defekt');
    }
    const v = String.fromCharCode(...bytes);
    if (VERBOTEN_KLEIN.has(v.toLowerCase())) throw new Abbruch('aktiv', `/${v}`);
    return { t: 'name', v };
  }

  #literal(): Token {
    const { b, ende } = this;
    this.pos++; // "("
    let tiefe = 1;
    while (this.pos < ende) {
      const c = b[this.pos++]!;
      if (c === 0x5c) {
        this.pos++; // escaped character (also "\(" and "\)")
        continue;
      }
      if (c === 0x28) tiefe++;
      else if (c === 0x29 && --tiefe === 0) return { t: 'string' };
    }
    throw new Abbruch('defekt');
  }

  #hex(): Token {
    const { b, ende } = this;
    this.pos++; // "<"
    while (this.pos < ende) {
      const c = b[this.pos++]!;
      if (c === 0x3e) return { t: 'string' };
      if (!istHex(c) && !istLeer(c)) throw new Abbruch('defekt');
    }
    throw new Abbruch('defekt');
  }
}

/** Reads one value whose first token is `t` (dictionaries and arrays recursively). */
function leseWert(lx: Lexer, t: Token, tiefe: number): Wert {
  if (tiefe > PDF_GRENZEN.maxTiefe) throw new Abbruch('umfang');
  if (t.t === 'name') return t;
  if (t.t === 'zahl') return t;
  if (t.t === 'dict<') {
    const v = new Map<string, Wert>();
    for (;;) {
      const k = lx.naechstes();
      if (!k) throw new Abbruch('defekt');
      if (k.t === 'dict>') return { t: 'dict', v };
      if (k.t !== 'name') {
        // Malformed key (e.g. a number): read and drop the value-like token, keep scanning.
        leseWert(lx, k, tiefe + 1);
        continue;
      }
      const w = lx.naechstes();
      if (!w) throw new Abbruch('defekt');
      if (w.t === 'dict>') return { t: 'dict', v };
      let wert = leseWert(lx, w, tiefe + 1);
      // Indirect reference "n g R": the first number was read, swallow "g R" by peeking.
      if (wert.t === 'zahl') {
        const merk = lx.pos;
        const g = lx.naechstes();
        const r = g?.t === 'zahl' ? lx.naechstes() : null;
        if (g?.t === 'zahl' && r?.t === 'wort' && r.v === 'R') wert = { t: 'sonst' };
        else lx.pos = merk;
      }
      v.set(k.v, wert);
    }
  }
  if (t.t === '[') {
    const v: Wert[] = [];
    for (;;) {
      const e = lx.naechstes();
      if (!e) throw new Abbruch('defekt');
      if (e.t === ']') return { t: 'array', v };
      if (e.t === 'dict>') throw new Abbruch('defekt');
      v.push(leseWert(lx, e, tiefe + 1));
    }
  }
  if (t.t === 'dict>' || t.t === ']') throw new Abbruch('defekt');
  return { t: 'sonst' };
}

const name = (d: Map<string, Wert>, k: string) => {
  const w = d.get(k);
  return w?.t === 'name' ? w.v : undefined;
};

/** Should the stream be scanned? Object streams always; images, fonts, XMP and XRef never. */
function scannen(d: Map<string, Wert>): boolean {
  if (name(d, 'Type') === 'ObjStm' || d.has('First')) return true;
  if (name(d, 'Type') === 'XRef') return false;
  if (name(d, 'Subtype') === 'Image') return false;
  if (name(d, 'Type') === 'Metadata' || name(d, 'Subtype') === 'XML') return false;
  if (d.has('Length1') || d.has('Length2') || d.has('Length3')) return false;
  const st = name(d, 'Subtype');
  if (st === 'Type1C' || st === 'CIDFontType0C' || st === 'OpenType') return false;
  return true;
}

/** Filter chain of a scanned stream: only none or a single FlateDecode without predictor. */
function nurFlate(d: Map<string, Wert>): boolean {
  const f = d.get('Filter');
  let filter: string[];
  if (f === undefined) filter = [];
  else if (f.t === 'name') filter = [f.v];
  else if (f.t === 'array' && f.v.every((x) => x.t === 'name')) filter = f.v.map((x) => (x as { v: string }).v);
  else return false;
  if (filter.length > 1 || (filter.length === 1 && filter[0] !== 'FlateDecode' && filter[0] !== 'Fl')) return false;
  const parms = d.get('DecodeParms') ?? d.get('DP');
  const p = parms?.t === 'array' ? parms.v[0] : parms;
  if (p?.t === 'dict') {
    const pred = p.v.get('Predictor');
    if (pred && (pred.t !== 'zahl' || pred.v > 1)) return false;
  } else if (p !== undefined && p.t !== 'sonst') {
    return false;
  }
  return true;
}

const ENDSTREAM = Buffer.from('endstream', 'latin1');

/** Finds the stream data after the `stream` keyword: [start, end) of the raw bytes. */
function streamBereich(b: Uint8Array, nachWort: number, ende: number, d: Map<string, Wert>): [number, number] {
  let start = nachWort;
  if (b[start] === 0x0d) start++;
  if (b[start] === 0x0a) start++;
  const laenge = d.get('Length');
  const buf = Buffer.from(b.buffer, b.byteOffset, b.byteLength);
  if (laenge?.t === 'zahl' && Number.isSafeInteger(laenge.v) && laenge.v >= 0 && start + laenge.v <= ende) {
    let p = start + laenge.v;
    while (p < ende && istLeer(b[p]!)) p++;
    if (buf.subarray(p, p + ENDSTREAM.length).equals(ENDSTREAM)) return [start, start + laenge.v];
  }
  const i = buf.indexOf(ENDSTREAM, start);
  if (i < 0 || i >= ende) throw new Abbruch('defekt');
  return [start, i];
}

async function scanne(b: Uint8Array, start: number, ende: number, ctx: Kontext, tiefe: number): Promise<void> {
  if (tiefe > 3) throw new Abbruch('umfang');
  const lx = new Lexer(b, start, ende);
  let letzterDict: Map<string, Wert> | null = null;
  for (;;) {
    const t = lx.naechstes();
    if (!t) return;
    if (t.t === 'dict<' || t.t === '[') {
      const w = leseWert(lx, t, 0);
      letzterDict = w.t === 'dict' ? w.v : null;
      continue;
    }
    if (t.t === 'dict>' || t.t === ']') throw new Abbruch('defekt');
    if (t.t !== 'wort') continue;
    if (t.v === 'stream') {
      if (!letzterDict) throw new Abbruch('defekt');
      const d = letzterDict;
      letzterDict = null;
      if (++ctx.streams > PDF_GRENZEN.maxStreams) throw new Abbruch('umfang');
      if (d.has('F') || d.has('FFilter') || d.has('FDecodeParms')) throw new Abbruch('aktiv', '/F');
      const [von, bis] = streamBereich(b, lx.pos, ende, d);
      lx.pos = bis + ENDSTREAM.length;
      if (!scannen(d)) continue;
      if (!nurFlate(d)) throw new Abbruch('filter');
      const roh = b.subarray(von, bis);
      let inhalt: Uint8Array;
      if (d.has('Filter')) {
        const rest = PDF_GRENZEN.maxGesamtBytes - ctx.gesamt;
        if (rest <= 0) throw new Abbruch('umfang');
        try {
          inhalt = await inflate(roh, { maxOutputLength: Math.min(PDF_GRENZEN.maxStreamBytes, rest) });
        } catch (e) {
          const code = (e as { code?: string }).code;
          throw new Abbruch(code === 'ERR_BUFFER_TOO_LARGE' ? 'umfang' : 'defekt');
        }
      } else {
        inhalt = roh;
      }
      ctx.gesamt += inhalt.length;
      if (ctx.gesamt > PDF_GRENZEN.maxGesamtBytes) throw new Abbruch('umfang');
      await scanne(inhalt, 0, inhalt.length, ctx, tiefe + 1);
      continue;
    }
    if (t.v === 'endstream') throw new Abbruch('defekt');
    if (t.v === 'ID') {
      // Inline image data in a content stream: skip binary bytes up to whitespace + "EI" + whitespace/end.
      let p = lx.pos + 1;
      while (p + 2 <= ende && !(istLeer(b[p - 1]!) && b[p] === 0x45 && b[p + 1] === 0x49 && (p + 2 === ende || istLeer(b[p + 2]!)))) p++;
      lx.pos = p + 2;
      continue;
    }
    letzterDict = t.v === 'obj' ? null : letzterDict;
  }
}

/** Checks signature and contents. Never throws; never returns content of the file. */
export async function pruefePdf(daten: Uint8Array): Promise<PdfErgebnis> {
  const sig = PDF_SIGNATUR;
  if (daten.length < 16 || !sig.magic.every((c, i) => daten[i] === c)) return { ok: false, grund: 'signatur' };
  const buf = Buffer.from(daten.buffer, daten.byteOffset, daten.byteLength);
  const suchStart = Math.max(0, daten.length - sig.endeSuchBytes);
  if (buf.indexOf(Buffer.from(sig.ende), suchStart) < 0) return { ok: false, grund: 'signatur' };
  try {
    await scanne(daten, 0, daten.length, { gesamt: 0, streams: 0 }, 0);
    return { ok: true };
  } catch (e) {
    if (e instanceof Abbruch) return e.pdfName ? { ok: false, grund: e.grund, name: e.pdfName } : { ok: false, grund: e.grund };
    return { ok: false, grund: 'defekt' };
  }
}
