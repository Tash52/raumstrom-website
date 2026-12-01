// JSON-LD builders (seo-specialist, phase 7). Pure TypeScript: no astro:content, no DOM, so unit tests
// can run them. Rules (docs/agent-reports/7-vertrag.md):
// - values only from firma.yaml and the collections; every value that is still a placeholder is left out
// - no aggregateRating/review, no hasCredential, no opening hours (erreichbarkeit = phone availability only)
// - absolute URLs on the own domain only
import type { Firma } from '../schemas/index.ts';
import { isPlaceholder } from '../schemas/shared.ts';

export type Json = string | number | boolean | null | Json[] | { [k: string]: Json | undefined };
export type Knoten = { [k: string]: Json | undefined };

const PLATZHALTER = /\[\[PLATZHALTER/;

/** Trimmed text, or undefined for empty values and placeholders (also embedded ones). */
export function echt(wert: string | null | undefined): string | undefined {
  if (typeof wert !== 'string') return undefined;
  const t = wert.trim();
  if (!t || isPlaceholder(t) || PLATZHALTER.test(t)) return undefined;
  return t;
}

export const idOrganisation = (site: string) => `${site}/#organisation`;
export const idWebsite = (site: string) => `${site}/#website`;
export const absolut = (site: string, pfad: string) => new URL(pfad, `${site}/`).href;

/** Removes undefined/empty properties recursively (JSON.stringify drops undefined, but not empty arrays). */
export function bereinige<T extends Json | undefined>(wert: T): T | undefined {
  if (Array.isArray(wert)) {
    const l = wert.map((w) => bereinige(w as Json)).filter((w) => w !== undefined);
    return (l.length ? l : undefined) as T | undefined;
  }
  if (wert && typeof wert === 'object') {
    const o: Knoten = {};
    for (const [k, v] of Object.entries(wert)) {
      const b = bereinige(v as Json | undefined);
      if (b !== undefined) o[k] = b;
    }
    return (Object.keys(o).length ? o : undefined) as T | undefined;
  }
  return wert;
}

/** Throws if any string value still carries a placeholder: last guard, builders omit them beforehand. */
export function pruefeOhnePlatzhalter(wert: unknown, pfad = '$'): void {
  if (typeof wert === 'string') {
    if (PLATZHALTER.test(wert)) throw new Error(`JSON-LD enthält einen Platzhalter bei ${pfad}`);
  } else if (Array.isArray(wert)) wert.forEach((w, i) => pruefeOhnePlatzhalter(w, `${pfad}[${i}]`));
  else if (wert && typeof wert === 'object') for (const [k, v] of Object.entries(wert)) pruefeOhnePlatzhalter(v, `${pfad}.${k}`);
}

/** `{ "@context", "@graph" }` for one script element; null entries are skipped. */
export function graph(knoten: (Knoten | null | undefined)[]): Knoten {
  const nodes = knoten.filter((k): k is Knoten => Boolean(k)).map((k) => bereinige(k)!);
  return { '@context': 'https://schema.org', '@graph': nodes };
}

/** Single document with its own @context (for components that emit one block on their own). */
export function dokument(k: Knoten): Knoten {
  return { '@context': 'https://schema.org', ...bereinige(k)! };
}

/** String for the script element. `<`, `>`, `&` and U+2028/2029 are escaped, so `</script>` cannot occur. */
export function serialisiere(daten: Json | Knoten): string {
  pruefeOhnePlatzhalter(daten);
  return JSON.stringify(daten)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

// --- text helpers -------------------------------------------------------------------------------------------

/** Visible Markdown answer as plain text (links keep their label, emphasis and list markers drop). */
export function markdownZuText(md: string): string {
  return md
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*(?:[-*+]|\d+[.)])\s+/gm, '')
    .replace(/(\*\*|__|\*|_|`)/g, '')
    .replace(/\s*\n\s*/g, ' ')
    .trim();
}

const TAGE: Record<string, string> = {
  montag: 'Monday',
  dienstag: 'Tuesday',
  mittwoch: 'Wednesday',
  donnerstag: 'Thursday',
  freitag: 'Friday',
  samstag: 'Saturday',
  sonntag: 'Sunday',
};
const TAG_FOLGE = Object.values(TAGE);
const TAG_NAME = 'montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag';

/** "Montag bis Freitag" / "Montag, Mittwoch und Freitag" → schema.org day names, null if not parseable. */
export function parseTage(text: string): string[] | null {
  const t = text.toLowerCase();
  const bereich = t.match(new RegExp(`(${TAG_NAME})\\s+(?:bis|-|–)\\s+(${TAG_NAME})`));
  if (bereich) {
    const a = TAG_FOLGE.indexOf(TAGE[bereich[1]!]!);
    const b = TAG_FOLGE.indexOf(TAGE[bereich[2]!]!);
    if (a > b) return null;
    return TAG_FOLGE.slice(a, b + 1);
  }
  const einzeln = [...t.matchAll(new RegExp(TAG_NAME, 'g'))].map((m) => TAGE[m[0]]!);
  return einzeln.length ? [...new Set(einzeln)] : null;
}

/** "8:00–17:00 Uhr" → { opens: '08:00', closes: '17:00' }, null if not parseable. */
export function parseZeiten(text: string): { opens: string; closes: string } | null {
  const m = text.match(/(\d{1,2})[:.](\d{2})\s*(?:Uhr)?\s*(?:–|-|bis)\s*(\d{1,2})[:.](\d{2})/);
  if (!m) return null;
  const [h1, m1, h2, m2] = [m[1]!, m[2]!, m[3]!, m[4]!];
  if (+h1 > 23 || +h2 > 24 || +m1 > 59 || +m2 > 59) return null;
  const f = (h: string, mi: string) => `${h.padStart(2, '0')}:${mi}`;
  return { opens: f(h1, m1), closes: f(h2, m2) };
}

// --- nodes --------------------------------------------------------------------------------------------------

export interface OrteQuelle {
  orte: { name: string; bestaetigt: boolean }[];
  /** Staging: all places (so the markup can be checked); production: only confirmed ones. */
  staging: boolean;
}

/** Places for areaServed: confirmed ones, in staging all. */
export function areaServed({ orte, staging }: OrteQuelle): Knoten[] | undefined {
  const l = orte.filter((o) => (staging || o.bestaetigt) && echt(o.name)).map((o) => ({ '@type': 'City', name: o.name }));
  return l.length ? l : undefined;
}

/** Compact reference to the business (name + @id), used where the full node is not on the page. */
export function organisationRef(firma: Firma, site: string): Knoten {
  return { '@type': 'HomeAndConstructionBusiness', '@id': idOrganisation(site), name: echt(firma.name), url: `${site}/` };
}

export interface OrganisationOptionen extends OrteQuelle {
  site: string;
  logoUrl: string;
  bildUrl: string;
  beschreibung?: string;
}

/**
 * HomeAndConstructionBusiness (a LocalBusiness and Organization subtype). The generic subtype is used on
 * purpose: gewerke.yaml marks partner trades, which must not appear as own execution, so no trade subtype
 * (Electrician etc.) and no hasCredential. Address, phone and e-mail only when real.
 */
export function organisation(firma: Firma, o: OrganisationOptionen): Knoten {
  const strasse = echt(firma.adresse.strasse);
  const plz = echt(firma.adresse.plz);
  const ort = echt(firma.adresse.ort);
  const telefon = echt(firma.kontakt.telefon)?.replace(/[\s()/-]/g, '');
  const gueltigesTelefon = telefon && /^\+49\d{6,}$/.test(telefon) ? telefon : undefined;
  const email = echt(firma.kontakt.email);
  const zeiten = firma.erreichbarkeit
    .map((e) => ({ tage: echt(e.tage) ? parseTage(e.tage) : null, zeiten: echt(e.zeiten) ? parseZeiten(e.zeiten) : null }))
    .filter((e): e is { tage: string[]; zeiten: { opens: string; closes: string } } => Boolean(e.tage && e.zeiten))
    .map((e) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: e.tage, opens: e.zeiten.opens, closes: e.zeiten.closes }));
  const kontaktPunkt =
    gueltigesTelefon || email
      ? {
          '@type': 'ContactPoint',
          contactType: 'customer service',
          telephone: gueltigesTelefon,
          email,
          availableLanguage: 'de',
          areaServed: 'DE',
          // telephone availability, deliberately not openingHours of the business
          hoursAvailable: zeiten.length ? zeiten : undefined,
        }
      : undefined;
  const sameAs = firma.social.map((s) => s.url).filter((u) => /^https:\/\//.test(u) && !PLATZHALTER.test(u));
  return {
    '@type': 'HomeAndConstructionBusiness',
    '@id': idOrganisation(o.site),
    name: echt(firma.name),
    legalName: echt(firma.firmierung),
    url: `${o.site}/`,
    slogan: echt(firma.claim),
    description: echt(o.beschreibung),
    logo: { '@type': 'ImageObject', url: o.logoUrl, width: 512, height: 512 },
    image: o.bildUrl,
    telephone: gueltigesTelefon,
    email,
    address:
      strasse && plz && ort
        ? { '@type': 'PostalAddress', streetAddress: strasse, postalCode: plz, addressLocality: ort, addressCountry: 'DE' }
        : undefined,
    contactPoint: kontaktPunkt,
    areaServed: areaServed(o),
    sameAs: sameAs.length ? sameAs : undefined,
  };
}

export function website(firma: Firma, site: string): Knoten {
  return {
    '@type': 'WebSite',
    '@id': idWebsite(site),
    url: `${site}/`,
    name: echt(firma.name),
    inLanguage: 'de-DE',
    publisher: { '@id': idOrganisation(site) },
  };
}

export interface Krume {
  name: string;
  /** Absolute URL; for the current page the canonical URL. */
  url: string;
}

/** Same entries as the visible breadcrumbs (Breadcrumbs.astro builds both from one list). */
export function breadcrumb(krumen: Krume[]): Knoten | null {
  if (krumen.length === 0 || krumen.some((k) => !echt(k.name))) return null;
  return {
    '@type': 'BreadcrumbList',
    itemListElement: krumen.map((k, i) => ({ '@type': 'ListItem', position: i + 1, name: k.name, item: k.url })),
  };
}

export interface ServiceDaten extends OrteQuelle {
  site: string;
  firma: Firma;
  titel: string;
  beschreibung: string;
  url: string;
}

/** Service for one Leistung page. Partner trades appear in the visible notice only, never as own claim. */
export function service(d: ServiceDaten): Knoten | null {
  const name = echt(d.titel);
  if (!name) return null;
  return {
    '@type': 'Service',
    name,
    description: echt(d.beschreibung),
    url: d.url,
    provider: organisationRef(d.firma, d.site),
    areaServed: areaServed(d),
  };
}

/** FAQPage only for questions that are visible on the same page. Entries with placeholders are skipped. */
export function faqPage(fragen: { frage: string; antwort: string }[]): Knoten | null {
  const l = fragen
    .map((f) => ({ frage: echt(f.frage), antwort: echt(markdownZuText(f.antwort)) }))
    .filter((f): f is { frage: string; antwort: string } => Boolean(f.frage && f.antwort))
    .map((f) => ({ '@type': 'Question', name: f.frage, acceptedAnswer: { '@type': 'Answer', text: f.antwort } }));
  return l.length ? { '@type': 'FAQPage', mainEntity: l } : null;
}

export interface ArtikelDaten {
  site: string;
  firma: Firma;
  titel: string;
  beschreibung: string;
  url: string;
  bildUrl: string;
  veroeffentlicht?: Date | null;
  aktualisiert?: Date | null;
  autorName?: string | null;
}

const tag = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : undefined);

export function article(d: ArtikelDaten): Knoten | null {
  const headline = echt(d.titel);
  if (!headline) return null;
  const autor = echt(d.autorName);
  return {
    '@type': 'Article',
    headline,
    description: echt(d.beschreibung),
    mainEntityOfPage: d.url,
    url: d.url,
    image: d.bildUrl,
    inLanguage: 'de-DE',
    datePublished: tag(d.veroeffentlicht),
    dateModified: tag(d.aktualisiert ?? d.veroeffentlicht),
    author: autor ? { '@type': 'Person', name: autor } : organisationRef(d.firma, d.site),
    publisher: organisationRef(d.firma, d.site),
  };
}

/** Regional page: a WebPage about the place, no Service/LocalBusiness copy per place (doorway rule). */
export function regionSeite(d: { site: string; ort: string; titel: string; beschreibung: string; url: string }): Knoten | null {
  const name = echt(d.titel);
  const ort = echt(d.ort);
  if (!name || !ort) return null;
  return {
    '@type': 'WebPage',
    name,
    description: echt(d.beschreibung),
    url: d.url,
    inLanguage: 'de-DE',
    isPartOf: { '@id': idWebsite(d.site) },
    about: { '@type': 'City', name: ort },
  };
}
