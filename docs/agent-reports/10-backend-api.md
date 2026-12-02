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
