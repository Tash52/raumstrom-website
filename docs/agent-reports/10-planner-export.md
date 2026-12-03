# Phase 10 · planner-export · Weitergabe-Hinweis im Planer-Versand, ALTCHA-Muster

Stand: 03.12.2026. Worktree-Branch `worktree-agent-a364039daeab4ff91`, Stand von `claude/happy-ritchie-3thrao` zweimal eingemergt (zuletzt mit `weitergabe-hinweis.ts` von page-builder).

## 1. Weitergabe-Hinweis (legal-compliance, `10-legal-compliance.md` Abschnitt „Formular-Hinweis")

- `src/islands/planner/absenden/Absenden.tsx`:
  - **Formularschritt:** eigener Absatz `#planer-anfrage-weitergabe` direkt vor dem Pflicht-Häkchen (zwischen ALTCHA und Häkchen), nicht im Label.
  - **Zusammenfassungsschritt:** derselbe Absatz noch einmal (`#planer-anfrage-weitergabe-senden`), direkt vor „Zurück zu den Angaben“/„Absenden“.
  - **Text** aus `src/components/forms/weitergabe-hinweis.ts`: `WEITERGABE_HINWEIS_PLANER`, Leerzeichen, Link `WEITERGABE_LINK` mit Linktext `WEITERGABE_HINWEIS_PLANER_LINKTEXT` (`target="_blank" rel="noopener"`), Punkt. Kein lokaler Text, kein TODO.
  - **Häkchen:** `aria-describedby="planer-anfrage-weitergabe"`, bei Fehler zusätzlich die Fehler-ID.
  - **Label:** „Ich habe die Datenschutzerklärung (öffnet in neuem Tab) zur Kenntnis genommen. (Pflichtfeld)“. Der Zusatz „RAUMSTROM verarbeitet … (Art. 6 Abs. 1 lit. b DSGVO)“ ist gestrichen. Bedeutung bleibt Kenntnisnahme; Feldwert `kenntnisnahme=ja` und Vertrag unverändert.
- `absenden.css`: Absatz mit Zeilenbreite `--measure`. Der Link im Satz läuft als Textlink mit (`display: inline`). Sonst stand er wegen `.planer-link` (auf Touch volle Breite, `inline-flex`) in einer eigenen Zeile, der Punkt allein darunter. Das fiel auf den Screenshots (412 px) auf. Ausnahme „inline“ nach WCAG 2.5.8.
- Anker `id="weitergabe-an-meister-partnerbetriebe"` im Staging-Build von `/datenschutz/` vorhanden.

## 2. ALTCHA-Muster

**Befund (belegt):** Der Fehler aus der KI-Oberfläche trat auch in `Absenden.tsx` auf.
- **Ablauf:** Das Widget startet den Nachweis selbst beim Fokus im Formular (`auto: 'onfocus'`, `altcha-widget.ts`). `absenden()` rief `verify()` auf, sobald der Zustand nicht `verified` war, also auch während `verifying`.
- **Folge in altcha 3.6.0** (`node_modules/altcha/dist/external/altcha.js`): `verify()` ruft `reset$1(VERIFYING)` auf und bricht damit den laufenden Controller ab. Der abgebrochene Lauf wirft „Failed to find solution.“, setzt `error` und löscht im `finally` den Controller des neuen Laufs.
- **Wann das passiert:**
  - schnelles Absenden auf langsamen Geräten;
  - nach einer Fehlerantwort: `reset()`, zurück zu den Angaben, ein Feld fokussieren, sofort weiter und absenden.
- **Nachweis:** Ein Build mit der alten Logik fällt im neuen E2E durch (zweite Challenge-Anfrage, `Received: 2`).

**Behebung:**
- **Neu: `src/islands/planner/absenden/altcha-nachweis.ts`** (reines TS, nur Typ-Import, lädt das Widget nicht):
  - `warteAufAltcha(w, ms)` wartet auf `statechange` weg von `verifying`, höchstens 30 s, und entfernt den Listener.
  - `altchaNachweis(w, feld, ms)`:
    - nimmt den Feldwert, wenn der Zustand `verified` ist;
    - ruft `verify()` nur bei untätigem Widget auf (`unverified`, `expired`, `error`);
    - läuft die Prüfung nach der Wartezeit noch, bleibt sie unangetastet und das Ergebnis ist `''` (Meldung „Der Spam-Schutz wird noch geprüft. Bitte versuchen Sie es in einem Moment erneut.“).
  - Unterschied zu `altchaNachweis` in `GrundrissKi.tsx`: Die KI-Fassung ruft nach Ablauf der Frist trotzdem `verify()` auf und bricht damit auf sehr langsamen Geräten den eigenen Lauf ab.
- **`Absenden.tsx`:**
  - **Nur ein Versand zur Zeit:** Ref `sendetGerade` schützt vor Doppelklick und Doppelauslösung.
  - **Statuszeile:** Während des Wartens zeigt sie „Spam-Schutz wird geprüft …“ (`data-anfrage-upload`).
  - **Zurücksetzen:** Nach jedem erfolglosen Versuch, der den Payload verbraucht hat, wird das Widget zurückgesetzt. Bisher geschah das nicht bei Verbindungsfehlern; dann ging derselbe, eventuell schon verbrauchte Payload erneut raus (der Server nimmt jede Nonce nur einmal an).
- **`kontakt-formular.ts` (backend-api, nicht geändert): offen.**
  - **`altchaPayload()`** ruft beim Absenden `verify()` auf, sobald der Zustand nicht `verified` ist, auch während eines laufenden Nachweises. Das ist derselbe Fehler.
  - **Ablauf:** Der Nachweis startet beim ersten Fokus (`ladeAltcha(true)`). Wer nach Autofill innerhalb von 1–2 s absendet, trifft genau diesen Fall.
  - **Zweiter Weg:** Zwischen dem Einhängen des Widgets und `whenDefined().then(verify)` kann ein `focusin` den Auto-Start auslösen; dann laufen zwei Nachweise.
  - **Vorschlag:** `altchaNachweis` verwenden, also abwarten statt neu starten. Der Helfer könnte dafür nach `src/components/forms/altcha-nachweis.ts` umziehen (reines TS), dann nutzen ihn Kontakt, Planer und KI gemeinsam.

## Tests

- **Neu: `tests/unit/export/altcha-nachweis.test.ts`** (10 Tests):
  - Fake-Widget mit dem Verhalten von altcha 3.6: `verify()` während `verifying` bricht ab und setzt `error`.
  - Geprüft wird:
    - kein `verify()` während einer laufenden Prüfung;
    - Ende mit `error` führt zu genau einem `verify()` danach;
    - nach Ablauf der Frist `''`, ohne Abbruch, und der spätere Abschluss wird übernommen;
    - der Listener wird jeweils entfernt.
  - Quelltextprüfung von `Absenden.tsx`:
    - kein direktes `.verify(`;
    - Hinweis vor dem Häkchen und vor „Absenden“;
    - `aria-describedby`;
    - Label ohne Rechtsgrundlage und ohne Verarbeitungszusatz.
- **Neu in `tests/e2e/planer-export.spec.ts`:**
  - **„Weitergabe-Hinweis … (P10)“:**
    - genauer Text, Link (`href`, `target`, `rel`);
    - Absatz unmittelbar vor dem Häkchen und nicht in einem Label;
    - `aria-describedby` und barrierefreie Beschreibung, auch mit Fehler-ID;
    - Label-Text;
    - axe (WCAG 2.2 AA) auf dem Dialog ohne Befund.
  - **„Absenden während der laufenden ALTCHA-Prüfung … (P10)“:**
    - Die erste `/api/altcha`-Challenge (Auto-Start beim Fokus) wird bis nach dem Klick auf „Absenden“ festgehalten.
    - Danach gilt:
      - genau eine Challenge;
      - das Widget bleibt `verifying`, nicht `error`;
      - die Statuszeile lautet „Spam-Schutz wird geprüft“;
      - nach Freigabe wird mit Payload gesendet (`fertig`);
      - der zweite Hinweis steht vor „Absenden“.
    - Gegen einen Build mit alter Logik rot, mit Fix grün.

## Ergebnisse

- `npm run check`: 0 Fehler, 0 Warnungen.
- `npm test`: 61 Dateien, 785 Tests grün; Hook-Test 7/7.
- `npm run scan:wording`: keine Treffer.
- `npm run build:staging`: grün.
- **E2E:**
  - **Umgebung:** Kopie von `dist` in `scratchpad/e2e-planner-export-10/`, `E2E_PORT=4710`, `E2E_MAILPIT=emulator`, SMTP 1725, API 8725.
  - **Gegen den finalen Build** (planer-export, planer-api, planer-ki, raumplaner): 60/60 grün.
  - **Mit dem vorletzten Build** (gleicher Code, CSS vor der Link-Korrektur) zusätzlich:
    - raumplaner und seiten (mit axe): 118/118;
    - die P10-Tests mit `--repeat-each=3`: 12/12.
- **Im Browser angesehen** (Playwright-Screenshots 1280 px und Pixel 7, nicht eingecheckt): Hinweis in beiden Schritten sichtbar, Link fließt im Satz, Punkt bleibt am Link.

## Offen

- **backend-api:** ALTCHA-Muster in `kontakt-formular.ts` (siehe oben). Optional den Helfer nach `src/components/forms/` übernehmen.
- **planner-geometry:** Optional `altchaNachweis` aus `absenden/altcha-nachweis.ts` übernehmen (kein `verify()` nach Ablauf der Frist).
- **a11y (unverändert, Bestand):** Der Datenschutz-Link im Häkchen-Label steht auf Touch weiter als volle Zeile, als 44-px-Ziel (Phase-4-Entscheidung B2), deshalb dreizeilig. Das ist so beabsichtigt und nicht geändert.
- **architect (CLAUDE.md, Planer-Export):** `absenden/altcha-nachweis.ts` (`altchaNachweis`, `warteAufAltcha`) und den Weitergabe-Hinweis aus `weitergabe-hinweis.ts` ergänzen.

## Risiken

- Die Wartezeit von 30 s ist ein Startwert. Auf sehr langsamen Geräten meldet der Dialog dann „wird noch geprüft“. Der laufende Nachweis bleibt erhalten, der nächste Klick übernimmt ihn.
