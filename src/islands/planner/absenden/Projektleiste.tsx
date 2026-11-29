// Project bar of the planner (planner-export): draft on this device only on click, delete draft,
// export/import as file, and the button that opens the submit dialog.
import { useRef, useState } from 'react';
import { datumZeit, entwurfDatum, loescheEntwurf, speichereEntwurf } from '../../../lib/export/entwurf.ts';
import { leseProjektDatei, projektBytes, projektDateiName } from '../../../lib/export/projekt-datei.ts';
import { planerStore, usePlaner } from '../store.ts';
import { ladeInPlaner, speichereDatei } from './projekt.ts';

export function Projektleiste({ onSenden }: { onSenden: () => void }) {
  const [entwurf, setEntwurf] = useState<string | null>(() => entwurfDatum());
  const datei = useRef<HTMLInputElement>(null);
  const leer = usePlaner((s) => s.projekt.waende.length === 0);
  const st = planerStore.getState();

  const speichern = () => {
    const r = speichereEntwurf(planerStore.getState().projekt);
    if (r.ok) {
      setEntwurf(r.gespeichertAm);
      st.melde(`Entwurf gespeichert (${datumZeit(r.gespeichertAm)}), nur auf diesem Gerät in diesem Browser.`);
    } else st.melde(r.fehler, 'fehler');
  };
  const loeschen = () => {
    if (!window.confirm('Gespeicherten Entwurf auf diesem Gerät löschen? Ihre aktuelle Zeichnung bleibt geöffnet.')) return;
    if (loescheEntwurf()) {
      setEntwurf(null);
      st.melde('Entwurf auf diesem Gerät gelöscht.');
    } else st.melde('Der Entwurf konnte nicht gelöscht werden.', 'fehler');
  };
  const exportieren = () => {
    const p = planerStore.getState().projekt;
    speichereDatei(projektBytes(p) as BlobPart, projektDateiName(p), 'application/json');
    st.melde('Projektdatei gespeichert. Sie enthält den Grundriss ohne das hochgeladene Bild.');
  };
  const importieren = async (f: File | undefined) => {
    if (!f) return;
    const r = await leseProjektDatei(f);
    if (datei.current) datei.current.value = '';
    if (!r.ok) {
      st.melde(`Die Datei konnte nicht geöffnet werden: ${r.fehler[0] ?? 'unbekannter Fehler'}`, 'fehler');
      return;
    }
    if (planerStore.getState().projekt.waende.length && !window.confirm('Projektdatei öffnen? Ihre aktuelle Zeichnung wird ersetzt.')) return;
    ladeInPlaner(r.projekt, `Projekt „${r.projekt.name}" geöffnet: ${r.projekt.raeume.length} Räume.`);
  };

  return (
    <div className="planer-projekt" role="group" aria-label="Projekt speichern und senden">
      <div className="planer-projekt-ablage">
        <button type="button" className="planer-knopf" onClick={speichern} data-planer-entwurf="speichern">
          Entwurf auf diesem Gerät speichern
        </button>
        <button type="button" className="planer-knopf" onClick={loeschen} disabled={!entwurf} data-planer-entwurf="loeschen">
          Entwurf löschen
        </button>
        <button type="button" className="planer-knopf" onClick={exportieren} data-planer-export="">
          Als Datei exportieren
        </button>
        <label className="planer-knopf planer-datei-knopf">
          Datei importieren
          <input ref={datei} type="file" accept=".json,application/json" className="planer-datei-input" onChange={(e) => void importieren(e.currentTarget.files?.[0])} data-planer-import="" />
        </label>
      </div>
      <button type="button" className="planer-knopf planer-knopf-primaer" onClick={onSenden} disabled={leer} data-planer-senden="" title={leer ? 'Zeichnen Sie zuerst einen Grundriss.' : undefined}>
        Planung an RAUMSTROM senden
      </button>
      {entwurf && (
        <p className="planer-klein planer-projekt-info" data-planer-entwurf-info="">
          Entwurf vom {datumZeit(entwurf)} auf diesem Gerät gespeichert.
        </p>
      )}
    </div>
  );
}
