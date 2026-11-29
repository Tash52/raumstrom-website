// backend-api: pure helpers of the browser upload (downscaling target size, early abort prognosis).
import { describe, expect, it } from 'vitest';
import { STANDARD_KANTE, verkleinereBild, zielGroesse } from '../../src/components/forms/bild-verkleinern.ts';
import { prognoseZuLangsam } from '../../src/components/forms/hochladen.ts';
import { LIMITS } from '../../src/components/forms/planer-schnittstelle.ts';

describe('bild-verkleinern', () => {
  it('target size keeps the aspect ratio and never enlarges', () => {
    expect(zielGroesse(4032, 3024, 2560)).toEqual({ breite: 2560, hoehe: 1920, skaliert: true });
    expect(zielGroesse(3024, 4032, 2560)).toEqual({ breite: 1920, hoehe: 2560, skaliert: true });
    expect(zielGroesse(1200, 800, 2560)).toEqual({ breite: 1200, hoehe: 800, skaliert: false });
    expect(zielGroesse(10000, 1, 2560).hoehe).toBe(1);
    expect(STANDARD_KANTE).toBe(LIMITS.foto.zielKante);
  });
  it('returns the original when the browser APIs are missing (Node) or the type is not an image', async () => {
    const f = new File([new Uint8Array(10)], 'a.jpg', { type: 'image/jpeg' });
    expect(await verkleinereBild(f)).toBe(f);
    const svg = new File(['<svg/>'], 'a.svg', { type: 'image/svg+xml' });
    expect(await verkleinereBild(svg)).toBe(svg);
  });
});

describe('hochladen: Prognose', () => {
  const MB = 1024 * 1024;
  it('no prognosis within the grace period or when done', () => {
    expect(prognoseZuLangsam(0, 20 * MB, 4_000, 55_000, 5_000)).toBe(false);
    expect(prognoseZuLangsam(20 * MB, 20 * MB, 30_000, 55_000, 5_000)).toBe(false);
    expect(prognoseZuLangsam(1, 20 * MB, 30_000, 0, 5_000)).toBe(false);
  });
  it('aborts early when the rate cannot make the deadline', () => {
    // 1 MB in 6 s -> 20 MB need ~120 s
    expect(prognoseZuLangsam(1 * MB, 20 * MB, 6_000, 55_000, 5_000)).toBe(true);
    // 5 MB in 6 s -> 24 s total
    expect(prognoseZuLangsam(5 * MB, 20 * MB, 6_000, 55_000, 5_000)).toBe(false);
    expect(prognoseZuLangsam(0, 20 * MB, 6_000, 55_000, 5_000)).toBe(true);
  });
});
