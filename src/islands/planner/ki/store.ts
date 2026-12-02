// UI state of Modus B (Grundriss-KI). Kept outside the React tree so a running request survives switching
// to the 3D view or a design mode (the side panel unmounts then). The suggestion is NOT part of the
// project: it is shown over the plan until the customer takes it over (store.aendere) or discards it.
import { createStore } from 'zustand/vanilla';
import { useStore } from 'zustand';
import type { GrundrissVorschlag } from '../../../components/forms/grundriss-ki-schnittstelle.ts';
import { planerStore } from '../store.ts';

export type KiPhase = 'bereit' | 'einwilligung' | 'senden' | 'vorschlag';

export interface KiZustand {
  /** The page passed features.floorplan_ai and the server has not answered 404 in this session. */
  verfuegbar: boolean;
  phase: KiPhase;
  /** Consent checkbox (explicit, per image; reset with a new image). */
  einwilligung: boolean;
  einwilligungFehler: string | null;
  /** Upload share 0..1 while sending, null while the server analyses. */
  fortschritt: number | null;
  /** Text of the polite live region (milestones only, not every progress event). */
  status: string;
  /** Last error, shown with role="alert"; `nr` changes for every new error (focus target). */
  fehler: { text: string; nr: number } | null;
  vorschlag: GrundrissVorschlag | null;
  abbruch: AbortController | null;
  /** The customer asked for the recognition before calibrating: open the consent step once calibrated. */
  nachKalibrierung: boolean;
  setze(teil: Partial<Omit<KiZustand, 'setze' | 'zuruecksetzen' | 'melde'>>): void;
  melde(text: string): void;
  /** Back to the start (new image, new plan); aborts a running request. */
  zuruecksetzen(): void;
}

let fehlerNr = 0;

const START = {
  phase: 'bereit',
  einwilligung: false,
  einwilligungFehler: null,
  fortschritt: null,
  status: '',
  fehler: null,
  vorschlag: null,
  abbruch: null,
  nachKalibrierung: false,
} as const;

export const kiStore = createStore<KiZustand>()((set, get) => ({
  verfuegbar: false,
  ...START,
  setze(teil) {
    set(teil);
  },
  melde(text) {
    set({ fehler: { text, nr: ++fehlerNr } });
  },
  zuruecksetzen() {
    get().abbruch?.abort();
    set({ ...START });
  },
}));

export const useKi = <T,>(auswahl: (s: KiZustand) => T): T => useStore(kiStore, auswahl);

// A new floor plan image (upload, new start) invalidates consent, suggestion and any running request.
planerStore.subscribe((s, vorher) => {
  if (s.hintergrund !== vorher.hintergrund) kiStore.getState().zuruecksetzen();
});
