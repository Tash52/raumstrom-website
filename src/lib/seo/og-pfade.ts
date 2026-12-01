// URL paths of the generated OG images (src/pages/og/[...bild].png.ts). Pure, shared by pages and endpoint.
export const OG_STANDARD = '/og/standard.png';
/** Square business logo for JSON-LD (512 x 512). */
export const OG_LOGO = '/og/logo.png';

export type OgArt = 'leistung' | 'ratgeber' | 'region';
const ORDNER: Record<OgArt, string> = { leistung: 'leistungen', ratgeber: 'ratgeber', region: 'region' };

export const ogPfad = (art: OgArt, id: string) => `/og/${ORDNER[art]}/${id}.png`;
/** Endpoint parameter (without the .png suffix) for a path built with ogPfad. */
export const ogParameter = (art: OgArt, id: string) => `${ORDNER[art]}/${id}`;
