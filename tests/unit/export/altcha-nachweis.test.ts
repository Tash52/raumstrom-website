// planner-export (Phase 10): ALTCHA proof in the planner submit dialog. A second verify() while the widget's
// own proof (auto: 'onfocus') is running aborts it and leaves the widget in its error state; the helper
// waits for the running proof instead and asks for a new one only when the widget is idle.
// Plus the partner notice (legal-compliance) in Absenden.tsx: own paragraph before the checkbox.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WEITERGABE_HINWEIS_PLANER, WEITERGABE_HINWEIS_PLANER_LINKTEXT, WEITERGABE_LINK } from '../../../src/components/forms/weitergabe-hinweis.ts';
import { ALTCHA_WARTEN_MS, altchaNachweis, warteAufAltcha } from '../../../src/islands/planner/absenden/altcha-nachweis.ts';

/** Behaves like altcha 3.6: verify() during a running proof aborts it and ends in 'error'. */
class FakeWidget extends EventTarget {
  zustand: string;
  feld = '';
  verifyAufrufe = 0;
  abgebrochen = 0;
  listener = 0;
  verifyErgebnis: Promise<{ payload?: string } | null> = Promise.resolve({ payload: 'neu' });
  constructor(zustand: string) {
    super();
    this.zustand = zustand;
  }
  getState() {
    return this.zustand;
  }
  verify() {
    this.verifyAufrufe++;
    if (this.zustand === 'verifying') {
      this.abgebrochen++;
      this.setze('error');
    }
    return this.verifyErgebnis;
  }
  setze(z: string, payload = '') {
    this.zustand = z;
    if (payload) this.feld = payload;
    this.dispatchEvent(new Event('statechange'));
  }
  override addEventListener(...a: Parameters<EventTarget['addEventListener']>) {
    this.listener++;
    super.addEventListener(...a);
  }
  override removeEventListener(...a: Parameters<EventTarget['removeEventListener']>) {
    this.listener--;
    super.removeEventListener(...a);
  }
}

const nachweis = (w: FakeWidget, ms?: number) => altchaNachweis(w, () => w.feld, ms);

afterEach(() => {
  vi.useRealTimers();
});

describe('ALTCHA-Nachweis beim Absenden', () => {
  it('laufende Prüfung wird abgewartet, nicht neu gestartet: Ergebnis aus dem Feld, kein zweites verify()', async () => {
    const w = new FakeWidget('verifying');
    const p = nachweis(w);
    await Promise.resolve();
    expect(w.verifyAufrufe).toBe(0);
    w.setze('verified', 'auto-payload');
    await expect(p).resolves.toBe('auto-payload');
    expect(w.verifyAufrufe).toBe(0);
    expect(w.abgebrochen).toBe(0);
    expect(w.listener).toBe(0);
  });

  it('endet die laufende Prüfung mit Fehler, startet verify() erst danach (Widget steht nicht mehr auf verifying)', async () => {
    const w = new FakeWidget('verifying');
    const p = nachweis(w);
    w.setze('error');
    await expect(p).resolves.toBe('neu');
    expect(w.verifyAufrufe).toBe(1);
    expect(w.abgebrochen).toBe(0);
  });

  it('Zwischenstände ohne Ende (weiter verifying) lösen nichts aus', async () => {
    const w = new FakeWidget('verifying');
    const p = nachweis(w);
    w.setze('verifying');
    await Promise.resolve();
    expect(w.verifyAufrufe).toBe(0);
    w.setze('verified', 'p2');
    await expect(p).resolves.toBe('p2');
  });

  it('läuft die Prüfung nach der Wartezeit noch, bleibt sie unangetastet: leeres Ergebnis, kein verify()', async () => {
    vi.useFakeTimers();
    const w = new FakeWidget('verifying');
    const p = nachweis(w);
    await vi.advanceTimersByTimeAsync(ALTCHA_WARTEN_MS);
    await expect(p).resolves.toBe('');
    expect(w.verifyAufrufe).toBe(0);
    expect(w.listener).toBe(0);
    // the same proof finishes later: the next attempt takes it without a new one
    w.setze('verified', 'spaet');
    await expect(nachweis(w)).resolves.toBe('spaet');
    expect(w.verifyAufrufe).toBe(0);
  });

  it('bereits geprüft: Payload aus dem Feld; geprüft ohne Feldwert: neues verify()', async () => {
    const w = new FakeWidget('verified');
    w.feld = 'vorhanden';
    await expect(nachweis(w)).resolves.toBe('vorhanden');
    expect(w.verifyAufrufe).toBe(0);
    w.feld = '';
    await expect(nachweis(w)).resolves.toBe('neu');
    expect(w.verifyAufrufe).toBe(1);
  });

  it('untätig (unverified, expired, error): genau ein verify(); Ablehnung oder null ergibt leeren Nachweis', async () => {
    for (const z of ['unverified', 'expired', 'error']) {
      const w = new FakeWidget(z);
      await expect(nachweis(w)).resolves.toBe('neu');
      expect(w.verifyAufrufe).toBe(1);
    }
    const abgelehnt = new FakeWidget('unverified');
    abgelehnt.verifyErgebnis = Promise.reject(new Error('netz'));
    await expect(nachweis(abgelehnt)).resolves.toBe('');
    const leer = new FakeWidget('unverified');
    leer.verifyErgebnis = Promise.resolve(null);
    await expect(nachweis(leer)).resolves.toBe('');
  });

  it('warteAufAltcha: sofort fertig ohne laufende Prüfung, Listener wird nach Ende und nach Zeitablauf entfernt', async () => {
    const w = new FakeWidget('unverified');
    await warteAufAltcha(w);
    expect(w.listener).toBe(0);
    vi.useFakeTimers();
    const v = new FakeWidget('verifying');
    const p = warteAufAltcha(v, 500);
    expect(v.listener).toBe(1);
    await vi.advanceTimersByTimeAsync(500);
    await p;
    expect(v.listener).toBe(0);
  });
});

describe('Absenden.tsx nutzt den Nachweis und den Weitergabe-Hinweis', () => {
  const quelle = readFileSync('src/islands/planner/absenden/Absenden.tsx', 'utf8');

  it('kein direktes verify() mehr, nur über altchaNachweis; ein Versand zur Zeit', () => {
    expect(quelle).not.toMatch(/\.verify\(/);
    expect(quelle).toMatch(/altchaNachweis\(w,/);
    expect(quelle).toMatch(/sendetGerade\.current\) return/);
  });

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
