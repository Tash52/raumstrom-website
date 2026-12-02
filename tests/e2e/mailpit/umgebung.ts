// Shared settings for the Mailpit E2E tests (backend-api). Used by playwright.config.ts (synchronously,
// before the web server starts) and by the global setup.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { freierPort } from '../../freier-port.ts';

export const ROOT = path.resolve(fileURLToPath(new URL('../../..', import.meta.url)));
/**
 * E2E_MAILPIT: '' (Mailpit via Docker, CI), 'extern' (running Mailpit), 'emulator' (tests/e2e/hilfen/
 * mail-emulator.mjs, for containers without Docker; free ports unless E2E_MAILPIT_SMTP/_API are set).
 */
export const MAILPIT_MODUS = process.env.E2E_MAILPIT ?? '';
if (!['', 'extern', 'emulator'].includes(MAILPIT_MODUS)) throw new Error(`E2E_MAILPIT ungültig: ${MAILPIT_MODUS} (leer, extern oder emulator)`);
// Chosen once in the runner; workers and the web server inherit them through process.env (like lauf.ts).
if (MAILPIT_MODUS === 'emulator') {
  process.env.E2E_MAILPIT_SMTP ||= String(freierPort());
  process.env.E2E_MAILPIT_API ||= String(freierPort());
}
function portAus(name: string, standard: number): number {
  const roh = process.env[name];
  if (roh === undefined || roh === '') return standard;
  const n = Number(roh);
  if (!Number.isInteger(n) || n < 1 || n > 65535) throw new Error(`${name} ungültig: ${roh}`);
  return n;
}
/** Ports on 127.0.0.1 (security finding P6-I-6): E2E_MAILPIT_SMTP / E2E_MAILPIT_API, default 1025/8025. */
export const MAILPIT_SMTP_PORT = portAus('E2E_MAILPIT_SMTP', 1025);
export const MAILPIT_API_PORT = portAus('E2E_MAILPIT_API', 8025);
export const MAILPIT_API = `http://127.0.0.1:${MAILPIT_API_PORT}`;
/** MAIL_TO_STAGING of the E2E server: in staging builds it always wins over firma.kontakt.anfragen_empfaenger. */
export const TEST_EMPFAENGER = 'eingang@raumstrom.test';
export const COMPOSE_DATEI = path.join(ROOT, 'compose.test.yml');
export const CERT_DIR = path.join(ROOT, 'node_modules', '.cache', 'raumstrom-mailpit');

/**
 * Throwaway self-signed certificate for 127.0.0.1/localhost (test only, regenerated when missing).
 * The server trusts it through NODE_EXTRA_CA_CERTS; certificate checks in the app stay on.
 */
export function mailpitZertifikat(): { dir: string; cert: string } {
  const cert = path.join(CERT_DIR, 'cert.pem');
  const key = path.join(CERT_DIR, 'key.pem');
  if (!existsSync(cert) || !existsSync(key)) {
    mkdirSync(CERT_DIR, { recursive: true });
    execFileSync(
      'openssl',
      ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '30', '-subj', '/CN=localhost', '-addext', 'subjectAltName=IP:127.0.0.1,DNS:localhost', '-keyout', key, '-out', cert],
      { stdio: 'ignore' },
    );
    // Readable for the container user (throwaway test key).
    execFileSync('chmod', ['644', key, cert]);
  }
  return { dir: CERT_DIR, cert };
}
