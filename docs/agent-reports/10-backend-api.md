# Phase 10 · backend-api (Empfänger in Staging und Produktion)

Anlass: `docs/agent-reports/10-architect.md`, Abschnitt Offen/backend-api. `firma.kontakt.anfragen_empfaenger` ist jetzt `info@raumstrom.de`, kein Platzhalter mehr. `MAIL_TO_STAGING` griff bisher nur bei einem Platzhalter. Dadurch gingen Staging- und Testanfragen an die echte Adresse. Nicht committet (Hauptcheckout).

## Regel (eine Funktion für Kontakt und Planer)
`empfaenger(firma, k)` in `src/lib/security/kontakt-ablauf.ts`. `planer-ablauf.ts` importiert dieselbe Funktion, es gibt keine Doppellogik.

| Build | `MAIL_TO_STAGING` gesetzt | Empfänger |
|---|---|---|
| Staging (`build:staging`, `npm run dev`) | ja | `MAIL_TO_STAGING`, auch bei echter Adresse in firma.yaml |
| Staging | nein | `anfragen_empfaenger`; bei Platzhalter keiner (503) |
| Produktion (`npm run build`) | egal | nur `anfragen_empfaenger`; bei Platzhalter keiner (503), kein Rückfall |

- Neu: Bei einem Platzhalter nimmt die Produktion `MAIL_TO_STAGING` nicht mehr als Ersatz. Ein Produktions-Build mit Platzhalter bricht ohnehin am Launch-Check ab.
- Bewusst so: Ein Staging-Build ohne `MAIL_TO_STAGING` sendet an die echte Adresse. Das folgt dem Vorschlag des architect („gesetztes MAIL_TO_STAGING gewinnt“). Für Abnahmen auf einem Staging-Host also `MAIL_TO_STAGING` setzen.
- Grundriss-KI (`/api/floorplan/analyze`, `grundriss-ablauf.ts`): Die Route sendet keine Mails, deshalb keine Änderung.

## Wie der Server Staging erkennt
- Neu: `src/lib/security/build-modus.ts` mit `STAGING_BUILD = import.meta.env.DEV === true || import.meta.env.RAUMSTROM_STAGING === '1'`.
- Astro 7 setzt `import.meta.env.<NAME>` beim Build fest ein, auch im Server-Bundle (`node_modules/astro/dist/env/vite-plugin-import-meta-env.js`; Vites `loadEnv` mit Präfix `''`, Werte aus `process.env` haben Vorrang vor `.env`).
- `scripts/astro.mjs` setzt `RAUMSTROM_STAGING` immer auf `'1'` (mit `--staging`) oder `'0'`.
- Folge: Die Laufzeit-Umgebung von `npm start` oder vom Container kann den Modus nicht umschalten. Ohne die Variable gilt der Build als Produktion (fail-secure).
- Den bestehenden `STAGING` aus `src/components/sections/seiten.ts` (page-builder) habe ich nicht verwendet: Er liest `process.env`, und im Server-Bundle wäre das der Wert zur Laufzeit.
- `ApiKontext` hat das neue Pflichtfeld `staging`, gesetzt nur in `apiKontext()`.
- Steht `MAIL_TO_STAGING` in einer Produktions-`.env`, protokolliert der Server beim ersten API-Aufruf einmal `[api] konfiguration: MAIL_TO_STAGING im Produktions-Build ignoriert`, ohne die Adresse.
- Am Bundle geprüft:
  - Staging-Build `dist/server/chunks/api_*.mjs`: `staging: true`, die Log-Zeile ist als toter Code entfernt.
  - Produktions-Build (`node scripts/astro.mjs build --outDir .astro/p10-prod-check`, bewusst mit `RAUMSTROM_STAGING=1` in der Umgebung): `staging: false`, die Log-Zeile ist vorhanden, kein `/styleguide/`. Den Ordner habe ich danach gelöscht.

## Geänderte Dateien
- `src/lib/security/build-modus.ts` (neu), `api.ts`, `kontakt-ablauf.ts`, `planer-ablauf.ts`
- `.env.example`:
  - `MAIL_TO_STAGING` mit der neuen Bedeutung beschrieben.
  - Optional aus Phase 9 erledigt: Kommentar zu `HOST` für Docker (`compose.prod.yml` setzt ihn selbst, bei `docker run` zusätzlich `-e HOST=0.0.0.0`).
- Tests:
  - `backend-api.test.ts`: Matrix-Test für `empfaenger` mit Fixture-Firmen, unabhängig von firma.yaml. Ablauftest Staging/Produktion/Platzhalter (503 ohne Versand).
  - `planer-api.test.ts`: derselbe Ablauftest für den Planer.
  - In den übrigen `kontext()`-Helfern ist `staging` gesetzt: `backend-api-{fixes,nachpruefung,phase8,runde2,runde3}` auf `true`, `grundriss-ki` auf `false`.
  - `tests/e2e/mailpit/umgebung.ts`: nur der Kommentar zu `TEST_EMPFAENGER`.

## Geprüft
- `npm run check`: 0 Fehler, 0 Warnungen.
- `npm test`: Vitest 58 Dateien, 749/749 grün (vorher 3 rot); Hook-Test 7/7.
- `npm run build:staging`: grün.
- E2E gegen eine Scratchpad-Kopie dieses Builds:
  - Aufruf: `E2E_DIST`, eigener `E2E_PORT`, `E2E_MAILPIT=emulator`, eigene `E2E_MAILPIT_SMTP`/`_API`.
  - Specs: `kontakt-api.spec.ts`, `planer-api.spec.ts`, `planer-export.spec.ts`.
  - Ergebnis: 42/42 grün (chromium + mobile). Die Mailsuche nach `to:"eingang@raumstrom.test"` greift, obwohl firma.yaml `info@raumstrom.de` enthält.

## Offen
- **architect**:
  - Kommentar in `server/env.mjs:37–40` beschreibt die alte Bedeutung („solange Platzhalter … ignoriert, sobald echte Adresse“).
  - CLAUDE.md, Zeile Kontakt-API: „Empfänger … (solange Platzhalter: `MAIL_TO_STAGING`)“ → „Staging-Build: `MAIL_TO_STAGING` hat Vorrang, Produktion: nur `anfragen_empfaenger`“.
  - Optional: In `production-build.test.ts` `MAIL_TO_STAGING` in die Test-`.env` schreiben und nach einem API-Aufruf die Log-Zeile „im Produktions-Build ignoriert“ prüfen. Das wäre ein dauerhafter Regressionstest für das Einsetzen beim Build. Zurzeit deckt nur das E2E die Staging-Seite ab.
- **docs-writer** (DEPLOYMENT.md nicht geändert):
  - DEPLOYMENT.md erwähnt `MAIL_TO_STAGING` nirgends; der Abschnitt zum Staging-Image (`:180–183`) könnte einen Satz bekommen: „Staging-Image sendet an `MAIL_TO_STAGING`, wenn gesetzt; sonst an die echte Adresse“.
  - Widerspruch zur Doku gibt es keinen.
- **Hinweis Arbeitsumgebung:**
  - Das Scratchpad teilen sich mehrere Agenten. Mein erster E2E-Lauf nutzte `scratchpad/e2e/` und kollidierte mit der Kopie eines anderen Agenten: Seine Kopie ersetzte meine um 20:57:17, daher ERR_MODULE_NOT_FOUND und 26 rote Tests, die nichts mit der Änderung zu tun hatten.
  - Vorher hatte ich `scratchpad/e2e/` per `rm -rf` geleert. Dessen Läufe `e2e-ki2.log` und `e2e-ki3.log` waren danach grün.
  - Wiederholt in `scratchpad/backend-api-p10-e2e/`. Empfehlung: Scratchpad-Unterordner je Agent eindeutig benennen.

## Nachtrag ALTCHA (Kontaktformular)
Anlass: `10-planner-geometry.md`, Abschnitt „Behobener Fehler beim Testen“ und „Offen“. Nicht committet (Hauptcheckout). Die Planer-Dateien (`Absenden.tsx`, `GrundrissKi.tsx`) habe ich nicht angefasst.

### Befund: Der Fehler tritt im Kontaktformular auf
- **Mechanik in altcha 3.6.0** (`node_modules/altcha/dist/external/altcha.js`):
  - `verify()` ruft zuerst das interne Reset auf. Das bricht den laufenden Lauf ab.
  - Der alte Lauf bekommt `null` von den Workern und endet mit „Failed to find solution.“.
  - Folge: Zustand `error` und ein Fehler-Popover in `<body>` (`role="alert"`). Ein Klick außerhalb setzt das Widget zurück und löscht den Nachweis.
  - Steckt der alte Lauf noch im Abruf der Challenge, erreicht der Abbruch die Worker nicht: Der Listener wird erst nach dem Abbruch angemeldet. Beide Läufe rechnen dann parallel. Endet der alte zuletzt, bleibt das Widget im Fehlerzustand, obwohl der neue Lauf erfolgreich war.
- **Szenario 1: Absenden, während die automatische Prüfung noch läuft.**
  - Die Prüfung startet beim ersten Fokus, typisch mit Autofill und sofortigem „Senden“.
  - `altchaPayload` rief dann `verify()` auf.
- **Szenario 2: erneutes Absenden nach einem Fehler.**
  - Nach `altcha.reset()` setzt `zeigeZusammenfassung` den Fokus ins Formular, denn die Fehlerzusammenfassung liegt im `<form>`.
  - Dadurch startet das Widget selbst (`auto: 'onfocus'`). Wer sofort erneut sendet, löst den zweiten `verify()` aus.
- **Doppelklick: nicht betroffen.**
  - Der Knopf wird synchron vor dem ersten `await` gesperrt.
  - Im E2E gab es auch im alten Build genau einen POST.
- **Im alten Build reproduziert** (Kopie `scratchpad/e2e-backend-api-10b/dist-alt`, E2E-Läufe `repro-alt*.log`), mit diesen Symptomen:
  - zwei Challenge-Abrufe
  - Konsolenmeldung „ALTCHA … verification failed Error: Failed to find solution.“
  - Endzustand `error` (je nach Timing)
  - `.altcha-error`-Popover bleibt über der Erfolgsmeldung stehen
- **Was trotzdem funktionierte:** Die Anfrage kam an, weil das Formular den Nachweis des zweiten Laufs nutzte.
- **Schaden:**
  - eine angezeigte und vorgelesene Fehlermeldung trotz Erfolg
  - doppelte Rechenarbeit, ein zusätzlicher Challenge-Abruf
- **Vermutung, nicht getestet:** Ein Klick neben das Popover während des Versands hätte den Nachweis gelöscht. Das ergäbe 422 „Spam-Schutz“.

### Behebung
- **Neu `src/components/forms/altcha-nachweis.ts`** (reines TS, lädt ALTCHA nicht):
  - `altchaNachweis(w, feld, maxMs = 30 s)`:
    - Wartet, bis das Element bedienbar ist (Ereignis `load`).
    - Wartet einen laufenden Nachweis ab (`statechange`).
    - Ruft `verify()` nur auf, wenn das Widget untätig ist (`unverified`, `error`, `expired`).
    - Läuft der Nachweis nach 30 s noch, gibt es kein `verify()`, sondern `''`: Der laufende Lauf bleibt unangetastet.
    - Gleichzeitige Aufrufe teilen sich einen Lauf: Start beim ersten Fokus und Absenden.
  - Dazu `nachweisVorhanden` und `nachweisLaeuft`.
  - Gleiche Regel wie bei planner-export (`src/islands/planner/absenden/altcha-nachweis.ts`, Worktree `a364039…`).
- **`kontakt-formular.ts`:**
  - Der Start beim ersten Fokus läuft über `altchaNachweis`, nicht mehr über ein direktes `verify()`.
  - `altchaPayload` wartet ab und gibt den Nachweis zurück. Er geht direkt in die FormData; das versteckte Feld wird nicht erneut gelesen.
  - Neue Meldung bei noch laufendem Nachweis: „Der Spam-Schutz ist noch nicht fertig. Bitte senden Sie die Anfrage in einigen Sekunden erneut.“
  - Sperre `sendet` gegen einen zweiten Versand, zusätzlich zum gesperrten Knopf.
  - Reset auch im `catch`, wenn die Anfrage schon unterwegs war. Server- und Netzfehler setzten schon vorher zurück.
- `altcha-widget.ts` ist unverändert.

### Tests
- **Unit** `tests/unit/backend-api-altcha-nachweis.test.ts`, 10 Tests mit einem Widget-Double, das wie ALTCHA abbricht:
  - laufende Prüfung abwarten, ohne `verify()`
  - nach `error` genau ein neuer Lauf
  - gemeinsamer Lauf bei Doppelaufruf
  - nach 30 s kein `verify()`, der späte Nachweis wird beim nächsten Versuch genommen
  - Reset und Neustart
  - Element noch nicht eingehängt
  - `verify()` wirft
- **E2E** in `tests/e2e/kontakt-api.spec.ts`, 2 Tests. Die erste Challenge wird per `page.route` gehalten, die CSP bleibt aktiv.
  - „Absenden während der laufenden Prüfung“ (Doppelklick, genau ein POST)
  - „erneutes Absenden nach Fehler“ (erster POST 503 im Browser beantwortet)
  - Geprüft wird: genau ein Challenge-Abruf, keine ALTCHA-Konsolenmeldung, Endzustand `verified`, kein `.altcha-error`, die Mail kommt an.
  - Gegen den alten Build: 4/4 rot mit den Symptomen oben. Gegen den neuen Build: grün.

### Geprüft
- `npm run check`: 0 Fehler, 0 Warnungen. Die 2 Hinweise stehen in fremden Dateien.
- `npm test`: Vitest 61 Dateien, 786/786 grün; Hook-Test 7/7.
- `npm run build:staging`: grün.
- **E2E** gegen die Kopie `scratchpad/e2e-backend-api-10b/dist-neu`:
  - Aufruf: `E2E_DIST`, `E2E_PORT=47311`, `E2E_MAILPIT=emulator`, SMTP/API 47312/47313.
  - `kontakt-api.spec.ts`: 20/20 grün (chromium und mobile).
  - Die zwei ALTCHA-Tests mit `--repeat-each=5`: 20/20 grün.
  - `seiten.spec.ts -g "Formular|Kontakt"`: 14/14 grün.
  - Testartefakt: Mit `--repeat-each` schlug der Test „Erfolg mit Foto“ 3-mal fehl. Ursache ist das globale Bestätigungslimit von 20 Mails pro Stunde je Serverlauf (`LIMITS.bestaetigungGesamt`), kein Fehler im Code.

### Offen / Vorschläge
- **Vorschlag, gemeinsamer Helper:** Es gibt jetzt drei fast gleiche Helfer:
  - `GrundrissKi.tsx` (`altchaNachweis`)
  - planner-export `absenden/altcha-nachweis.ts`
  - `src/components/forms/altcha-nachweis.ts`
  - Einer davon könnte alle drei Stellen bedienen, Vorschlag: der hier, wegen des gemeinsamen Laufs und des Wartens auf `load`. Das entscheidet der Orchestrator.
- **planner-geometry:** `altchaNachweis` in `GrundrissKi.tsx:24–42` ruft nach Ablauf der 30 s `verify()` auf, auch wenn noch geprüft wird. Damit bricht er den eigenen Lauf ab. Das widerspricht der vereinbarten Regel.
- **architect (optional):** In CLAUDE.md, Zeile Kontakt-API, den Helper `altcha-nachweis.ts` nennen.

## Nachbesserung nach Abnahme (Befund K-1, qa-verifier)
- `src/components/forms/altcha-nachweis.ts`, Kopfkommentar: Der Verweis auf die gelöschte Datei `src/islands/planner/absenden/altcha-nachweis.ts` ist entfernt. Der Kommentar nennt jetzt die heutigen Nutzer des gemeinsamen Helfers:
  - `kontakt-formular.ts`
  - `src/islands/planner/absenden/Absenden.tsx`
  - `src/islands/planner/ki/GrundrissKi.tsx`
  - Alle Pfade per grep geprüft.
- Repo-weite Suche (ohne `docs/agent-reports/`, auch versteckte Ordner): Es gibt keinen weiteren veralteten Verweis. `tests/unit/export/absenden.test.ts:65` nennt den alten Pfad absichtlich, denn der Test prüft, dass die Datei fehlt (planner-export, korrekt).
- Geprüft:
  - `npm run check`: 0 Fehler, 0 Warnungen, 2 Hinweise in fremden Dateien
  - `tests/unit/backend-api-altcha-nachweis.test.ts`: 10/10 grün
  - `absenden.test.ts` und `planer-ki.test.ts`: 18/18 grün
