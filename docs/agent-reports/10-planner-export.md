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

## Nachtrag: gemeinsamer ALTCHA-Helfer (Phase 10b)

Stand: 03.12.2026. Worktree-Branch `worktree-agent-ab41f4b6dc594171e`, vorher `claude/happy-ritchie-3thrao` eingemergt. Anlass: Entscheidung des Orchestrators nach `10-backend-api.md`, Abschnitt „Nachtrag ALTCHA“. Es gibt nur noch einen Helfer: `src/components/forms/altcha-nachweis.ts` (backend-api). Den Helfer selbst habe ich nicht geändert, `GrundrissKi.tsx` und die übrigen KI-Dateien nicht angefasst.

**Geändert:**
- `src/islands/planner/absenden/Absenden.tsx`:
  - importiert `altchaNachweis` und `nachweisLaeuft` aus `components/forms/altcha-nachweis.ts`;
  - die Meldung „Der Spam-Schutz wird noch geprüft …“ hängt an `nachweisLaeuft(w)` statt an `w.getState()`. Das ist auch sicher, solange das Element noch nicht bedienbar ist;
  - bleibt unverändert: Doppelversand-Sperre `sendetGerade` (vor dem ersten `await` gesetzt, im `finally` gelöst) und `w.reset()` nach jedem erfolglosen Versuch, der den Nachweis verbraucht hat, auch bei Verbindungsfehlern.
- **Gelöscht:** `src/islands/planner/absenden/altcha-nachweis.ts` und `tests/unit/export/altcha-nachweis.test.ts`.
- **Verhalten, das neu hinzukommt** (aus dem gemeinsamen Helfer):
  - Er wartet auf `load`, falls das Widget direkt nach `bindeAltchaEin` noch keine Methoden hat. Vorher wäre das als „Verbindung fehlgeschlagen“ geendet.
  - Gleichzeitige Aufrufe teilen sich einen Lauf.
  - Ein synchron werfendes `verify()` ergibt `''`.

**Tests:**
- **Neu: `tests/unit/export/absenden.test.ts`** (7 Tests). Hierher sind nur die Absenden-spezifischen Fälle umgezogen. Die allgemeinen Helferfälle deckt `tests/unit/backend-api-altcha-nachweis.test.ts` ab.
  - Quelltextprüfungen:
    - Import aus dem gemeinsamen Helfer, keine eigene Datei mehr, kein direktes `.verify(`;
    - Sperre vor dem ersten `await` gesetzt und im `finally` gelöst;
    - `verbraucht` erst nach dem Payload-Check und vor dem CSRF-Abruf gesetzt, Reset im `finally` nur bei `verbraucht && !erfolg`;
    - Meldung über `nachweisLaeuft`.
  - Verhaltensfall mit dem gemeinsamen Helfer, der dort fehlte: Der Nachweis aus Schritt 1 läuft ab, während jemand länger als `ALTCHA_GUELTIG_S` (10 min) in „Was wird übertragen?“ steht. Zustand `expired`, das Feld enthält noch den alten Wert. Erwartet: genau ein neues `verify()` und nie der alte Wert.
  - Weitergabe-Hinweis und Häkchen-Label: unverändert übernommen.
- **Neu in `tests/e2e/planer-export.spec.ts`:** „Erneutes Absenden nach Fehlerantwort … (P10)“.
  - Ablauf: erster POST 503 (im Browser beantwortet), per Doppelklick ausgelöst.
  - Geprüft wird:
    - der Doppelklick ergibt genau einen POST;
    - das Widget steht danach auf `unverified`;
    - der zweite Versuch holt genau eine neue Challenge (insgesamt 2) und sendet einen anderen Payload;
    - keine ALTCHA-Konsolenmeldung, kein `.altcha-error`, Endzustand `verified`.
  - Gegenprobe mit einem Build ohne `w.reset()`: rot (`Expected: "unverified"`, `Received: "verified"`).
- **Weiter grün:** Der bestehende Test „Absenden während der laufenden ALTCHA-Prüfung …“ prüft genau einen Challenge-Abruf.

**Ergebnisse:**
- `npm run check`: 0 Fehler, 0 Warnungen. Die 2 Hinweise stehen in fremden Dateien.
- `npm test`: Vitest 62 Dateien, 793/793 grün; Hook-Test 7/7.
- `npm run build:staging`: grün.
- **E2E:**
  - **Umgebung:** Kopie von `dist` in `scratchpad/e2e-planner-export-10b/`, `E2E_PORT=47421`, `E2E_MAILPIT=emulator`, SMTP 47422, API 47423.
  - `planer-export.spec.ts` und `planer-api.spec.ts`: 32/32 grün (chromium und mobile).
  - Die beiden ALTCHA-Tests mit `--repeat-each=3`: 12/12 grün.

**Offen:**
- **backend-api:**
  - Der Kopfkommentar in `src/components/forms/altcha-nachweis.ts` (Zeile 11) verweist noch auf die gelöschte Datei `src/islands/planner/absenden/altcha-nachweis.ts`.
  - Optional: in `backend-api-altcha-nachweis.test.ts` prüfen, dass der Listener nach dem Warten und nach Ablauf der Frist entfernt wird. Der Code tut das, ein Test fehlt.
- **architect (CLAUDE.md):** In den Zeilen Kontakt-API und Planer-Export `src/components/forms/altcha-nachweis.ts` (`altchaNachweis`, `nachweisLaeuft`, `nachweisVorhanden`) als einzigen ALTCHA-Helfer für Kontakt, Planer und KI nennen.
- **Frühere Punkte unter „Offen“ oben:** Der Punkt „backend-api“ ist erledigt. Der Punkt „planner-geometry“ gilt jetzt für den gemeinsamen Helfer (KI-Oberfläche, wird parallel umgestellt).
- **Fehlende Funktion im gemeinsamen Helfer:** keine.

## Nachbesserung nach Abnahme

**Auftrag:** Nebenbefund aus `10-design-system.md`: `/planer/ansehen/` läuft bei 320–384 px horizontal über (WCAG 1.4.10 Reflow). Zusätzlich `/raumplaner/` bei 320 px prüfen.

**Ursache (belegt, Messung mit festem Viewport ohne Geräteprofil):**
- Alle Grids des Viewers (`.viewer-container`, `.viewer`, `.viewer-ablage`, `.viewer-arbeit`, `.viewer-info dl`) hatten keine Spaltenvorgabe. Die implizite `auto`-Spalte wächst auf den breitesten Min-Content-Beitrag.
- Der breiteste Beitrag war das native Datei-Eingabefeld `#viewer-datei` mit 312 px. Mit Innenabstand und Rahmen der Ablage ergab das 364 px. Bühne, Canvas (`renderer.setSize` folgt `clientWidth`), Info-Spalte, `h1` und `.viewer-lead` wurden genauso breit.
- Messwerte vorher: `scrollWidth` 384 bei 320 px, 385 bei 360 px, 387 bei 375 und 384 px. Ab 400 px passt die Spalte in den Seitenrand, deshalb kein Überlauf mehr.
- Das Pixel-7-Profil zeigt den Fehler nicht, weil `innerWidth` dort mitwächst.

**Änderung (`src/islands/viewer/ansehen.css`):**
- Jedes Grid bekommt `grid-template-columns: minmax(0, 1fr)`. Die Desktop-Regel ab 60em (`minmax(0, 1fr) 20rem`) bleibt.
- Das Datei-Eingabefeld bekommt `max-width: 100%`.
- `.viewer-status` bekommt `overflow-wrap: anywhere`, weil der Status den Dateinamen wiederholt.
- Markup, Skript und Seite sind unverändert.

**Messung nachher** (Skript mit Playwright, Chromium 1243, `node server/server.mjs` aus `build:staging`, also mit CSP):
- Viewer bei 320, 340, 360, 375, 384, 400 und 414 px, jeweils leer, mit Projekt-JSON aus dem Planer-Export und mit echtem GLB aus dem Absende-Ablauf: `scrollWidth` = `clientWidth` = `screen.width`. Kein Element ragt über den rechten Rand.
- Desktop: 959 px einspaltig; 960 und 1280 px zweispaltig, Info-Spalte 320 px. Kein Überlauf.
- `/raumplaner/` bei 320 und 375 px (Startbildschirm, Vorlage mit und ohne Tour, Ansicht, Absende-Dialog): kein Überlauf, schon vor der Änderung nicht. Kein Befund in meinen Dateien.
  - Die Modusleiste `.gestalt-modi` ragt rechts hinaus. Sie ist aber ein gewollter eigener Scroll-Container (`overflow-x: auto`) und wirkt sich auf `scrollWidth` nicht aus.
  - `div.cursor-ring` (motion-3d) steht nach dem Klick neben dem Viewport, ebenfalls ohne Einfluss auf `scrollWidth`.
  - Beides liegt nicht in meinen Dateien und braucht keine Änderung.

**Regressionstest (`tests/e2e/planer-export.spec.ts`):** „Viewer ohne horizontalen Überlauf bei 320–414 px, leer und mit geladener Datei (WCAG 1.4.10, P10)“.
- Eigener Kontext je Breite: 320×640, 375×667 und 414×736, mit `isMobile: false`, `hasTouch: false` und `deviceScaleFactor: 1`. Ohne diese Angaben übernimmt `browser.newContext()` das Geräteprofil des Projekts. Der Test läuft nur im Projekt `chromium`.
- Dateien aus den Fixtures (`minimalesProjekt`, `minimalesGlb` aus `tests/fixtures/backend-api/planer-dateien.ts`). Projektname und Dateiname sind lange Wörter ohne Trennstelle.
- Geprüft wird jeweils leer, nach dem JSON und nach dem GLB:
  - `scrollWidth` ≤ `clientWidth`;
  - `scrollWidth` ≤ `screen.width`;
  - der rechte Rand des Canvas liegt innerhalb von `clientWidth`;
  - keine Fremd-Requests, keine CSP-Meldungen, keine Skriptfehler.
- Gegenprobe mit dem alten CSS-Stand: rot („leer bei 320 px: scrollWidth ≤ clientWidth“, Expected ≤ 320, Received 384). Mit der Änderung grün.

**Ergebnisse:**
- `npm run build:staging`: grün.
- `npm run check`: 0 Fehler, 0 Warnungen, 2 Hinweise (in fremden Dateien).
- E2E mit `E2E_MAILPIT=emulator`, `planer-export.spec.ts` und `seo.spec.ts` (dort auch der noindex-Test des Viewers), chromium und mobile: 47 grün, 1 übersprungen (der neue Test im Projekt mobile, gewollt).

**Offen:** nichts.
