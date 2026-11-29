// Project actions of the planner UI (planner-export): load a project into the store (draft, imported
// file), local file download. No automatic saving anywhere.
import { type Projekt, mitRaeumen } from '../../../lib/geometry/index.ts';
import { planerStore } from '../store.ts';

/** Replace the planner's project (fresh history) and open the editor. The floor plan image is not restored. */
export function ladeInPlaner(p: Projekt, meldung: string): void {
  planerStore.setState((s) => ({
    projekt: mitRaeumen(p),
    zurueck: [],
    vor: [],
    modus: 'editor',
    ansicht: '2d',
    werkzeug: 'auswahl',
    auswahl: null,
    hintergrund: null,
    kalibrierPunkte: [],
    einpassen: s.einpassen + 1,
  }));
  planerStore.getState().melde(meldung);
}

/** Save a file locally (download of an in-memory blob; nothing leaves the device). */
export function speichereDatei(daten: BlobPart, name: string, typ: string): void {
  const url = URL.createObjectURL(new Blob([daten], { type: typ }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
