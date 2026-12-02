// Modus B (Grundriss-KI): sends the floor plan image to POST /api/floorplan/analyze (browser only, own
// origin only). Only after the customer's explicit consent (checkbox) and click; nothing is sent while
// features.floorplan_ai is off (the UI does not exist then).
// Contract: src/components/forms/grundriss-ki-schnittstelle.ts (multipart: einwilligung_ki=ja, altcha,
// csrf, grundriss as JPEG/PNG/WebP ≤ 10 MiB; Accept: application/json). The image is the re-encoded canvas
// of the upload step (pixels only, no metadata), scaled to at most 2048 px: the server scales to 1600 px
// anyway, and the normalised coordinates of the answer do not depend on the size.
import { zielGroesse } from '../../../components/forms/bild-verkleinern.ts';
import { GRUNDRISS_KI_ENDPOINT, KI_EINWILLIGUNG_WERT, KI_FELD, KI_LIMITS } from '../../../components/forms/grundriss-ki-schnittstelle.ts';
import { sendeMitFortschritt } from '../../../components/forms/hochladen.ts';
import { CSRF_URL } from '../../../components/forms/kontakt-schnittstelle.ts';
import { KI_TEXT, type KiAuswertung, kiVerbindungsText, werteKiAntwortAus } from './antwort.ts';

/** Long edge and JPEG quality, tried in this order until the file fits KI_LIMITS.maxBytes. */
const STUFEN: ReadonlyArray<readonly [number, number]> = [
  [2048, 0.9],
  [1600, 0.85],
  [1200, 0.8],
];
/** Client deadline for upload plus analysis (server: Mistral 30 s, body read ≤ 55 s). */
export const KI_TIMEOUT_MS = 60_000;

/** JPEG of the floor plan canvas within the size limit, or null. */
export async function bildFuerKi(quelle: HTMLCanvasElement): Promise<Blob | null> {
  for (const [kante, qualitaet] of STUFEN) {
    const z = zielGroesse(quelle.width, quelle.height, kante);
    const c = document.createElement('canvas');
    c.width = z.breite;
    c.height = z.hoehe;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, z.breite, z.hoehe);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(quelle, 0, 0, z.breite, z.hoehe);
    const blob = await new Promise<Blob | null>((fertig) => c.toBlob(fertig, 'image/jpeg', qualitaet));
    c.width = 0;
    c.height = 0;
    if (blob && blob.size > 0 && blob.size <= KI_LIMITS.maxBytes) return blob;
  }
  return null;
}

/** Single-use CSRF token from GET /api/csrf ('' if none: the server then answers 403). */
async function holeCsrf(signal: AbortSignal): Promise<string> {
  const r = await fetch(CSRF_URL, { credentials: 'same-origin', headers: { accept: 'application/json' }, signal });
  const token = ((await r.json().catch(() => ({}))) as { token?: unknown }).token;
  return typeof token === 'string' ? token : '';
}

/** Multipart body in the order of the contract: text fields first, then the image. */
export function baueKiFormData(bild: Blob, felder: { altcha: string; csrf: string }): FormData {
  const fd = new FormData();
  fd.append(KI_FELD.einwilligung, KI_EINWILLIGUNG_WERT);
  fd.append(KI_FELD.altcha, felder.altcha);
  fd.append(KI_FELD.csrf, felder.csrf);
  fd.append(KI_FELD.grundriss, bild, 'grundriss.jpg');
  return fd;
}

export interface KiSendeOptionen {
  altcha: string;
  signal: AbortSignal;
  /** Upload share 0..1 (null: unknown); 1 = image sent, the server analyses now. */
  onFortschritt(anteil: number | null): void;
}

/** Encodes, sends and evaluates. Never throws; a user abort returns the text `abgebrochen`. */
export async function analysiere(bild: HTMLCanvasElement, o: KiSendeOptionen): Promise<KiAuswertung> {
  const blob = await bildFuerKi(bild).catch(() => null);
  if (!blob) return { ok: false, art: 'fehler', text: KI_TEXT.bild };
  if (o.signal.aborted) return { ok: false, art: 'fehler', text: KI_TEXT.abgebrochen };
  let csrf: string;
  try {
    csrf = await holeCsrf(o.signal);
  } catch {
    return { ok: false, art: 'fehler', text: o.signal.aborted ? KI_TEXT.abgebrochen : KI_TEXT.netz };
  }
  const antwort = await sendeMitFortschritt(GRUNDRISS_KI_ENDPOINT, baueKiFormData(blob, { altcha: o.altcha, csrf }), {
    onFortschritt: (f) => o.onFortschritt(f.anteil),
    timeoutMs: KI_TIMEOUT_MS,
    signal: o.signal,
  });
  if (!antwort.ok) return { ok: false, art: 'fehler', text: kiVerbindungsText(antwort.grund) };
  return werteKiAntwortAus(antwort.status, antwort.json);
}
