// Build mode of the server bundle, fixed at build time (P10: recipient of inquiries).
// Astro (6+) inlines every import.meta.env.<NAME> statically from the build environment, also in server
// code. scripts/astro.mjs always sets RAUMSTROM_STAGING explicitly: '1' for `npm run build:staging`,
// otherwise '0'. The runtime environment of `npm start` / the container therefore cannot turn a
// production build into a staging build (or back). A build without the variable counts as production
// (fail-secure). The dev server (`npm run dev`) counts as staging, like drafts in seiten.ts.
export const STAGING_BUILD: boolean = import.meta.env.DEV === true || import.meta.env.RAUMSTROM_STAGING === '1';
