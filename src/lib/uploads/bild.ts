// Re-encodes uploaded photos: decode (sharp; HEIC via libheif-js in a worker, see heic.ts), apply EXIF orientation, scale down,
// encode as fresh JPEG (contact) or WebP (planner) without any metadata (EXIF incl. GPS, XMP, IPTC, ICC, comments are dropped).
// Everything happens in memory; nothing is written to disk. File names are assigned by the server.
// Memory (M-2 rest): one image at a time server-wide (BILD_SLOT), from decoding to the finished JPEG, so
// at most one full-size pixel buffer exists; libvips runs without cache and with one thread per image.
import sharp, { type Sharp } from 'sharp';
import { Parallelitaet } from '../security/speicher.ts';
import { dekodiereImWorker, HeicAbgelehnt, type RohBild } from './heic.ts';
import { erkenneBildTyp, type BildTyp } from './signatur.ts';

sharp.cache(false);
sharp.concurrency(1);

export const MAX_PIXEL = 40_000_000; // e.g. 8000 x 5000; protects against decompression bombs (HEIC: heic.ts)
export const MAX_KANTE = 2560;
const JPEG_QUALITAET = 82;
/** One image at a time (decode + encode); a few may wait, then "ausgelastet" -> 503. */
export const BILD_SLOT = new Parallelitaet(1, 8);
export const BILD_WARTEZEIT_MS = 30_000;

export type BildFehlerGrund = 'typ' | 'defekt' | 'zu-gross' | 'masse' | 'ausgelastet';
export class BildFehler extends Error {
  readonly grund: BildFehlerGrund;
  constructor(grund: BildFehlerGrund) {
    super(`Bild abgelehnt: ${grund}`);
    this.grund = grund;
  }
}

export interface NeuesBild {
  dateiname: string;
  inhalt: Buffer;
  typ: 'image/jpeg' | 'image/webp';
}

export interface KodierOptionen {
  dateiname: string;
  format: 'jpeg' | 'webp';
  /** Long edge after scaling (never enlarged). */
  maxKante: number;
  /** Accepted input types (by signature). */
  erlaubt: readonly BildTyp[];
  /** Optional bounds for the long edge of the input (renders: 320-2048 px); outside -> BildFehler('masse'). */
  kante?: { min: number; max: number };
}
const WEBP_QUALITAET = 82;

/**
 * Detaches a decoded pixel buffer so its memory is returned at once instead of whenever the GC notices
 * the external memory (5 HEIC in a row otherwise keep several 70-100 MB buffers alive, M-2 rest).
 */
function gibFrei(puffer: Buffer<ArrayBuffer>) {
  try {
    if (!puffer.buffer.detached) puffer.buffer.transfer(0);
  } catch {
    // Not transferable (e.g. still in use): the GC frees it later.
  }
}

async function kodiere(daten: Buffer, typ: BildTyp, o: KodierOptionen): Promise<NeuesBild> {
  const opts = { limitInputPixels: MAX_PIXEL, failOn: 'error', pages: 1 } as const;
  let roh: RohBild | undefined;
  try {
    let bild: Sharp;
    if (typ === 'heic') {
      try {
        roh = await dekodiereImWorker(daten);
      } catch (e) {
        throw new BildFehler(e instanceof HeicAbgelehnt ? e.grund : 'defekt');
      }
      bild = sharp(roh.pixel, { ...opts, raw: { width: roh.breite, height: roh.hoehe, channels: roh.kanaele } });
    } else {
      bild = sharp(daten, opts);
    }
    if (o.kante) {
      // Header only (no pixel decode); renders carry no EXIF orientation that would swap the edges.
      const m = await bild.metadata();
      const lang = Math.max(m.width ?? 0, m.height ?? 0);
      const kurz = Math.min(m.width ?? 0, m.height ?? 0);
      if (kurz < 1 || lang < o.kante.min || lang > o.kante.max) throw new BildFehler('masse');
    }
    const kette = bild
      .timeout({ seconds: 15 })
      .rotate() // apply EXIF orientation before the metadata is dropped
      .resize({ width: o.maxKante, height: o.maxKante, fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' });
    const inhalt = await (o.format === 'webp' ? kette.webp({ quality: WEBP_QUALITAET, effort: 4 }) : kette.jpeg({ quality: JPEG_QUALITAET, mozjpeg: true })).toBuffer();
    return { dateiname: o.dateiname, inhalt, typ: o.format === 'webp' ? 'image/webp' : 'image/jpeg' };
  } catch (e) {
    if (e instanceof BildFehler) throw e;
    const text = e instanceof Error ? e.message : '';
    throw new BildFehler(/pixel limit/i.test(text) ? 'zu-gross' : 'defekt');
  } finally {
    if (roh) gibFrei(roh.pixel);
  }
}

/** Detects the type by signature and re-encodes. Throws BildFehler for anything that is not an allowed image. */
export async function kodiereBild(daten: Buffer, o: KodierOptionen): Promise<NeuesBild> {
  const typ = erkenneBildTyp(daten);
  if (!typ || !o.erlaubt.includes(typ)) throw new BildFehler('typ');
  const frei = await BILD_SLOT.warte(BILD_WARTEZEIT_MS);
  if (!frei) throw new BildFehler('ausgelastet');
  try {
    return await kodiere(daten, typ, o);
  } finally {
    frei();
  }
}

const FOTO_TYPEN: readonly BildTyp[] = ['jpeg', 'png', 'webp', 'heic'];

/** Contact form photos: any photo type, JPEG out, `foto-<nummer>.jpg`. */
export function kodiereNeu(daten: Buffer, nummer: number): Promise<NeuesBild> {
  return kodiereBild(daten, { dateiname: `foto-${nummer}.jpg`, format: 'jpeg', maxKante: MAX_KANTE, erlaubt: FOTO_TYPEN });
}
