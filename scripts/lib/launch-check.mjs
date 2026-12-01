// Launch check (Briefing Abschnitt 11.6): lists everything that is still open before launch.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import { parseEnv, readDotEnv } from '../../server/env.mjs';
import {
  LEGAL_SEITEN,
  featuresSchema,
  firmaSchema,
  gewerkeSchema,
} from '../../src/lib/schemas/index.ts';
import { BLOCK_RE, bedingungErfuellt, renderMitFirma, wendeBloeckeAn } from '../../src/lib/content/rechtstext.ts';
import { siteConfig } from '../../server/site.mjs';
import { listFiles, rel } from './files.mjs';
import { absenderDomain, pruefeMailDns } from './mail-dns.mjs';

export const KATEGORIEN = ['Rechtliches', 'Kontaktdaten', 'Fotos', 'Texte', 'Technik'];
const PLACEHOLDER = /\[\[PLATZHALTER:\s*([^\]]+?)\s*\]\]/g;
const PLACEHOLDER_DIRS = ['src/content', 'src/pages', 'src/components', 'src/layouts', 'src/islands', 'src/assets', 'public'];
const PLACEHOLDER_EXTS = ['.astro', '.md', '.mdoc', '.mdx', '.yaml', '.yml', '.json', '.html', '.txt', '.svg', '.tsx', '.ts'];
/**
 * Build variable LAUNCH_SECRETS=laufzeit: the server secrets are not checked in the build (e.g. Docker
 * build without .env); server/server.mjs checks them at start and refuses to run without them
 * (fail-secure). Read only from the real build environment, never from .env. Any other non-empty
 * value is a fatal error, so a typo cannot pass silently.
 * @param {Record<string, string | undefined>} env
 * @returns {boolean}
 */
export function secretsZurLaufzeit(env = process.env) {
  return env.LAUNCH_SECRETS === 'laufzeit';
}
export const HINWEIS_SECRETS_LAUFZEIT =
  'LAUNCH_SECRETS=laufzeit: Server-Secrets (ALTCHA_HMAC_KEY, CSRF_SECRET, SMTP_*, MAIL_FROM, MISTRAL_API_KEY) wurden im Build NICHT geprüft. Der Server prüft sie beim Start und startet ohne sie nicht; ohne gültigen MISTRAL_API_KEY bleibt die Grundriss-KI aus (404).';

const FIRMA_RECHTLICH = ['firmierung', 'gesellschafter', 'rechtsform', 'register', 'steuer', 'handwerk', 'versicherung', 'redaktion'];

/**
 * @typedef {{ kategorie: string, art: string, datei: string, zeile?: number, text: string, fatal?: boolean }} Finding
 * @param {{ root: string, env?: Record<string, string | undefined> }} opts
 * @returns {Finding[]}
 */
export function runLaunchCheck({ root, env = process.env }) {
  /** @type {Finding[]} */
  const findings = [];
  const settings = (name) => path.join(root, 'src/content/settings', `${name}.yaml`);

  // 1. Settings must match their schemas (always fatal).
  const data = {};
  for (const [name, schema] of [
    ['firma', firmaSchema],
    ['features', featuresSchema],
    ['gewerke', gewerkeSchema],
  ]) {
    const file = settings(name);
    if (!existsSync(file)) {
      findings.push({ kategorie: 'Technik', art: 'Schema', datei: rel(root, file), text: 'Datei fehlt', fatal: true });
      continue;
    }
    const r = schema.safeParse(parseYaml(readFileSync(file, 'utf8')));
    if (!r.success) {
      for (const i of r.error.issues) {
        findings.push({ kategorie: 'Technik', art: 'Schema', datei: rel(root, file), text: `${i.path.join('.')}: ${i.message}`, fatal: true });
      }
    } else data[name] = r.data;
  }

  // 2. Placeholders in content and markup.
  for (const dir of PLACEHOLDER_DIRS) {
    for (const file of listFiles(path.join(root, dir), PLACEHOLDER_EXTS)) {
      const relFile = rel(root, file);
      const content = readFileSync(file, 'utf8');
      const lines = content.split(/\r?\n/);
      const firmaKeys = relFile === 'src/content/settings/firma.yaml' ? topLevelKeys(lines) : null;
      const hidden = markerChecks(content, relFile, data, findings);
      let offset = 0;
      lines.forEach((line, i) => {
        const lineStart = offset;
        offset += line.length + 1;
        for (const m of line.matchAll(PLACEHOLDER)) {
          // Placeholders inside blocks that are switched off (<!-- wenn features.x --> with x=false) do not count.
          const at = lineStart + (m.index ?? 0);
          if (hidden.some(([a, b]) => at >= a && at < b)) continue;
          findings.push({
            kategorie: categorize(relFile, m[1], firmaKeys?.[i]),
            art: 'Platzhalter',
            datei: relFile,
            zeile: i + 1,
            text: m[1],
          });
        }
      });
    }
  }

  // 3. Legal texts: missing pages and draft markers.
  const legalDir = path.join(root, 'src/content/legal');
  const legalFiles = listFiles(legalDir, ['.md', '.mdoc']);
  for (const seite of LEGAL_SEITEN) {
    const file = legalFiles.find((f) => path.basename(f).replace(/\.(md|mdoc)$/, '') === seite);
    if (!file) {
      findings.push({ kategorie: 'Rechtliches', art: 'Rechtstext', datei: `src/content/legal/${seite}.md`, text: 'Rechtstext fehlt' });
      continue;
    }
    const text = readFileSync(file, 'utf8');
    const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
    const entwurf = fm ? parseYaml(fm[1])?.entwurf !== false : true;
    if (entwurf || text.includes('<!-- ENTWURF')) {
      findings.push({ kategorie: 'Rechtliches', art: 'Rechtstext-Entwurf', datei: rel(root, file), text: 'Entwurf: vor Veröffentlichung durch Rechtstexte-Service oder Anwalt prüfen lassen' });
    }
  }

  // 4. Gewerke matrix not yet checked by the Handwerkskammer.
  for (const g of data.gewerke?.gewerke ?? []) {
    if (!g.hinweis_hwk_geprueft) {
      findings.push({ kategorie: 'Rechtliches', art: 'HWK-Prüfung', datei: 'src/content/settings/gewerke.yaml', text: `${g.name}: Formulierung von der HWK Unterfranken prüfen lassen` });
    }
  }

  // 5. Places not yet confirmed as served.
  for (const o of data.firma?.einzugsgebiet.orte ?? []) {
    if (!o.bestaetigt) {
      findings.push({ kategorie: 'Kontaktdaten', art: 'Einzugsgebiet', datei: 'src/content/settings/firma.yaml', text: `${o.name}: bestätigen, dass der Ort bedient wird (bestaetigt: true)` });
    }
  }

  // 5b. Public domain (site, sitemap, canonical, Astro allowedDomains). SITE_URL only from the real
  // build environment (astro.config.mjs does not read .env either).
  if (data.firma) {
    const { problems } = siteConfig({ domain: data.firma.domain, siteUrl: env.SITE_URL });
    for (const p of problems) {
      findings.push({ kategorie: 'Technik', art: 'Domain', datei: 'src/content/settings/firma.yaml', text: p });
    }
  }

  // 6. Server secrets (SMTP etc.) in the environment or .env. LAUNCH_SECRETS=laufzeit defers them to
  // the server start (see secretsZurLaufzeit); every other check above stays active.
  if (env.LAUNCH_SECRETS !== undefined && env.LAUNCH_SECRETS !== '' && !secretsZurLaufzeit(env)) {
    findings.push({ kategorie: 'Technik', art: 'Umgebungsvariable', datei: 'Build-Umgebung', text: `LAUNCH_SECRETS: nur "laufzeit" oder leer erlaubt`, fatal: true });
  }
  if (!secretsZurLaufzeit(env)) {
    const merged = { ...readDotEnv(path.join(root, '.env')), ...env };
    const envResult = parseEnv(merged);
    if (!envResult.ok) {
      for (const p of envResult.problems) {
        findings.push({ kategorie: 'Technik', art: 'Umgebungsvariable', datei: '.env', text: p });
      }
    }
    findings.push(...pruefeGrundrissKi({ floorplanAi: data.features?.floorplan_ai, apiKey: merged.MISTRAL_API_KEY }).findings);
  }

  return findings;
}

/** Minimum key length; same rule as kiAktiv() in src/lib/security/grundriss-ablauf.ts. */
export const MISTRAL_KEY_MIN = 16;

/**
 * Modus B (/api/floorplan/analyze) runs only with features.floorplan_ai AND a usable MISTRAL_API_KEY.
 * Flag without key: open item (the feature would silently stay off). Key without flag: hint only.
 * @param {{ floorplanAi?: boolean, apiKey?: string }} opts
 * @returns {{ findings: Finding[], warnungen: string[] }}
 */
export function pruefeGrundrissKi({ floorplanAi, apiKey }) {
  const key = typeof apiKey === 'string' ? apiKey.trim() : '';
  const nutzbar = key.length >= MISTRAL_KEY_MIN;
  if (floorplanAi && !nutzbar) {
    const text = key
      ? `MISTRAL_API_KEY zu kurz (mindestens ${MISTRAL_KEY_MIN} Zeichen), obwohl floorplan_ai aktiv ist; Grundriss-KI (Modus B) bliebe aus`
      : 'MISTRAL_API_KEY fehlt, obwohl floorplan_ai aktiv ist; Grundriss-KI (Modus B) bliebe aus';
    return { findings: [{ kategorie: 'Technik', art: 'Umgebungsvariable', datei: '.env', text }], warnungen: [] };
  }
  if (!floorplanAi && key) {
    return { findings: [], warnungen: ['MISTRAL_API_KEY ist gesetzt, aber features.floorplan_ai ist aus: Grundriss-KI (Modus B) bleibt deaktiviert.'] };
  }
  return { findings: [], warnungen: [] };
}

/**
 * Non-blocking hints from settings and environment (printed by scripts/check-launch.mjs).
 * @param {{ root: string, env?: Record<string, string | undefined> }} opts
 * @returns {string[]}
 */
export function runLaunchHinweise({ root, env = process.env }) {
  const merged = { ...readDotEnv(path.join(root, '.env')), ...env };
  let features;
  try {
    features = parseYaml(readFileSync(path.join(root, 'src/content/settings/features.yaml'), 'utf8'));
  } catch {
    return [];
  }
  if (secretsZurLaufzeit(env)) return [];
  return pruefeGrundrissKi({ floorplanAi: features?.floorplan_ai === true, apiKey: merged.MISTRAL_API_KEY }).warnungen;
}

/**
 * SPF/DKIM/DMARC of the sender domain (async, network via DoH). Missing records are open items
 * (art 'Mail-DNS'); anything that could not be checked is a warning only.
 * @param {{ root: string, env?: Record<string, string | undefined>, fetch?: typeof fetch, timeoutMs?: number }} opts
 * @returns {Promise<{ findings: Finding[], warnungen: string[] }>}
 */
export async function runMailDnsCheck({ root, env = process.env, fetch: f, timeoutMs }) {
  const merged = { ...readDotEnv(path.join(root, '.env')), ...env };
  let firmaDomain;
  try {
    firmaDomain = parseYaml(readFileSync(path.join(root, 'src/content/settings/firma.yaml'), 'utf8'))?.domain;
  } catch {
    firmaDomain = undefined;
  }
  const domain = absenderDomain({ mailFrom: merged.MAIL_FROM, firmaDomain });
  const befunde = await pruefeMailDns({ domain, selector: merged.DKIM_SELECTOR, firmaDomain, fetch: f, timeoutMs });
  return {
    findings: befunde
      .filter((b) => b.stufe === 'offen')
      .map((b) => ({ kategorie: 'Technik', art: 'Mail-DNS', datei: 'DNS', text: b.text })),
    warnungen: befunde.filter((b) => b.stufe === 'warnung').map((b) => b.text),
  };
}

/**
 * Validates markers ({{firma.…}}, <!-- wenn … -->) in content files and returns the character
 * ranges of blocks that are currently removed. Comments inside active feature blocks are
 * reminders ("VOR AKTIVIERUNG …") and are listed as open items.
 */
function markerChecks(content, relFile, data, findings) {
  if (!relFile.startsWith('src/content/') || !/\{\{|<!-- wenn /.test(content)) return [];
  if (!data.firma || !data.features) return [];
  const ctx = { firma: data.firma, features: data.features };
  try {
    renderMitFirma(content, ctx);
    for (const m of content.matchAll(BLOCK_RE)) {
      if (m[1].startsWith('features.') && bedingungErfuellt(m[1], ctx)) {
        for (const c of m[2].matchAll(/<!--\s*([\s\S]*?)\s*-->/g)) {
          const zeile = content.slice(0, (m.index ?? 0) + m[0].indexOf(c[0])).split('\n').length;
          findings.push({ kategorie: 'Rechtliches', art: 'Vor Aktivierung', datei: relFile, zeile, text: `${m[1]} ist aktiv: ${c[1].slice(0, 160)}` });
        }
      }
    }
    return wendeBloeckeAn(content, ctx).entfernt;
  } catch (e) {
    findings.push({ kategorie: 'Technik', art: 'Marker', datei: relFile, text: e.message, fatal: true });
    return [];
  }
}

function topLevelKeys(lines) {
  let current;
  return lines.map((line) => {
    const m = /^([a-z_]+):/.exec(line);
    if (m) current = m[1];
    return current;
  });
}

function categorize(file, text, firmaKey) {
  if (firmaKey) return FIRMA_RECHTLICH.includes(firmaKey) ? 'Rechtliches' : 'Kontaktdaten';
  if (file.startsWith('src/content/legal/')) return 'Rechtliches';
  if (/foto|bild|logo|grafik/i.test(text) || file.startsWith('src/assets/')) return 'Fotos';
  return 'Texte';
}

/** Markdown checklist for PLATZHALTER.md, grouped by category. */
export function renderChecklist(findings, date = new Date()) {
  const lines = [
    '# Offene Inhalte vor dem Launch',
    '',
    `Automatisch erzeugt mit \`npm run platzhalter\` am ${date.toISOString().slice(0, 10)}. Nicht von Hand bearbeiten, sondern die genannte Datei ändern (am einfachsten per Keystatic: \`npm run dev\`, dann http://localhost:4321/keystatic) und den Befehl erneut ausführen.`,
    '',
    '`npm run check:launch` schlägt fehl, solange hier etwas offen ist.',
    '',
    '## Zu bestätigende Annahmen',
    '',
    '- [ ] Rechtsform GbR (`src/content/settings/firma.yaml`, Feld `rechtsform`)',
    '- [ ] Domain `raumstrom.de` (Feld `domain`)',
    '- [ ] Gewerke-Matrix: Ausführung eigen/partner je Gewerk (`src/content/settings/gewerke.yaml`)',
    '- [ ] Server-Secrets auf dem Server in `.env` gesetzt (Vorlage `.env.example`; `npm run check:launch` prüft sie)',
    '',
  ];
  // Environment variables and DNS differ per machine/time and are not part of this content checklist.
  const content = findings.filter((f) => f.art !== 'Umgebungsvariable' && f.art !== 'Mail-DNS');
  for (const k of KATEGORIEN) {
    const items = content.filter((f) => f.kategorie === k);
    if (items.length === 0) continue;
    lines.push(`## ${k} (${items.length})`, '');
    for (const f of items) {
      const where = f.zeile ? `${f.datei}:${f.zeile}` : f.datei;
      lines.push(`- [ ] ${f.text} · \`${where}\``);
    }
    lines.push('');
  }
  return lines.join('\n');
}
