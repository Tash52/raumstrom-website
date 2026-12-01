// Mail server for the contact and planner E2E tests, chosen by E2E_MAILPIT (see umgebung.ts):
// ''        Mailpit via Docker (compose.test.yml), started here and stopped afterwards (CI)
// extern    already running Mailpit on E2E_MAILPIT_SMTP/E2E_MAILPIT_API (default 1025/8025)
// emulator  tests/e2e/hilfen/mail-emulator.mjs in this process (containers without Docker)
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { starteMailEmulator } from '../hilfen/mail-emulator.mjs';
import { COMPOSE_DATEI, MAILPIT_API, MAILPIT_API_PORT, MAILPIT_MODUS, MAILPIT_SMTP_PORT, mailpitZertifikat } from './umgebung.ts';

function compose(...args: string[]) {
  // Own project per port pair, so runs with different ports do not stop each other's Mailpit.
  const projekt = `raumstrom-test-${MAILPIT_SMTP_PORT}-${MAILPIT_API_PORT}`;
  execFileSync('docker', ['compose', '-p', projekt, '-f', COMPOSE_DATEI, ...args], {
    stdio: 'inherit',
    env: {
      ...process.env,
      MAILPIT_CERT_DIR: mailpitZertifikat().dir,
      E2E_MAILPIT_SMTP: String(MAILPIT_SMTP_PORT),
      E2E_MAILPIT_API: String(MAILPIT_API_PORT),
    },
  });
}

export default async function globalSetup() {
  let stoppen = async () => {};
  if (MAILPIT_MODUS === 'emulator') {
    const { dir } = mailpitZertifikat();
    const e = await starteMailEmulator({
      smtpPort: MAILPIT_SMTP_PORT,
      apiPort: MAILPIT_API_PORT,
      key: readFileSync(path.join(dir, 'key.pem')),
      cert: readFileSync(path.join(dir, 'cert.pem')),
      log: process.env.E2E_MAILPIT_LOG ? (s: string) => console.log(s) : undefined,
    });
    console.log(`Mail-Emulator: SMTP 127.0.0.1:${e.smtpPort}, Postfach-API ${MAILPIT_API}`);
    stoppen = e.close;
  } else if (MAILPIT_MODUS === '') {
    try {
      compose('up', '-d', '--wait', '--quiet-pull');
    } catch {
      throw new Error('Mailpit konnte nicht gestartet werden (Docker nötig, siehe CLAUDE.md). Alternativ E2E_MAILPIT=emulator oder E2E_MAILPIT=extern mit laufendem Mailpit.');
    }
    stoppen = async () => compose('down', '--volumes', '--timeout', '2');
  }
  const ende = Date.now() + 20_000;
  for (;;) {
    try {
      const r = await fetch(`${MAILPIT_API}/api/v1/info`);
      if (r.ok) break;
    } catch {
      /* not up yet */
    }
    if (Date.now() > ende) {
      await stoppen();
      throw new Error(`Mailpit unter ${MAILPIT_API} nicht erreichbar`);
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  return stoppen;
}
