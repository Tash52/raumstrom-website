// Processing of POST /api/planner/submit, independent of Astro (testable). Contract:
// src/components/forms/planer-schnittstelle.ts. Order: cheap checks first (Accept, origin, type, size,
// rate limit, byte budget, global memory budget), then the body (with a part limit), CSRF, honeypot,
// validation, ALTCHA; expensive work (file structure checks, PDF, image re-encoding, SMTP) only after all
// of them passed. The PDF summary is generated here from the checked project (P6-H-1), never uploaded.
// Nothing is written to disk: every part lives in memory for the duration of the request only and the
// references are dropped as soon as a part is no longer needed (also on errors, via finally).
import type { SendMailOptions } from 'nodemailer';
import { LIMITS as PL, MAX_TEILE, PLANER_ACCEPT, RENDER_ANSICHTEN, ANHANG } from '../../components/forms/planer-schnittstelle.ts';
import { erzeugePlanerPdf } from '../mail/planer-pdf.ts';
import { planerAnfrageMail, planerBestaetigungMail } from '../mail/planer-mails.ts';
import { serverSchriften } from '../mail/schriften.ts';
import type { SchriftSchnitt } from '../export/pdf/schrift.ts';
import type { Firma } from '../schemas/index.ts';
import { BildFehler, kodiereBild, MAX_KANTE, type NeuesBild } from '../uploads/bild.ts';
import { pruefeGlb } from '../uploads/glb.ts';
import { pruefeProjektJson } from '../uploads/projekt-json.ts';
import { unbekannteKatalogId } from '../uploads/projekt-katalog.ts';
import { pruefeAltcha } from './altcha.ts';
import {
  ANNAHME_PLANER,
  ANNAHME_PRO_CLIENT,
  BYTE_BUDGET,
  EINMAL,
  LIMITS,
  PLANER_MAX_BODY,
  PLANER_PARALLEL,
  PARALLEL_WARTEZEIT_MS,
  VERSAND,
  VERSAND_WARTEZEIT_MS,
  clientKennung,
  netzKennungClient,
  protokolliere,
  type ApiKontext,
} from './api.ts';
import { BODY_GRENZEN, boundaryAus, formDataAus, leseBody, leseFrist, type BodyGrenzen } from './body.ts';
import { pruefeCsrfToken, verbraucheCsrfToken } from './csrf.ts';
import { istGleicherUrsprung } from './herkunft.ts';
import { darfBestaetigen, empfaenger } from './kontakt-ablauf.ts';
import { PLANER_MELDUNG, pruefePlanerDateiLimits, validierePlaner, zerlegePlaner, type PlanerFehler } from './planer-validierung.ts';

export interface PlanerAbhaengigkeiten {
  kontext: ApiKontext;
  firma: Firma;
  sende: (mail: SendMailOptions) => Promise<void>;
  socketAdresse: string | undefined;
  jetzt?: () => Date;
  bodyGrenzen?: Partial<BodyGrenzen>;
  /** Fonts for the PDF summary (default: the bundled Archivo files). */
  schriften?: Record<SchriftSchnitt, Uint8Array>;
  /** Ids of the trend entries (style packages). Missing: projects with a style package are rejected (P6-L-2). */
  stilpakete?: ReadonlySet<string>;
}

type FehlerStatus = 400 | 403 | 406 | 408 | 413 | 415 | 422 | 429 | 500 | 502 | 503;
export type PlanerErgebnis = { status: 200; ok: true } | { status: FehlerStatus; ok: false; fehler?: PlanerFehler; nachricht?: string; retryNachS?: number };

const TEXT = {
  allgemein: 'Ihre Planung konnte nicht verarbeitet werden. Bitte laden Sie die Seite neu und versuchen Sie es erneut.',
  accept: 'Bitte senden Sie Ihre Planung direkt aus dem Raumplaner.',
  herkunft: 'Die Anfrage wurde aus Sicherheitsgründen abgelehnt. Bitte senden Sie Ihre Planung direkt auf unserer Website.',
  typ: 'Bitte senden Sie Ihre Planung direkt aus dem Raumplaner.',
  gross: `Die Planung ist zu groß. Alle Dateien zusammen dürfen höchstens ${Math.round(PL.maxDateienGesamtBytes / 1024 / 1024)} MB groß sein. Bitte verkleinern Sie die Fotos oder lassen Sie sie weg.`,
  rate: 'Sie haben in kurzer Zeit mehrere Anfragen gesendet. Bitte versuchen Sie es in einigen Minuten erneut.',
  dateienGesperrt: 'Ihre Dateien konnten mehrfach nicht verarbeitet werden. Bitte versuchen Sie es später erneut oder schreiben Sie uns direkt per E-Mail.',
  belegt: 'Gerade gehen sehr viele Anfragen ein. Bitte versuchen Sie es in einer Minute erneut.',
  zeit: 'Die Übertragung hat zu lange gedauert. Bitte versuchen Sie es mit weniger oder kleineren Fotos erneut.',
  pruefen: 'Bitte prüfen Sie Ihre Angaben.',
  versand: 'Ihre Planung konnte gerade nicht gesendet werden. Bitte versuchen Sie es später erneut oder schreiben Sie uns direkt per E-Mail.',
} as const;

const fehler = (status: FehlerStatus, nachricht: string, extra: Partial<Extract<PlanerErgebnis, { ok: false }>> = {}): PlanerErgebnis => ({ status, ok: false, nachricht, ...extra });

/** Accept must name application/json (contract: JSON only, checked before the body is read). */
export function akzeptiertJson(request: Request): boolean {
  return (request.headers.get('accept') ?? '').toLowerCase().includes(PLANER_ACCEPT);
}

const bytesVon = async (f: File) => new Uint8Array(await f.arrayBuffer());

export async function verarbeitePlaner(request: Request, d: PlanerAbhaengigkeiten): Promise<PlanerErgebnis> {
  const k = d.kontext;
  const jetzt = d.jetzt ?? (() => new Date());

  if (!akzeptiertJson(request)) return fehler(406, TEXT.accept);
  if (!istGleicherUrsprung(request, { trustProxy: k.env.TRUST_PROXY, erlaubt: [`https://${d.firma.domain}`, `https://www.${d.firma.domain}`] })) {
    protokolliere('planer: abgelehnt herkunft');
    return fehler(403, TEXT.herkunft);
  }
  const ct = request.headers.get('content-type') ?? '';
  if (!/^multipart\/form-data;\s*boundary=/i.test(ct)) return fehler(415, TEXT.typ);
  // Strict boundary (P6-N-1): the part counter and the parser use exactly this value, checked before reading.
  const boundary = boundaryAus(ct);
  if (!boundary) return fehler(400, TEXT.allgemein);
  const laengeKopf = request.headers.get('content-length');
  const laenge = laengeKopf === null ? null : Number(laengeKopf);
  if (laenge !== null && (!Number.isSafeInteger(laenge) || laenge < 0 || laenge > PLANER_MAX_BODY)) return fehler(413, TEXT.gross);

  const kennung = clientKennung(request, d.socketAdresse, k);
  const proClient = LIMITS.planer.pruefe(kennung);
  const netz = netzKennungClient(request, d.socketAdresse, k);
  const proNetz = netz === null ? proClient : LIMITS.planerNetz.pruefe(netz);
  if (!proClient.erlaubt || !proNetz.erlaubt) {
    protokolliere('planer: rate-limit');
    return fehler(429, TEXT.rate, { retryNachS: Math.max(proClient.retryNachS, proNetz.retryNachS) });
  }

  const freiClient = ANNAHME_PRO_CLIENT.belege(kennung);
  if (!freiClient) {
    protokolliere('planer: rate-limit parallel');
    return fehler(429, TEXT.rate, { retryNachS: 60 });
  }
  let freiArbeit: (() => void) | null = null;
  let freiVersand: (() => void) | null = null;
  let freiSpeicher: (() => void) | null = null;
  try {
    const grenzen = { ...BODY_GRENZEN, ...d.bodyGrenzen };
    const bytes = BYTE_BUDGET.belege(kennung, laenge ?? PLANER_MAX_BODY);
    if (!bytes.frei) {
      protokolliere(`planer: byte-budget ${bytes.grund}`);
      return fehler(429, TEXT.rate, { retryNachS: bytes.retryNachS });
    }
    let form: FormData | undefined;
    try {
      const platz = ANNAHME_PLANER.belege(laenge ?? PLANER_MAX_BODY);
      if (!platz) {
        protokolliere('planer: ausgelastet annahme');
        return fehler(503, TEXT.belegt, { retryNachS: 60 });
      }
      // Global memory budget (P6-M-2): held until the request has finished.
      freiSpeicher = platz.freiSpeicher;
      try {
        // Part limit (P6-M-1): counted while reading, before anything is parsed or authenticated.
        const body = await leseBody(request, { ...grenzen, maxBytes: Math.min(PLANER_MAX_BODY, laenge ?? PLANER_MAX_BODY), maxDauerMs: leseFrist(laenge, grenzen) }, platz.vorgang, { boundary, max: MAX_TEILE });
        platz.frei();
        if (!body.ok) {
          protokolliere(`planer: body ${body.grund}`);
          if (body.grund === 'zeit') return fehler(408, TEXT.zeit);
          if (body.grund === 'zu-gross') return fehler(413, TEXT.gross);
          if (body.grund === 'verdraengt') return fehler(503, TEXT.belegt, { retryNachS: 60 });
          return fehler(400, TEXT.allgemein);
        }
        try {
          form = await formDataAus(body.daten, boundary);
        } catch {
          return fehler(400, TEXT.allgemein);
        }
      } finally {
        platz.frei();
      }
    } finally {
      bytes.frei();
    }
    const roh = form ? zerlegePlaner(form) : null;
    form = undefined;
    if (!roh) return fehler(400, TEXT.allgemein);

    const csrf = pruefeCsrfToken(k.csrfKey, roh.felder.csrf);
    if (!csrf.ok) {
      protokolliere(`planer: abgelehnt csrf ${csrf.grund}`);
      return fehler(403, PLANER_MELDUNG.csrf);
    }
    if ((roh.felder.website ?? '') !== '') {
      protokolliere('planer: honeypot');
      return { status: 200, ok: true };
    }

    const v = validierePlaner(roh.felder);
    const dateiFehler = pruefePlanerDateiLimits(roh.dateien);
    if (!v.ok || Object.keys(dateiFehler).length) {
      return fehler(422, TEXT.pruefen, { fehler: { ...(v.ok ? {} : v.fehler), ...dateiFehler } });
    }

    const altcha = await pruefeAltcha(roh.felder.altcha, k.altcha, EINMAL);
    if (!altcha.ok) {
      protokolliere(`planer: abgelehnt altcha ${altcha.grund}`);
      return fehler(403, PLANER_MELDUNG.altcha);
    }
    if (!verbraucheCsrfToken(EINMAL, csrf)) {
      protokolliere('planer: abgelehnt csrf wiederholt');
      return fehler(403, PLANER_MELDUNG.csrf);
    }

    const budget = LIMITS.planerGesamt.stand('gesamt');
    if (!budget.erlaubt) {
      protokolliere('planer: WARNUNG globales limit erreicht');
      return fehler(429, TEXT.rate, { retryNachS: budget.retryNachS });
    }
    const abgelehnt = LIMITS.planerAbgelehnt.stand(kennung);
    if (!abgelehnt.erlaubt) {
      protokolliere('planer: rate-limit dateien');
      return fehler(429, TEXT.dateienGesperrt, { retryNachS: abgelehnt.retryNachS });
    }

    freiArbeit = await PLANER_PARALLEL.warte(PARALLEL_WARTEZEIT_MS);
    if (!freiArbeit) {
      protokolliere('planer: ausgelastet');
      return fehler(503, TEXT.belegt, { retryNachS: 60 });
    }
    const ablehnen = (feld: keyof PlanerFehler, grund: string, meldung?: string) => {
      protokolliere(`planer: ${feld} abgelehnt ${grund}`);
      LIMITS.planerAbgelehnt.pruefe(kennung);
      return fehler(422, TEXT.pruefen, { fehler: { [feld]: meldung ?? PLANER_MELDUNG[feld as keyof typeof PLANER_MELDUNG] } });
    };

    // Structure checks (cheap, no image decoding).
    const projektRoh = await bytesVon(roh.dateien.projekt[0]!);
    const projekt = pruefeProjektJson(projektRoh);
    if (!projekt.ok) return ablehnen('projekt', projekt.grund);
    // Unknown catalogue ids would reach the PDF word for word (P6-L-2).
    const unbekannt = unbekannteKatalogId(projekt.projekt, d.stilpakete);
    if (unbekannt) return ablehnen('projekt', `katalog ${unbekannt}`);
    const modell = Buffer.from(await roh.dateien.modell[0]!.arrayBuffer());
    const glb = pruefeGlb(modell);
    if (!glb.ok) return ablehnen('modell', glb.grund);

    // Images: renders (PNG/WebP, 320-2048 px) and photos, re-encoded to WebP one at a time (BILD_SLOT).
    const renders: NeuesBild[] = [];
    for (const [i, datei] of roh.dateien.renders.entries()) {
      try {
        renders.push(
          await kodiereBild(Buffer.from(await datei.arrayBuffer()), {
            dateiname: ANHANG.render(i),
            format: 'webp',
            maxKante: PL.render.maxKante,
            erlaubt: ['png', 'webp'],
            kante: { min: PL.render.minKante, max: PL.render.maxKante },
          }),
        );
      } catch (e) {
        const grund = e instanceof BildFehler ? e.grund : 'defekt';
        if (grund === 'ausgelastet') return fehler(503, TEXT.belegt, { retryNachS: 60 });
        return ablehnen('renders', `${RENDER_ANSICHTEN[i]!.id} ${grund}`);
      }
    }
    const fotos: NeuesBild[] = [];
    for (const [i, datei] of roh.dateien.fotos.entries()) {
      try {
        fotos.push(await kodiereBild(Buffer.from(await datei.arrayBuffer()), { dateiname: ANHANG.foto(i), format: 'webp', maxKante: Math.min(MAX_KANTE, PL.foto.zielKante), erlaubt: ['jpeg', 'png', 'webp', 'heic'] }));
      } catch (e) {
        const grund = e instanceof BildFehler ? e.grund : 'defekt';
        if (grund === 'ausgelastet') return fehler(503, TEXT.belegt, { retryNachS: 60 });
        return ablehnen('fotos', grund, grund === 'typ' ? PLANER_MELDUNG.fotos : grund === 'zu-gross' ? PLANER_MELDUNG.fotoZuGross : PLANER_MELDUNG.fotoDefekt);
      }
    }
    // PDF summary built by the server from the checked project (P6-H-1): with the customer message for
    // RAUMSTROM, without it for the confirmation (P6-L-2).
    const eingang = jetzt();
    let zusammenfassung: Buffer;
    let kopie: Buffer;
    try {
      const schriften = d.schriften ?? serverSchriften();
      zusammenfassung = await erzeugePlanerPdf(projekt.projekt, { nachricht: v.daten.nachricht, datum: eingang, schriften });
      kopie = await erzeugePlanerPdf(projekt.projekt, { nachricht: null, datum: eingang, schriften });
    } catch {
      protokolliere('planer: pdf fehlgeschlagen');
      return fehler(500, TEXT.allgemein);
    }
    // Originals are no longer needed.
    for (const liste of Object.values(roh.dateien)) liste.length = 0;
    freiArbeit();
    freiArbeit = null;

    const an = empfaenger(d.firma, k.env.MAIL_TO_STAGING);
    if (!an) {
      protokolliere('planer: konfiguration anfragen_empfaenger fehlt');
      return fehler(503, TEXT.versand);
    }
    freiVersand = await VERSAND.warte(VERSAND_WARTEZEIT_MS);
    if (!freiVersand) {
      protokolliere('planer: ausgelastet versand');
      return fehler(503, TEXT.belegt, { retryNachS: 60 });
    }
    const gesamt = LIMITS.planerGesamt.pruefe('gesamt');
    if (!gesamt.erlaubt) {
      protokolliere('planer: WARNUNG globales limit erreicht');
      return fehler(429, TEXT.rate, { retryNachS: gesamt.retryNachS });
    }

    const daten = v.daten;
    const mailKontext = { firma: d.firma, mailFrom: k.env.MAIL_FROM, empfaenger: an, eingang };
    try {
      await d.sende(planerAnfrageMail(daten, projekt.projekt, { modell, projektText: projekt.text, zusammenfassung, renders, fotos }, mailKontext));
    } catch (e) {
      protokolliere(`planer: versand fehlgeschlagen ${smtpCode(e)}`);
      return fehler(502, TEXT.versand);
    }
    // Confirmation with the server-made PDF (without the message): shared limits with the contact form.
    if (darfBestaetigen(k, daten.email)) {
      try {
        await d.sende(planerBestaetigungMail(daten.email, kopie, mailKontext));
      } catch (e) {
        protokolliere(`planer: bestaetigung fehlgeschlagen ${smtpCode(e)}`);
      }
    }
    protokolliere(`planer: gesendet (${fotos.length} fotos)`);
    return { status: 200, ok: true };
  } finally {
    freiVersand?.();
    freiArbeit?.();
    freiSpeicher?.();
    freiClient();
  }
}

function smtpCode(e: unknown): string {
  const code = (e as { code?: unknown } | null)?.code;
  return typeof code === 'string' && /^[A-Z0-9_]{2,20}$/.test(code) ? code : 'unbekannt';
}
