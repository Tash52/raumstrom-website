// RAUMSTROM_STAGING decides about staging-only output (/styleguide/, drafts, robots Disallow, localhost
// in allowedDomains). Only scripts/astro.mjs sets it, from the `--staging` flag; an inherited value
// from the environment never counts (P8-L-1).
export const STAGING_VAR = 'RAUMSTROM_STAGING';

/**
 * Arguments and environment for the Astro CLI. RAUMSTROM_STAGING is always set explicitly:
 * '1' with `--staging`, otherwise '0' (an inherited value is overwritten).
 * @param {string[]} argv arguments after `node scripts/astro.mjs`
 * @param {Record<string, string | undefined>} env
 * @returns {{ args: string[], env: Record<string, string | undefined>, staging: boolean, ueberschrieben: boolean }}
 */
export function astroAufruf(argv, env) {
  const staging = argv.includes('--staging');
  const geerbt = env[STAGING_VAR];
  return {
    args: argv.filter((a) => a !== '--staging'),
    env: { ...env, ASTRO_TELEMETRY_DISABLED: '1', [STAGING_VAR]: staging ? '1' : '0' },
    staging,
    ueberschrieben: !staging && geerbt !== undefined && geerbt !== '' && geerbt !== '0',
  };
}

/**
 * Launch check without --allow-placeholders (production build): a set RAUMSTROM_STAGING in the
 * environment is an error, even though scripts/astro.mjs overwrites it (fail-secure and visible).
 * @param {Record<string, string | undefined>} env
 * @param {boolean} allowPlaceholders
 * @returns {string | null}
 */
export function stagingVariableFehler(env, allowPlaceholders) {
  if (allowPlaceholders) return null;
  const v = env[STAGING_VAR];
  if (v === undefined || v === '') return null;
  return `${STAGING_VAR}=${JSON.stringify(v)} ist in der Umgebung gesetzt. Der Produktions-Build darf nicht im Staging-Modus laufen: Variable entfernen (Staging nur über npm run build:staging).`;
}
