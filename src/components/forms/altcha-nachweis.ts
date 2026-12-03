// ALTCHA proof of work without a second, competing run (backend-api, Phase 10, finding planner-geometry).
//
// The widget starts the proof by itself (`auto: 'onfocus'`, and after a reset as soon as the focus moves
// back into the form). A second verify() while that run is going aborts it: the aborted run ends with
// "Failed to find solution.", puts the widget into the error state and opens an error popover in <body>
// (role=alert, catches clicks, a click outside resets the widget). altcha 3.6.0 cannot abort a run that
// is still fetching its challenge, so both runs then solve in parallel and the late one may leave the
// error state behind after the other one succeeded.
// Rule: wait for a running proof, start verify() only if the widget is idle without a valid proof, never
// while it is verifying (not even after the wait ran out), and share one run between callers (auto start
// on first focus plus submit). This is the one shared helper for all forms with ALTCHA: contact form
// (kontakt-formular.ts), planner submit (src/islands/planner/absenden/Absenden.tsx) and floor-plan AI
// (src/islands/planner/ki/GrundrissKi.tsx); none of them keeps its own copy.
// Pure TS without the widget import, so callers and unit tests do not load ALTCHA itself.

/** The part of <altcha-widget> used here (AltchaElement in altcha-widget.ts fits). */
export interface NachweisWidget extends EventTarget {
  getState(): string;
  verify(): Promise<{ payload?: string } | null>;
}

/** Upper bound for waiting on a running proof (about 1-2 s on a phone, see ALTCHA_KOSTEN). */
export const NACHWEIS_WARTEZEIT_MS = 30_000;

const laufend = new WeakMap<NachweisWidget, Promise<string>>();

/** Methods exist only once the custom element has created its component (one microtask after connect). */
const bedienbar = (w: NachweisWidget) => typeof w.getState === 'function' && typeof w.verify === 'function';

function warte(w: NachweisWidget, ereignis: string, fertig: () => boolean, maxMs: number): Promise<void> {
  if (fertig()) return Promise.resolve();
  return new Promise((weiter) => {
    const pruefe = () => {
      if (!fertig()) return;
      ende();
    };
    const ende = () => {
      w.removeEventListener(ereignis, pruefe);
      clearTimeout(t);
      weiter();
    };
    const t = setTimeout(ende, maxMs);
    w.addEventListener(ereignis, pruefe);
  });
}

/** True if the widget holds a valid proof and the hidden field carries it (no waiting, no new run). */
export function nachweisVorhanden(w: NachweisWidget, feld: () => string): boolean {
  return bedienbar(w) && w.getState() === 'verified' && Boolean(feld());
}

/** True while the widget is still solving (e.g. after altchaNachweis gave up waiting). */
export function nachweisLaeuft(w: NachweisWidget): boolean {
  return bedienbar(w) && w.getState() === 'verifying';
}

/**
 * Payload of a valid proof, '' if there is none: the existing one, the result of the running one (waits
 * at most `maxMs`), otherwise a new verify() if the widget is idle (unverified, error, expired).
 * A proof still running after `maxMs` is left alone (''): the caller asks to send again a little later,
 * by then the same run is usually done; restarting it would only abort it. Calls for the same widget
 * share one run. `feld` reads the hidden field the widget writes (its payload).
 */
export function altchaNachweis(w: NachweisWidget, feld: () => string, maxMs = NACHWEIS_WARTEZEIT_MS): Promise<string> {
  const vorhanden = laufend.get(w);
  if (vorhanden) return vorhanden;
  const lauf = (async () => {
    try {
      await warte(w, 'load', () => bedienbar(w), maxMs);
      await warte(w, 'statechange', () => w.getState() !== 'verifying', maxMs);
      const zustand = w.getState();
      if (zustand === 'verified' && feld()) return feld();
      if (zustand === 'verifying') return '';
      return (await w.verify())?.payload ?? '';
    } catch {
      return '';
    }
  })();
  laufend.set(w, lauf);
  void lauf.finally(() => {
    if (laufend.get(w) === lauf) laufend.delete(w);
  });
  return lauf;
}
