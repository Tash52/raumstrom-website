// backend-api, Phase 10: ALTCHA proof without a second, competing verify() (src/components/forms/altcha-nachweis.ts).
// The fake widget behaves like <altcha-widget> 3.6.0 where it matters: verify() switches to "verifying",
// a second verify() during a run aborts it (the old run ends in "error"), statechange is dispatched on
// the element itself. The browser flow is covered in tests/e2e/kontakt-api.spec.ts ("Spam-Schutz: …").
import { afterEach, describe, expect, it, vi } from 'vitest';
import { altchaNachweis, nachweisLaeuft, nachweisVorhanden, type NachweisWidget } from '../../src/components/forms/altcha-nachweis.ts';

class FakeWidget extends EventTarget implements NachweisWidget {
  zustand = 'unverified';
  payload = '';
  verifyAufrufe = 0;
  abgebrochen = 0;
  private lauf: { fertig: (ok: boolean) => void } | null = null;

  getState() {
    return this.zustand;
  }
  setze(zustand: string, payload = this.payload) {
    this.zustand = zustand;
    this.payload = payload;
    this.dispatchEvent(new CustomEvent('statechange', { detail: { state: zustand, payload } }));
  }
  /** Starts a run that ends only via loese()/scheitere(); a run still going is aborted like in ALTCHA. */
  verify(): Promise<{ payload?: string } | null> {
    this.verifyAufrufe += 1;
    if (this.lauf) {
      this.abgebrochen += 1;
      this.lauf.fertig(false);
    }
    this.setze('verifying', '');
    return new Promise((r) => {
      const lauf = {
        fertig: (ok: boolean) => {
          if (this.lauf === lauf) this.lauf = null;
          if (ok) {
            const p = `nachweis-${this.verifyAufrufe}`;
            this.setze('verified', p);
            r({ payload: p });
          } else {
            this.setze('error');
            r(null);
          }
        },
      };
      this.lauf = lauf;
    });
  }
  /** Auto start of the widget itself (auto: 'onfocus'), not through the helper. */
  autoStart() {
    void this.verify();
    this.verifyAufrufe -= 1; // count only calls made by the helper
  }
  loese() {
    this.lauf?.fertig(true);
  }
  scheitere() {
    this.lauf?.fertig(false);
  }
}

const feldVon = (w: FakeWidget) => () => w.payload;
const tick = () => new Promise((r) => setTimeout(r, 0));

afterEach(() => {
  vi.useRealTimers();
});

describe('altchaNachweis', () => {
  it('nimmt einen vorhandenen Nachweis, ohne verify() aufzurufen', async () => {
    const w = new FakeWidget();
    w.setze('verified', 'fertig');
    expect(nachweisVorhanden(w, feldVon(w))).toBe(true);
    expect(await altchaNachweis(w, feldVon(w))).toBe('fertig');
    expect(w.verifyAufrufe).toBe(0);
  });

  it('startet verify() genau einmal, wenn noch kein Nachweis läuft', async () => {
    const w = new FakeWidget();
    const p = altchaNachweis(w, feldVon(w));
    await tick();
    expect(w.verifyAufrufe).toBe(1);
    w.loese();
    expect(await p).toBe('nachweis-1');
  });

  it('wartet eine laufende automatische Prüfung ab, statt sie mit einem zweiten verify() abzubrechen', async () => {
    const w = new FakeWidget();
    w.autoStart();
    expect(nachweisLaeuft(w)).toBe(true);
    const p = altchaNachweis(w, feldVon(w));
    await tick();
    w.setze('verifying'); // intermediate statechange must not end the wait
    await tick();
    expect(w.verifyAufrufe).toBe(0);
    w.loese();
    expect(await p).toBe('nachweis-0');
    expect(w.verifyAufrufe).toBe(0);
    expect(w.abgebrochen).toBe(0);
    expect(w.getState()).toBe('verified');
  });

  it('startet nach einer gescheiterten laufenden Prüfung einen neuen Nachweis', async () => {
    const w = new FakeWidget();
    w.autoStart();
    const p = altchaNachweis(w, feldVon(w));
    await tick();
    w.scheitere();
    await tick();
    expect(w.verifyAufrufe).toBe(1);
    expect(w.abgebrochen).toBe(0);
    w.loese();
    expect(await p).toBe('nachweis-1');
  });

  it('Start beim ersten Fokus und Absenden teilen sich einen Lauf (auch bei Doppelklick)', async () => {
    const w = new FakeWidget();
    const start = altchaNachweis(w, feldVon(w));
    const senden = altchaNachweis(w, feldVon(w));
    const doppelt = altchaNachweis(w, feldVon(w));
    expect(senden).toBe(start);
    expect(doppelt).toBe(start);
    await tick();
    w.loese();
    expect(await Promise.all([start, senden, doppelt])).toEqual(['nachweis-1', 'nachweis-1', 'nachweis-1']);
    expect(w.verifyAufrufe).toBe(1);
    expect(w.abgebrochen).toBe(0);
  });

  it('nach Ablauf der Wartezeit kein verify(): der laufende Nachweis bleibt unangetastet', async () => {
    vi.useFakeTimers();
    const w = new FakeWidget();
    w.autoStart();
    const p = altchaNachweis(w, feldVon(w), 30_000);
    await vi.advanceTimersByTimeAsync(29_999);
    let fertig = false;
    void p.then(() => (fertig = true));
    await vi.advanceTimersByTimeAsync(0);
    expect(fertig).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await p).toBe('');
    expect(w.verifyAufrufe).toBe(0);
    expect(w.abgebrochen).toBe(0);
    expect(nachweisLaeuft(w)).toBe(true);
    // The same run finishes later; the next attempt takes its payload.
    w.loese();
    expect(await altchaNachweis(w, feldVon(w))).toBe('nachweis-0');
    expect(w.verifyAufrufe).toBe(0);
  });

  it('nach einem Reset (Nachweis verbraucht) und erneuter Prüfung kommt der neue Nachweis', async () => {
    const w = new FakeWidget();
    const erst = altchaNachweis(w, feldVon(w));
    await tick();
    w.loese();
    expect(await erst).toBe('nachweis-1');
    await tick();
    w.setze('unverified', ''); // altcha.reset() after a failed attempt
    w.autoStart(); // focus back in the form
    const zweit = altchaNachweis(w, feldVon(w));
    expect(zweit).not.toBe(erst);
    await tick();
    w.loese();
    expect(await zweit).toBe('nachweis-1'); // the auto run, counter not raised by the helper
    expect(w.verifyAufrufe).toBe(1);
    expect(w.abgebrochen).toBe(0);
  });

  it('wartet, bis das Element bedienbar ist (Methoden erst nach dem Einhängen)', async () => {
    const w = new FakeWidget();
    const roh = w as unknown as Record<string, unknown>;
    const getState = w.getState.bind(w);
    const verify = w.verify.bind(w);
    roh.getState = undefined;
    roh.verify = undefined;
    expect(nachweisVorhanden(w, feldVon(w))).toBe(false);
    expect(nachweisLaeuft(w)).toBe(false);
    const p = altchaNachweis(w, feldVon(w));
    await tick();
    roh.getState = getState;
    roh.verify = verify;
    w.dispatchEvent(new Event('load'));
    await tick();
    expect(w.verifyAufrufe).toBe(1);
    w.loese();
    expect(await p).toBe('nachweis-1');
  });

  it('liefert leer, wenn verify() wirft oder ablehnt', async () => {
    const w = new FakeWidget();
    w.verify = () => Promise.reject(new Error('kaputt'));
    expect(await altchaNachweis(w, feldVon(w))).toBe('');
    const w2 = new FakeWidget();
    w2.verify = () => {
      throw new TypeError('verify is not a function');
    };
    expect(await altchaNachweis(w2, feldVon(w2))).toBe('');
  });

  it('verified ohne Wert im Feld gilt nicht als Nachweis', async () => {
    const w = new FakeWidget();
    w.setze('verified', '');
    expect(nachweisVorhanden(w, feldVon(w))).toBe(false);
    const p = altchaNachweis(w, feldVon(w));
    await tick();
    expect(w.verifyAufrufe).toBe(1);
    w.loese();
    expect(await p).toBe('nachweis-1');
  });
});
