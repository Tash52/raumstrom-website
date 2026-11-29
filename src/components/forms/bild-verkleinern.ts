// Browser-side downscaling of photos before upload (backend-api; reused by the contact form and the
// planner submit of planner-export). Scales to at most `maxKante` px on the long edge and encodes JPEG.
// The server re-encodes anyway, so nothing is lost; this only makes uploads small on slow connections
// (SECURITY-REPORT N-4 / usability recommendation 2). Side effect: EXIF incl. GPS is dropped in the browser.
// - Uses createImageBitmap (respects EXIF orientation) and an OffscreenCanvas, or a detached <canvas>.
// - Images the browser cannot decode (HEIC outside Safari) are returned unchanged; the server handles them.
// - Small images within the edge limit are returned unchanged.
// No DOM insertion, no style attributes, no data URLs (CSP).

export interface VerkleinernOptionen {
  /** Long edge in px (contact and planner photos: 2560). */
  maxKante?: number;
  /** JPEG quality 0..1. */
  qualitaet?: number;
  /** Files at or below this size and within the edge limit stay unchanged. */
  unveraendertBisBytes?: number;
}

export const STANDARD_KANTE = 2560;

const ERSETZBAR = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', '']);

function zuBlob(breite: number, hoehe: number, bild: ImageBitmap, qualitaet: number): Promise<Blob | null> {
  if (typeof OffscreenCanvas !== 'undefined') {
    const c = new OffscreenCanvas(breite, hoehe);
    const ctx = c.getContext('2d');
    if (!ctx) return Promise.resolve(null);
    ctx.fillStyle = '#ffffff'; // transparent PNG -> white, like the server
    ctx.fillRect(0, 0, breite, hoehe);
    ctx.drawImage(bild, 0, 0, breite, hoehe);
    return c.convertToBlob({ type: 'image/jpeg', quality: qualitaet }).catch(() => null);
  }
  const c = document.createElement('canvas');
  c.width = breite;
  c.height = hoehe;
  const ctx = c.getContext('2d');
  if (!ctx) return Promise.resolve(null);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, breite, hoehe);
  ctx.drawImage(bild, 0, 0, breite, hoehe);
  return new Promise((resolve) => c.toBlob((b) => resolve(b), 'image/jpeg', qualitaet));
}

/** Target size for an image of `breite` x `hoehe` (pure, unit-tested). */
export function zielGroesse(breite: number, hoehe: number, maxKante: number): { breite: number; hoehe: number; skaliert: boolean } {
  const lang = Math.max(breite, hoehe);
  if (lang <= maxKante) return { breite, hoehe, skaliert: false };
  const f = maxKante / lang;
  return { breite: Math.max(1, Math.round(breite * f)), hoehe: Math.max(1, Math.round(hoehe * f)), skaliert: true };
}

/** Downscales one photo; on any problem the original file is returned (the server checks everything). */
export async function verkleinereBild(datei: File, o: VerkleinernOptionen = {}): Promise<File> {
  const maxKante = o.maxKante ?? STANDARD_KANTE;
  const qualitaet = o.qualitaet ?? 0.85;
  const grenze = o.unveraendertBisBytes ?? 1.5 * 1024 * 1024;
  if (!ERSETZBAR.has(datei.type) || typeof createImageBitmap !== 'function') return datei;
  let bild: ImageBitmap | null = null;
  try {
    bild = await createImageBitmap(datei, { imageOrientation: 'from-image' });
    const ziel = zielGroesse(bild.width, bild.height, maxKante);
    if (!ziel.skaliert && datei.size <= grenze && datei.type !== 'image/heic' && datei.type !== 'image/heif') return datei;
    const blob = await zuBlob(ziel.breite, ziel.hoehe, bild, qualitaet);
    if (!blob || blob.size === 0) return datei;
    if (!ziel.skaliert && blob.size >= datei.size) return datei;
    const name = (datei.name.replace(/\.[^.]*$/, '') || 'foto') + '.jpg';
    return new File([blob], name, { type: 'image/jpeg', lastModified: datei.lastModified });
  } catch {
    return datei; // not decodable here (e.g. HEIC outside Safari)
  } finally {
    bild?.close();
  }
}

/** Downscales several photos one after another (keeps memory low on phones). */
export async function verkleinereBilder(dateien: readonly File[], o: VerkleinernOptionen = {}): Promise<File[]> {
  const ergebnis: File[] = [];
  for (const d of dateien) ergebnis.push(await verkleinereBild(d, o));
  return ergebnis;
}
