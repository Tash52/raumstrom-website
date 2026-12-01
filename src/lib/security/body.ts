// Reads a request body with a byte limit, an absolute deadline and a minimum average transfer rate,
// so slow or stalled uploads (slowloris) cannot hold a slot until the server's requestTimeout.
// The stream is cancelled as soon as a limit is hit; nothing is written to disk.
import type { Lesevorgang } from './speicher.ts';

export interface BodyGrenzen {
  maxBytes: number;
  /** Absolute upper bound for reading the whole body. */
  maxDauerMs: number;
  /** After `schonfristMs`, the average rate must stay at or above this many bytes per second. */
  minBytesProS: number;
  schonfristMs: number;
  /** Watchdog interval (tests use small values). */
  pruefIntervallMs?: number;
}

/**
 * Defaults (N-2): 64 KB/s (0.5 Mbit/s) average after 5 s, at most 55 s (below server requestTimeout 60 s).
 * With a declared Content-Length the deadline shrinks to what the minimum rate needs (see leseFrist).
 */
export const BODY_GRENZEN: Omit<BodyGrenzen, 'maxBytes'> = {
  maxDauerMs: 55_000,
  minBytesProS: 64 * 1024,
  schonfristMs: 5_000,
};

/** Deadline for a body of `laenge` bytes: grace period plus the time the minimum rate needs, capped. */
export function leseFrist(laenge: number | null, g: Omit<BodyGrenzen, 'maxBytes'>): number {
  if (laenge === null || g.minBytesProS <= 0) return g.maxDauerMs;
  return Math.min(g.maxDauerMs, g.schonfristMs + Math.ceil((laenge * 1000) / g.minBytesProS));
}

export type BodyFehler = 'zu-gross' | 'zeit' | 'abbruch' | 'verdraengt' | 'teile' | 'kopf';

// RFC 7230 token, RFC 2046 bchars (space allowed, but not as the last character).
const TOKEN = "[!#$%&'*+.^_`|~0-9A-Za-z-]+";
const PARAM = `[ \\t]*;[ \\t]*(${TOKEN})=(${TOKEN}|"[^"\\\\\\x00-\\x1f\\x7f]*")`;
const MULTIPART_KOPF = new RegExp(`^multipart/form-data((?:${PARAM})*)[ \\t]*$`, 'i');
const BCHARS = /^[0-9A-Za-z'()+_,\-./:=? ]{0,69}[0-9A-Za-z'()+_,\-./:=?]$/;
const NUR_TOKEN = /^[0-9A-Za-z'+_.-]+$/;

/**
 * Boundary of a multipart/form-data Content-Type, parsed strictly (P6-N-1), or null:
 * exactly one `boundary` parameter (name case-insensitive), value 1-70 RFC 2046 bchars, unquoted as a token
 * or quoted without backslash escapes; every other parameter must be a well-formed token=token|"quoted".
 * No whitespace around "=", only space/tab around ";". Anything ambiguous (duplicate boundary, `\` inside
 * quotes, stray quotes, commas from merged headers) is null, so callers answer 400 before reading the body.
 */
export function boundaryAus(contentType: string): string | null {
  const kopf = MULTIPART_KOPF.exec(contentType);
  if (!kopf) return null;
  let boundary: string | null = null;
  let anzahl = 0;
  for (const p of kopf[1]!.matchAll(new RegExp(PARAM, 'g'))) {
    if (p[1]!.toLowerCase() !== 'boundary') continue;
    anzahl++;
    const wert = p[2]!;
    boundary = wert.startsWith('"') ? wert.slice(1, -1) : wert;
  }
  if (anzahl !== 1 || boundary === null || !BCHARS.test(boundary)) return null;
  return boundary;
}

/** Canonical Content-Type for a boundary checked by boundaryAus (quoted only when it needs to be). */
export function multipartKopf(boundary: string): string {
  if (!BCHARS.test(boundary)) throw new Error('ungueltige boundary');
  return `multipart/form-data; boundary=${NUR_TOKEN.test(boundary) ? boundary : `"${boundary}"`}`;
}

/**
 * Limits for the header block of each multipart part (P6-N-2). The block runs from the CRLF after a delimiter
 * to the first CRLF CRLF, both included. Browsers send 2 header lines; 1 KiB still fits a 255-character
 * UTF-8 file name. The sum guards the whole body (all parts together).
 */
export const KOPF_GRENZEN = { maxBytes: 1024, maxZeilen: 4, maxSumme: 16 * 1024 } as const;
export type KopfGrenzen = { maxBytes: number; maxZeilen: number; maxSumme: number };

const CRLFCRLF = Buffer.from('\r\n\r\n', 'latin1');
const LEER = Buffer.alloc(0);

/** True if in buf[von, bis) every CR is followed by LF and every LF directly follows a CR inside the range. */
function nurCrlf(buf: Buffer, von: number, bis: number): boolean {
  for (let i = buf.indexOf(0x0d, von); i !== -1 && i < bis; i = buf.indexOf(0x0d, i + 1)) if (buf[i + 1] !== 0x0a) return false;
  for (let i = buf.indexOf(0x0a, von); i !== -1 && i < bis; i = buf.indexOf(0x0a, i + 1)) if (i === von || buf[i - 1] !== 0x0d) return false;
  return true;
}

/**
 * Streaming structure check of a multipart body while it arrives (P6-M-1, P6-N-2). Counts delimiters
 * ("--" + boundary) and bounds every part's header block before anything reaches the (synchronous) parser:
 * - the body must start with the delimiter (no preamble),
 * - after every delimiter follow exactly "--" or CRLF (no transport padding),
 * - each header block is at most `maxBytes` long, has at most `maxZeilen` lines, contains no delimiter and
 *   no Content-Transfer-Encoding, and all blocks together stay within `maxSumme`,
 * - inside a header block every CR is followed by LF and every LF follows a CR (P6-N-3: undici also ends
 *   header lines at a bare CR, so "\r\r\r\n" closes a block for the parser but not for CRLF CRLF),
 * - at the end of the body (`ende()`) no header block may be open and the body must not stop right after
 *   a delimiter (P6-N-3: an open block at the end hid further delimiters from the count).
 * Work is linear: delimiter search with Buffer.indexOf, header blocks are scanned once and are bounded.
 * Every place where undici starts parsing headers directly follows a delimiter this class has seen,
 * so the parser never sees a header block above the limits. `fehler` is set on the first violation.
 */
export class TeilZaehler {
  readonly #muster: Buffer;
  readonly #max: number;
  readonly #kopf: KopfGrenzen;
  #rest: Buffer = LEER;
  #modus: 'start' | 'inhalt' | 'nachDelim' | 'kopf' = 'start';
  anzahl = 0;
  kopfSumme = 0;
  fehler: 'teile' | 'kopf' | null = null;
  constructor(boundary: string, maxTeile = Infinity, kopf: KopfGrenzen = KOPF_GRENZEN) {
    this.#muster = Buffer.from(`--${boundary}`, 'latin1');
    this.#max = maxTeile;
    this.#kopf = kopf;
  }
  /** Adds a chunk and returns the number of delimiters seen so far. */
  zaehle(chunk: Uint8Array): number {
    if (this.fehler) return this.anzahl;
    const m = this.#muster;
    const neu = Buffer.from(chunk.buffer, chunk.byteOffset, chunk.byteLength);
    // The carried rest is small: < delimiter length, or an open header block <= maxBytes.
    const buf = this.#rest.length ? Buffer.concat([this.#rest, neu]) : neu;
    let pos = 0;
    const behalte = (ab: number) => {
      this.#rest = ab >= buf.length ? LEER : Buffer.from(buf.subarray(ab));
      return this.anzahl;
    };
    const falsch = (f: 'teile' | 'kopf') => {
      this.fehler = f;
      this.#rest = LEER;
      return this.anzahl;
    };
    for (;;) {
      if (this.#modus === 'start') {
        if (buf.length < m.length) return behalte(0);
        if (!buf.subarray(0, m.length).equals(m)) return falsch('kopf');
        this.anzahl++;
        pos = m.length;
        this.#modus = 'nachDelim';
      } else if (this.#modus === 'inhalt') {
        const i = buf.indexOf(m, pos);
        if (i === -1) return behalte(Math.max(pos, buf.length - (m.length - 1)));
        this.anzahl++;
        // max parts -> at most max + 1 delimiters (the last one closes the body)
        if (this.anzahl > this.#max + 1) return falsch('teile');
        pos = i + m.length;
        this.#modus = 'nachDelim';
      } else if (this.#modus === 'nachDelim') {
        if (buf.length - pos < 2) return behalte(pos);
        const a = buf[pos]!, b = buf[pos + 1]!;
        // "--": close delimiter. Scanning goes on (conservative: later delimiters are still checked).
        if (a === 0x2d && b === 0x2d) this.#modus = 'inhalt';
        else if (a === 0x0d && b === 0x0a) this.#modus = 'kopf';
        else return falsch('kopf');
      } else {
        const g = this.#kopf;
        const e = buf.indexOf(CRLFCRLF, pos);
        if (e === -1) {
          if (buf.length - pos >= g.maxBytes) return falsch('kopf');
          // A trailing CR may still be completed by the next chunk.
          return nurCrlf(buf, pos, buf[buf.length - 1] === 0x0d ? buf.length - 1 : buf.length) ? behalte(pos) : falsch('kopf');
        }
        const ende = e + CRLFCRLF.length;
        if (ende - pos > g.maxBytes) return falsch('kopf');
        const block = buf.subarray(pos, ende);
        if (block.indexOf(m) !== -1 || !nurCrlf(buf, pos, ende)) return falsch('kopf');
        let lf = 0;
        for (const x of block) if (x === 0x0a) lf++;
        // CRLF after the delimiter and the empty line are not header lines.
        if (lf - 2 > g.maxZeilen) return falsch('kopf');
        if (block.toString('latin1').toLowerCase().includes('transfer-encoding')) return falsch('kopf');
        this.kopfSumme += block.length;
        if (this.kopfSumme > g.maxSumme) return falsch('kopf');
        pos = ende;
        this.#modus = 'inhalt';
      }
    }
  }
  /**
   * Call once after the last chunk. A body that ends inside a header block, right after a delimiter or
   * before the first delimiter is malformed ('kopf'); the open block is not handed to the parser (P6-N-3).
   */
  ende(): 'teile' | 'kopf' | null {
    if (!this.fehler && this.#modus !== 'inhalt') this.fehler = 'kopf';
    this.#rest = LEER;
    return this.fehler;
  }
  /** Number of parts implied by the delimiters (0 while no part has started). */
  get teile(): number {
    return Math.max(0, this.anzahl - 1);
  }
}

/**
 * Part limit for leseBody: reading stops with 'teile' as soon as more than `max` parts have started, and with
 * 'kopf' as soon as a part's header block breaks KOPF_GRENZEN (see TeilZaehler).
 */
export interface TeilGrenze {
  boundary: string;
  max: number;
}
export type BodyErgebnis = { ok: true; daten: Uint8Array<ArrayBuffer> } | { ok: false; grund: BodyFehler };

/**
 * The Node adapter (astro.config.mjs bodySizeLimit) errors the request stream once a chunked body crosses
 * its limit, before handing over the chunk, so our own byte check never sees it (P6-I-2). Astro's message:
 * "Body size limit exceeded: received more than <n> bytes" (astro/dist/core/app/node.js, limitAsyncIterable);
 * tests/unit/backend-api-phase8.test.ts pins it against the installed Astro.
 */
const ADAPTER_LIMIT = /^Body size limit exceeded\b/;
function adapterLimit(e: unknown): boolean {
  return e instanceof Error && ADAPTER_LIMIT.test(e.message);
}

export async function leseBody(request: Request, g: BodyGrenzen, vorgang?: Lesevorgang, teilGrenze?: TeilGrenze): Promise<BodyErgebnis> {
  if (vorgang?.verdraengt) return { ok: false, grund: 'verdraengt' };
  const zaehler = teilGrenze ? new TeilZaehler(teilGrenze.boundary, teilGrenze.max) : null;
  const body = request.body;
  if (!body) return { ok: true, daten: new Uint8Array(0) };
  const reader = body.getReader();
  const teile: Uint8Array[] = [];
  let bytes = 0;
  let abbruch = null as Exclude<BodyFehler, 'abbruch'> | null;
  const start = Date.now();
  const stoppe = (grund: Exclude<BodyFehler, 'abbruch'>) => {
    abbruch ??= grund;
    // Resolves the pending read() with done: true.
    reader.cancel().catch(() => {});
  };
  if (vorgang) {
    vorgang.abbrechen = () => stoppe('verdraengt');
    vorgang.erwartet = g.maxBytes;
    vorgang.fristBis = start + g.maxDauerMs;
  }

  const waechter = setInterval(() => {
    const dauer = Date.now() - start;
    const zuLangsam = dauer >= g.schonfristMs && (bytes * 1000) / dauer < g.minBytesProS;
    if (dauer >= g.maxDauerMs || zuLangsam) stoppe('zeit');
  }, g.pruefIntervallMs ?? 1000);
  waechter.unref?.();

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (abbruch) break;
      if (done) {
        // An open header block or a missing close at the end is rejected before parsing (P6-N-3).
        if (zaehler?.ende()) abbruch = zaehler.fehler;
        break;
      }
      bytes += value.byteLength;
      if (vorgang) vorgang.bytes = bytes;
      if (bytes > g.maxBytes) {
        abbruch = 'zu-gross';
        await reader.cancel().catch(() => {});
        break;
      }
      // Part count and header blocks are checked while reading, before anything is parsed (P6-M-1, P6-N-2).
      if (zaehler) zaehler.zaehle(value);
      if (zaehler?.fehler) {
        abbruch = zaehler.fehler;
        await reader.cancel().catch(() => {});
        break;
      }
      teile.push(value);
    }
  } catch (e) {
    return { ok: false, grund: abbruch ?? (adapterLimit(e) ? 'zu-gross' : 'abbruch') };
  } finally {
    clearInterval(waechter);
    if (vorgang) vorgang.abbrechen = undefined;
    reader.releaseLock?.();
  }
  if (abbruch) return { ok: false, grund: abbruch };

  const daten = new Uint8Array(bytes);
  let pos = 0;
  for (const t of teile) {
    daten.set(t, pos);
    pos += t.byteLength;
  }
  return { ok: true, daten };
}

/**
 * Parses multipart/form-data from bytes already read (same parser as Request.formData()). Takes the boundary
 * checked by boundaryAus, not the client header: the part counter and the parser use the same boundary (P6-N-1).
 */
export async function formDataAus(daten: Uint8Array<ArrayBuffer>, boundary: string): Promise<FormData> {
  return new Response(daten, { headers: { 'content-type': multipartKopf(boundary) } }).formData();
}
