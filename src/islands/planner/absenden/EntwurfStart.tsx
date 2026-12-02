// Start screen addition (planner-export): open the draft saved on this device or a project file.
import { useRef, useState } from 'react';
import { datumZeit, entwurfDatum, ladeEntwurf } from '../../../lib/export/entwurf.ts';
import { leseProjektDatei } from '../../../lib/export/projekt-datei.ts';
import { ladeInPlaner } from './projekt.ts';

export function EntwurfStart() {
  const [datum] = useState(() => entwurfDatum());
  const [fehler, setFehler] = useState<string | null>(null);
  const datei = useRef<HTMLInputElement>(null);

  const oeffneEntwurf = () => {
    const r = ladeEntwurf();
    if (!r) return setFehler('Kein Entwurf auf diesem Gerät gefunden.');
    if (!r.ok) return setFehler(r.fehler);
    ladeInPlaner(r.projekt, `Entwurf vom ${datumZeit(r.gespeichertAm)} geöffnet.`);
  };
  const oeffneDatei = async (f: File | undefined) => {
    if (!f) return;
    const r = await leseProjektDatei(f);
    if (datei.current) datei.current.value = '';
    if (!r.ok) return setFehler(`Die Datei konnte nicht geöffnet werden: ${r.fehler[0] ?? 'unbekannter Fehler'}`);
    ladeInPlaner(r.projekt, `Projekt „${r.projekt.name}" geöffnet: ${r.projekt.raeume.length} Räume.`);
  };

  return (
    <section className="planer-entwurf-start" aria-labelledby="planer-entwurf-start-titel">
      <h2 id="planer-entwurf-start-titel" className="planer-entwurf-start-titel">
        Weiterplanen
      </h2>
      <div className="planer-knopfreihe">
        {datum && (
          <button type="button" className="planer-knopf planer-knopf-primaer" onClick={oeffneEntwurf} data-planer-entwurf="oeffnen">
            Entwurf vom {datumZeit(datum)} öffnen
          </button>
        )}
        <label className="planer-knopf planer-datei-knopf">
          Projektdatei öffnen
          <input ref={datei} type="file" accept=".json,application/json" className="planer-datei-input" onChange={(e) => void oeffneDatei(e.currentTarget.files?.[0])} data-planer-start-import="" />
        </label>
      </div>
      {fehler && (
        <p className="planer-fehler" role="alert">
          {fehler}
        </p>
      )}
    </section>
  );
}
