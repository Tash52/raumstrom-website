// planner-export (Phase 10): submit dialog of the planner. ALTCHA runs through the shared helper
// src/components/forms/altcha-nachweis.ts (backend-api, its own tests: tests/unit/backend-api-altcha-nachweis.test.ts);
// here only what is specific to Absenden.tsx: no own helper, one send at a time, reset after a failed attempt
// that used the proof, the "still verifying" message, and a proof from step 1 that expired while the customer
// looked at "Was wird übertragen?". Plus the partner notice (legal-compliance): own paragraph before the checkbox.
// Browser flow: tests/e2e/planer-export.spec.ts ("… ALTCHA … (P10)").
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { altchaNachweis, nachweisVorhanden, type NachweisWidget } from '../../../src/components/forms/altcha-nachweis.ts';
import { WEITERGABE_HINWEIS_PLANER, WEITERGABE_HINWEIS_PLANER_LINKTEXT, WEITERGABE_LINK } from '../../../src/components/forms/weitergabe-hinweis.ts';

const quelle = readFileSync('src/islands/planner/absenden/Absenden.tsx', 'utf8');
const absenden = quelle.slice(quelle.indexOf('const absenden = async () => {'), quelle.indexOf('const schliessen = () => {'));

/** Like <altcha-widget> 3.6 where it matters here: verify() during a run aborts it, reset() clears the proof. */
class Widget extends EventTarget implements NachweisWidget {
  zustand = 'unverified';
  feld = '';
  verifyAufrufe = 0;
  abgebrochen = 0;
  private nr = 0;
  private lauf: ((ok: boolean) => void) | null = null;
  getState() {
    return this.zustand;
  }
  setze(zustand: string, feld = this.feld) {
    this.zustand = zustand;
    this.feld = feld;
    this.dispatchEvent(new Event('statechange'));
  }
  private starte(): Promise<{ payload?: string } | null> {
    if (this.lauf) {
      this.abgebrochen += 1;
      this.lauf(false);
    }
    const nr = ++this.nr;
    this.setze('verifying', '');
    return new Promise((r) => {
      const fertig = (ok: boolean) => {
        if (this.lauf === fertig) this.lauf = null;
        this.setze(ok ? 'verified' : 'error', ok ? `nachweis-${nr}` : '');
        r(ok ? { payload: `nachweis-${nr}` } : null);
      };
      this.lauf = fertig;
    });
  }
  verify() {
    this.verifyAufrufe += 1;
    return this.starte();
  }
  /** The widget's own start on the first focus in the form (auto: 'onfocus'). */
  autoStart() {
    void this.starte();
  }
  loese() {
    this.lauf?.(true);
  }
}

const tick = () => new Promise((r) => setTimeout(r, 0));

describe('Absenden.tsx: gemeinsamer ALTCHA-Helfer, ein Versand zur Zeit, Reset nach Fehlversuch', () => {
  it('nutzt altchaNachweis/nachweisLaeuft aus components/forms/altcha-nachweis.ts, keine eigene Fassung, kein direktes verify()', () => {
    expect(quelle).toMatch(/import \{ altchaNachweis, nachweisLaeuft \} from '\.\.\/\.\.\/\.\.\/components\/forms\/altcha-nachweis\.ts';/);
    expect(existsSync('src/islands/planner/absenden/altcha-nachweis.ts')).toBe(false);
    expect(quelle).not.toMatch(/\.verify\(/);
    expect(absenden).toMatch(/await altchaNachweis\(w, /);
  });

  it('Doppelversand-Sperre: vor dem ersten await gesetzt, im finally wieder gelöst', () => {
    const sperre = absenden.indexOf('if (!dateien || sendetGerade.current) return;');
    const gesetzt = absenden.indexOf('sendetGerade.current = true;');
    expect(sperre).toBeGreaterThan(0);
    expect(gesetzt).toBeGreaterThan(sperre);
    expect(absenden.indexOf('await ')).toBeGreaterThan(gesetzt);
    const zuletzt = absenden.slice(absenden.lastIndexOf('} finally {'));
    expect(zuletzt).toMatch(/sendetGerade\.current = false;/);
  });

  it('Reset nur nach einem Versuch, der den Nachweis verbraucht hat (auch bei Verbindungsfehler), nie nach Erfolg', () => {
    const leer = absenden.indexOf('if (!payload) {');
    const verbraucht = absenden.indexOf('verbraucht = true;');
    expect(verbraucht).toBeGreaterThan(leer);
    expect(absenden.indexOf('fetch(CSRF_URL')).toBeGreaterThan(verbraucht);
    const zuletzt = absenden.slice(absenden.lastIndexOf('} finally {'));
    expect(zuletzt).toMatch(/if \(verbraucht && !erfolg\) w\?\.reset\(\);/);
    // the network error path (catch) ends in the same finally
    expect(absenden.indexOf('} catch {')).toBeLessThan(absenden.lastIndexOf('} finally {'));
  });

  it('Meldung „wird noch geprüft“ nur bei laufendem Nachweis (nachweisLaeuft, auch vor dem Einhängen sicher)', () => {
    expect(absenden).toMatch(/w && nachweisLaeuft\(w\)\s*\?\s*'Der Spam-Schutz wird noch geprüft\. Bitte versuchen Sie es in einem Moment erneut\.'/);
    expect(absenden).not.toMatch(/getState\(\)/);
  });

  it('Nachweis aus Schritt 1 in der Prüfansicht abgelaufen (expired): Absenden holt genau einen neuen, nie den alten Feldwert', async () => {
    const w = new Widget();
    w.autoStart(); // first focus in the form (step 1)
    w.loese();
    expect(nachweisVorhanden(w, () => w.feld)).toBe(true);
    // the customer stays on "Was wird übertragen?" longer than the challenge is valid (ALTCHA_GUELTIG_S, 10 min);
    // the widget switches to "expired", the hidden field may still hold the old payload
    w.setze('expired');
    expect(w.feld).toBe('nachweis-1');
    const p = altchaNachweis(w, () => w.feld);
    await tick();
    expect(w.verifyAufrufe).toBe(1);
    w.loese();
    await expect(p).resolves.toBe('nachweis-2');
    expect(w.abgebrochen).toBe(0);
  });
});

describe('Absenden.tsx: Weitergabe-Hinweis und Häkchen', () => {
  it('Hinweis aus weitergabe-hinweis.ts als eigener Absatz vor dem Häkchen, Häkchen verweist per aria-describedby darauf', () => {
    expect(WEITERGABE_HINWEIS_PLANER).toMatch(/^Betrifft Ihre Planung Gewerke, die unsere Meister-Partnerbetriebe ausführen/);
    expect(WEITERGABE_HINWEIS_PLANER).toMatch(/Mehr dazu in der$/);
    expect(WEITERGABE_HINWEIS_PLANER_LINKTEXT).toBe('Datenschutzerklärung (öffnet in neuem Tab)');
    expect(WEITERGABE_LINK).toBe('/datenschutz/#weitergabe-an-meister-partnerbetriebe');
    expect(quelle).toMatch(/import \{ WEITERGABE_HINWEIS_PLANER, WEITERGABE_HINWEIS_PLANER_LINKTEXT, WEITERGABE_LINK \} from '..\/..\/..\/components\/forms\/weitergabe-hinweis.ts'/);
    expect(quelle).toMatch(/href=\{WEITERGABE_LINK\} target="_blank" rel="noopener"/);
    const hinweis = quelle.indexOf('<Weitergabe id={WEITERGABE_ID} />');
    const haekchen = quelle.indexOf("id={id('kenntnisnahme')}");
    expect(hinweis).toBeGreaterThan(0);
    expect(haekchen).toBeGreaterThan(hinweis);
    expect(quelle).toMatch(/aria-describedby=\{\[WEITERGABE_ID, beschrieben\('kenntnisnahme', fehler\)\]/);
    // second notice right before the send button
    const zweiter = quelle.indexOf('<Weitergabe id={`${WEITERGABE_ID}-senden`} />');
    expect(zweiter).toBeGreaterThan(haekchen);
    expect(quelle.indexOf('data-anfrage-absenden=""')).toBeGreaterThan(zweiter);
  });

  it('Häkchen-Label nur Kenntnisnahme: kein Zusatz zur Verarbeitung „nur durch RAUMSTROM“ und keine Rechtsgrundlage', () => {
    const label = /<label htmlFor=\{id\('kenntnisnahme'\)\}>([\s\S]*?)<\/label>/.exec(quelle)?.[1] ?? '';
    expect(label).toContain('zur Kenntnis genommen.');
    expect(label).not.toMatch(/Art\. 6|verarbeitet|Bearbeitung dieser Anfrage|einwillig/i);
  });
});
