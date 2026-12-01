// robots.txt from `site` (firma.domain / SITE_URL). Staging builds disallow everything.
import type { APIRoute } from 'astro';
import { robotsTxt } from '../lib/seo/robots.ts';
import { STAGING } from '../components/sections/seiten.ts';

export const GET: APIRoute = ({ site }) => {
  if (!site) throw new Error('robots.txt: site fehlt');
  return new Response(robotsTxt({ site: site.origin, staging: STAGING }), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
