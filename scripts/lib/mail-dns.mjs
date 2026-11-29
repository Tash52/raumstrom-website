// Launch check, part 2 (async, network): SPF, DKIM and DMARC of the sender domain.
// Only DNS over HTTPS via cloudflare-dns.com (the one released host for DNS, Plan Abschnitt 6).
// Results:
//  - "offen":   missing/invalid record → open launch item (blocks npm run build like a placeholder)
//  - "warnung": cannot be checked (no network, no DKIM_SELECTOR) or weak but valid → printed only
// Without network the check never aborts the build by itself; it says clearly what was not checked.

export const DOH_URL = 'https://cloudflare-dns.com/dns-query';
const TXT = 16;
const PLACEHOLDER = /\[\[PLATZHALTER/;

/**
 * Sender domain: domain part of MAIL_FROM, otherwise firma.domain.
 * @param {{ mailFrom?: string, firmaDomain?: string }} opts
 * @returns {string | null}
 */
export function absenderDomain({ mailFrom, firmaDomain }) {
  const ausMail = typeof mailFrom === 'string' ? /@([^@\s>]+)>?\s*$/.exec(mailFrom.trim())?.[1] : undefined;
  const d = (ausMail ?? (firmaDomain && !PLACEHOLDER.test(firmaDomain) ? firmaDomain : '')).toLowerCase().replace(/\.$/, '');
  return /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(d) ? d : null;
}

/**
 * TXT records of a name via DoH (JSON API). Strings of one record are joined (RFC 7208 3.3).
 * @param {string} name
 * @param {{ fetch?: typeof fetch, timeoutMs?: number }} [opts]
 * @returns {Promise<{ nxdomain: boolean, records: string[] }>}
 */
export async function txtAbfrage(name, { fetch: f = fetch, timeoutMs = 5_000 } = {}) {
  const url = `${DOH_URL}?name=${encodeURIComponent(name)}&type=TXT`;
  const res = await f(url, { headers: { accept: 'application/dns-json' }, signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`DoH-Antwort HTTP ${res.status}`);
  const body = /** @type {{ Status?: number, Answer?: { type: number, data: string }[] }} */ (await res.json());
  // 0 = NOERROR, 3 = NXDOMAIN; anything else (SERVFAIL …) is not a reliable "missing".
  if (body.Status !== 0 && body.Status !== 3) throw new Error(`DNS-Status ${body.Status}`);
  const records = (body.Answer ?? [])
    .filter((a) => a.type === TXT && typeof a.data === 'string')
    .map((a) => {
      const parts = [...a.data.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1].replace(/\\(.)/g, '$1'));
      return parts.length ? parts.join('') : a.data;
    });
  return { nxdomain: body.Status === 3, records };
}

/** @typedef {{ stufe: 'offen' | 'warnung', text: string }} DnsBefund */

/** @param {string[]} records @param {string} domain @returns {DnsBefund[]} */
export function bewerteSpf(records, domain) {
  const spf = records.filter((r) => /^v=spf1(\s|$)/i.test(r.trim()));
  if (spf.length === 0) return [{ stufe: 'offen', text: `SPF fehlt: TXT-Eintrag "v=spf1 … -all" für ${domain} anlegen (Angaben des Mail-Anbieters)` }];
  if (spf.length > 1) return [{ stufe: 'offen', text: `SPF: ${spf.length} Einträge für ${domain}, erlaubt ist genau einer (sonst permerror)` }];
  const all = /(?:^|\s)([+?~-]?)all(?:\s|$)/i.exec(spf[0]);
  if (all && (all[1] === '' || all[1] === '+')) return [{ stufe: 'offen', text: `SPF für ${domain} endet mit "+all" und erlaubt damit jeden Absender` }];
  if (all?.[1] === '?') return [{ stufe: 'warnung', text: `SPF für ${domain} endet mit "?all" (neutral), empfohlen "-all" oder "~all"` }];
  if (!all && !/(?:^|\s)redirect=/i.test(spf[0])) return [{ stufe: 'warnung', text: `SPF für ${domain} ohne "all"-Abschluss, empfohlen "-all" oder "~all"` }];
  return [];
}

/** @param {string[]} records @param {string} domain @returns {DnsBefund[]} */
export function bewerteDmarc(records, domain) {
  const dmarc = records.filter((r) => /^v=DMARC1\s*(;|$)/i.test(r.trim()));
  if (dmarc.length === 0) return [{ stufe: 'offen', text: `DMARC fehlt: TXT-Eintrag "v=DMARC1; p=quarantine; …" unter _dmarc.${domain} anlegen` }];
  if (dmarc.length > 1) return [{ stufe: 'offen', text: `DMARC: ${dmarc.length} Einträge unter _dmarc.${domain}, erlaubt ist genau einer` }];
  const p = /(?:^|;)\s*p\s*=\s*([a-z]+)/i.exec(dmarc[0])?.[1]?.toLowerCase();
  if (!p || !['none', 'quarantine', 'reject'].includes(p)) return [{ stufe: 'offen', text: `DMARC unter _dmarc.${domain} ohne gültige Richtlinie p=none|quarantine|reject` }];
  if (p === 'none') return [{ stufe: 'warnung', text: `DMARC für ${domain} steht auf p=none (nur Beobachtung), nach der Anlaufphase p=quarantine oder p=reject` }];
  return [];
}

/** @param {string[]} records @param {string} name @returns {DnsBefund[]} */
export function bewerteDkim(records, name) {
  const keys = records.filter((r) => /(?:^|;)\s*p\s*=/i.test(r));
  if (keys.length === 0) return [{ stufe: 'offen', text: `DKIM-Schlüssel fehlt unter ${name} (Selector und Eintrag beim Mail-Anbieter erfragen)` }];
  const p = /(?:^|;)\s*p\s*=\s*([^;]*)/i.exec(keys[0])?.[1]?.replace(/\s+/g, '') ?? '';
  if (!p) return [{ stufe: 'offen', text: `DKIM-Schlüssel unter ${name} ist widerrufen (leeres p=)` }];
  return [];
}

/**
 * @param {{ domain: string | null, selector?: string, firmaDomain?: string, fetch?: typeof fetch, timeoutMs?: number }} opts
 * @returns {Promise<DnsBefund[]>}
 */
export async function pruefeMailDns({ domain, selector, firmaDomain, fetch: f, timeoutMs }) {
  if (!domain) return [{ stufe: 'warnung', text: 'SPF/DKIM/DMARC nicht geprüft: keine Absender-Domain (MAIL_FROM bzw. firma.domain fehlt)' }];
  /** @type {DnsBefund[]} */
  const befunde = [];
  const fd = firmaDomain && !PLACEHOLDER.test(firmaDomain) ? firmaDomain.toLowerCase() : '';
  if (fd && domain !== fd && !domain.endsWith(`.${fd}`)) {
    befunde.push({ stufe: 'warnung', text: `Absender-Domain ${domain} gehört nicht zu firma.domain ${fd}` });
  }
  const selektoren = (selector ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const ungueltig = selektoren.filter((s) => !/^[a-z0-9](?:[a-z0-9._-]{0,62})$/i.test(s));
  if (ungueltig.length) return [...befunde, { stufe: 'offen', text: 'DKIM_SELECTOR enthält ungültige Zeichen' }];

  const opts = { fetch: f, timeoutMs };
  const abfragen = [
    { name: domain, bewerte: (/** @type {string[]} */ r) => bewerteSpf(r, domain) },
    { name: `_dmarc.${domain}`, bewerte: (/** @type {string[]} */ r) => bewerteDmarc(r, domain) },
    ...selektoren.map((s) => ({ name: `${s}._domainkey.${domain}`, bewerte: (/** @type {string[]} */ r) => bewerteDkim(r, `${s}._domainkey.${domain}`) })),
  ];
  const ergebnisse = await Promise.allSettled(abfragen.map((a) => txtAbfrage(a.name, opts)));
  const fehler = [];
  ergebnisse.forEach((e, i) => {
    if (e.status === 'fulfilled') befunde.push(...abfragen[i].bewerte(e.value.records));
    else fehler.push(abfragen[i].name);
  });
  if (fehler.length) {
    const grund = ergebnisse.find((e) => e.status === 'rejected');
    const why = grund && grund.status === 'rejected' ? kurzerGrund(grund.reason) : '';
    befunde.push({
      stufe: 'warnung',
      text: `DNS nicht prüfbar (${why}; ${DOH_URL} nicht erreichbar?): ${fehler.join(', ')}. Mit Netz erneut ausführen: npm run check:launch`,
    });
  }
  if (selektoren.length === 0) {
    befunde.push({ stufe: 'warnung', text: 'DKIM nicht geprüft: DKIM_SELECTOR nicht gesetzt (Selector des Mail-Anbieters, mehrere mit Komma)' });
  }
  return befunde;
}

function kurzerGrund(/** @type {unknown} */ e) {
  if (e instanceof Error) {
    if (e.name === 'TimeoutError' || e.name === 'AbortError') return 'Zeitüberschreitung';
    const cause = /** @type {{ code?: unknown }} */ (e.cause ?? {}).code;
    return typeof cause === 'string' ? cause : e.message.slice(0, 80);
  }
  return 'unbekannter Fehler';
}
