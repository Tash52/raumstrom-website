// Interface between the room planner (Modus B, optional) and POST /api/floorplan/analyze (backend-api).
// Pure constants and types, importable from client and server. Owner: backend-api.
//
// Modus B is active only when features.floorplan_ai is true AND MISTRAL_API_KEY is set (default: off).
// Otherwise the endpoint answers 404 and the planner offers only Modus A (drawing walls by hand).
// The page should only show the Modus B option when features.floorplan_ai is true at build time; a 404 at
// runtime (key missing) must fall back to Modus A without an error dialog.
//
// Request: multipart/form-data, Accept: application/json (otherwise 406), same-origin, CSRF token from
// GET /api/csrf, ALTCHA payload, explicit consent checkbox. The image is the calibrated floor plan as the
// browser already rendered it (PDF/HEIC converted in the browser): JPEG, PNG or WebP.
// The server re-encodes it (no metadata), sends it to Mistral's EU endpoint (api.eu.mistral.ai) and stores
// nothing. The answer is a *suggestion* in image coordinates that the customer corrects in Modus A.

export const GRUNDRISS_KI_ENDPOINT = '/api/floorplan/analyze';

export const KI_FELD = {
  grundriss: 'grundriss', // file, required, jpeg/png/webp
  einwilligung: 'einwilligung_ki', // checkbox, required, value KI_EINWILLIGUNG_WERT (consent, Art. 6 (1) a GDPR)
  altcha: 'altcha',
  csrf: 'csrf',
} as const;

export const KI_EINWILLIGUNG_WERT = 'ja';

export const KI_LIMITS = {
  maxBytes: 10 * 1024 * 1024,
  typen: ['image/jpeg', 'image/png', 'image/webp'],
  /** Long edge the server scales to before sending (the client may send up to 4096 px). */
  kanteServer: 1600,
  maxWaende: 300,
  maxOeffnungen: 200,
  maxRaeume: 60,
} as const;

/**
 * Suggestion in normalised image coordinates: x = 0 left … 1 right, y = 0 top … 1 bottom of the image the
 * client sent. The client maps them through its calibration (meterProPixel, ursprung) into plan metres.
 */
export interface GrundrissVorschlag {
  waende: { x1: number; y1: number; x2: number; y2: number; art: 'aussen' | 'innen' }[];
  oeffnungen: { art: 'tuer' | 'fenster'; x: number; y: number; breite: number }[];
  raeume: { name: string; x: number; y: number }[];
}

/**
 * 200 { ok: true, vorschlag }. Errors: 403 (origin/CSRF/ALTCHA), 404 (Modus B off), 406, 413, 415,
 * 422 (fehler per field), 429, 502/504 (analysis failed or timed out: fall back to Modus A).
 */
export type GrundrissKiAntwort = { ok: true; vorschlag: GrundrissVorschlag } | { ok: false; fehler?: Partial<Record<keyof typeof KI_FELD, string>>; nachricht?: string };
