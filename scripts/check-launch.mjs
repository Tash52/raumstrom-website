// npm run check:launch [-- --allow-placeholders] [-- --write-platzhalter] [-- --dns]
// SPF/DKIM/DMARC (DoH via cloudflare-dns.com) run in the full check (npm run build, check:launch) and
// with --dns; staging and PLATZHALTER.md stay offline and deterministic. LAUNCH_DNS=aus skips them.
// Fails while anything is open. The production build runs it; staging uses --allow-placeholders.
// Schema errors always fail, also with --allow-placeholders. Without it, RAUMSTROM_STAGING set in the
// environment fails too (P8-L-1; scripts/astro.mjs overwrites it anyway).
// LAUNCH_SECRETS=laufzeit (build variable, e.g. Dockerfile): server secrets are checked at server start
// instead of in the build; all other items stay active.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stagingVariableFehler } from './lib/staging.mjs';
import { AUSBLENDBAR, HINWEIS_SECRETS_LAUFZEIT, KATEGORIEN, blockiert, renderChecklist, secretsZurLaufzeit, runLaunchCheck, runLaunchHinweise, runMailDnsCheck } from './lib/launch-check.mjs';

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const allow = process.argv.includes('--allow-placeholders');
// P8-L-1: a production build must not run with RAUMSTROM_STAGING from the environment.
const stagingFehler = stagingVariableFehler(process.env, allow);
if (stagingFehler) {
  console.error(`Produktions-Build abgebrochen: ${stagingFehler}`);
  process.exit(1);
}
const findings = runLaunchCheck({ root });
const dns = (!allow || process.argv.includes('--dns')) && process.env.LAUNCH_DNS !== 'aus';
const warnungen = runLaunchHinweise({ root });
if (dns) {
  const r = await runMailDnsCheck({ root });
  findings.push(...r.findings);
  warnungen.push(...r.warnungen);
} else {
  warnungen.push('SPF/DKIM/DMARC nicht geprüft (nur im vollen Launch-Check, npm run check:launch).');
}

if (process.argv.includes('--write-platzhalter') && secretsZurLaufzeit()) {
  console.error('--write-platzhalter nicht mit LAUNCH_SECRETS=laufzeit (PLATZHALTER.md würde die Secrets auslassen).');
  process.exit(1);
}
if (process.argv.includes('--write-platzhalter')) {
  writeFileSync(path.join(root, 'PLATZHALTER.md'), renderChecklist(findings.filter((f) => !f.fatal)));
  console.log('PLATZHALTER.md aktualisiert.');
}

const fatal = findings.filter((f) => f.fatal);
const open = findings.filter(blockiert);
const ausgeblendet = findings.filter((f) => !f.fatal && f.ausgeblendet);

for (const k of KATEGORIEN) {
  const items = open.filter((f) => f.kategorie === k);
  if (items.length === 0) continue;
  console.log(`\n${k} (${items.length})`);
  for (const f of items) console.log(`  - [${f.art}] ${f.text}  (${f.zeile ? `${f.datei}:${f.zeile}` : f.datei})`);
}
if (ausgeblendet.length) {
  const je = AUSBLENDBAR.map((a) => [a, ausgeblendet.filter((f) => f.ausgeblendet === a.flag).length]).filter(([, n]) => n > 0);
  console.log(`\nBei Aktivierung offen (blockiert nicht, Liste in PLATZHALTER.md): ${je.map(([a, n]) => `${a.name} ${n} (${a.flag}: false)`).join(', ')}`);
}
if (fatal.length) {
  console.error('\nUngültige Einstellungen (immer ein Fehler):');
  for (const f of fatal) console.error(`  - ${f.datei}: ${f.text}`);
}

if (warnungen.length) {
  console.warn('\nHinweise (blockieren nicht):');
  for (const w of warnungen) console.warn(`  - ${w}`);
}

if (secretsZurLaufzeit()) {
  console.warn(`\n!!! ${HINWEIS_SECRETS_LAUFZEIT}`);
}

console.log(`\nLaunch-Check: ${open.length} offene(r) Punkt(e), ${fatal.length} Fehler${ausgeblendet.length ? `, ${ausgeblendet.length} ausgeblendet` : ''}.`);
if (fatal.length) process.exit(1);
if (open.length && !allow) {
  console.error('Produktions-Build abgebrochen. Für Staging: npm run build:staging (--allow-placeholders).');
  process.exit(1);
}
if (open.length) console.warn('Staging: offene Punkte erlaubt (--allow-placeholders). Nicht veröffentlichen.');
