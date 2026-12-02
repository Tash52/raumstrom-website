import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { parse, stringify } from 'yaml';
import { blockiert, installateurverzeichnisNoetig, pruefeGrundrissKi, renderChecklist, runLaunchCheck, runLaunchHinweise } from '../../scripts/lib/launch-check.mjs';
import { LEGAL_SEITEN } from '../../src/lib/schemas/index.ts';

const GOOD_ENV = {
  ALTCHA_HMAC_KEY: 'k'.repeat(40),
  CSRF_SECRET: 'c'.repeat(40),
  SMTP_HOST: 'smtp.raumstrom.de',
  SMTP_PORT: '465',
  SMTP_USER: 'anfrage',
  SMTP_PASS: 'geheimes-passwort',
  MAIL_FROM: 'anfrage@raumstrom.de',
};

const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

function fixture() {
  const root = mkdtempSync(path.join(tmpdir(), 'launch-'));
  dirs.push(root);
  cpSync('src/content/settings', path.join(root, 'src/content/settings'), { recursive: true });
  return root;
}

/** Turns the fixture into a launch-ready state. */
function makeReady(root: string) {
  const s = (n: string) => path.join(root, 'src/content/settings', `${n}.yaml`);
  const fill = (v: unknown): unknown =>
    typeof v === 'string' && v.startsWith('[[PLATZHALTER')
      ? ''
      : Array.isArray(v) ? v.map(fill) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fill(x)])) : v;
  const firma = fill(parse(readFileSync(s('firma'), 'utf8'))) as any;
  Object.assign(firma, { firmierung: 'RAUMSTROM GbR' });
  firma.gesellschafter = [{ name: 'Erika Muster', vertretungsberechtigt: true }];
  firma.adresse = { strasse: 'Musterstraße 1', plz: '97421', ort: 'Schweinfurt', land: 'Deutschland' };
  firma.kontakt = { telefon: '+4997211234567', telefon_anzeige: '09721 123 45 67', email: 'info@raumstrom.de', anfragen_empfaenger: 'anfrage@raumstrom.de' };
  for (const k of ['kammer_anschrift', 'berufsbezeichnung']) firma.handwerk[k] = 'x';
  firma.handwerk.installateurverzeichnis_bestaetigt = true;
  firma.redaktion = { name: 'Erika Muster', anschrift: 'Musterstraße 1, 97421 Schweinfurt' };
  firma.einzugsgebiet.beschreibung = 'Schweinfurt und Umland';
  firma.einzugsgebiet.orte.forEach((o: any) => (o.bestaetigt = true));
  firma.erreichbarkeit = [{ tage: 'Mo–Fr', zeiten: '8–17 Uhr' }];
  writeFileSync(s('firma'), stringify(firma));
  const gewerke = parse(readFileSync(s('gewerke'), 'utf8'));
  gewerke.gewerke.forEach((g: any) => (g.hinweis_hwk_geprueft = true));
  writeFileSync(s('gewerke'), stringify(gewerke));
  mkdirSync(path.join(root, 'src/content/legal'), { recursive: true });
  for (const seite of LEGAL_SEITEN) {
    writeFileSync(path.join(root, 'src/content/legal', `${seite}.md`), `---\ntitel: ${seite}\nseite: ${seite}\nstand: 2026-11-18\nentwurf: false\n---\nText\n`);
  }
}

const settingsDatei = (root: string, n: string) => path.join(root, 'src/content/settings', `${n}.yaml`);
function aendere(root: string, n: string, fn: (d: any) => void) {
  const d = parse(readFileSync(settingsDatei(root, n), 'utf8'));
  fn(d);
  writeFileSync(settingsDatei(root, n), stringify(d));
}

describe('Launch-Check', () => {
  it('meldet Platzhalter, HWK-Prüfung, fehlende Rechtstexte, Orte, Installateurverzeichnis und Secrets', () => {
    const root = fixture();
    aendere(root, 'gewerke', (g) => (g.hwk_pruefung_verzicht = false));
    aendere(root, 'firma', (f) => {
      f.einzugsgebiet.orte[0].bestaetigt = false;
      f.steuer.w_idnr = '[[PLATZHALTER: W-IdNr.]]';
    });
    const findings = runLaunchCheck({ root, env: {} });
    const arten = new Set(findings.map((f) => f.art));
    for (const a of ['Platzhalter', 'HWK-Prüfung', 'Rechtstext', 'Einzugsgebiet', 'Installateurverzeichnis', 'Umgebungsvariable']) expect(arten).toContain(a);
    expect(findings.some((f) => f.fatal)).toBe(false);
    const tel = findings.find((f) => f.text.startsWith('Telefonnummer im Format'));
    expect(tel).toMatchObject({ kategorie: 'Kontaktdaten', datei: 'src/content/settings/firma.yaml' });
    expect(findings.find((f) => f.text === 'W-IdNr.')?.kategorie).toBe('Rechtliches');
  });

  it('ist leer, wenn alles ausgefüllt ist', () => {
    const root = fixture();
    makeReady(root);
    expect(runLaunchCheck({ root, env: GOOD_ENV })).toEqual([]);
  });

  it('erkennt Entwurfsvermerk in Rechtstexten', () => {
    const root = fixture();
    makeReady(root);
    writeFileSync(path.join(root, 'src/content/legal/agb.md'), '---\ntitel: AGB\nseite: agb\nstand: 2026-11-18\nentwurf: false\n---\n<!-- ENTWURF – prüfen -->\n');
    expect(runLaunchCheck({ root, env: GOOD_ENV }).map((f) => f.art)).toEqual(['Rechtstext-Entwurf']);
  });

  it('Schemafehler sind immer fatal', () => {
    const root = fixture();
    writeFileSync(path.join(root, 'src/content/settings/features.yaml'), 'floorplan_ai: vielleicht\n');
    expect(runLaunchCheck({ root, env: GOOD_ENV }).some((f) => f.fatal)).toBe(true);
  });

  it('Platzhalter-Secrets zählen als fehlend, Werte werden nicht ausgegeben', () => {
    const root = fixture();
    makeReady(root);
    const findings = runLaunchCheck({ root, env: { ...GOOD_ENV, SMTP_PASS: '[[PLATZHALTER: Passwort]]' } });
    expect(findings).toHaveLength(1);
    expect(findings[0]!.text).toBe('SMTP_PASS: ist noch ein Platzhalter');
  });

  it('Checkliste gruppiert nach Kategorien', () => {
    const md = renderChecklist(runLaunchCheck({ root: fixture(), env: {} }));
    expect(md).toMatch(/## Rechtliches \(\d+\)/);
    expect(md).toMatch(/## Kontaktdaten \(\d+\)/);
    expect(md).toContain('- [ ] ');
  });

  it('CLI: ohne Schalter Exit 1, mit --allow-placeholders Exit 0', () => {
    const env = { PATH: process.env.PATH ?? '', LAUNCH_DNS: 'aus' };
    expect(spawnSync(process.execPath, ['scripts/check-launch.mjs'], { env }).status).toBe(1);
    expect(spawnSync(process.execPath, ['scripts/check-launch.mjs', '--allow-placeholders'], { env }).status).toBe(0);
  });

  it('PLATZHALTER.md ist aktuell (npm run platzhalter)', () => {
    const today = readFileSync('PLATZHALTER.md', 'utf8').replace(/am \d{4}-\d{2}-\d{2}/, 'am X');
    const fresh = renderChecklist(runLaunchCheck({ root: process.cwd(), env: {} }).filter((f) => !f.fatal)).replace(/am \d{4}-\d{2}-\d{2}/, 'am X');
    expect(today).toBe(fresh);
  });
});

describe('Trend-Schema', () => {
  it('_schema.json ist aktuell', () => {
    expect(() => execFileSync(process.execPath, ['scripts/trend-schema.mjs', '--check'], { stdio: 'pipe' })).not.toThrow();
  });
});

describe('Launch-Check und bedingte Blöcke', () => {
  const legal = (root: string, body: string) => {
    mkdirSync(path.join(root, 'src/content/legal'), { recursive: true });
    writeFileSync(path.join(root, 'src/content/legal/datenschutz.md'), `---\ntitel: D\nseite: datenschutz\nstand: 2026-11-18\nentwurf: false\n---\n${body}`);
  };
  const setFeature = (root: string, key: string, value: boolean) => {
    const f = path.join(root, 'src/content/settings/features.yaml');
    const d = parse(readFileSync(f, 'utf8'));
    d[key] = value;
    writeFileSync(f, stringify(d));
  };
  const block = 'Text\n\n<!-- wenn features.floorplan_ai -->\n\nKI: [[PLATZHALTER: Mistral-Angaben]]\n\n<!-- VOR AKTIVIERUNG prüfen: AVV Mistral -->\n\n<!-- /wenn -->\n';

  it('Platzhalter hinter abgeschaltetem Flag zählen nicht', () => {
    const root = fixture();
    makeReady(root);
    setFeature(root, 'floorplan_ai', false);
    legal(root, block);
    expect(runLaunchCheck({ root, env: GOOD_ENV })).toEqual([]);
  });

  it('bei aktivem Flag zählen Platzhalter und VOR-AKTIVIERUNG-Hinweise', () => {
    const root = fixture();
    makeReady(root);
    setFeature(root, 'floorplan_ai', true);
    legal(root, block);
    const arten = runLaunchCheck({ root, env: { ...GOOD_ENV, MISTRAL_API_KEY: 'm'.repeat(32) } }).map((f) => f.art);
    expect(arten).toEqual(expect.arrayContaining(['Platzhalter', 'Vor Aktivierung']));
  });

  it('leerer firma-Wert blendet Block samt Platzhalter aus', () => {
    const root = fixture();
    makeReady(root);
    legal(root, 'A\n\n<!-- wenn firma.steuer.w_idnr -->\n\nW-IdNr.: [[PLATZHALTER: W-IdNr.]]\n\n<!-- /wenn -->\n');
    expect(runLaunchCheck({ root, env: GOOD_ENV })).toEqual([]);
  });

  it('unbekannte Marker sind fatal', () => {
    const root = fixture();
    makeReady(root);
    legal(root, '{{firma.gibtsnicht}}\n');
    const f = runLaunchCheck({ root, env: GOOD_ENV });
    expect(f.some((x) => x.fatal && x.art === 'Marker')).toBe(true);
  });
});

describe('Launch-Check Domain', () => {
  it('meldet ungültige SITE_URL, akzeptiert die Domain aus firma.yaml', () => {
    const root = fixture();
    makeReady(root);
    expect(runLaunchCheck({ root, env: GOOD_ENV })).toEqual([]);
    const f = runLaunchCheck({ root, env: { ...GOOD_ENV, SITE_URL: 'http://localhost:4321' } });
    expect(new Set(f.map((x) => x.art))).toEqual(new Set(['Domain']));
    expect(f.map((x) => x.text).join(' ')).toMatch(/https.*localhost/);
  });
});

describe('Grundriss-KI (Modus B): Flag und MISTRAL_API_KEY', () => {
  const KEY = 'm'.repeat(32);

  it('Flag ohne Key ist ein offener Punkt, zu kurzer Key ebenso', () => {
    expect(pruefeGrundrissKi({ floorplanAi: true }).findings).toHaveLength(1);
    expect(pruefeGrundrissKi({ floorplanAi: true, apiKey: '   ' }).findings[0]?.text).toMatch(/fehlt/);
    expect(pruefeGrundrissKi({ floorplanAi: true, apiKey: 'kurz' }).findings[0]?.text).toMatch(/zu kurz/);
  });

  it('Flag mit Key: nichts zu melden', () => {
    expect(pruefeGrundrissKi({ floorplanAi: true, apiKey: KEY })).toEqual({ findings: [], warnungen: [] });
  });

  it('Key ohne Flag nur Hinweis, kein offener Punkt', () => {
    const r = pruefeGrundrissKi({ floorplanAi: false, apiKey: KEY });
    expect(r.findings).toEqual([]);
    expect(r.warnungen).toHaveLength(1);
    expect(pruefeGrundrissKi({ floorplanAi: false })).toEqual({ findings: [], warnungen: [] });
  });

  it('runLaunchCheck meldet Flag ohne Key, runLaunchHinweise den Key ohne Flag', () => {
    const root = fixture();
    makeReady(root);
    const f = path.join(root, 'src/content/settings/features.yaml');
    const d = parse(readFileSync(f, 'utf8'));
    d.floorplan_ai = true;
    writeFileSync(f, stringify(d));
    const texte = runLaunchCheck({ root, env: GOOD_ENV }).map((x) => x.text);
    expect(texte.some((t) => t.startsWith('MISTRAL_API_KEY fehlt'))).toBe(true);
    expect(runLaunchCheck({ root, env: { ...GOOD_ENV, MISTRAL_API_KEY: KEY } }).some((x) => x.text.includes('MISTRAL'))).toBe(false);
    d.floorplan_ai = false;
    writeFileSync(f, stringify(d));
    expect(runLaunchCheck({ root, env: { ...GOOD_ENV, MISTRAL_API_KEY: KEY } })).toEqual([]);
    expect(runLaunchHinweise({ root, env: { MISTRAL_API_KEY: KEY } })).toHaveLength(1);
    expect(runLaunchHinweise({ root, env: {} })).toEqual([]);
  });
});

describe('Launch-Check mit LAUNCH_SECRETS=laufzeit (Docker-Build ohne .env)', () => {
  const LAUFZEIT = { LAUNCH_SECRETS: 'laufzeit' };
  const KEY = 'm'.repeat(32);

  it('überspringt nur die Secrets, alle übrigen Punkte bleiben aktiv', () => {
    const root = fixture();
    makeReady(root);
    expect(runLaunchCheck({ root, env: {} }).some((f) => f.art === 'Umgebungsvariable')).toBe(true);
    expect(runLaunchCheck({ root, env: LAUFZEIT })).toEqual([]);
    const arten = new Set(runLaunchCheck({ root: fixture(), env: LAUFZEIT }).map((f) => f.art));
    for (const a of ['Platzhalter', 'Rechtstext', 'Installateurverzeichnis']) expect(arten).toContain(a);
    expect(arten.has('Umgebungsvariable')).toBe(false);
  });

  it('liest die Variable nicht aus .env', () => {
    const root = fixture();
    makeReady(root);
    writeFileSync(path.join(root, '.env'), 'LAUNCH_SECRETS=laufzeit\n');
    expect(runLaunchCheck({ root, env: {} }).some((f) => f.art === 'Umgebungsvariable')).toBe(true);
  });

  it('ein anderer Wert ist fatal (Tippfehler fallen auf)', () => {
    const root = fixture();
    makeReady(root);
    const f = runLaunchCheck({ root, env: { ...GOOD_ENV, LAUNCH_SECRETS: 'Laufzeit' } });
    expect(f.filter((x) => x.fatal).map((x) => x.text)).toEqual(['LAUNCH_SECRETS: nur "laufzeit" oder leer erlaubt']);
    expect(runLaunchCheck({ root, env: { ...GOOD_ENV, LAUNCH_SECRETS: '' } })).toEqual([]);
  });

  it('Grundriss-KI: Flag ohne Key blockiert den Build dann nicht', () => {
    const root = fixture();
    makeReady(root);
    const f = path.join(root, 'src/content/settings/features.yaml');
    const d = parse(readFileSync(f, 'utf8'));
    d.floorplan_ai = true;
    writeFileSync(f, stringify(d));
    expect(runLaunchCheck({ root, env: LAUFZEIT })).toEqual([]);
    expect(runLaunchHinweise({ root, env: { ...LAUFZEIT, MISTRAL_API_KEY: KEY } })).toEqual([]);
  });

  it('CLI: deutlicher Hinweis, ungültiger Wert und --write-platzhalter brechen ab', () => {
    const basis = { PATH: process.env.PATH ?? '', LAUNCH_DNS: 'aus' };
    const lauf = (env: Record<string, string>, ...args: string[]) =>
      spawnSync(process.execPath, ['scripts/check-launch.mjs', '--allow-placeholders', ...args], { env: { ...basis, ...env }, encoding: 'utf8' });
    const r = lauf(LAUFZEIT);
    expect(r.status).toBe(0);
    expect(r.stderr).toContain('LAUNCH_SECRETS=laufzeit: Server-Secrets');
    expect(r.stdout).not.toContain('[Umgebungsvariable]');
    expect(lauf({}).stdout).toContain('[Umgebungsvariable]');
    expect(lauf({ LAUNCH_SECRETS: 'ja' }).status).toBe(1);
    expect(lauf(LAUFZEIT, '--write-platzhalter').status).toBe(1);
  });

  it('der Server prüft die Secrets beim Start und startet ohne sie nicht', () => {
    const leer = path.join(fixture(), 'gibt-es-nicht.env');
    const r = spawnSync(process.execPath, ['server/server.mjs'], {
      env: { PATH: process.env.PATH ?? '', RAUMSTROM_ENV_FILE: leer, LAUNCH_SECRETS: 'laufzeit', PORT: '8080' },
      encoding: 'utf8',
      timeout: 15_000,
    });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('Start abgebrochen (fail-secure)');
    expect(r.stderr).toContain('ALTCHA_HMAC_KEY: fehlt');
  });
});

describe('HWK-Prüfung: Verzicht des Betreibers (02.12.2026)', () => {
  it('mit Verzicht kein offener Punkt, nur ein Hinweis; ohne Verzicht je Gewerk ein Punkt', () => {
    const root = fixture();
    makeReady(root);
    aendere(root, 'gewerke', (g) => g.gewerke.forEach((x: any) => (x.hinweis_hwk_geprueft = false)));
    aendere(root, 'gewerke', (g) => (g.hwk_pruefung_verzicht = true));
    expect(runLaunchCheck({ root, env: GOOD_ENV })).toEqual([]);
    expect(runLaunchHinweise({ root, env: {} }).join(' ')).toMatch(/HWK-Prüfung.*verzichtet.*13 Gewerk/);
    aendere(root, 'gewerke', (g) => (g.hwk_pruefung_verzicht = false));
    const f = runLaunchCheck({ root, env: GOOD_ENV });
    expect(f).toHaveLength(13);
    expect(new Set(f.map((x) => x.art))).toEqual(new Set(['HWK-Prüfung']));
    expect(runLaunchHinweise({ root, env: {} })).toEqual([]);
  });

  it('fehlendes Feld bedeutet: kein Verzicht', () => {
    const root = fixture();
    makeReady(root);
    aendere(root, 'gewerke', (g) => {
      delete g.hwk_pruefung_verzicht;
      g.gewerke[0].hinweis_hwk_geprueft = false;
    });
    expect(runLaunchCheck({ root, env: GOOD_ENV }).map((x) => x.art)).toEqual(['HWK-Prüfung']);
  });
});

describe('Installateurverzeichnis (§ 13 Abs. 2 NAV)', () => {
  it('offen, solange Elektro eigen und nicht bestätigt', () => {
    const root = fixture();
    makeReady(root);
    aendere(root, 'firma', (f) => (f.handwerk.installateurverzeichnis_bestaetigt = false));
    const f = runLaunchCheck({ root, env: GOOD_ENV });
    expect(f).toHaveLength(1);
    expect(f[0]).toMatchObject({ kategorie: 'Rechtliches', art: 'Installateurverzeichnis', datei: 'src/content/settings/firma.yaml' });
    expect(blockiert(f[0]!)).toBe(true);
    expect(renderChecklist(f)).toContain('Installateurverzeichnis eines Netzbetreibers');
    // Field missing (older data) = not confirmed.
    aendere(root, 'firma', (x) => delete x.handwerk.installateurverzeichnis_bestaetigt);
    expect(runLaunchCheck({ root, env: GOOD_ENV }).map((x) => x.art)).toEqual(['Installateurverzeichnis']);
  });

  it('nicht nötig, wenn alle Elektro-Gewerke beim Partner liegen; umbenannte IDs gelten als nötig', () => {
    const g = (ausfuehrung: string) => ['elektroinstallation', 'wallbox-installation', 'zaehlerschrank'].map((id) => ({ id, ausfuehrung }));
    expect(installateurverzeichnisNoetig(g('partner'))).toBe(false);
    expect(installateurverzeichnisNoetig(g('eigen'))).toBe(true);
    expect(installateurverzeichnisNoetig([...g('partner').slice(1), { id: 'elektroinstallation', ausfuehrung: 'eigen' }])).toBe(true);
    expect(installateurverzeichnisNoetig([{ id: 'trockenbau', ausfuehrung: 'eigen' }])).toBe(true);
  });
});

describe('Versicherung entfällt (optional)', () => {
  const impressum = (root: string, body: string) => {
    mkdirSync(path.join(root, 'src/content/legal'), { recursive: true });
    writeFileSync(path.join(root, 'src/content/legal/impressum.md'), `---\ntitel: I\nseite: impressum\nstand: 2026-12-02\nentwurf: false\n---\n${body}`);
  };
  const block = 'A\n\n<!-- wenn firma.versicherung -->\n\n## Versicherung\n\n{{firma.versicherung.art}}: [[PLATZHALTER: Versicherer]]\n\n<!-- /wenn -->\n';

  it('leere Versicherung blendet den Block samt Platzhaltern aus', () => {
    const root = fixture();
    makeReady(root);
    impressum(root, block);
    expect(runLaunchCheck({ root, env: GOOD_ENV })).toEqual([]);
    aendere(root, 'firma', (f) => delete f.versicherung);
    expect(runLaunchCheck({ root, env: GOOD_ENV })).toEqual([]);
  });

  it('leerer Wert außerhalb eines Bedingungsblocks ist ein offener Punkt (Impressum ohne Wert)', () => {
    const root = fixture();
    makeReady(root);
    impressum(root, 'A\n\n## Versicherung\n\n{{firma.versicherung.art}}\\\nVersicherer: {{firma.versicherung.versicherer}}\n\n<!-- wenn firma.register.nummer -->{{firma.register.art}}<!-- /wenn -->\n');
    const f = runLaunchCheck({ root, env: GOOD_ENV });
    expect(f.map((x) => [x.art, x.zeile, x.fatal ?? false])).toEqual([
      ['Leerer Wert', 11, false],
      ['Leerer Wert', 12, false],
    ]);
    expect(f[0]!.text).toMatch(/firma\.versicherung\.art/);
    expect(renderChecklist(f)).not.toContain('<!--');
  });

  it('gefüllte Versicherung zeigt den Block, halb gefüllte ist ein Schemafehler', () => {
    const root = fixture();
    makeReady(root);
    impressum(root, block);
    aendere(root, 'firma', (f) => (f.versicherung = { art: 'Betriebshaftpflichtversicherung', versicherer: 'X', anschrift: 'Y', geltungsraum: 'Deutschland' }));
    expect(runLaunchCheck({ root, env: GOOD_ENV }).map((x) => x.art)).toEqual(['Platzhalter']);
    aendere(root, 'firma', (f) => (f.versicherung = { art: 'Betriebshaftpflichtversicherung', versicherer: '', anschrift: '', geltungsraum: '' }));
    expect(runLaunchCheck({ root, env: GOOD_ENV }).some((x) => x.fatal && x.art === 'Schema')).toBe(true);
  });
});

describe('Ausgeblendete Inhalte (Ratgeber, Referenzen, Team)', () => {
  function mitInhalten(root: string) {
    const schreibe = (rel: string, text: string) => {
      mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
      writeFileSync(path.join(root, rel), text);
    };
    schreibe('src/content/ratgeber/a.md', '---\ntitel: A\n---\n[[PLATZHALTER: Quelle prüfen]]\n');
    schreibe('src/content/referenzen/b.md', '---\nort: "[[PLATZHALTER: Ort]]"\n---\n');
    schreibe('src/content/team/c.yaml', 'kurztext: "[[PLATZHALTER: Kurztext]]"\n');
    schreibe('src/content/pages/d.md', '---\ntitel: D\n---\n[[PLATZHALTER: sichtbar]]\n');
  }
  const flags = (root: string, wert: boolean) =>
    aendere(root, 'features', (f) => {
      f.ratgeber_anzeigen = wert;
      f.referenzen_anzeigen = wert;
      f.team_anzeigen = wert;
    });

  it('Schalter aus: nicht blockierend, in PLATZHALTER.md unter „Bei Aktivierung offen“', () => {
    const root = fixture();
    makeReady(root);
    mitInhalten(root);
    flags(root, false);
    const f = runLaunchCheck({ root, env: GOOD_ENV });
    expect(f.filter(blockiert).map((x) => x.datei)).toEqual(['src/content/pages/d.md']);
    expect(f.filter((x) => x.ausgeblendet).map((x) => x.ausgeblendet).sort()).toEqual(['ratgeber_anzeigen', 'referenzen_anzeigen', 'team_anzeigen']);
    const md = renderChecklist(f);
    expect(md).toMatch(/## Bei Aktivierung offen \(3\)/);
    expect(md).toMatch(/### Ratgeber \(`ratgeber_anzeigen`, 1\)\n\n- \[ \] Quelle prüfen · `src\/content\/ratgeber\/a\.md:4`/);
    expect(md).toMatch(/### Team \(`team_anzeigen`, 1\)/);
    expect(md).toMatch(/## Texte \(1\)\n\n- \[ \] sichtbar/);
  });

  it('Schalter an: wieder blockierend; fehlendes team_anzeigen gilt als aus', () => {
    const root = fixture();
    makeReady(root);
    mitInhalten(root);
    flags(root, true);
    const f = runLaunchCheck({ root, env: GOOD_ENV });
    expect(f.filter(blockiert)).toHaveLength(4);
    expect(renderChecklist(f)).not.toContain('## Bei Aktivierung offen');
    aendere(root, 'features', (x) => delete x.team_anzeigen);
    const g = runLaunchCheck({ root, env: GOOD_ENV });
    expect(g.filter((x) => x.ausgeblendet).map((x) => x.datei)).toEqual(['src/content/team/c.yaml']);
  });

  it('ungültige features.yaml: nichts gilt als ausgeblendet (fail-secure)', () => {
    const root = fixture();
    makeReady(root);
    mitInhalten(root);
    writeFileSync(settingsDatei(root, 'features'), 'floorplan_ai: vielleicht\n');
    const f = runLaunchCheck({ root, env: GOOD_ENV });
    expect(f.some((x) => x.fatal)).toBe(true);
    expect(f.some((x) => x.ausgeblendet)).toBe(false);
  });
});
