// Runs the Astro CLI with telemetry disabled (no requests to foreign hosts), cross-platform.
// Usage: node scripts/astro.mjs <astro args> [--staging]
// `--staging` is ours, not Astro's: keeps acceptance-only pages (e.g. /styleguide/) in the build.
// RAUMSTROM_STAGING is always set explicitly from the flag; an inherited value is ignored (P8-L-1).
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { astroAufruf, STAGING_VAR } from './lib/staging.mjs';

const bin = fileURLToPath(new URL('../node_modules/astro/bin/astro.mjs', import.meta.url));
const { args, env, ueberschrieben } = astroAufruf(process.argv.slice(2), process.env);
if (ueberschrieben) {
  console.warn(`${STAGING_VAR} aus der Umgebung ignoriert: kein Staging-Build ohne --staging (npm run build:staging).`);
}
const child = spawn(process.execPath, [bin, ...args], { stdio: 'inherit', env });
child.on('exit', (code, signal) => process.exit(signal ? 1 : (code ?? 1)));
