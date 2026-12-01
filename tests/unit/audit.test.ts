// scripts/audit.mjs: High/Critical fail unless excepted; stale exceptions are reported (P8-I-2).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bewerteAudit } from '../../scripts/lib/audit.mjs';

const vuln = (name: string, ghsa: string, severity: string) => ({
  [name]: { name, via: [{ url: `https://github.com/advisories/${ghsa}`, severity, title: `${name} problem` }, 'other-pkg'] },
});
const ausnahme = (id: string, bis = '2026-12-31') => ({ id, grund: 'geprüft', bis });

describe('npm run audit (scripts/lib/audit.mjs)', () => {
  it('High ohne Ausnahme schlägt fehl, mit gültiger Ausnahme nicht, abgelaufen wieder', () => {
    const report = { vulnerabilities: vuln('pm', 'GHSA-aaaa', 'high') };
    expect(bewerteAudit(report, [], '2026-12-01').failed).toBe(true);
    const ok = bewerteAudit(report, [ausnahme('GHSA-aaaa')], '2026-12-01');
    expect(ok.failed).toBe(false);
    expect(ok.akzeptiert[0]).toContain('GHSA-aaaa');
    expect(ok.ungenutzt).toEqual([]);
    const abgelaufen = bewerteAudit(report, [ausnahme('GHSA-aaaa')], '2027-01-01');
    expect(abgelaufen.failed).toBe(true);
    expect(abgelaufen.offen[0]).toContain('Ausnahme abgelaufen am 2026-12-31');
  });

  it('Moderate/Low blockieren nicht', () => {
    const r = bewerteAudit({ vulnerabilities: vuln('x', 'GHSA-bbbb', 'moderate') }, [], '2026-12-01');
    expect(r.failed).toBe(false);
    expect(r.sonstige).toHaveLength(1);
  });

  it('meldet Ausnahmen, die npm audit nicht mehr meldet, ohne abzubrechen', () => {
    const r = bewerteAudit({ vulnerabilities: {} }, [ausnahme('GHSA-fc5q-39xc-vjpf')], '2026-12-01');
    expect(r.failed).toBe(false);
    expect(r.ungenutzt).toEqual([expect.stringContaining('GHSA-fc5q-39xc-vjpf wird von npm audit nicht mehr gemeldet')]);
    // An exception for a reported low advisory is still "used".
    expect(bewerteAudit({ vulnerabilities: vuln('y', 'GHSA-cccc', 'low') }, [ausnahme('GHSA-cccc')], '2026-12-01').ungenutzt).toEqual([]);
  });

  it('Allowlist: jeder Eintrag mit id, grund und Ablaufdatum', () => {
    const liste = JSON.parse(readFileSync('scripts/audit-allowlist.json', 'utf8'));
    expect(Array.isArray(liste)).toBe(true);
    for (const e of liste) {
      expect(e.id).toMatch(/^GHSA-/);
      expect(e.grund).toBeTruthy();
      expect(e.bis).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});
