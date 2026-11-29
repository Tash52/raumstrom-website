// POST /api/floorplan/analyze (Modus B, optional). Contract: src/components/forms/grundriss-ki-schnittstelle.ts.
// Active only if features.floorplan_ai is true AND MISTRAL_API_KEY is set; otherwise 404.
// Processing: src/lib/security/grundriss-ablauf.ts.
import type { APIRoute } from 'astro';
import { getFeatures, getFirma } from '../../../lib/content/index.ts';
import { socketAdresse } from '../../../lib/security/anfrage.ts';
import { apiKontext, json, methodeNichtErlaubt, protokolliere } from '../../../lib/security/api.ts';
import { verarbeiteGrundrissKi } from '../../../lib/security/grundriss-ablauf.ts';

export const prerender = false;

export const POST: APIRoute = async (context) => {
  try {
    const [features, firma] = await Promise.all([getFeatures(), getFirma()]);
    const e = await verarbeiteGrundrissKi(context.request, {
      kontext: apiKontext(),
      aktiv: features.floorplan_ai,
      domain: firma.domain,
      socketAdresse: socketAdresse(context),
    });
    return json(e.status, e.body, e.retryNachS ? { 'Retry-After': String(e.retryNachS) } : {});
  } catch {
    protokolliere('grundriss-ki: interner fehler');
    return json(502, { ok: false, nachricht: 'Der Grundriss konnte nicht automatisch erkannt werden. Bitte zeichnen Sie die Wände selbst nach.' });
  }
};

export const ALL: APIRoute = () => methodeNichtErlaubt('POST');
