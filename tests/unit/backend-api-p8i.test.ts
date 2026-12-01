// Phase-8 info findings (docs/SECURITY-REPORT.md, "Phase 8 – Gesamtaudit"): P8-I-1, P8-I-3, P8-I-5.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../server/env.mjs';
import { CLIENT_IP_HEADER, forwardedHost, prepareProxyHeaders } from '../../server/proxy.mjs';
import { MIME } from '../../server/static.mjs';
import { istGleicherUrsprung } from '../../src/lib/security/herkunft.ts';

const ALTCHA = 'altcha-secret-0123456789abcdef0123456789';
const basis = { ALTCHA_HMAC_KEY: ALTCHA, CSRF_SECRET: 'csrf-secret-0123456789abcdef01234567890', SMTP_HOST: 'smtp.raumstrom.de', SMTP_PORT: '465', SMTP_USER: 'u', SMTP_PASS: 'p'.repeat(12), MAIL_FROM: 'a@raumstrom.de' };

describe('P8-I-3: ALTCHA_HMAC_KEY und CSRF_SECRET müssen verschieden sein', () => {
  it('verschiedene Werte ok, gleiche Werte abgelehnt (Meldung ohne Wert)', () => {
    expect(parseEnv(basis).ok).toBe(true);
    const r = parseEnv({ ...basis, CSRF_SECRET: ALTCHA });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.problems).toEqual(['CSRF_SECRET: muss sich von ALTCHA_HMAC_KEY unterscheiden']);
    expect(r.problems.join('\n')).not.toContain(ALTCHA);
  });
  it('Server bricht den Start ab und gibt den Wert nicht aus', () => {
    const r = spawnSync(process.execPath, ['server/server.mjs'], {
      env: { PATH: process.env.PATH ?? '', RAUMSTROM_ENV_FILE: '/nicht/vorhanden/.env', PORT: '1', ...basis, CSRF_SECRET: ALTCHA },
      encoding: 'utf8',
      timeout: 10_000,
    });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('fail-secure');
    expect(r.stderr).toContain('CSRF_SECRET: muss sich von ALTCHA_HMAC_KEY unterscheiden');
    expect(r.stderr + r.stdout).not.toContain(ALTCHA);
  });
  it('E2E-Setup nutzt zwei verschiedene Secrets', () => {
    const cfg = readFileSync('playwright.config.ts', 'utf8');
    expect(cfg).toMatch(/ALTCHA_HMAC_KEY: TEST_SECRET,/);
    expect(cfg).toMatch(/CSRF_SECRET: TEST_CSRF_SECRET,/);
    const wert = (n: string) => new RegExp(`const ${n} = '([^']+)'`).exec(cfg)?.[1];
    expect(wert('TEST_SECRET')).toBeTruthy();
    expect(wert('TEST_SECRET')).not.toBe(wert('TEST_CSRF_SECRET'));
  });
});

describe('P8-I-5: MIME-Typen für Schriften', () => {
  it('ttf/otf/woff/woff2', () => {
    expect(MIME['.ttf']).toBe('font/ttf');
    expect(MIME['.otf']).toBe('font/otf');
    expect(MIME['.woff']).toBe('font/woff');
    expect(MIME['.woff2']).toBe('font/woff2');
  });
});

describe('P8-I-1: X-Forwarded-Host', () => {
  it('forwardedHost: letzter gültiger Eintrag, sonst undefined', () => {
    expect(forwardedHost('raumstrom.de')).toBe('raumstrom.de');
    expect(forwardedHost('evil.example, raumstrom.de')).toBe('raumstrom.de');
    expect(forwardedHost(['evil.example', 'Raumstrom.de:8443'])).toBe('raumstrom.de:8443');
    expect(forwardedHost('[2001:db8::1]:443')).toBe('[2001:db8::1]:443');
    expect(forwardedHost('raumstrom.de, ')).toBe('raumstrom.de');
    for (const bad of [undefined, '', ',', 'a@raumstrom.de', 'raumstrom.de/x', 'raumstrom.de:999999', 'raum strom.de', '-x.de', 'x'.repeat(64) + '.de']) {
      expect(forwardedHost(bad), String(bad)).toBeUndefined();
    }
  });
  const fake = (headers: Record<string, string | string[]>) => ({ headers: { ...headers }, socket: { remoteAddress: '192.0.2.10' } });
  it('TRUST_PROXY=true: Liste auf den letzten Eintrag reduziert, ungültig entfernt', () => {
    const a = fake({ host: 'intern:8080', 'x-forwarded-host': 'evil.example, raumstrom.de' });
    prepareProxyHeaders(a as never, { trustProxy: true });
    expect(a.headers['x-forwarded-host']).toBe('raumstrom.de');
    const b = fake({ host: 'intern:8080', 'x-forwarded-host': 'evil.example/pfad' });
    prepareProxyHeaders(b as never, { trustProxy: true });
    expect(b.headers).toEqual({ host: 'intern:8080', [CLIENT_IP_HEADER]: '192.0.2.10' });
  });
  it('TRUST_PROXY=false: Header weiterhin entfernt', () => {
    const c = fake({ host: 'raumstrom.de', 'x-forwarded-host': 'raumstrom.de' });
    prepareProxyHeaders(c as never, { trustProxy: false });
    expect(c.headers['x-forwarded-host']).toBeUndefined();
  });
  it('Herkunft: Liste im X-Forwarded-Host wird abgelehnt, Einzelwert wie bisher', () => {
    const req = (h: Record<string, string>) => new Request('http://localhost/api/contact', { method: 'POST', headers: h });
    const o = { trustProxy: true };
    expect(istGleicherUrsprung(req({ origin: 'https://raumstrom.de', host: 'intern', 'x-forwarded-host': 'raumstrom.de' }), o)).toBe(true);
    expect(istGleicherUrsprung(req({ origin: 'https://raumstrom.de', host: 'intern', 'x-forwarded-host': 'raumstrom.de, evil.example' }), o)).toBe(false);
    expect(istGleicherUrsprung(req({ origin: 'https://evil.example', host: 'raumstrom.de', 'x-forwarded-host': 'evil.example, raumstrom.de' }), o)).toBe(false);
    // Der Proxy-Schritt macht aus dieser Liste "raumstrom.de": Origin evil.example passt dann nicht mehr.
    const n = fake({ host: 'intern', 'x-forwarded-host': 'evil.example, raumstrom.de' });
    prepareProxyHeaders(n as never, { trustProxy: true });
    expect(istGleicherUrsprung(req({ origin: 'https://evil.example', host: 'intern', 'x-forwarded-host': String(n.headers['x-forwarded-host']) }), o)).toBe(false);
  });
});
