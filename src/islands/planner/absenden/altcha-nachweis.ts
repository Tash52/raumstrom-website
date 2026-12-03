// ALTCHA proof for the planner submit dialog (planner-export, Phase 10). Pure TS, type-only import, so it
// can be tested and shared without loading the widget (altcha-widget.ts registers the custom element).
//
// Why: the widget starts the proof of work by itself as soon as the form gets focus (auto: 'onfocus').
// A second verify() during that run calls the widget's reset, which aborts the running proof; the aborted
// run then ends with "Failed to find solution." and leaves the widget in its error state (seen by
// planner-geometry in the AI floor-plan form, same pattern as here). So a running verification is awaited
// (statechange) and verify() is only called when the widget is idle, never while it is verifying.
import type { AltchaElement } from '../../../components/forms/altcha-widget.ts';

/** Longest wait for a running proof (the server tunes it to about 1-2 s on a phone). */
export const ALTCHA_WARTEN_MS = 30_000;

export type AltchaWidget = Pick<AltchaElement, 'getState' | 'verify' | 'addEventListener' | 'removeEventListener'>;

/** Resolves once the widget is no longer verifying, or after `ms`. Removes its listener in both cases. */
export function warteAufAltcha(w: AltchaWidget, ms = ALTCHA_WARTEN_MS): Promise<void> {
  if (w.getState() !== 'verifying') return Promise.resolve();
  return new Promise<void>((fertig) => {
    const ende = () => {
      w.removeEventListener('statechange', pruefe);
      clearTimeout(t);
      fertig();
    };
    const pruefe = () => {
      if (w.getState() !== 'verifying') ende();
    };
    const t = setTimeout(ende, ms);
    w.addEventListener('statechange', pruefe);
  });
}

/**
 * Payload for the request, '' if there is none. `feld` reads the hidden field the widget fills.
 * A proof still running after the wait is left alone (''): the caller reports it and the customer
 * tries again, by then the same proof is usually done. Restarting it would only make it slower.
 */
export async function altchaNachweis(w: AltchaWidget, feld: () => string, ms = ALTCHA_WARTEN_MS): Promise<string> {
  await warteAufAltcha(w, ms);
  const zustand = w.getState();
  if (zustand === 'verified' && feld()) return feld();
  if (zustand === 'verifying') return '';
  return (await w.verify().catch(() => null))?.payload ?? '';
}
