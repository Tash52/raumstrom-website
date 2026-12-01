// Which regional and Ratgeber pages exist (seo-specialist, phase 7). Pure rules, shared by getStaticPaths,
// cross links, llms.txt and the OG images, so a link never points at a page that is not generated.
import { isPlaceholder } from '../schemas/shared.ts';

export interface RegionEintrag {
  id: string;
  body?: string;
  data: { ort: string; besonderheiten: string; entwurf: boolean };
}
export interface RatgeberEintrag {
  id: string;
  data: { entwurf: boolean };
}
export interface OrtEintrag {
  slug: string;
  name: string;
  bestaetigt: boolean;
}

/** Own content: a body and a `besonderheiten` text that is neither empty nor a placeholder (no doorway page). */
export function hatEigenenInhalt(r: RegionEintrag): boolean {
  const b = r.data.besonderheiten.trim();
  return (r.body ?? '').trim().length > 0 && b.length > 0 && !isPlaceholder(b) && !/\[\[PLATZHALTER/.test(b);
}

/**
 * Production: only entwurf false and own content; a published region whose place is not confirmed in
 * firma.yaml stops the build (otherwise it would silently be missing or contradict areaServed).
 * Staging: drafts with own content too (banner, noindex).
 */
export function regionErzeugt(r: RegionEintrag, orte: OrtEintrag[], staging: boolean): boolean {
  if (!hatEigenenInhalt(r)) return false;
  if (r.data.entwurf) return staging;
  const ort = orte.find((o) => o.slug === r.id);
  if (!staging && !ort?.bestaetigt) {
    throw new Error(`regionen/${r.id}.md ist veröffentlicht (entwurf: false), aber der Ort ist in firma.yaml nicht bestätigt (bestaetigt: true setzen oder Entwurf lassen)`);
  }
  return true;
}
export const regionNoindex = (r: RegionEintrag) => r.data.entwurf;

/** Production: flag on and not a draft. Staging: every entry (drafts visible, always noindex unless published). */
export function ratgeberErzeugt(r: RatgeberEintrag, flag: boolean, staging: boolean): boolean {
  return staging || (flag && !r.data.entwurf);
}
/** Staging pages stay noindex while the entry is a draft or the Ratgeber flag is off. */
export const ratgeberNoindex = (r: RatgeberEintrag, flag: boolean) => r.data.entwurf || !flag;
