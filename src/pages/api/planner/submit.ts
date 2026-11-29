// POST /api/planner/submit (multipart/form-data, JSON answers only). Contract:
// src/components/forms/planer-schnittstelle.ts. Processing: src/lib/security/planer-ablauf.ts.
import type { APIRoute } from 'astro';
import { getFirma } from '../../../lib/content/index.ts';
import { sende } from '../../../lib/mail/transport.ts';
import { socketAdresse } from '../../../lib/security/anfrage.ts';
import { apiKontext, json, methodeNichtErlaubt, protokolliere } from '../../../lib/security/api.ts';
import { verarbeitePlaner } from '../../../lib/security/planer-ablauf.ts';

export const prerender = false;

export const POST: APIRoute = async (context) => {
  try {
    const kontext = apiKontext();
    const e = await verarbeitePlaner(context.request, {
      kontext,
      firma: await getFirma(),
      sende: (mail) => sende(kontext.env, mail),
      socketAdresse: socketAdresse(context),
    });
    if (e.ok) return json(200, { ok: true });
    const body = { ok: false, ...(e.fehler ? { fehler: e.fehler } : {}), ...(e.nachricht ? { nachricht: e.nachricht } : {}) };
    return json(e.status, body, e.retryNachS ? { 'Retry-After': String(e.retryNachS) } : {});
  } catch {
    protokolliere('planer: interner fehler');
    return json(500, { ok: false, nachricht: 'Ihre Planung konnte nicht verarbeitet werden. Bitte versuchen Sie es später erneut.' });
  }
};

export const ALL: APIRoute = () => methodeNichtErlaubt('POST');
