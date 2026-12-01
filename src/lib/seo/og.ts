// OG image rendering (seo-specialist, phase 7). Build time only: SVG with the brand's own fonts converted
// to paths (fontkitten reads the local woff2 files, no system fonts, no network), rasterised by sharp.
// Graphit card, logo, kicker in mono, title in Archivo, cable line with node as in the logo.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { create, type Font } from 'fontkitten';
import sharp from 'sharp';

export const OG_BREITE = 1200;
export const OG_HOEHE = 630;

const GRAPHIT = '#15191E';
const KALK = '#F4F1EB';
const STROM = '#C5F01E';

const wurzel = (...teile: string[]) => path.resolve(process.cwd(), ...teile);
const schrift = (datei: string): Font => {
  const f = create(readFileSync(wurzel(datei)));
  if (f.isCollection) throw new Error(`${datei}: Schriftsammlung nicht unterstützt`);
  return f;
};

let archivo: Font | undefined;
let plex: Font | undefined;
const titelSchrift = () => (archivo ??= schrift('src/lib/seo/fonts/Archivo-ExtraBold-Latin.woff2'));
const monoSchrift = () => (plex ??= schrift('src/assets/fonts/ibm-plex-mono/IBMPlexMono-Medium-Latin1.woff2'));

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const zahl = (n: number) => String(Math.round(n * 100) / 100);

function breite(font: Font, text: string, groesse: number, spur = 0): number {
  const s = groesse / font.unitsPerEm;
  let w = 0;
  for (const ch of text) w += font.glyphForCodePoint(ch.codePointAt(0)!).advanceWidth * s + spur;
  return w;
}

/** Text as one <g> of outlines. Baseline at y. */
function textAlsPfade(font: Font, text: string, groesse: number, x: number, y: number, fill: string, spur = 0): string {
  const s = groesse / font.unitsPerEm;
  const sk = Number(s.toFixed(5));
  let cx = x;
  const teile: string[] = [];
  for (const ch of text) {
    const g = font.glyphForCodePoint(ch.codePointAt(0)!);
    const d = g.path.toSVG();
    if (d) teile.push(`<path transform="translate(${zahl(cx)} ${zahl(y)}) scale(${sk} ${-sk})" d="${d}"/>`);
    cx += g.advanceWidth * s + spur;
  }
  return `<g fill="${fill}">${teile.join('')}</g>`;
}

/** Greedy word wrap; null if a single word is wider than the line. */
function umbrechen(font: Font, text: string, groesse: number, maxBreite: number): string[] | null {
  const zeilen: string[] = [];
  let aktuell = '';
  for (const wort of text.split(/\s+/).filter(Boolean)) {
    if (breite(font, wort, groesse) > maxBreite) return null;
    const probe = aktuell ? `${aktuell} ${wort}` : wort;
    if (breite(font, probe, groesse) <= maxBreite) aktuell = probe;
    else {
      zeilen.push(aktuell);
      aktuell = wort;
    }
  }
  if (aktuell) zeilen.push(aktuell);
  return zeilen;
}

/** Largest size (88 down to 44) that fits in at most three lines; otherwise the smallest, cut with an ellipsis. */
export function titelLayout(font: Font, titel: string, maxBreite: number): { groesse: number; zeilen: string[] } {
  for (const groesse of [88, 76, 66, 58, 50, 44]) {
    const z = umbrechen(font, titel, groesse, maxBreite);
    if (z && z.length <= 3) return { groesse, zeilen: z };
  }
  const groesse = 44;
  const z = (umbrechen(font, titel, groesse, maxBreite) ?? [titel]).slice(0, 3);
  let letzte = z[z.length - 1]!;
  while (letzte.length > 1 && breite(font, `${letzte}…`, groesse) > maxBreite) letzte = letzte.slice(0, -1);
  z[z.length - 1] = `${letzte.trimEnd()}…`;
  return { groesse, zeilen: z };
}

/** Inner markup of a brand SVG (without the outer svg element) and its viewBox size. */
function logoInnen(datei: string): { innen: string; breite: number; hoehe: number } {
  const svg = readFileSync(wurzel('src/assets/brand', datei), 'utf8');
  const vb = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
  const innen = svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  if (!vb) throw new Error(`${datei}: viewBox fehlt`);
  return { innen, breite: Number(vb[1]), hoehe: Number(vb[2]) };
}

export interface OgKarte {
  kicker: string;
  titel: string;
  /** Small line bottom left, e.g. the domain. */
  fuss: string;
}

export function karteSvg(k: OgKarte): string {
  const rand = 72;
  const logo = logoInnen('raumstrom-logo-quer-negativ.svg');
  const logoSkala = 1.3;
  const { groesse, zeilen } = titelLayout(titelSchrift(), k.titel, OG_BREITE - 2 * rand);
  const hoeheZeile = groesse * 1.08;
  // title block centred between kicker (y 190) and cable line (y 530)
  const blockHoehe = (zeilen.length - 1) * hoeheZeile + groesse * 0.72;
  const start = 225 + (290 - blockHoehe) / 2 + groesse * 0.72;
  const titel = zeilen.map((z, i) => textAlsPfade(titelSchrift(), z, groesse, rand, start + i * hoeheZeile, KALK)).join('');
  const kicker = textAlsPfade(monoSchrift(), k.kicker.toUpperCase(), 24, rand, 190, STROM, 3);
  const fuss = textAlsPfade(monoSchrift(), k.fuss, 24, rand, 586, KALK, 1);
  const kabelY = 530;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_BREITE}" height="${OG_HOEHE}" viewBox="0 0 ${OG_BREITE} ${OG_HOEHE}">
<rect width="${OG_BREITE}" height="${OG_HOEHE}" fill="${GRAPHIT}"/>
<g transform="translate(${rand} 56) scale(${logoSkala})">${logo.innen}</g>
${kicker}
${titel}
<path d="M${rand} ${kabelY}H${OG_BREITE - rand - 40}" fill="none" stroke="${STROM}" stroke-width="4"/>
<circle cx="${OG_BREITE - rand - 30}" cy="${kabelY}" r="9" fill="${STROM}" stroke="${KALK}" stroke-width="3"/>
${fuss}
<title>${esc(k.titel)}</title>
</svg>`;
}

export async function karteAlsPng(k: OgKarte): Promise<Buffer> {
  return sharp(Buffer.from(karteSvg(k))).png({ compressionLevel: 9 }).toBuffer();
}

/** Square logo for JSON-LD (Google: at least 112 x 112, here 512): the mark on kalk. */
export async function logoAlsPng(): Promise<Buffer> {
  const z = logoInnen('raumstrom-zeichen.svg');
  const skala = 330 / z.breite;
  const versatz = (512 - z.breite * skala) / 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" fill="${KALK}"/><g transform="translate(${zahl(versatz)} ${zahl(versatz)}) scale(${zahl(skala)})">${z.innen}</g></svg>`;
  return sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
}
