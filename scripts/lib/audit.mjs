// Evaluation for scripts/audit.mjs (pure, unit-tested in tests/unit/audit.test.ts).

/**
 * @typedef {{ id: string, paket?: string, grund: string, geprueft?: string, bis: string }} Ausnahme
 * @param {any} report output of `npm audit --json`
 * @param {Ausnahme[]} allowlist scripts/audit-allowlist.json
 * @param {string} today YYYY-MM-DD
 * @returns {{ offen: string[], akzeptiert: string[], sonstige: string[], ungenutzt: string[], failed: boolean }}
 */
export function bewerteAudit(report, allowlist, today) {
  const advisories = new Map();
  for (const v of Object.values(report.vulnerabilities ?? {})) {
    for (const via of /** @type {any} */ (v).via ?? []) {
      if (typeof via === 'object') advisories.set(via.url, { ...via, pkg: /** @type {any} */ (v).name });
    }
  }

  const offen = [];
  const akzeptiert = [];
  const sonstige = [];
  /** GHSA ids that npm audit reports at all (any severity). */
  const gemeldet = new Set();
  for (const a of advisories.values()) {
    const ghsa = String(a.url).split('/').pop();
    gemeldet.add(ghsa);
    if (!['high', 'critical'].includes(a.severity)) {
      sonstige.push(`(${a.severity}) ${a.pkg}: ${a.title} ${a.url}`);
      continue;
    }
    const entry = allowlist.find((e) => e.id === ghsa);
    if (entry && entry.bis >= today) {
      akzeptiert.push(`akzeptiert bis ${entry.bis}: ${ghsa} ${a.pkg} (${a.severity}) – ${entry.grund}`);
    } else {
      offen.push(`OFFEN: ${ghsa} ${a.pkg} (${a.severity}) ${a.title}${entry ? ` – Ausnahme abgelaufen am ${entry.bis}` : ''}`);
    }
  }
  // P8-I-2: exceptions that npm audit no longer reports are stale and should be removed.
  const ungenutzt = allowlist
    .filter((e) => !gemeldet.has(e.id))
    .map((e) => `Ausnahme ${e.id} wird von npm audit nicht mehr gemeldet: aus scripts/audit-allowlist.json entfernen.`);
  return { offen, akzeptiert, sonstige, ungenutzt, failed: offen.length > 0 };
}
