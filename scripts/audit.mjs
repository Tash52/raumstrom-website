// npm run audit – `npm audit` that fails on High/Critical, except for advisories that are
// listed in scripts/audit-allowlist.json with reason and expiry date (reviewed by the architect).
// An expired entry fails again, so every exception is re-checked. Entries that npm audit no longer
// reports are flagged as stale (warning, P8-I-2). Logic: scripts/lib/audit.mjs.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bewerteAudit } from './lib/audit.mjs';

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const allowlist = JSON.parse(readFileSync(path.join(root, 'scripts/audit-allowlist.json'), 'utf8'));
const omitDev = process.argv.includes('--omit=dev');

let raw;
try {
  raw = execFileSync('npm', ['audit', '--json', ...(omitDev ? ['--omit=dev'] : [])], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
} catch (e) {
  raw = e.stdout; // npm audit exits 1 when it finds anything
}
const report = JSON.parse(raw);
if (report.error) {
  console.error('npm audit fehlgeschlagen:', report.error.summary ?? report.error);
  process.exit(1);
}

const today = new Date().toISOString().slice(0, 10);
const r = bewerteAudit(report, allowlist, today);
for (const z of r.sonstige) console.log(`  ${z}`);
for (const z of r.akzeptiert) console.warn(`  ${z}`);
for (const z of r.offen) console.error(`  ${z}`);
// With --omit=dev a dev-only advisory is legitimately missing, so only the full audit warns.
if (!omitDev) for (const z of r.ungenutzt) console.warn(`  WARNUNG: ${z}`);
const m = report.metadata.vulnerabilities;
console.log(`npm audit: critical ${m.critical}, high ${m.high}, moderate ${m.moderate}, low ${m.low}.`);
if (r.failed) process.exit(1);
console.log('Audit ok (keine High/Critical außer dokumentierten Ausnahmen).');
