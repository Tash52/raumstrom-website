// Launch check: SPF/DKIM/DMARC via DoH (cloudflare-dns.com), network fully mocked.
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runMailDnsCheck } from '../../scripts/lib/launch-check.mjs';
import { DOH_URL, absenderDomain, bewerteDkim, bewerteDmarc, bewerteSpf, pruefeMailDns, txtAbfrage } from '../../scripts/lib/mail-dns.mjs';

type Zone = Record<string, string[] | 'nx' | 'servfail'>;
const calls: string[] = [];
/** Fake DoH JSON API: TXT data as Cloudflare returns it (quoted, long records split into strings). */
function doh(zone: Zone): typeof fetch {
  return (async (input: string | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    calls.push(String(input));
    expect(`${url.origin}${url.pathname}`).toBe(DOH_URL);
    expect(url.searchParams.get('type')).toBe('TXT');
    expect(new Headers(init?.headers).get('accept')).toBe('application/dns-json');
    const name = url.searchParams.get('name')!;
    const z = zone[name];
    if (z === 'servfail') return Response.json({ Status: 2 });
    if (z === undefined || z === 'nx') return Response.json({ Status: 3 });
    return Response.json({ Status: 0, Answer: z.map((d) => ({ name, type: 16, TTL: 300, data: d })) });
  }) as typeof fetch;
}
const offline = (async () => {
  throw new TypeError('fetch failed', { cause: { code: 'ENOTFOUND' } });
}) as unknown as typeof fetch;

const GUT: Zone = {
  'raumstrom.de': ['"v=spf1 include:_spf.mail.example -all"', '"google-site-verification=abc"'],
  '_dmarc.raumstrom.de': ['"v=DMARC1; p=quarantine; rua=mailto:dmarc@raumstrom.de"'],
  's1._domainkey.raumstrom.de': ['"v=DKIM1; k=rsa; p=MIIBIjANBgkqh" "kiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA"'],
};

afterEach(() => {
  calls.length = 0;
});

describe('Absender-Domain', () => {
  it('aus MAIL_FROM, sonst firma.domain, Platzhalter und Unsinn → null', () => {
    expect(absenderDomain({ mailFrom: 'anfrage@Mail.RAUMSTROM.de', firmaDomain: 'raumstrom.de' })).toBe('mail.raumstrom.de');
    expect(absenderDomain({ mailFrom: 'RAUMSTROM <anfrage@raumstrom.de>' })).toBe('raumstrom.de');
    expect(absenderDomain({ firmaDomain: 'raumstrom.de' })).toBe('raumstrom.de');
    expect(absenderDomain({ firmaDomain: '[[PLATZHALTER: Domain]]' })).toBeNull();
    expect(absenderDomain({ mailFrom: 'kaputt' })).toBeNull();
  });
});

describe('Bewertung', () => {
  it('SPF', () => {
    expect(bewerteSpf(['v=spf1 mx -all'], 'd.de')).toEqual([]);
    expect(bewerteSpf(['v=spf1 redirect=_spf.d.de'], 'd.de')).toEqual([]);
    expect(bewerteSpf([], 'd.de')[0]).toMatchObject({ stufe: 'offen', text: expect.stringContaining('SPF fehlt') });
    expect(bewerteSpf(['v=spf1 mx -all', 'v=spf1 a -all'], 'd.de')[0]!.stufe).toBe('offen');
    expect(bewerteSpf(['v=spf1 +all'], 'd.de')[0]!.stufe).toBe('offen');
    expect(bewerteSpf(['v=spf1 mx all'], 'd.de')[0]!.stufe).toBe('offen');
    expect(bewerteSpf(['v=spf1 mx ?all'], 'd.de')[0]!.stufe).toBe('warnung');
    expect(bewerteSpf(['v=spf1 mx'], 'd.de')[0]!.stufe).toBe('warnung');
  });
  it('DMARC', () => {
    expect(bewerteDmarc(['v=DMARC1; p=reject'], 'd.de')).toEqual([]);
    expect(bewerteDmarc(['v=DMARC1; p=none; rua=mailto:x@d.de'], 'd.de')[0]!.stufe).toBe('warnung');
    expect(bewerteDmarc(['v=DMARC1; rua=mailto:x@d.de'], 'd.de')[0]!.stufe).toBe('offen');
    expect(bewerteDmarc([], 'd.de')[0]!.text).toContain('_dmarc.d.de');
    expect(bewerteDmarc(['v=DMARC1; p=reject', 'v=DMARC1; p=none'], 'd.de')[0]!.stufe).toBe('offen');
  });
  it('DKIM', () => {
    expect(bewerteDkim(['v=DKIM1; k=rsa; p=ABC'], 'n')).toEqual([]);
    expect(bewerteDkim(['v=DKIM1; k=rsa; p='], 'n')[0]!.text).toContain('widerrufen');
    expect(bewerteDkim([], 'n')[0]!.stufe).toBe('offen');
  });
});

describe('DoH-Abfrage', () => {
  it('fügt geteilte TXT-Strings zusammen, NXDOMAIN = leer, SERVFAIL = Fehler', async () => {
    const f = doh(GUT);
    expect((await txtAbfrage('s1._domainkey.raumstrom.de', { fetch: f })).records).toEqual(['v=DKIM1; k=rsa; p=MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA']);
    expect(await txtAbfrage('fehlt.raumstrom.de', { fetch: f })).toEqual({ nxdomain: true, records: [] });
    await expect(txtAbfrage('x', { fetch: doh({ x: 'servfail' }) })).rejects.toThrow('DNS-Status 2');
  });
});

describe('pruefeMailDns', () => {
  it('alles vorhanden → keine Befunde, nur DoH-Host abgefragt', async () => {
    expect(await pruefeMailDns({ domain: 'raumstrom.de', selector: 's1', firmaDomain: 'raumstrom.de', fetch: doh(GUT) })).toEqual([]);
    expect(calls).toHaveLength(3);
    expect(calls.every((c) => c.startsWith(`${DOH_URL}?`))).toBe(true);
  });
  it('fehlende Einträge sind offen', async () => {
    const r = await pruefeMailDns({ domain: 'raumstrom.de', selector: 's1', fetch: doh({}) });
    expect(r.map((b) => b.stufe)).toEqual(['offen', 'offen', 'offen']);
    expect(r.map((b) => b.text).join('\n')).toMatch(/SPF fehlt[\s\S]*DMARC fehlt[\s\S]*DKIM-Schlüssel fehlt/);
  });
  it('ohne DKIM_SELECTOR: Warnung statt Abbruch', async () => {
    const r = await pruefeMailDns({ domain: 'raumstrom.de', fetch: doh(GUT) });
    expect(r).toEqual([{ stufe: 'warnung', text: expect.stringContaining('DKIM_SELECTOR nicht gesetzt') }]);
    expect(calls).toHaveLength(2);
  });
  it('ohne Netz: eine klare Warnung, keine offenen Punkte', async () => {
    const r = await pruefeMailDns({ domain: 'raumstrom.de', selector: 's1', fetch: offline });
    expect(r.filter((b) => b.stufe === 'offen')).toEqual([]);
    expect(r[0]!.text).toMatch(/^DNS nicht prüfbar \(ENOTFOUND; https:\/\/cloudflare-dns\.com\/dns-query nicht erreichbar\?\)/);
  });
  it('Zeitüberschreitung wird als solche gemeldet', async () => {
    const haengt = ((_: unknown, init?: RequestInit) =>
      new Promise((_r, reject) => init?.signal?.addEventListener('abort', () => reject(init.signal!.reason)))) as typeof fetch;
    const r = await pruefeMailDns({ domain: 'raumstrom.de', selector: 's1', fetch: haengt, timeoutMs: 20 });
    expect(r[0]!.text).toContain('Zeitüberschreitung');
  });
  it('fremde Absender-Domain und ungültiger Selector', async () => {
    const r = await pruefeMailDns({ domain: 'anderes.de', selector: 's1', firmaDomain: 'raumstrom.de', fetch: doh({}) });
    expect(r[0]).toMatchObject({ stufe: 'warnung', text: expect.stringContaining('gehört nicht zu firma.domain') });
    const u = await pruefeMailDns({ domain: 'raumstrom.de', selector: 'a/b', fetch: doh(GUT) });
    expect(u).toEqual([{ stufe: 'offen', text: 'DKIM_SELECTOR enthält ungültige Zeichen' }]);
    expect(await pruefeMailDns({ domain: null })).toEqual([{ stufe: 'warnung', text: expect.stringContaining('keine Absender-Domain') }]);
  });
});

describe('runMailDnsCheck (Launch-Check)', () => {
  const dirs: string[] = [];
  afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));
  it('MAIL_FROM und DKIM_SELECTOR aus .env, offene Punkte als Finding Mail-DNS', async () => {
    const root = mkdtempSync(path.join(tmpdir(), 'mail-dns-'));
    dirs.push(root);
    cpSync('src/content/settings', path.join(root, 'src/content/settings'), { recursive: true });
    writeFileSync(path.join(root, '.env'), 'MAIL_FROM=anfrage@raumstrom.de\nDKIM_SELECTOR=s1\n');
    const ok = await runMailDnsCheck({ root, env: {}, fetch: doh(GUT) });
    expect(ok).toEqual({ findings: [], warnungen: [] });
    const zone = { ...GUT, '_dmarc.raumstrom.de': 'nx' as const };
    const r = await runMailDnsCheck({ root, env: { DKIM_SELECTOR: 's2' }, fetch: doh(zone) });
    expect(r.findings.map((f) => [f.kategorie, f.art])).toEqual([['Technik', 'Mail-DNS'], ['Technik', 'Mail-DNS']]);
    expect(r.findings[1]!.text).toContain('s2._domainkey.raumstrom.de');
  });
});
