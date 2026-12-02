// Modus B (Grundriss-KI, Briefing 7.1) in the side panel of the 2D editor. Exists only if the page passed
// features.floorplan_ai (data-planer-ki="an") and a floor plan image is loaded; with the flag off nothing
// of it is rendered and nothing is requested.
// Steps: start button (marked as AI function) -> calibration first if missing -> notice + explicit consent
// checkbox + ALTCHA -> click "Bild senden" -> progress (abortable) -> suggestion drawn over the plan
// (Editor2D) -> take over (one undo step via store.aendere, rooms detected) or discard.
// Status changes go to a polite live region; errors are announced with role="alert" and get focus.
import { useEffect, useMemo, useRef } from 'react';
import type { AltchaElement } from '../../../components/forms/altcha-widget.ts';
import { KI_FELD } from '../../../components/forms/grundriss-ki-schnittstelle.ts';
import { kiVorschau, wendeVorschlagAn } from '../../../lib/geometry/index.ts';
import { planerStore, usePlaner } from '../store.ts';
import { KI_TEXT, kiZusammenfassung } from './antwort.ts';
import { analysiere } from './senden.ts';
import { kiStore, useKi } from './store.ts';

const editor = () => document.querySelector<HTMLElement>('[data-planer-editor]');

/**
 * ALTCHA payload. The widget starts the proof of work by itself when the form gets focus; a second
 * verify() during that run would abort it and leave the widget in its error state, so a running
 * verification is awaited instead (at most 30 s), then verify() is called only if still needed.
 */
async function altchaNachweis(w: AltchaElement, feld: () => string): Promise<string> {
  if (w.getState() === 'verifying') {
    await new Promise<void>((fertig) => {
      const ende = () => {
        if (w.getState() === 'verifying') return;
        w.removeEventListener('statechange', ende);
        clearTimeout(t);
        fertig();
      };
      const t = setTimeout(() => {
        w.removeEventListener('statechange', ende);
        fertig();
      }, 30_000);
      w.addEventListener('statechange', ende);
    });
  }
  if (w.getState() === 'verified' && feld()) return feld();
  return (await w.verify().catch(() => null))?.payload ?? '';
}

/** Focus may move only if it is inside the section or was lost (element removed). */
const fokusFrei = (bereich: HTMLElement | null) => {
  const a = document.activeElement;
  return !a || a === document.body || Boolean(bereich?.contains(a));
};

export function GrundrissKi() {
  const verfuegbar = useKi((s) => s.verfuegbar);
  const bild = usePlaner((s) => Boolean(s.hintergrund));
  const grundriss = usePlaner((s) => Boolean(s.projekt.grundriss));
  if (!verfuegbar || !bild || !grundriss) return null;
  return <KiBereich />;
}

function KiBereich() {
  const phase = useKi((s) => s.phase);
  const einwilligung = useKi((s) => s.einwilligung);
  const einwilligungFehler = useKi((s) => s.einwilligungFehler);
  const fortschritt = useKi((s) => s.fortschritt);
  const status = useKi((s) => s.status);
  const fehler = useKi((s) => s.fehler);
  const vorschlag = useKi((s) => s.vorschlag);
  const nachKalibrierung = useKi((s) => s.nachKalibrierung);
  const g = usePlaner((s) => s.projekt.grundriss);
  const werkzeug = usePlaner((s) => s.werkzeug);
  const anzahlWaende = usePlaner((s) => s.projekt.waende.length);
  const kalibriert = Boolean(g?.kalibriert);

  const bereich = useRef<HTMLElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const altchaPlatz = useRef<HTMLDivElement>(null);
  const altcha = useRef<Promise<AltchaElement | null> | null>(null);
  const checkbox = useRef<HTMLInputElement>(null);
  const abbrechenKnopf = useRef<HTMLButtonElement>(null);
  const ergebnisTitel = useRef<HTMLHeadingElement>(null);
  const startKnopf = useRef<HTMLButtonElement>(null);
  const fehlerText = useRef<HTMLParagraphElement>(null);
  const vorherPhase = useRef(phase);

  const vorschau = useMemo(() => (vorschlag && g ? kiVorschau(vorschlag, g) : null), [vorschlag, g]);

  // ALTCHA only while the consent form is shown (own origin, proof of work starts on focus)
  const ladeAltcha = () => {
    const platz = altchaPlatz.current;
    if (altcha.current || !platz) return;
    altcha.current = import('../../../components/forms/altcha-widget.ts').then((m) => m.bindeAltchaEin(platz, KI_FELD.altcha)).catch(() => null);
  };
  useEffect(() => {
    if (phase === 'einwilligung' || phase === 'senden') ladeAltcha();
    else altcha.current = null;
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // the customer asked for the recognition before calibrating: continue once the scale is set
  useEffect(() => {
    const ki = kiStore.getState();
    if (!ki.nachKalibrierung) return;
    if (kalibriert) ki.setze({ nachKalibrierung: false, phase: 'einwilligung', fehler: null });
    else if (werkzeug !== 'massstab') ki.setze({ nachKalibrierung: false });
  }, [kalibriert, werkzeug, nachKalibrierung]);

  // keyboard and screen reader users stay oriented: focus follows the step, unless they went elsewhere
  useEffect(() => {
    const vorher = vorherPhase.current;
    vorherPhase.current = phase;
    if (vorher === phase || !fokusFrei(bereich.current)) return;
    if (phase === 'einwilligung' && vorher === 'bereit') checkbox.current?.focus();
    else if (phase === 'senden') abbrechenKnopf.current?.focus();
    else if (phase === 'vorschlag') ergebnisTitel.current?.focus();
    else if (phase === 'bereit') startKnopf.current?.focus();
  }, [phase]);
  useEffect(() => {
    if (fehler && fokusFrei(bereich.current)) fehlerText.current?.focus();
  }, [fehler]);

  const starten = () => {
    const ki = kiStore.getState();
    if (!kalibriert) {
      ki.setze({ nachKalibrierung: true, fehler: null });
      const st = planerStore.getState();
      st.setze({ werkzeug: 'massstab', kalibrierPunkte: [] });
      st.melde('Legen Sie zuerst den Maßstab fest: zwei Punkte einer bekannten Strecke anklicken und die Länge eingeben. Danach geht es mit der automatischen Erkennung weiter.');
      editor()?.focus({ preventScroll: true });
      return;
    }
    ki.setze({ phase: 'einwilligung', fehler: null, status: '' });
  };

  const senden = async () => {
    const ki = kiStore.getState();
    if (ki.phase !== 'einwilligung') return;
    if (!ki.einwilligung) {
      ki.setze({ einwilligungFehler: KI_TEXT.einwilligung });
      checkbox.current?.focus();
      return;
    }
    const leinwand = planerStore.getState().hintergrund?.canvas;
    if (!leinwand) return;
    const ctrl = new AbortController();
    const aktuell = () => kiStore.getState().abbruch === ctrl;
    ki.setze({ phase: 'senden', fortschritt: 0, fehler: null, einwilligungFehler: null, abbruch: ctrl, status: 'Spam-Schutz wird geprüft …' });

    ladeAltcha();
    const widget = await altcha.current;
    const payload = widget ? await altchaNachweis(widget, () => (form.current?.elements.namedItem(KI_FELD.altcha) as HTMLInputElement | null)?.value ?? '') : '';
    if (!aktuell()) return;
    if (ctrl.signal.aborted || !payload) {
      kiStore.getState().setze({ phase: 'einwilligung', abbruch: null, fortschritt: null, status: ctrl.signal.aborted ? KI_TEXT.abgebrochen : '' });
      if (!ctrl.signal.aborted) kiStore.getState().melde(KI_TEXT.spamschutz);
      return;
    }

    kiStore.getState().setze({ status: 'Bild wird gesendet …' });
    const r = await analysiere(leinwand, {
      altcha: payload,
      signal: ctrl.signal,
      onFortschritt: (anteil) => {
        if (!aktuell()) return;
        if (anteil !== null && anteil >= 1) {
          if (kiStore.getState().fortschritt !== null) kiStore.getState().setze({ fortschritt: null, status: 'Grundriss wird erkannt …' });
        } else if (anteil !== null) kiStore.getState().setze({ fortschritt: anteil });
      },
    });
    widget?.reset(); // ALTCHA and CSRF are single use
    if (!aktuell()) return; // new image or new plan in the meantime
    const k = kiStore.getState();
    if (ctrl.signal.aborted) {
      k.setze({ phase: 'einwilligung', abbruch: null, fortschritt: null, status: KI_TEXT.abgebrochen });
      return;
    }
    if (r.ok) {
      const g2 = planerStore.getState().projekt.grundriss;
      const v = g2 ? kiVorschau(r.vorschlag, g2) : null;
      k.setze({ phase: 'vorschlag', vorschlag: r.vorschlag, abbruch: null, fortschritt: null, status: v ? `Vorschlag erhalten: ${zusammenfassung(v)}.` : 'Vorschlag erhalten.' });
      return;
    }
    if (r.art === 'nicht-verfuegbar') {
      // Modus B is off on the server (flag or key missing): fall back to drawing by hand, no error dialog
      const warImBereich = fokusFrei(bereich.current);
      k.zuruecksetzen();
      k.setze({ verfuegbar: false });
      planerStore.getState().melde(r.text);
      if (warImBereich) requestAnimationFrame(() => editor()?.focus({ preventScroll: true }));
      return;
    }
    if (r.art === 'einwilligung') {
      k.setze({ phase: 'einwilligung', abbruch: null, fortschritt: null, status: '', einwilligung: false, einwilligungFehler: r.text });
      checkbox.current?.focus();
      return;
    }
    k.setze({ phase: 'einwilligung', abbruch: null, fortschritt: null, status: '' });
    k.melde(r.text);
  };

  const uebernehmen = () => {
    const v = kiStore.getState().vorschlag;
    const st = planerStore.getState();
    if (!v || !st.projekt.grundriss) return;
    const r = wendeVorschlagAn(st.projekt, v);
    st.aendere(
      () => r.projekt,
      `Vorschlag übernommen: ${zusammenfassung(r)}. Bitte prüfen und korrigieren Sie die Wände. Rückgängig mit Strg+Z.`,
    );
    st.setze({ werkzeug: 'auswahl', auswahl: null });
    kiStore.getState().setze({ phase: 'bereit', vorschlag: null, status: '', fehler: null });
    editor()?.focus({ preventScroll: true });
  };

  const verwerfen = () => {
    kiStore.getState().setze({ phase: 'bereit', vorschlag: null, fehler: null, status: 'Vorschlag verworfen.' });
  };

  const fehlerId = einwilligungFehler ? 'planer-ki-einwilligung-fehler' : '';

  return (
    <section ref={bereich} className="planer-gruppe planer-ki" aria-labelledby="planer-ki-titel" data-planer-ki-phase={phase}>
      <h3 id="planer-ki-titel" className="planer-gruppe-titel planer-ki-kopf">
        <span>Grundriss erkennen</span> <span className="planer-ki-marke">KI-Funktion</span>
      </h3>
      <p className="visually-hidden" role="status" aria-live="polite" data-planer-ki-status="">
        {status}
      </p>
      {fehler && (
        <p ref={fehlerText} className="planer-fehler" role="alert" tabIndex={-1} data-planer-ki-fehler="">
          {fehler.text}
        </p>
      )}

      {phase === 'bereit' && (
        <>
          <p className="planer-klein">Ein KI-Dienst kann Wände, Türen und Fenster in Ihrem Grundriss erkennen. Sie erhalten einen Vorschlag, den Sie prüfen und anpassen.</p>
          {!kalibriert && <p className="planer-klein">Dafür legen Sie zuerst den Maßstab fest.</p>}
          <button ref={startKnopf} type="button" className="planer-knopf" onClick={starten} data-planer-ki-start="">
            Grundriss automatisch erkennen
          </button>
        </>
      )}

      {(phase === 'einwilligung' || phase === 'senden') && (
        <form
          ref={form}
          className="planer-ki-form"
          noValidate
          aria-label="Einwilligung zur automatischen Erkennung"
          onSubmit={(e) => {
            e.preventDefault();
            void senden();
          }}
        >
          <p id="planer-ki-info" className="planer-klein">
            Für die Erkennung wird das Grundrissbild an den KI-Dienst Mistral AI übermittelt; die Verarbeitung erfolgt in der EU. Ihre Kontaktangaben werden dabei nicht übermittelt, unser Server speichert das Bild nicht. Das Ergebnis ist ein Vorschlag, den Sie prüfen und korrigieren.
          </p>
          <a className="planer-link" href="/datenschutz/" target="_blank" rel="noopener">
            Datenschutzerklärung (öffnet in neuem Tab)
          </a>
          <div className={`planer-ki-check${einwilligungFehler ? ' hat-fehler' : ''}`}>
            <input
              ref={checkbox}
              id="planer-ki-einwilligung"
              type="checkbox"
              checked={einwilligung}
              disabled={phase === 'senden'}
              onChange={(e) => kiStore.getState().setze({ einwilligung: e.currentTarget.checked, einwilligungFehler: null })}
              aria-invalid={Boolean(einwilligungFehler)}
              aria-describedby={`planer-ki-info ${fehlerId}`.trim()}
              data-planer-ki-einwilligung=""
            />
            <label htmlFor="planer-ki-einwilligung">
              Ich willige ein, dass dieses Grundrissbild zur automatischen Erkennung an Mistral AI übermittelt wird (Art. 6 Abs. 1 lit. a DSGVO). Die Einwilligung kann ich jederzeit für die Zukunft widerrufen.
            </label>
            {einwilligungFehler && (
              <p id="planer-ki-einwilligung-fehler" className="planer-ki-feldfehler">
                {einwilligungFehler}
              </p>
            )}
          </div>
          <div ref={altchaPlatz} className="planer-ki-spamschutz" data-altcha-platz="" />
          {phase === 'einwilligung' ? (
            <div className="planer-knopfreihe">
              <button type="submit" className="planer-knopf planer-knopf-primaer" data-planer-ki-senden="">
                Bild senden und erkennen
              </button>
              <button type="button" className="planer-knopf" onClick={() => kiStore.getState().setze({ phase: 'bereit', einwilligungFehler: null, fehler: null, status: '' })}>
                Abbrechen
              </button>
            </div>
          ) : (
            <div className="planer-ki-fortschritt" data-planer-ki-fortschritt="">
              <label htmlFor="planer-ki-balken">{fortschritt === null ? 'Grundriss wird erkannt …' : 'Bild wird gesendet …'}</label>
              <progress id="planer-ki-balken" max={100} value={fortschritt === null ? undefined : Math.round(fortschritt * 100)} />
              <p className="planer-klein">Das dauert meist bis zu einer halben Minute.</p>
              <button ref={abbrechenKnopf} type="button" className="planer-knopf" onClick={() => kiStore.getState().abbruch?.abort()} data-planer-ki-abbrechen="">
                Abbrechen
              </button>
            </div>
          )}
        </form>
      )}

      {phase === 'vorschlag' && vorschau && (
        <div className="planer-ki-ergebnis" data-planer-ki-ergebnis="">
          <h4 ref={ergebnisTitel} tabIndex={-1} className="planer-ki-titel">
            Vorschlag der Erkennung
          </h4>
          <p data-planer-ki-zusammenfassung="">{zusammenfassung(vorschau)}</p>
          {vorschau.raumNamen.length > 0 && <p className="planer-klein">Räume: {vorschau.projekt.raeume.map((r) => r.name).join(', ')}</p>}
          <p className="planer-klein">Der Vorschlag ist gestrichelt über Ihrem Grundriss eingezeichnet. Prüfen Sie ihn; nach der Übernahme ändern Sie Wände, Türen und Fenster wie gewohnt.</p>
          {vorschau.uebersprungen.oeffnungen > 0 && (
            <p className="planer-klein">
              {vorschau.uebersprungen.oeffnungen === 1 ? 'Eine Tür oder ein Fenster konnte' : `${vorschau.uebersprungen.oeffnungen} Türen oder Fenster konnten`} keiner Wand zugeordnet werden.
            </p>
          )}
          {anzahlWaende > 0 && <p className="planer-ki-hinweis">Ihre bisher gezeichneten Wände, Türen und Fenster werden dabei ersetzt. Rückgängig mit Strg+Z.</p>}
          <div className="planer-knopfreihe">
            <button type="button" className="planer-knopf planer-knopf-primaer" onClick={uebernehmen} data-planer-ki-uebernehmen="">
              Vorschlag übernehmen
            </button>
            <button type="button" className="planer-knopf" onClick={verwerfen} data-planer-ki-verwerfen="">
              Verwerfen
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

function zusammenfassung(r: { waende: number; projekt: { oeffnungen: { art: string }[]; raeume: unknown[] } }): string {
  return kiZusammenfassung({
    waende: r.waende,
    tueren: r.projekt.oeffnungen.filter((o) => o.art === 'tuer').length,
    fenster: r.projekt.oeffnungen.filter((o) => o.art === 'fenster').length,
    raeume: r.projekt.raeume.length,
  });
}
