// OG images, generated at build time: /og/standard.png, /og/logo.png (JSON-LD logo), one card each for
// Leistungen, generated Ratgeber and regional pages. Only the pages that exist get an image.
import type { APIRoute } from 'astro';
import { getFirma } from '../../lib/content/index.ts';
import { getRatgeber, getRegionen } from '../../lib/seo/daten.ts';
import { karteAlsPng, logoAlsPng, type OgKarte } from '../../lib/seo/og.ts';
import { ogParameter } from '../../lib/seo/og-pfade.ts';
import { getLeistungen, SAEULEN_TEXT } from '../../components/sections/seiten.ts';

type Props = { karte: OgKarte | null };

export async function getStaticPaths() {
  const firma = await getFirma();
  const fuss = firma.domain;
  const eintrag = (bild: string, karte: OgKarte | null) => ({ params: { bild }, props: { karte } as Props });
  return [
    eintrag('standard', { kicker: Object.values(SAEULEN_TEXT).join(' · '), titel: firma.claim.replace(/\.$/, ''), fuss }),
    eintrag('logo', null),
    ...(await getLeistungen()).map((l) => eintrag(ogParameter('leistung', l.id), { kicker: SAEULEN_TEXT[l.data.saeule], titel: l.data.titel, fuss })),
    ...(await getRatgeber()).map((r) => eintrag(ogParameter('ratgeber', r.id), { kicker: 'Ratgeber', titel: r.data.titel, fuss })),
    ...(await getRegionen()).map((r) => eintrag(ogParameter('region', r.id), { kicker: 'Region', titel: `Renovierung in ${r.data.ort}`, fuss })),
  ];
}

export const GET: APIRoute = async ({ props }) => {
  const { karte } = props as Props;
  const png = karte ? await karteAlsPng(karte) : await logoAlsPng();
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
