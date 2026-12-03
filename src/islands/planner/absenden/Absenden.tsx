// Submit dialog of the planner (planner-export, Briefing 7.4). Step 1: contact form, notice on passing the
// data to partner businesses (own paragraph right before the checkbox, Phase 10, text from
// components/forms/weitergabe-hinweis.ts), privacy checkbox (acknowledgement, not consent), ALTCHA (loaded
// on first focus, proof awaited via the shared altchaNachweis from components/forms/altcha-nachweis.ts, never
// restarted while running; one send at a time, reset after a failed attempt that used the proof), honeypot.
// Step 2: the files are generated in the browser and listed ("Was wird übertragen?") with sizes before the customer clicks
// "Absenden". Step 3: upload with progress (sendeMitFortschritt, shared with the contact form), CSRF token from /api/csrf, field errors from the
// server answer (PlanerAntwort) shown at the fields. Contract: src/components/forms/planer-schnittstelle.ts.
// The PDF summary is not uploaded: the server generates it itself from the checked project JSON with
// erzeugeZusammenfassung (lib/export/pdf). The browser copy is only offered as a local download.
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { CSRF_URL, FELD, LIMITS, OBJEKTARTEN, PLANER_ENDPOINT, type PlanerFeld, RENDER_ANSICHTEN } from '../../../components/forms/planer-schnittstelle.ts';
import { sendeMitFortschritt } from '../../../components/forms/hochladen.ts';
import type { AltchaElement } from '../../../components/forms/altcha-widget.ts';
import {
  type Fehler,
  OBJEKTART_NAME,
  type PlanerAngaben,
  type PlanerDateien,
  baueFormData,
  gesamtBytes,
  groesse,
  leereAngaben,
  mb,
  pruefeAngaben,
  pruefeDateien,
  pruefeFotos,
  uebertragungsListe,
  werteAntwortAus,
} from '../../../lib/export/anfrage.ts';
import { HINWEIS_PLANUNG } from '../../../lib/export/pdf/zusammenfassung.ts';
import { planerStore } from '../store.ts';
import { SCHRITT_TEXT, type Schritt } from '../export/erzeugen.ts';
import { speichereDatei } from './projekt.ts';
import { altchaNachweis, nachweisLaeuft } from '../../../components/forms/altcha-nachweis.ts';
import { WEITERGABE_HINWEIS_PLANER, WEITERGABE_HINWEIS_PLANER_LINKTEXT, WEITERGABE_LINK } from '../../../components/forms/weitergabe-hinweis.ts';

type Phase = 'angaben' | 'erzeugen' | 'pruefen' | 'senden' | 'fertig';

const FELD_NAME: Partial<Record<PlanerFeld, string>> = {
  name: 'Name',
  email: 'E-Mail',
  telefon: 'Telefon',
  ort: 'PLZ und Ort des Objekts',
  objektart: 'Objektart',
  zeitraum: 'Gewünschter Zeitraum',
  nachricht: 'Nachricht',
  kenntnisnahme: 'Datenschutzhinweis',
  fotos: 'Fotos',
  modell: '3D-Modell',
  projekt: 'Projektdatei',
  renders: 'Ansichten',
  altcha: 'Spam-Schutz',
  csrf: 'Sicherheitsprüfung',
};

const id = (f: PlanerFeld) => `planer-anfrage-${f}`;

function Feld({ feld, label, pflicht, hinweis, fehler, children }: { feld: PlanerFeld; label: string; pflicht?: boolean; hinweis?: string; fehler?: string; children: ReactNode }) {
  return (
    <div className={`anfrage-feld${fehler ? ' hat-fehler' : ''}`}>
      <label htmlFor={id(feld)}>
        {label}
        {pflicht ? <span className="anfrage-pflicht"> (Pflichtfeld)</span> : <span className="anfrage-optional"> (freiwillig)</span>}
      </label>
      {hinweis && (
        <p className="anfrage-hinweis" id={`${id(feld)}-hinweis`}>
          {hinweis}
        </p>
      )}
      {children}
      {fehler && (
        <p className="anfrage-fehler" id={`${id(feld)}-fehler`}>
          {fehler}
        </p>
      )}
    </div>
  );
}

const beschrieben = (f: PlanerFeld, fehler: Fehler, hinweis = false) =>
  [hinweis ? `${id(f)}-hinweis` : '', fehler[f] ? `${id(f)}-fehler` : ''].filter(Boolean).join(' ') || undefined;

const WEITERGABE_ID = 'planer-anfrage-weitergabe';

/** Partner notice (legal-compliance, Phase 10): visible without a click, not part of the checkbox label. */
function Weitergabe({ id: elId }: { id: string }) {
  return (
    <p className="anfrage-weitergabe" id={elId} data-weitergabe-hinweis="">
      {WEITERGABE_HINWEIS_PLANER}{' '}
      <a className="planer-link" href={WEITERGABE_LINK} target="_blank" rel="noopener">
        {WEITERGABE_HINWEIS_PLANER_LINKTEXT}
      </a>
      .
    </p>
  );
}

/** Thumbnail on a canvas (blob: URLs are not allowed as image sources by the CSP). */
function Vorschau({ datei, titel }: { datei: File; titel: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let aus = false;
    void createImageBitmap(datei)
      .then((b) => {
        const c = ref.current;
        if (aus || !c) return b.close();
        c.width = 240;
        c.height = Math.round((240 * b.height) / b.width);
        c.getContext('2d')?.drawImage(b, 0, 0, c.width, c.height);
        b.close();
      })
      .catch(() => {});
    return () => {
      aus = true;
    };
  }, [datei]);
  return <canvas ref={ref} className="anfrage-vorschau" role="img" aria-label={titel} width={240} height={180} />;
}

export function Absenden({ offen, onSchliessen, webgl, leicht }: { offen: boolean; onSchliessen: () => void; webgl: boolean; leicht: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const altchaPlatz = useRef<HTMLDivElement>(null);
  const altcha = useRef<Promise<AltchaElement | null> | null>(null);
  const zusammenfassung = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>('angaben');
  const [angaben, setAngaben] = useState<PlanerAngaben>(leereAngaben);
  const [fotos, setFotos] = useState<File[]>([]);
  const [fehler, setFehler] = useState<Fehler>({});
  const [meldung, setMeldung] = useState<string | null>(null);
  // counts reported problems: focus moves to the summary only for a new report, never while typing
  const [meldungNr, setMeldungNr] = useState(0);
  const [dateien, setDateien] = useState<PlanerDateien | null>(null);
  const [schritt, setSchritt] = useState<{ s: Schritt; a: number } | null>(null);
  const [upload, setUpload] = useState(0);
  const [spamPruefung, setSpamPruefung] = useState(false);
  // one send at a time: a second run would ask the widget for a second proof while the first is running
  const sendetGerade = useRef(false);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (offen && !d.open) d.showModal();
    if (!offen && d.open) d.close();
  }, [offen]);

  // after a new error report the summary gets focus (it is announced as alert as well); clearing a field
  // error while typing (setze) must not move the focus away from the field
  useEffect(() => {
    if (meldungNr) zusammenfassung.current?.focus();
  }, [meldungNr]);

  const setze = <K extends keyof PlanerAngaben>(k: K, v: PlanerAngaben[K]) => {
    setAngaben((a) => ({ ...a, [k]: v }));
    if (fehler[k as PlanerFeld]) setFehler(({ [k as PlanerFeld]: _weg, ...rest }) => rest);
  };

  const ladeAltcha = () => {
    if (altcha.current || !altchaPlatz.current) return;
    const platz = altchaPlatz.current;
    altcha.current = import('../../../components/forms/altcha-widget.ts').then((m) => m.bindeAltchaEin(platz, FELD.altcha)).catch(() => null);
  };

  const zeigeFehler = (f: Fehler, text: string) => {
    setFehler(f);
    setMeldung(text);
    setMeldungNr((n) => n + 1);
  };

  const weiter = async () => {
    setMeldung(null);
    const f = pruefeAngaben(angaben);
    // JPEG/PNG/WebP above the size limit are fine here: they are downscaled before sending (checked again then)
    const fotoFehler = pruefeFotos(fotos.map((x) => (x.size > LIMITS.foto.maxBytes && /^image\/(jpeg|png|webp)$/.test(x.type) ? new File([], x.name, { type: x.type }) : x)));
    if (fotoFehler) f.fotos = fotoFehler;
    if (Object.keys(f).length) return zeigeFehler(f, Object.keys(f).length === 1 ? 'Bitte prüfen Sie eine Angabe.' : `Bitte prüfen Sie ${Object.keys(f).length} Angaben.`);
    ladeAltcha(); // starts the proof of work while the files are generated
    setPhase('erzeugen');
    try {
      const { erzeugeDateien } = await import('../export/erzeugen.ts');
      const d = await erzeugeDateien(planerStore.getState().projekt, { nachricht: angaben.nachricht.trim(), fotos, webgl, leicht }, (s, a) => setSchritt({ s, a }));
      setDateien(d);
      const df = pruefeDateien(d);
      setPhase(df.fotos ? 'angaben' : 'pruefen');
      if (Object.keys(df).length) zeigeFehler(df, df.fotos ?? 'Die Planung ist zu umfangreich für den Versand. Bitte schreiben Sie uns über das Kontaktformular.');
    } catch {
      setPhase('angaben');
      zeigeFehler({}, 'Die Dateien konnten nicht erstellt werden. Bitte versuchen Sie es erneut oder exportieren Sie das Projekt als Datei.');
    } finally {
      setSchritt(null);
    }
  };

  const absenden = async () => {
    if (!dateien || sendetGerade.current) return;
    sendetGerade.current = true;
    setMeldung(null);
    setPhase('senden');
    setUpload(0);
    setSpamPruefung(true);
    let w: AltchaElement | null = null;
    // the payload is single use: after a failed attempt that used it, the widget starts a fresh proof
    let verbraucht = false;
    let erfolg = false;
    try {
      ladeAltcha();
      w = await altcha.current;
      const payload = w ? await altchaNachweis(w, () => (form.current?.elements.namedItem(FELD.altcha) as HTMLInputElement | null)?.value ?? '') : '';
      setSpamPruefung(false);
      if (!payload) {
        setPhase('pruefen');
        return zeigeFehler(
          {},
          w && nachweisLaeuft(w)
            ? 'Der Spam-Schutz wird noch geprüft. Bitte versuchen Sie es in einem Moment erneut.'
            : 'Der Spam-Schutz konnte nicht geprüft werden. Bitte versuchen Sie es erneut.',
        );
      }
      verbraucht = true;
      const r = await fetch(CSRF_URL, { credentials: 'same-origin', headers: { accept: 'application/json' } });
      const csrf = ((await r.json().catch(() => ({}))) as { token?: string }).token ?? '';
      const antwort = await sendeMitFortschritt(PLANER_ENDPOINT, baueFormData(angaben, dateien, { altcha: payload, csrf }), {
        onFortschritt: (f) => setUpload(f.anteil ?? 0),
        timeoutMs: 180_000,
      });
      if (!antwort.ok) {
        setPhase('pruefen');
        return zeigeFehler(
          {},
          antwort.grund === 'zu-langsam'
            ? 'Die Verbindung ist zu langsam für diese Datenmenge. Bitte lassen Sie Fotos weg oder versuchen Sie es mit einer schnelleren Verbindung erneut.'
            : 'Die Verbindung ist fehlgeschlagen. Bitte prüfen Sie Ihre Internetverbindung und versuchen Sie es erneut.',
        );
      }
      const erg = werteAntwortAus(antwort.status, antwort.json);
      if (erg.ok) {
        erfolg = true;
        setPhase('fertig');
        return;
      }
      const textFehler = Object.keys(erg.fehler).some((k) => !['modell', 'projekt', 'renders'].includes(k));
      setPhase(textFehler ? 'angaben' : 'pruefen');
      zeigeFehler(erg.fehler, erg.nachricht);
    } catch {
      setPhase('pruefen');
      zeigeFehler({}, 'Die Verbindung ist fehlgeschlagen. Bitte prüfen Sie Ihre Internetverbindung und versuchen Sie es erneut.');
    } finally {
      setSpamPruefung(false);
      if (verbraucht && !erfolg) w?.reset();
      sendetGerade.current = false;
    }
  };

  const schliessen = () => {
    if (phase === 'senden' || phase === 'erzeugen') return;
    if (phase === 'fertig') {
      setAngaben(leereAngaben());
      setFotos([]);
      setDateien(null);
      setPhase('angaben');
      altcha.current = null;
      altchaPlatz.current?.replaceChildren();
    }
    setMeldung(null);
    setFehler({});
    onSchliessen();
  };

  const fehlerListe = Object.entries(fehler).filter(([, t]) => t) as Array<[PlanerFeld, string]>;
  const liste = dateien ? uebertragungsListe(dateien) : [];

  return (
    <dialog
      ref={dialog}
      className="anfrage-dialog"
      aria-labelledby="anfrage-titel"
      onCancel={(e) => {
        e.preventDefault();
        schliessen();
      }}
      data-anfrage-phase={phase}
    >
      <div className="anfrage-kopf">
        <h2 id="anfrage-titel">{phase === 'pruefen' || phase === 'senden' ? 'Was wird übertragen?' : phase === 'fertig' ? 'Planung gesendet' : 'Planung an RAUMSTROM senden'}</h2>
        <button type="button" className="planer-knopf" onClick={schliessen} disabled={phase === 'senden' || phase === 'erzeugen'}>
          Schließen
        </button>
      </div>

      {meldung && (
        <div className="anfrage-zusammenfassung-fehler" role="alert" tabIndex={-1} ref={zusammenfassung} data-anfrage-fehler="">
          <p>
            <strong>{meldung}</strong>
          </p>
          {fehlerListe.length > 0 && (
            <ul>
              {fehlerListe.map(([f, t]) => (
                <li key={f}>
                  {document.getElementById(id(f)) && phase === 'angaben' ? (
                    <a
                      href={`#${id(f)}`}
                      onClick={(e) => {
                        e.preventDefault();
                        document.getElementById(id(f))?.focus();
                      }}
                    >
                      {FELD_NAME[f] ?? f}: {t}
                    </a>
                  ) : (
                    `${FELD_NAME[f] ?? f}: ${t}`
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <form
        ref={form}
        className="anfrage-form"
        noValidate
        onFocus={ladeAltcha}
        onSubmit={(e) => {
          e.preventDefault();
          if (phase === 'angaben') void weiter();
        }}
      >
        <div className="anfrage-schritt" hidden={phase !== 'angaben'}>
          <p className="anfrage-einleitung">
            Wir erhalten Ihren Grundriss als 3D-Modell, vier Ansichten und die Projektdatei. Die PDF-Zusammenfassung erstellt RAUMSTROM daraus selbst, Sie erhalten sie mit der Eingangsbestätigung. Vor dem Absenden sehen Sie, was übertragen wird. {HINWEIS_PLANUNG}
          </p>
          <div className="anfrage-paar">
            <Feld feld="name" label="Name" pflicht fehler={fehler.name}>
              <input id={id('name')} name={FELD.name} autoComplete="name" maxLength={LIMITS.text.name.max} required value={angaben.name} onChange={(e) => setze('name', e.currentTarget.value)} aria-invalid={Boolean(fehler.name)} aria-describedby={beschrieben('name', fehler)} />
            </Feld>
            <Feld feld="email" label="E-Mail" pflicht fehler={fehler.email}>
              <input id={id('email')} name={FELD.email} type="email" autoComplete="email" maxLength={LIMITS.text.email.max} required value={angaben.email} onChange={(e) => setze('email', e.currentTarget.value)} aria-invalid={Boolean(fehler.email)} aria-describedby={beschrieben('email', fehler)} />
            </Feld>
          </div>
          <div className="anfrage-paar">
            <Feld feld="telefon" label="Telefon" hinweis="Für Rückfragen zum Termin." fehler={fehler.telefon}>
              <input id={id('telefon')} name={FELD.telefon} type="tel" autoComplete="tel" maxLength={LIMITS.text.telefon.max} value={angaben.telefon} onChange={(e) => setze('telefon', e.currentTarget.value)} aria-invalid={Boolean(fehler.telefon)} aria-describedby={beschrieben('telefon', fehler, true)} />
            </Feld>
            <Feld feld="ort" label="PLZ und Ort des Objekts" pflicht fehler={fehler.ort}>
              <input id={id('ort')} name={FELD.ort} autoComplete="postal-code" maxLength={LIMITS.text.ort.max} required value={angaben.ort} onChange={(e) => setze('ort', e.currentTarget.value)} aria-invalid={Boolean(fehler.ort)} aria-describedby={beschrieben('ort', fehler)} />
            </Feld>
          </div>
          <div className="anfrage-paar">
            <Feld feld="objektart" label="Objektart" pflicht fehler={fehler.objektart}>
              <select id={id('objektart')} name={FELD.objektart} required value={angaben.objektart} onChange={(e) => setze('objektart', e.currentTarget.value as PlanerAngaben['objektart'])} aria-invalid={Boolean(fehler.objektart)} aria-describedby={beschrieben('objektart', fehler)}>
                <option value="">Bitte wählen</option>
                {OBJEKTARTEN.map((o) => (
                  <option key={o} value={o}>
                    {OBJEKTART_NAME[o]}
                  </option>
                ))}
              </select>
            </Feld>
            <Feld feld="zeitraum" label="Gewünschter Zeitraum" hinweis="Zum Beispiel „Frühjahr 2027“." fehler={fehler.zeitraum}>
              <input id={id('zeitraum')} name={FELD.zeitraum} maxLength={LIMITS.text.zeitraum.max} value={angaben.zeitraum} onChange={(e) => setze('zeitraum', e.currentTarget.value)} aria-invalid={Boolean(fehler.zeitraum)} aria-describedby={beschrieben('zeitraum', fehler, true)} />
            </Feld>
          </div>
          <Feld feld="nachricht" label="Nachricht" hinweis="Was ist Ihnen wichtig?" fehler={fehler.nachricht}>
            <textarea id={id('nachricht')} name={FELD.nachricht} rows={5} maxLength={LIMITS.text.nachricht.max} value={angaben.nachricht} onChange={(e) => setze('nachricht', e.currentTarget.value)} aria-invalid={Boolean(fehler.nachricht)} aria-describedby={beschrieben('nachricht', fehler, true)} />
          </Feld>
          <Feld feld="fotos" label="Fotos" hinweis={`Bis zu ${LIMITS.foto.maxAnzahl} Bilder (JPG, PNG, WebP, HEIC). Wir verkleinern sie vor dem Senden auf ${LIMITS.foto.zielKante} Pixel und entfernen dabei Metadaten wie den Aufnahmeort.`} fehler={fehler.fotos}>
            <input
              id={id('fotos')}
              name={FELD.fotos}
              type="file"
              multiple
              accept={LIMITS.foto.typen.join(',')}
              onChange={(e) => {
                setFotos([...(e.currentTarget.files ?? [])]);
                setFehler(({ fotos: _f, ...rest }) => rest);
              }}
              aria-invalid={Boolean(fehler.fotos)}
              aria-describedby={beschrieben('fotos', fehler, true)}
            />
          </Feld>

          <div className="anfrage-falle" aria-hidden="true">
            <label htmlFor={id('website')}>Bitte leer lassen</label>
            <input id={id('website')} name={FELD.website} tabIndex={-1} autoComplete="off" value={angaben.website} onChange={(e) => setze('website', e.currentTarget.value)} />
          </div>

          <div className="anfrage-spamschutz" ref={altchaPlatz} data-altcha-platz="" />

          <Weitergabe id={WEITERGABE_ID} />

          <div className={`anfrage-feld anfrage-check${fehler.kenntnisnahme ? ' hat-fehler' : ''}`}>
            <input
              id={id('kenntnisnahme')}
              name={FELD.kenntnisnahme}
              type="checkbox"
              checked={angaben.kenntnisnahme}
              onChange={(e) => setze('kenntnisnahme', e.currentTarget.checked)}
              aria-invalid={Boolean(fehler.kenntnisnahme)}
              aria-describedby={[WEITERGABE_ID, beschrieben('kenntnisnahme', fehler)].filter(Boolean).join(' ')}
            />
            <label htmlFor={id('kenntnisnahme')}>
              Ich habe die{' '}
              <a className="planer-link" href="/datenschutz/" target="_blank" rel="noopener">
                Datenschutzerklärung (öffnet in neuem Tab)
              </a>{' '}
              zur Kenntnis genommen. <span className="anfrage-pflicht">(Pflichtfeld)</span>
            </label>
            {fehler.kenntnisnahme && (
              <p className="anfrage-fehler" id={`${id('kenntnisnahme')}-fehler`}>
                {fehler.kenntnisnahme}
              </p>
            )}
          </div>

          <div className="anfrage-aktionen">
            <button type="submit" className="planer-knopf planer-knopf-primaer" data-anfrage-weiter="">
              Weiter zur Zusammenfassung
            </button>
          </div>
        </div>
      </form>

      {phase === 'erzeugen' && (
        <div className="anfrage-erzeugen" role="status" aria-live="polite">
          <p className="planer-status">
            <span className="planer-spinner" aria-hidden="true" /> {schritt ? SCHRITT_TEXT[schritt.s] : 'Dateien werden erstellt …'}
          </p>
          <p className="planer-klein">Alles geschieht in Ihrem Browser. Es wird noch nichts gesendet.</p>
        </div>
      )}

      {(phase === 'pruefen' || phase === 'senden') && dateien && (
        <div className="anfrage-pruefen" data-anfrage-uebersicht="">
          <h3>Ihre Angaben</h3>
          <dl className="anfrage-angaben">
            <dt>Name</dt>
            <dd>{angaben.name.trim()}</dd>
            <dt>E-Mail</dt>
            <dd>{angaben.email.trim()}</dd>
            {angaben.telefon.trim() && (
              <>
                <dt>Telefon</dt>
                <dd>{angaben.telefon.trim()}</dd>
              </>
            )}
            <dt>Objekt</dt>
            <dd>
              {angaben.objektart ? OBJEKTART_NAME[angaben.objektart] : ''}, {angaben.ort.trim()}
            </dd>
            {angaben.zeitraum.trim() && (
              <>
                <dt>Zeitraum</dt>
                <dd>{angaben.zeitraum.trim()}</dd>
              </>
            )}
            <dt>Nachricht</dt>
            <dd>{angaben.nachricht.trim() ? `${angaben.nachricht.trim().length} Zeichen` : 'keine'}</dd>
          </dl>
          <h3>Dateien</h3>
          <ul className="anfrage-dateien" data-anfrage-dateien="">
            {liste.map((z, i) => (
              <li key={`${z.datei}-${i}`} className={fehler[z.feld] ? 'hat-fehler' : undefined}>
                <span className="anfrage-datei-titel">{z.titel}</span>
                <span className="anfrage-datei-name">{z.datei}</span>
                <span className="anfrage-datei-groesse" data-bytes={z.bytes}>
                  {groesse(z.bytes)}
                </span>
              </li>
            ))}
          </ul>
          <p className="anfrage-summe" data-anfrage-summe="">
            Zusammen {groesse(gesamtBytes(dateien))} (höchstens {mb(LIMITS.maxDateienGesamtBytes)}).
          </p>
          <div className="anfrage-vorschauen">
            {dateien.renders.map((r, i) => (
              <Vorschau key={i} datei={r} titel={RENDER_ANSICHTEN[i]?.label ?? 'Ansicht'} />
            ))}
          </div>
          <p className="planer-klein" data-anfrage-pdf-hinweis="">
            Nicht übertragen wird die PDF-Zusammenfassung: RAUMSTROM erstellt sie aus der Projektdatei und Ihrer Nachricht selbst und schickt sie Ihnen mit der Eingangsbestätigung (dort ohne Ihre Nachricht). Eine Fassung für Ihre Unterlagen können Sie hier speichern.
          </p>
          <div className="planer-knopfreihe">
            <button type="button" className="planer-knopf" onClick={() => speichereDatei(dateien.zusammenfassung, 'raumplan-zusammenfassung.pdf', 'application/pdf')} data-anfrage-pdf="">
              PDF-Zusammenfassung lokal speichern
            </button>
          </div>
          <p className="planer-klein">Sie erhalten eine Eingangsbestätigung an Ihre E-Mail-Adresse. RAUMSTROM speichert die Dateien nicht auf dem Webserver, sondern erhält sie per E-Mail.</p>
          <Weitergabe id={`${WEITERGABE_ID}-senden`} />
          {phase === 'senden' ? (
            <div className="anfrage-upload" role="status" aria-live="polite" data-anfrage-upload="">
              <label htmlFor="anfrage-fortschritt">{spamPruefung ? 'Spam-Schutz wird geprüft …' : upload < 1 ? 'Wird gesendet …' : 'Wird verarbeitet …'}</label>
              <progress id="anfrage-fortschritt" max={100} value={Math.round(upload * 100)} />
            </div>
          ) : (
            <div className="anfrage-aktionen">
              <button
                type="button"
                className="planer-knopf"
                onClick={() => {
                  setMeldung(null);
                  setPhase('angaben');
                }}
              >
                Zurück zu den Angaben
              </button>
              <button type="button" className="planer-knopf planer-knopf-primaer" onClick={() => void absenden()} data-anfrage-absenden="">
                Absenden
              </button>
            </div>
          )}
        </div>
      )}

      {phase === 'fertig' && (
        <div className="anfrage-fertig" role="status" data-anfrage-fertig="">
          <p>
            <strong>Vielen Dank.</strong> Ihre Planung ist bei uns eingegangen. Sie erhalten in Kürze eine Eingangsbestätigung per E-Mail. Wir melden uns bei Ihnen.
          </p>
          <p className="planer-klein">Ihr Entwurf bleibt geöffnet. Speichern Sie ihn bei Bedarf auf diesem Gerät oder als Datei.</p>
          <button type="button" className="planer-knopf planer-knopf-primaer" onClick={schliessen}>
            Schließen
          </button>
        </div>
      )}
    </dialog>
  );
}
