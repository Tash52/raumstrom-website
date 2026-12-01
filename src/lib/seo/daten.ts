// Collection-bound SEO helpers (seo-specialist, phase 7): generated regional/Ratgeber pages, cross links,
// JSON-LD base data. The rules themselves are pure (seiten.ts, jsonld.ts) and unit-tested.
import { getCollection, getEntry } from 'astro:content';
import { getFeatures, getFirma } from '../content/index.ts';
import { STAGING } from '../../components/sections/seiten.ts';
import { organisation, website, type Knoten } from './jsonld.ts';
import { OG_LOGO, OG_STANDARD, ogPfad } from './og-pfade.ts';
import { ratgeberErzeugt, regionErzeugt } from './seiten.ts';

export { STAGING };

export async function getOrte() {
  return (await getFirma()).einzugsgebiet.orte;
}

/** Regional pages that are generated (production: published; staging: drafts too), in firma.yaml order. */
export async function getRegionen() {
  const orte = await getOrte();
  const alle = await getCollection('regionen');
  const sichtbar = alle.filter((r) => regionErzeugt(r, orte, STAGING));
  const pos = (id: string) => {
    const i = orte.findIndex((o) => o.slug === id);
    return i < 0 ? orte.length : i;
  };
  return sichtbar.sort((a, b) => pos(a.id) - pos(b.id));
}

/** Ratgeber articles that are generated, newest first (undated last, then by id). */
export async function getRatgeber() {
  const flag = (await getFeatures()).ratgeber_anzeigen;
  const alle = await getCollection('ratgeber');
  return alle
    .filter((r) => ratgeberErzeugt(r, flag, STAGING))
    .sort((a, b) => (b.data.veroeffentlicht?.valueOf() ?? 0) - (a.data.veroeffentlicht?.valueOf() ?? 0) || a.id.localeCompare(b.id));
}

export async function ratgeberFuerLeistung(leistungId: string) {
  return (await getRatgeber()).filter((r) => r.data.leistungen.includes(leistungId));
}

/** Name of a team member, or null (no id, unknown id). Placeholders are filtered by the builders. */
export async function autorName(id: string | null | undefined): Promise<string | null> {
  if (!id) return null;
  const m = await getEntry('team', id);
  return m?.data.name ?? null;
}

/** Base data for builders that need firma and the places. */
export async function getSeoBasis() {
  const firma = await getFirma();
  return { firma, orte: firma.einzugsgebiet.orte.map((o) => ({ name: o.name, bestaetigt: o.bestaetigt })), staging: STAGING };
}

/** Full business node plus WebSite for the start page (other pages reference the business by @id). */
export async function getStartKnoten(site: string, beschreibung: string): Promise<Knoten[]> {
  const { firma, orte, staging } = await getSeoBasis();
  return [
    organisation(firma, { site, logoUrl: `${site}${OG_LOGO}`, bildUrl: `${site}${OG_STANDARD}`, beschreibung, orte, staging }),
    website(firma, site),
  ];
}

export { OG_LOGO, OG_STANDARD, ogPfad };
