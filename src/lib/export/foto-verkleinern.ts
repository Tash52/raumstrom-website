// Optional photos of the planner request: scaled to LIMITS.foto.zielKante (long edge) and re-encoded as
// JPEG in the browser, which also drops EXIF/location metadata. Images the browser cannot decode
// (e.g. HEIC outside Safari) are sent unchanged; the server re-encodes every photo anyway.
// Kept small and self-contained so it can be swapped for the shared helper of backend-api
// (planned: src/components/forms/bild-verkleinern.ts) when the branches are merged.
import { LIMITS } from '../../components/forms/planer-schnittstelle.ts';

export const zielMasse = (b: number, h: number, kante: number = LIMITS.foto.zielKante): { b: number; h: number } => {
  const f = Math.min(1, kante / Math.max(b, h));
  return { b: Math.max(1, Math.round(b * f)), h: Math.max(1, Math.round(h * f)) };
};

export async function verkleinereFoto(datei: File, kante: number = LIMITS.foto.zielKante): Promise<File> {
  let bild: ImageBitmap;
  try {
    bild = await createImageBitmap(datei, { imageOrientation: 'from-image' });
  } catch {
    return datei;
  }
  try {
    const { b, h } = zielMasse(bild.width, bild.height, kante);
    const canvas = document.createElement('canvas');
    canvas.width = b;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return datei;
    ctx.fillStyle = '#ffffff'; // transparent PNGs become white, not black
    ctx.fillRect(0, 0, b, h);
    ctx.drawImage(bild, 0, 0, b, h);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.85));
    if (!blob || blob.type !== 'image/jpeg') return datei;
    const name = `${datei.name.replace(/\.[^.]+$/, '') || 'foto'}.jpg`;
    return new File([blob], name, { type: 'image/jpeg' });
  } finally {
    bild.close();
  }
}
