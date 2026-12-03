// Progressive enhancement of the contact form: accessible validation messages and fetch submit.
// Without this script the form still works with native validation and a plain POST.
import { FELD, type KontaktAntwort } from './kontakt-schnittstelle.ts';
import type { AltchaElement } from './altcha-widget.ts';
import { altchaNachweis, nachweisLaeuft, nachweisVorhanden } from './altcha-nachweis.ts';
import { erstesFehlerfeld, fehlerName } from './formular-hilfen.ts';
import { verkleinereBilder, STANDARD_KANTE } from './bild-verkleinern.ts';
import { sendeMitFortschritt } from './hochladen.ts';

const form = document.getElementById('kontakt-formular') as HTMLFormElement | null;

if (form) {
  const summary = document.getElementById('kontakt-fehler') as HTMLElement;
  const summaryTitel = document.getElementById('kontakt-fehler-titel') as HTMLElement;
  const summaryListe = document.getElementById('kontakt-fehler-liste') as HTMLElement;
  const status = document.getElementById('kontakt-status') as HTMLElement;
  const erfolg = document.getElementById('kontakt-erfolg') as HTMLElement;
  const senden = document.getElementById('kontakt-senden') as HTMLButtonElement;
  const fortschritt = document.getElementById('kontakt-fortschritt') as HTMLProgressElement | null;

  const maxDateien = Number(form.dataset.maxDateien);
  const maxDateiBytes = Number(form.dataset.maxDateiBytes);
  const maxGesamtBytes = Number(form.dataset.maxGesamtBytes);
  const typen = (form.dataset.dateiTypen ?? '').split(',');
  const nachrichtMin = Number(form.dataset.nachrichtMin);
  const mb = (b: number) => `${Math.round(b / 1024 / 1024)} MB`;

  // ?anliegen=<leistung> (links from the Leistungen pages) preselects the topic
  const vorwahl = new URLSearchParams(location.search).get('anliegen');
  const auswahl = form.elements.namedItem(FELD.anliegen) as HTMLSelectElement | null;
  if (vorwahl && auswahl && [...auswahl.options].some((o) => o.value === vorwahl)) auswahl.value = vorwahl;

  form.noValidate = true; // our messages replace the browser bubbles

  // ALTCHA spam protection (backend-api): loaded only when someone starts filling in the form (first focus
  // or touch inside it) or at the latest on submit, into [data-altcha-platz]; writes the field "altcha".
  // The proof of work starts right after loading, so it is usually done before sending. After a reset the
  // widget restarts it by itself once the focus is back in the form (auto: 'onfocus').
  // Never a second verify() while a proof is running (Phase 10): it would abort the running one and leave
  // the widget in its error state (altcha-nachweis.ts); submit waits for the running proof instead.
  let altcha: AltchaElement | null = null;
  const altchaPlatz = form.querySelector<HTMLElement>('[data-altcha-platz]');
  let altchaLaden: Promise<AltchaElement | null> | null = null;
  const altchaWert = () => feld(FELD.altcha)?.value ?? '';
  function ladeAltcha(starten: boolean): Promise<AltchaElement | null> {
    altchaLaden ??= altchaPlatz
      ? import('./altcha-widget.ts')
          .then((m) => {
            altcha = m.bindeAltchaEin(altchaPlatz, FELD.altcha);
            // The focus that loaded the widget came before its own focus listener: start here, as a shared
            // run (a submit right after joins it instead of starting another one).
            if (starten) void altchaNachweis(altcha, altchaWert);
            return altcha;
          })
          .catch(() => null)
      : Promise.resolve(null);
    return altchaLaden;
  }
  const beimStart = () => void ladeAltcha(true);
  form.addEventListener('focusin', beimStart, { once: true });
  form.addEventListener('pointerdown', beimStart, { once: true });

  /** Payload for the request, '' if there is none; a running proof is awaited, not restarted. */
  async function altchaPayload(): Promise<{ payload: string; laeuft: boolean }> {
    const w = await ladeAltcha(false);
    if (!w) return { payload: '', laeuft: false };
    if (nachweisVorhanden(w, altchaWert)) return { payload: altchaWert(), laeuft: false };
    status.textContent = 'Der Spam-Schutz wird geprüft.';
    const payload = await altchaNachweis(w, altchaWert);
    return { payload, laeuft: !payload && nachweisLaeuft(w) };
  }

  const feld = (name: string) => form.elements.namedItem(name) as HTMLInputElement | null;
  const fehlerEl = (name: string) => document.getElementById(`feld-${name}-fehler`);

  function labelText(el: HTMLElement): string {
    const name = el.getAttribute('name') ?? '';
    const l = el.id ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`) : null;
    return fehlerName(name, l, el.dataset.fehlername);
  }

  function setFehler(name: string, text: string) {
    const el = feld(name);
    const p = fehlerEl(name);
    if (!el || !p) return;
    p.textContent = text;
    el.setAttribute('aria-invalid', 'true');
    const ids = new Set((el.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean));
    ids.add(p.id);
    el.setAttribute('aria-describedby', [...ids].join(' '));
  }

  function loescheFehler(name: string) {
    const el = feld(name);
    const p = fehlerEl(name);
    if (!el || !p) return;
    p.textContent = '';
    el.removeAttribute('aria-invalid');
    const ids = (el.getAttribute('aria-describedby') ?? '').split(' ').filter((i) => i && i !== p.id);
    if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
    else el.removeAttribute('aria-describedby');
  }

  function alleLoeschen() {
    for (const name of Object.values(FELD)) loescheFehler(name);
    summary.hidden = true;
    summaryListe.replaceChildren();
    summaryTitel.textContent = '';
  }

  function zeigeZusammenfassung(titel: string, fehler: Record<string, string>) {
    summaryTitel.textContent = titel;
    summaryListe.replaceChildren();
    for (const [name, text] of Object.entries(fehler)) {
      const el = feld(name);
      const li = document.createElement('li');
      if (el?.id) {
        const a = document.createElement('a');
        a.href = `#${el.id}`;
        a.textContent = `${labelText(el)}: ${text}`;
        a.addEventListener('click', (e) => {
          e.preventDefault();
          el.focus();
        });
        li.append(a);
      } else {
        li.textContent = text;
      }
      summaryListe.append(li);
    }
    summary.hidden = false;
    // Focus goes to the first field with an error (document order); the summary (role=alert) is
    // announced anyway and its links lead to every field. Without field errors: focus the summary.
    const reihenfolge = [...form!.elements].map((e) => e.getAttribute('name') ?? '').filter(Boolean);
    const erstes = erstesFehlerfeld(reihenfolge, fehler);
    const ziel = erstes ? feld(erstes) : null;
    if (ziel && !ziel.disabled) ziel.focus();
    else summary.focus();
  }

  function pruefe(): Record<string, string> {
    const f: Record<string, string> = {};
    const name = feld(FELD.name)!.value.trim();
    if (name.length < 2) f[FELD.name] = 'Bitte geben Sie Ihren Namen ein.';
    const email = feld(FELD.email)!.value.trim();
    if (!email) f[FELD.email] = 'Bitte geben Sie Ihre E-Mail-Adresse ein.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) f[FELD.email] = 'Bitte prüfen Sie das Format, zum Beispiel name@beispiel.de.';
    const nachricht = feld(FELD.nachricht)!.value.trim();
    if (!nachricht) f[FELD.nachricht] = 'Bitte beschreiben Sie kurz Ihr Vorhaben.';
    else if (nachricht.length < nachrichtMin) f[FELD.nachricht] = `Bitte schreiben Sie mindestens ${nachrichtMin} Zeichen.`;
    const dateien = [...(feld(FELD.fotos)!.files ?? [])];
    // Sizes are checked after the photos were downscaled in the browser (groessenFehler).
    if (dateien.length > maxDateien) f[FELD.fotos] = `Bitte wählen Sie höchstens ${maxDateien} Fotos aus.`;
    else if (dateien.some((d) => d.type && !typen.includes(d.type))) f[FELD.fotos] = 'Bitte wählen Sie nur Bilder im Format JPG, PNG, WebP oder HEIC aus.';
    if (!feld(FELD.einwilligung)!.checked) f[FELD.einwilligung] = 'Bitte stimmen Sie der Verarbeitung Ihrer Angaben zu, damit wir Ihre Anfrage bearbeiten können.';
    return f;
  }

  function groessenFehler(dateien: File[]): string | null {
    if (dateien.some((d) => d.size > maxDateiBytes)) return `Ein Foto ist größer als ${mb(maxDateiBytes)}. Bitte wählen Sie kleinere Dateien.`;
    if (dateien.reduce((s, d) => s + d.size, 0) > maxGesamtBytes) return `Alle Fotos zusammen dürfen höchstens ${mb(maxGesamtBytes)} groß sein.`;
    return null;
  }

  function zeigeFortschritt(anteil: number | null) {
    if (!fortschritt) return;
    fortschritt.hidden = false;
    if (anteil === null) fortschritt.removeAttribute('value');
    else fortschritt.value = Math.round(anteil * 100);
  }

  for (const name of Object.values(FELD)) {
    const el = feld(name);
    el?.addEventListener(el.type === 'checkbox' || el.type === 'file' || el.tagName === 'SELECT' ? 'change' : 'input', () => loescheFehler(name));
  }

  async function holeCsrf() {
    const url = form!.dataset.csrfUrl;
    if (!url) return;
    try {
      const res = await fetch(url, { credentials: 'same-origin', headers: { accept: 'application/json' } });
      const json = (await res.json()) as { token?: string };
      if (res.ok && json.token) feld(FELD.csrf)!.value = json.token;
    } catch {
      /* the server answers the POST with a clear message */
    }
  }

  // Lock against a second submit while one is running (the button is disabled as well, but Enter in a
  // field or requestSubmit() would not care about a disabled button in every browser).
  let sendet = false;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (sendet) return;
    alleLoeschen();
    const fehler = pruefe();
    if (Object.keys(fehler).length) {
      for (const [n, t] of Object.entries(fehler)) setFehler(n, t);
      const n = Object.keys(fehler).length;
      zeigeZusammenfassung(n === 1 ? 'Bitte prüfen Sie eine Angabe' : `Bitte prüfen Sie ${n} Angaben`, fehler);
      return;
    }
    sendet = true;
    senden.setAttribute('aria-disabled', 'true');
    senden.disabled = true;
    status.textContent = 'Ihre Anfrage wird gesendet.';
    // Set once the request is on its way: from then on the server may have used up the proof.
    let abgeschickt = false;
    try {
      const nachweis = await altchaPayload();
      if (!nachweis.payload) {
        zeigeZusammenfassung(
          nachweis.laeuft
            ? 'Der Spam-Schutz ist noch nicht fertig. Bitte senden Sie die Anfrage in einigen Sekunden erneut.'
            : 'Der Spam-Schutz konnte nicht geprüft werden. Bitte laden Sie die Seite neu oder schreiben Sie uns direkt per E-Mail.',
          {},
        );
        return;
      }
      const daten = new FormData(form);
      const original = daten.getAll(FELD.fotos).filter((d): d is File => d instanceof File && d.size > 0);
      daten.delete(FELD.fotos);
      if (original.length) status.textContent = 'Die Fotos werden für den Versand verkleinert.';
      const fotos = await verkleinereBilder(original, { maxKante: STANDARD_KANTE });
      const zuGross = groessenFehler(fotos);
      if (zuGross) {
        setFehler(FELD.fotos, zuGross);
        zeigeZusammenfassung('Bitte prüfen Sie eine Angabe', { [FELD.fotos]: zuGross });
        return;
      }
      for (const d of fotos) daten.append(FELD.fotos, d);
      status.textContent = 'Ihre Anfrage wird gesendet.';
      await holeCsrf();
      daten.set(FELD.csrf, feld(FELD.csrf)!.value);
      daten.set(FELD.altcha, nachweis.payload);
      const gross = fotos.length > 0;
      if (gross) zeigeFortschritt(0);
      abgeschickt = true;
      const ergebnis = await sendeMitFortschritt(form.action, daten, {
        onFortschritt: (f) => {
          if (!gross) return;
          zeigeFortschritt(f.anteil);
          if (f.anteil !== null) status.textContent = `Ihre Anfrage wird gesendet: ${Math.round(f.anteil * 100)} %.`;
        },
      });
      if (!ergebnis.ok) {
        altcha?.reset();
        const text =
          ergebnis.grund === 'zu-langsam'
            ? 'Die Verbindung ist für diese Fotos zu langsam. Bitte senden Sie weniger Fotos oder versuchen Sie es mit einer schnelleren Verbindung.'
            : ergebnis.grund === 'zeit'
              ? 'Die Übertragung hat zu lange gedauert. Bitte versuchen Sie es mit weniger Fotos erneut.'
              : 'Die Verbindung ist fehlgeschlagen. Bitte prüfen Sie Ihre Internetverbindung und versuchen Sie es erneut.';
        zeigeZusammenfassung(text, {});
        return;
      }
      const antwort = ergebnis.json as KontaktAntwort | null;
      const res = { ok: ergebnis.status >= 200 && ergebnis.status < 300 };
      if (res.ok && antwort?.ok) {
        form.hidden = true;
        status.textContent = '';
        erfolg.hidden = false;
        erfolg.focus();
        return;
      }
      // The proof of work is single-use; solve a fresh one for the next attempt.
      altcha?.reset();
      const fe: Record<string, string> = {};
      if (antwort && !antwort.ok && antwort.fehler) {
        for (const [n, t] of Object.entries(antwort.fehler)) if (t && feld(n)) fe[n] = t;
      }
      for (const [n, t] of Object.entries(fe)) setFehler(n, t);
      const allgemein = (antwort && !antwort.ok && antwort.nachricht) || 'Ihre Anfrage konnte nicht gesendet werden. Bitte versuchen Sie es später erneut oder schreiben Sie uns direkt per E-Mail.';
      zeigeZusammenfassung(Object.keys(fe).length ? 'Bitte prüfen Sie Ihre Angaben' : allgemein, fe);
    } catch {
      // The proof is single-use: once the request was on its way, solve a fresh one for the next attempt.
      if (abgeschickt) altcha?.reset();
      zeigeZusammenfassung('Die Verbindung ist fehlgeschlagen. Bitte prüfen Sie Ihre Internetverbindung und versuchen Sie es erneut.', {});
    } finally {
      sendet = false;
      if (fortschritt) fortschritt.hidden = true;
      senden.removeAttribute('aria-disabled');
      senden.disabled = false;
      status.textContent = '';
    }
  });
}
