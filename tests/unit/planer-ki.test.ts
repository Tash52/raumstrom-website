// planner-geometry (Phase 10): Modus B in the planner. Answer mapping of POST /api/floorplan/analyze,
// multipart body of the request (contract grundriss-ki-schnittstelle.ts), page attribute only with the flag.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { KI_EINWILLIGUNG_WERT, KI_FELD } from '../../src/components/forms/grundriss-ki-schnittstelle.ts';
import { KI_TEXT, kiVerbindungsText, kiZusammenfassung, werteKiAntwortAus } from '../../src/islands/planner/ki/antwort.ts';
import { baueKiFormData } from '../../src/islands/planner/ki/senden.ts';

const VORSCHLAG = {
  waende: [{ x1: 0.1, y1: 0.1, x2: 0.9, y2: 0.1, art: 'aussen' }],
  oeffnungen: [{ art: 'tuer', x: 0.5, y: 0.1, breite: 0.05 }],
  raeume: [{ name: 'Flur', x: 0.5, y: 0.5 }],
};

describe('Antwort von /api/floorplan/analyze', () => {
  it('200 mit gültigem Vorschlag', () => {
    const r = werteKiAntwortAus(200, { ok: true, vorschlag: VORSCHLAG });
    expect(r).toEqual({ ok: true, vorschlag: VORSCHLAG });
  });

  it('200 mit ungültigem oder leerem Vorschlag wird nicht übernommen', () => {
    expect(werteKiAntwortAus(200, { ok: true, vorschlag: { ...VORSCHLAG, waende: [{ ...VORSCHLAG.waende[0], x1: 2 }] } })).toEqual({ ok: false, art: 'fehler', text: KI_TEXT.fehlgeschlagen });
    expect(werteKiAntwortAus(200, { ok: true, vorschlag: { waende: [], oeffnungen: [], raeume: [] } })).toEqual({ ok: false, art: 'fehler', text: KI_TEXT.leer });
    expect(werteKiAntwortAus(200, null).ok).toBe(false);
  });

  it('404 = Modus B aus: zurück zum Nachzeichnen ohne Fehlerdialog', () => {
    expect(werteKiAntwortAus(404, { ok: false, nachricht: 'x' })).toEqual({ ok: false, art: 'nicht-verfuegbar', text: KI_TEXT.nichtVerfuegbar });
  });

  it('Fehlerfälle verständlich: 403, 413, 422, 408/504, 429/503, 502, 500, kein JSON', () => {
    const text = (s: number, j: unknown = { ok: false }) => {
      const r = werteKiAntwortAus(s, j);
      return r.ok ? null : [r.art, r.text];
    };
    expect(text(403)).toEqual(['fehler', KI_TEXT.sicherheit]);
    expect(text(413)).toEqual(['fehler', KI_TEXT.gross]);
    expect(KI_TEXT.gross).toContain('10 MB');
    expect(text(422, { ok: false, fehler: { einwilligung: 'Bitte willigen Sie ein' } })).toEqual(['einwilligung', KI_TEXT.einwilligung]);
    expect(text(422, { ok: false, fehler: { grundriss: 'Format' } })).toEqual(['fehler', KI_TEXT.bild]);
    expect(text(408)).toEqual(['fehler', KI_TEXT.zeit]);
    expect(text(504)).toEqual(['fehler', KI_TEXT.zeit]);
    expect(text(429)).toEqual(['fehler', KI_TEXT.ausgelastet]);
    expect(text(503)).toEqual(['fehler', KI_TEXT.ausgelastet]);
    expect(text(502)).toEqual(['fehler', KI_TEXT.fehlgeschlagen]);
    expect(text(500, null)).toEqual(['fehler', KI_TEXT.fehlgeschlagen]);
    expect(text(406, 'kein json')).toEqual(['fehler', KI_TEXT.fehlgeschlagen]);
  });

  it('Verbindungsfehler: Netz, Zeitüberschreitung, zu langsam, abgebrochen', () => {
    expect(kiVerbindungsText('netz')).toBe(KI_TEXT.netz);
    expect(kiVerbindungsText('zeit')).toBe(KI_TEXT.zeit);
    expect(kiVerbindungsText('zu-langsam')).toBe(KI_TEXT.langsam);
    expect(kiVerbindungsText('abgebrochen')).toBe(KI_TEXT.abgebrochen);
  });

  it('Texte bieten immer den Weg zurück zum Nachzeichnen an (außer Wiederholungsfällen)', () => {
    for (const t of [KI_TEXT.nichtVerfuegbar, KI_TEXT.fehlgeschlagen, KI_TEXT.zeit, KI_TEXT.ausgelastet, KI_TEXT.leer, KI_TEXT.bild]) expect(t).toMatch(/selbst nach/);
  });

  it('Zusammenfassung mit Singular und Plural', () => {
    expect(kiZusammenfassung({ waende: 7, tueren: 1, fenster: 2, raeume: 1 })).toBe('7 Wände, 1 Tür, 2 Fenster, 1 Raum');
    expect(kiZusammenfassung({ waende: 1, tueren: 0, fenster: 1, raeume: 0 })).toBe('1 Wand, 0 Türen, 1 Fenster, 0 Räume');
  });
});

describe('Anfrage an /api/floorplan/analyze', () => {
  it('genau die Felder des Vertrags: Einwilligung, ALTCHA, CSRF, dann das Bild als JPEG', async () => {
    const bild = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], { type: 'image/jpeg' });
    const fd = baueKiFormData(bild, { altcha: 'payload', csrf: 'token' });
    const eintraege = [...fd.entries()];
    expect(eintraege.map(([n]) => n)).toEqual([KI_FELD.einwilligung, KI_FELD.altcha, KI_FELD.csrf, KI_FELD.grundriss]);
    expect(fd.get(KI_FELD.einwilligung)).toBe(KI_EINWILLIGUNG_WERT);
    expect(fd.get(KI_FELD.altcha)).toBe('payload');
    expect(fd.get(KI_FELD.csrf)).toBe('token');
    const datei = fd.get(KI_FELD.grundriss) as File;
    expect(datei.type).toBe('image/jpeg');
    expect(datei.name).toBe('grundriss.jpg');
    expect(new Uint8Array(await datei.arrayBuffer())).toEqual(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]));
  });
});

describe('Seite /raumplaner/', () => {
  it('setzt data-planer-ki nur bei features.floorplan_ai (kein Inline-Skript)', () => {
    const seite = readFileSync(new URL('../../src/pages/raumplaner/index.astro', import.meta.url), 'utf8');
    expect(seite).toMatch(/data-planer-ki=\{floorplan_ai \? 'an' : undefined\}/);
    expect(seite).toMatch(/getFeatures\(\)/);
    const laden = readFileSync(new URL('../../src/islands/planner/laden.ts', import.meta.url), 'utf8');
    expect(laden).toMatch(/planerKi === 'an'/);
  });
});

// Phase 10, Nachtrag: one ALTCHA helper for all forms (components/forms/altcha-nachweis.ts, backend-api).
// The former own copy in GrundrissKi.tsx called verify() after waiting 30 s and so aborted its own run.
describe('GrundrissKi.tsx: Spam-Schutz nur über den gemeinsamen Helfer', () => {
  const quelle = readFileSync(new URL('../../src/islands/planner/ki/GrundrissKi.tsx', import.meta.url), 'utf8');
  const code = quelle.replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');

  it('importiert altchaNachweis aus components/forms/altcha-nachweis.ts, keine eigene Fassung, kein direktes verify()', () => {
    expect(code).toMatch(/import \{ altchaNachweis, nachweisLaeuft \} from '\.\.\/\.\.\/\.\.\/components\/forms\/altcha-nachweis\.ts';/);
    expect(code).not.toMatch(/function altchaNachweis|const altchaNachweis/);
    expect(code).not.toMatch(/\.verify\(/);
    expect(code).not.toMatch(/statechange/);
    expect(readdirSync(new URL('../../src/islands/planner/ki/', import.meta.url))).not.toContain('altcha-nachweis.ts');
  });

  it('läuft der Nachweis noch, kommt der Hinweis „in einigen Sekunden erneut“ statt eines Fehlers; Abbrechen wartet nicht', () => {
    expect(KI_TEXT.spamschutzLaeuft).toBe('Der Spam-Schutz ist noch nicht fertig. Bitte senden Sie das Bild in einigen Sekunden erneut.');
    expect(code).toMatch(/nachweisLaeuft\(widget\) \? KI_TEXT\.spamschutzLaeuft : KI_TEXT\.spamschutz\b/);
    expect(code).toMatch(/Promise\.race\(\[altchaNachweis\(widget, feld\), beiAbbruch\(ctrl\.signal\)\]\)/);
  });
});
