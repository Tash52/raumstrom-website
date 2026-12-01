// robots.txt and llms.txt text (seo-specialist, phase 7). Pure functions; the endpoints in src/pages/
// feed them from site, firma.yaml and the collections.
import type { Firma } from '../schemas/index.ts';
import { echt } from './jsonld.ts';

/**
 * Production: everything crawlable except /api/ (no content), sitemap with absolute URL. No AI-crawler
 * rules: that is an operator decision (docs/SEO-START.md). noindex pages (/planer/ansehen/, drafts) are
 * deliberately NOT disallowed: crawlers must be able to read their noindex.
 * Staging builds keep every crawler out entirely.
 */
export function robotsTxt({ site, staging }: { site: string; staging: boolean }): string {
  if (staging) return ['# Staging-Build: nicht für Suchmaschinen', 'User-agent: *', 'Disallow: /', ''].join('\n');
  return ['User-agent: *', 'Allow: /', 'Disallow: /api/', '', `Sitemap: ${site}/sitemap-index.xml`, ''].join('\n');
}

export interface LlmsLink {
  titel: string;
  url: string;
  text?: string;
}

export interface LlmsDaten {
  site: string;
  firma: Firma;
  /** Start page meta description (content collection). */
  beschreibung: string;
  leistungen: LlmsLink[];
  ratgeber: LlmsLink[];
  regionen: LlmsLink[];
}

const zeile = (l: LlmsLink) => `- [${l.titel}](${l.url})${l.text ? `: ${l.text.replace(/\s+/g, ' ').trim()}` : ''}`;

/** llms.txt (llmstxt.org layout). Only indexable pages are listed; placeholders never appear. */
export function llmsTxt(d: LlmsDaten): string {
  const name = echt(d.firma.name) ?? 'RAUMSTROM';
  const out: string[] = [`# ${name}`, ''];
  const kurz = echt(d.beschreibung);
  if (kurz) out.push(`> ${kurz}`, '');
  const claim = echt(d.firma.claim);
  if (claim) out.push(claim, '');
  const abschnitt = (titel: string, l: LlmsLink[]) => {
    if (l.length) out.push(`## ${titel}`, '', ...l.map(zeile), '');
  };
  abschnitt('Leistungen', d.leistungen);
  abschnitt('Ratgeber', d.ratgeber);
  abschnitt('Einzugsgebiet', d.regionen);
  const kontakt: string[] = [`- [Kontaktformular](${d.site}/kontakt/)`, `- [Raumplaner](${d.site}/raumplaner/)`];
  const tel = echt(d.firma.kontakt.telefon_anzeige);
  const mail = echt(d.firma.kontakt.email);
  if (tel) kontakt.push(`- Telefon: ${tel}`);
  if (mail) kontakt.push(`- E-Mail: ${mail}`);
  const ort = [echt(d.firma.adresse.strasse), [echt(d.firma.adresse.plz), echt(d.firma.adresse.ort)].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  if (echt(d.firma.adresse.strasse) && echt(d.firma.adresse.plz) && echt(d.firma.adresse.ort)) kontakt.push(`- Adresse: ${ort}`);
  out.push('## Kontakt', '', ...kontakt, '');
  return out.join('\n');
}
