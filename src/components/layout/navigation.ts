// Navigation entries (Briefing Abschnitt 6). Content can be adjusted by page-builder.
// Only links to pages that exist in src/pages are rendered, so the build never links to a 404
// (the E2E crawl fails on broken links). New pages appear automatically.

import { ratgeberErzeugt, type RatgeberEintrag } from '../../lib/seo/seiten.ts';

export interface NavEintrag {
  href: string;
  text: string;
}

export const HAUPTNAVIGATION: NavEintrag[] = [
  { href: '/fuer-zuhause/', text: 'Für Zuhause' },
  { href: '/fuer-unternehmen/', text: 'Für Unternehmen' },
  { href: '/leistungen/', text: 'Leistungen' },
  { href: '/raumplaner/', text: 'Raumplaner' },
  { href: '/referenzen/', text: 'Referenzen' },
  { href: '/ueber-uns/', text: 'Über uns' },
];

/** Primary call to action in header and menu (one label for the "contact" intent site-wide). */
export const ANFRAGE: NavEintrag = { href: '/kontakt/', text: 'Anfrage stellen' };

/** Additional footer-only entries (kept out of the header to keep it short). */
export const FUSS_ZUSATZ: NavEintrag[] = [{ href: '/partner/', text: 'Partner werden' }];

export const RATGEBER: NavEintrag = { href: '/ratgeber/', text: 'Ratgeber' };

/**
 * Footer link to /ratgeber/ only if the index page is generated in this build: the page exists when at
 * least one article passes the rule in lib/seo/seiten.ts (production: flag on and not a draft; staging:
 * every article). Otherwise null, so the production build never links to a 404.
 */
export function ratgeberLink(artikel: RatgeberEintrag[], flag: boolean, staging: boolean): NavEintrag | null {
  return artikel.some((a) => ratgeberErzeugt(a, flag, staging)) ? RATGEBER : null;
}

export const RECHTLICHES: NavEintrag[] = [
  { href: '/impressum/', text: 'Impressum' },
  { href: '/datenschutz/', text: 'Datenschutz' },
  { href: '/agb/', text: 'AGB' },
  { href: '/widerruf/', text: 'Widerruf' },
  { href: '/cookie-einstellungen/', text: 'Cookie-Einstellungen' },
  { href: '/barrierefreiheit/', text: 'Barrierefreiheit' },
];

const seiten = Object.keys(import.meta.glob('/src/pages/**/*.{astro,md,mdx}'));

/** Route of a page file, e.g. /src/pages/leistungen/index.astro -> /leistungen/ */
export function routeVon(datei: string): string {
  const pfad = datei
    .replace(/^\/src\/pages/, '')
    .replace(/\.(astro|md|mdx)$/, '')
    .replace(/\/index$/, '');
  return `${pfad}/`.replace(/\/+/g, '/');
}

const routen = new Set(seiten.map(routeVon));

export function existiert(href: string): boolean {
  return routen.has(href);
}

export function nurVorhandene(eintraege: NavEintrag[]): NavEintrag[] {
  return eintraege.filter((e) => existiert(e.href));
}

/** aria-current for the active entry (exact page or a sub page). */
export function istAktiv(href: string, pfad: string): boolean {
  return href === '/' ? pfad === '/' : pfad === href || pfad.startsWith(href);
}

/** Link target of the references page; its file is a rest route that is only generated when shown. */
export const REFERENZEN_HREF = '/referenzen/';

/**
 * Main navigation without the references entry unless the page is generated in this build
 * (production: features.referenzen_anzeigen; staging: always, see pages/referenzen/[...seite].astro).
 */
export function hauptnavigation(referenzen: boolean, staging: boolean): NavEintrag[] {
  const zeigen = referenzen || staging;
  return HAUPTNAVIGATION.filter((e) => (e.href === REFERENZEN_HREF ? zeigen : existiert(e.href)));
}
