// Fail-secure environment check. The server refuses to start if a required
// secret is missing or still a placeholder. Values are never logged.
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv as parseDotEnv } from 'node:util';
import { z } from 'zod';

const PLACEHOLDER_HINTS = /PLATZHALTER|change[-_]?me|example|xxx|todo/i;
const secret = (min) =>
  z
    .string({ error: 'fehlt' })
    .min(min, `mindestens ${min} Zeichen`)
    .refine((v) => !PLACEHOLDER_HINTS.test(v), 'ist noch ein Platzhalter');
const required = z
  .string({ error: 'fehlt' })
  .min(1, 'fehlt')
  .refine((v) => !PLACEHOLDER_HINTS.test(v), 'ist noch ein Platzhalter');
const port = z.coerce.number({ error: 'fehlt oder keine Zahl' }).int().min(1).max(65535);
const bool = z.enum(['true', 'false'], { error: 'true oder false' }).transform((v) => v === 'true');

export const envSchema = z.object({
  HOST: z.string().default('127.0.0.1'),
  PORT: port.default(8080),
  /** true only behind a reverse proxy that sets X-Forwarded-For. */
  TRUST_PROXY: bool.default(false),
  /** HMAC key for ALTCHA challenges (Phase 2). */
  ALTCHA_HMAC_KEY: secret(32),
  /** Secret for CSRF tokens (Phase 2). */
  CSRF_SECRET: secret(32),
  SMTP_HOST: required,
  SMTP_PORT: port,
  /** true = implicit TLS (465), false = STARTTLS (587, TLS still required). */
  SMTP_SECURE: bool.default(true),
  SMTP_USER: required,
  SMTP_PASS: secret(8),
  /** Sender, always an address of the own domain. */
  MAIL_FROM: z.email({ error: 'keine gültige E-Mail-Adresse' }),
  /**
   * Recipient override for staging (e.g. Mailpit in E2E, acceptance on a staging host). Staging build
   * (`build:staging`, dev): a set value always wins over firma.kontakt.anfragen_empfaenger, even a real address.
   * Production build: always ignored (logged once, without the address); a placeholder recipient means 503,
   * no fallback. The mode is fixed at build time (src/lib/security/build-modus.ts), not by this variable.
   */
  MAIL_TO_STAGING: z.preprocess((v) => (v === '' ? undefined : v), z.email({ error: 'keine gültige E-Mail-Adresse' }).optional()),
  /** DKIM selector(s) of the mail provider, comma separated; only read by the launch check (SPF/DKIM/DMARC). */
  DKIM_SELECTOR: z.string().optional(),
  /** Only needed when features.floorplan_ai is true (Phase 6). */
  MISTRAL_API_KEY: z.string().optional(),
}).refine((e) => e.ALTCHA_HMAC_KEY !== e.CSRF_SECRET, {
  // P8-I-3: one secret per purpose. The message names only the variables, never the values.
  path: ['CSRF_SECRET'],
  message: 'muss sich von ALTCHA_HMAC_KEY unterscheiden',
});

/** Names of variables an operator must set (used by the launch check and .env.example). */
export const REQUIRED_ENV = Object.entries(envSchema.shape)
  .filter(([, s]) => !s.safeParse(undefined).success)
  .map(([k]) => k);

/**
 * @param {Record<string, string | undefined>} source
 * @returns {{ ok: true, env: z.infer<typeof envSchema> } | { ok: false, problems: string[] }}
 */
export function parseEnv(source = process.env) {
  const result = envSchema.safeParse(source);
  if (result.success) return { ok: true, env: result.data };
  const problems = result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
  return { ok: false, problems };
}

let cached;
/** Validated server environment; throws if invalid (use in API routes). */
export function getServerEnv() {
  if (cached) return cached;
  const r = parseEnv();
  if (!r.ok) throw new Error('Server-Konfiguration unvollständig');
  cached = r.env;
  return cached;
}

/**
 * Reads a .env file with Node's own parser (same rules as `node --env-file`).
 * Used by the server and the launch check, so both see the same values. Missing file = {}.
 * @param {string} file
 * @returns {Record<string, string>}
 */
export function readDotEnv(file) {
  if (!existsSync(file)) return {};
  return /** @type {Record<string, string>} */ (parseDotEnv(readFileSync(file, 'utf8')));
}

/**
 * Fills process.env from the .env file. Variables already set in the environment win
 * (same precedence as the launch check).
 * @param {string} file
 */
export function loadDotEnv(file, target = process.env) {
  for (const [k, v] of Object.entries(readDotEnv(file))) {
    if (target[k] === undefined) target[k] = v;
  }
}
