// llms.txt: short machine-readable overview from firma.yaml and the collections. Lists only pages that are
// indexable (no drafts, nothing noindex), so staging with drafts lists the same as production would.
import type { APIRoute } from 'astro';
import { getFirma } from '../lib/content/index.ts';
import { getRatgeber, getRegionen } from '../lib/seo/daten.ts';
import { llmsTxt } from '../lib/seo/robots.ts';
import { ratgeberNoindex, regionNoindex } from '../lib/seo/seiten.ts';
import { getFeatures, getLeistungen, getSeite } from '../components/sections/seiten.ts';

export const GET: APIRoute = async ({ site }) => {
  if (!site) throw new Error('llms.txt: site fehlt');
  const origin = site.origin;
  const flag = (await getFeatures()).ratgeber_anzeigen;
  const start = await getSeite('start');
  const text = llmsTxt({
    site: origin,
    firma: await getFirma(),
    beschreibung: start.data.meta_description,
    leistungen: (await getLeistungen()).map((l) => ({ titel: l.data.titel, url: `${origin}/leistungen/${l.id}/`, text: l.data.kurzbeschreibung })),
    ratgeber: (await getRatgeber()).filter((r) => !ratgeberNoindex(r, flag)).map((r) => ({ titel: r.data.titel, url: `${origin}/ratgeber/${r.id}/`, text: r.data.meta_description })),
    regionen: (await getRegionen()).filter((r) => !regionNoindex(r)).map((r) => ({ titel: `Renovierung in ${r.data.ort}`, url: `${origin}/region/${r.id}/`, text: r.data.meta_description })),
  });
  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
