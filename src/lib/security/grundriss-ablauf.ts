// Processing of POST /api/floorplan/analyze (Modus B), independent of Astro (testable).
// Active only if features.floorplan_ai is true AND MISTRAL_API_KEY is set; otherwise 404 before anything
// else (fail-secure: without a key nothing of Modus B runs). Same protections as the forms: Accept JSON,
// origin, multipart, size, rate limits (per client and overall, the API costs money), byte budget,
// CSRF, ALTCHA, explicit consent. The image is re-encoded (metadata removed) before it leaves the server.
import { GRUNDRISS_KI_ENDPOINT, KI_EINWILLIGUNG_WERT, KI_FELD, KI_LIMITS, type GrundrissKiAntwort } from '../../components/forms/grundriss-ki-schnittstelle.ts';
import { BildFehler, kodiereBild } from '../uploads/bild.ts';
import { analysiereGrundriss } from '../uploads/grundriss-ki.ts';
import { pruefeAltcha } from './altcha.ts';
import { ANNAHME, ANNAHME_PRO_CLIENT, BYTE_BUDGET, EINMAL, LIMITS, clientKennung, protokolliere, type ApiKontext } from './api.ts';
import { BODY_GRENZEN, boundaryAus, formDataAus, leseBody, leseFrist } from './body.ts';
import { pruefeCsrfToken, verbraucheCsrfToken } from './csrf.ts';
import { istGleicherUrsprung } from './herkunft.ts';

export { GRUNDRISS_KI_ENDPOINT };

const MAX_BODY_KI = KI_LIMITS.maxBytes + 256 * 1024;

export interface KiAbhaengigkeiten {
  kontext: ApiKontext;
  /** features.floorplan_ai */
  aktiv: boolean;
  domain: string;
  socketAdresse: string | undefined;
  /** Injected for tests (no real API call). */
  fetch?: typeof fetch;
  timeoutMs?: number;
}

export type KiErgebnisHttp = { status: number; body: GrundrissKiAntwort; retryNachS?: number };

const TEXT = {
  aus: 'Die automatische Grundriss-Erkennung ist nicht verfügbar. Bitte zeichnen Sie die Wände selbst nach.',
  fehlgeschlagen: 'Der Grundriss konnte nicht automatisch erkannt werden. Bitte zeichnen Sie die Wände selbst nach.',
  zeit: 'Die automatische Erkennung hat zu lange gedauert. Bitte zeichnen Sie die Wände selbst nach.',
  rate: 'Die automatische Erkennung ist gerade nicht möglich. Bitte zeichnen Sie die Wände selbst nach oder versuchen Sie es später erneut.',
  herkunft: 'Die Anfrage wurde aus Sicherheitsgründen abgelehnt.',
  typ: 'Bitte senden Sie den Grundriss direkt aus dem Raumplaner.',
  gross: `Das Bild ist zu groß (höchstens ${Math.round(KI_LIMITS.maxBytes / 1024 / 1024)} MB).`,
  csrf: 'Das Formular ist abgelaufen. Bitte versuchen Sie es erneut.',
  altcha: 'Der Spam-Schutz konnte nicht bestätigt werden. Bitte versuchen Sie es erneut.',
  einwilligung: 'Bitte willigen Sie ein, dass der Grundriss zur automatischen Erkennung an Mistral AI (EU) übermittelt wird.',
  bild: 'Bitte verwenden Sie ein Bild im Format JPG, PNG oder WebP.',
} as const;

const nein = (status: number, nachricht: string, extra: Partial<KiErgebnisHttp> = {}): KiErgebnisHttp => ({ status, body: { ok: false, nachricht }, ...extra });

/** Modus B is on only with the feature flag and a non-empty key. */
export function kiAktiv(aktiv: boolean, apiKey: string | undefined): apiKey is string {
  return aktiv && typeof apiKey === 'string' && apiKey.trim().length >= 16;
}

export async function verarbeiteGrundrissKi(request: Request, d: KiAbhaengigkeiten): Promise<KiErgebnisHttp> {
  const k = d.kontext;
  const key = k.env.MISTRAL_API_KEY;
  if (!kiAktiv(d.aktiv, key)) return nein(404, TEXT.aus);
  if (!(request.headers.get('accept') ?? '').toLowerCase().includes('application/json')) return nein(406, TEXT.typ);
  if (!istGleicherUrsprung(request, { trustProxy: k.env.TRUST_PROXY, erlaubt: [`https://${d.domain}`, `https://www.${d.domain}`] })) {
    protokolliere('grundriss-ki: abgelehnt herkunft');
    return nein(403, TEXT.herkunft);
  }
  const ct = request.headers.get('content-type') ?? '';
  if (!/^multipart\/form-data;\s*boundary=/i.test(ct)) return nein(415, TEXT.typ);
  // Strict boundary (P6-N-1): the part counter and the parser use exactly this value, checked before reading.
  const boundary = boundaryAus(ct);
  if (!boundary) return nein(400, TEXT.fehlgeschlagen);
  const laengeKopf = request.headers.get('content-length');
  const laenge = laengeKopf === null ? null : Number(laengeKopf);
  if (laenge !== null && (!Number.isSafeInteger(laenge) || laenge < 0 || laenge > MAX_BODY_KI)) return nein(413, TEXT.gross);

  const kennung = clientKennung(request, d.socketAdresse, k);
  const proClient = LIMITS.grundrissKi.pruefe(kennung);
  if (!proClient.erlaubt) {
    protokolliere('grundriss-ki: rate-limit');
    return nein(429, TEXT.rate, { retryNachS: proClient.retryNachS });
  }
  const freiClient = ANNAHME_PRO_CLIENT.belege(kennung);
  if (!freiClient) return nein(429, TEXT.rate, { retryNachS: 60 });
  let freiSpeicher: (() => void) | null = null;
  try {
    const bytes = BYTE_BUDGET.belege(kennung, laenge ?? MAX_BODY_KI);
    if (!bytes.frei) return nein(429, TEXT.rate, { retryNachS: bytes.retryNachS });
    let form: FormData | undefined;
    try {
      const platz = ANNAHME.belege(laenge ?? MAX_BODY_KI);
      if (!platz) return nein(503, TEXT.rate, { retryNachS: 60 });
      freiSpeicher = platz.freiSpeicher;
      try {
        // Part limit (P6-M-1): one part per field of the contract.
        const body = await leseBody(request, { ...BODY_GRENZEN, maxBytes: Math.min(MAX_BODY_KI, laenge ?? MAX_BODY_KI), maxDauerMs: leseFrist(laenge, BODY_GRENZEN) }, platz.vorgang, { boundary, max: Object.keys(KI_FELD).length });
        if (!body.ok) return body.grund === 'zu-gross' ? nein(413, TEXT.gross) : nein(body.grund === 'zeit' ? 408 : 400, TEXT.fehlgeschlagen);
        form = await formDataAus(body.daten, boundary).catch(() => undefined);
      } finally {
        platz.frei();
      }
    } finally {
      bytes.frei();
    }
    if (!form) return nein(400, TEXT.fehlgeschlagen);
    const erlaubt = new Set<string>(Object.values(KI_FELD));
    const felder: Record<string, string> = {};
    let bild: File | null = null;
    for (const [n, w] of form.entries()) {
      if (!erlaubt.has(n)) return nein(400, TEXT.fehlgeschlagen);
      if (n === KI_FELD.grundriss) {
        if (typeof w === 'string' || bild) return nein(400, TEXT.fehlgeschlagen);
        bild = w;
      } else {
        if (typeof w !== 'string' || n in felder) return nein(400, TEXT.fehlgeschlagen);
        felder[n] = w;
      }
    }
    form = undefined;

    const csrf = pruefeCsrfToken(k.csrfKey, felder[KI_FELD.csrf]);
    if (!csrf.ok) return nein(403, TEXT.csrf);
    if (felder[KI_FELD.einwilligung] !== KI_EINWILLIGUNG_WERT) return { status: 422, body: { ok: false, fehler: { einwilligung: TEXT.einwilligung } } };
    if (!bild || bild.size === 0 || bild.size > KI_LIMITS.maxBytes) return { status: 422, body: { ok: false, fehler: { grundriss: TEXT.bild } } };
    const altcha = await pruefeAltcha(felder[KI_FELD.altcha], k.altcha, EINMAL);
    if (!altcha.ok) {
      protokolliere(`grundriss-ki: abgelehnt altcha ${altcha.grund}`);
      return nein(403, TEXT.altcha);
    }
    if (!verbraucheCsrfToken(EINMAL, csrf)) return nein(403, TEXT.csrf);

    let jpeg: Buffer;
    try {
      jpeg = (await kodiereBild(Buffer.from(await bild.arrayBuffer()), { dateiname: 'grundriss.jpg', format: 'jpeg', maxKante: KI_LIMITS.kanteServer, erlaubt: ['jpeg', 'png', 'webp'] })).inhalt;
    } catch (e) {
      if (e instanceof BildFehler && e.grund === 'ausgelastet') return nein(503, TEXT.rate, { retryNachS: 60 });
      return { status: 422, body: { ok: false, fehler: { grundriss: TEXT.bild } } };
    }
    bild = null;

    // Overall budget of the paid API: counted right before the call.
    const gesamt = LIMITS.grundrissKiGesamt.pruefe('gesamt');
    if (!gesamt.erlaubt) {
      protokolliere('grundriss-ki: WARNUNG globales limit erreicht');
      return nein(429, TEXT.rate, { retryNachS: gesamt.retryNachS });
    }
    const r = await analysiereGrundriss(jpeg, { apiKey: key, ...(d.fetch ? { fetch: d.fetch } : {}), ...(d.timeoutMs ? { timeoutMs: d.timeoutMs } : {}) });
    if (!r.ok) {
      protokolliere(`grundriss-ki: fehlgeschlagen ${r.grund}`);
      return r.grund === 'zeit' ? nein(504, TEXT.zeit) : nein(502, TEXT.fehlgeschlagen);
    }
    protokolliere(`grundriss-ki: vorschlag (${r.vorschlag.waende.length} waende)`);
    return { status: 200, body: { ok: true, vorschlag: r.vorschlag } };
  } finally {
    freiSpeicher?.();
    freiClient();
  }
}
