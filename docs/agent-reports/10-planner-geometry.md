# Phase 10 · planner-geometry · Oberfläche Grundriss-KI (Modus B)

Stand: 02.12.2026. Branch `worktree-agent-a5dcef7f3af3269b4`. Grundlage: `docs/BETREIBER-ANTWORTEN.md`, Abschnitt „Grundriss-KI (Modus B)": Die Oberfläche wird jetzt gebaut, das Flag bleibt `false`.

`features.floorplan_ai` bleibt `false`. Der Vertrag ist unverändert: `grundriss-ki-schnittstelle.ts`, `grundriss-ablauf.ts`, `lib/uploads/grundriss-ki.ts` und `pages/api/floorplan/`.

## Ablauf für Kundinnen und Kunden

1. **Bild hochladen.** Mit Flag erscheint auf dem Startbildschirm ein zusätzlicher Satz: Das Bild wird nur übermittelt, wenn die automatische Erkennung (KI-Funktion) ausdrücklich gestartet wird.
2. **Bereich „Grundriss erkennen".** In der Seitenleiste des 2D-Plans erscheint unter „Grundriss" ein eigener Bereich mit der Marke „KI-Funktion" und dem Knopf „Grundriss automatisch erkennen".
   - **Ohne Maßstab:** Der Knopf schaltet auf „Maßstab festlegen" und erklärt das in der Statusmeldung. Der Fokus geht in den Editor. Sobald der Maßstab festgelegt ist, öffnet sich die Einwilligung von selbst, und der Fokus liegt auf der Checkbox.
3. **Einwilligung.**
   - **Hinweis:** Das Bild geht an den KI-Dienst Mistral AI, die Verarbeitung erfolgt in der EU, Kontaktangaben werden nicht übermittelt und unser Server speichert das Bild nicht. Das Ergebnis ist ein Vorschlag, den man prüft und korrigiert.
   - **Link** auf `/datenschutz/` (neuer Tab).
   - **Checkbox** mit Bezug auf Art. 6 Abs. 1 lit. a DSGVO und dem Widerrufshinweis.
   - **Spam-Schutz** ALTCHA (eigener Host).
   - **Knöpfe** „Bild senden und erkennen" und „Abbrechen".
   - Ohne Haken wird nichts gesendet; ein Feldfehler erscheint, und der Fokus geht auf die Checkbox.
4. **Senden.**
   - **Ablauf:** CSRF-Token holen (`GET /api/csrf`), ALTCHA-Nachweis abwarten, dann multipart in der Reihenfolge des Vertrags (`einwilligung_ki`, `altcha`, `csrf`, `grundriss`) mit `Accept: application/json`.
   - **Bild:** Das Bild ist eine neu gezeichnete JPEG-Kopie der Leinwand (höchstens 2048 px, ohne Metadaten, ≤ 10 MiB in drei Stufen).
   - **Fortschritt:** Ein Fortschrittsbalken zeigt den Upload, danach läuft er unbestimmt mit „Grundriss wird erkannt …"; Abbrechen ist jederzeit möglich.
   - **Zeitgrenzen:** 60 s; `sendeMitFortschritt` bricht ab, wenn der Upload zu langsam ist.
5. **Fehlerfälle.** Die Meldungen laufen über `role="alert"` (fokussiert), die Einwilligung bleibt erhalten, und ein neuer Versuch holt neue Tokens.
   - **404** (Server ohne Flag oder Key): Der Bereich verschwindet für diese Sitzung. Die Statusmeldung lautet „Die automatische Erkennung ist derzeit nicht verfügbar. Bitte zeichnen Sie die Wände selbst nach.", ohne Fehlerdialog; der Fokus geht in den Editor.
   - **Zuordnung der übrigen Status:**

     | Status | Meldung |
     |---|---|
     | 403 | Sicherheitsprüfung |
     | 413 | höchstens 10 MB |
     | 422 | Einwilligung (Feldfehler) bzw. Bildformat |
     | 408, 504 | Zeitüberschreitung |
     | 429, 503 | ausgelastet |
     | 5xx und sonstige | fehlgeschlagen |

   - **Verbindungsfehler:** Netzfehler, zu langsamer Upload und Abbruch haben eigene Texte.
   - **Leerer oder ungültiger Vorschlag:** wird wie ein Fehlschlag gemeldet.
6. **Vorschlag.**
   - **Plan:** Der Vorschlag liegt gestrichelt in Kabelgrün über dem Grundriss, mit Wandkörper, Öffnungen als Lücken und Raumnamen.
   - **Seitenleiste:** zeigt die Zusammenfassung (z. B. „7 Wände, 1 Tür, 1 Fenster, 2 Räume"), die Raumliste und die übersprungenen Öffnungen; bei vorhandenen Wänden zusätzlich den Hinweis, dass sie ersetzt werden.
   - **„Vorschlag übernehmen"** läuft als ein Schritt über `aendere(fn)`, mit Raumerkennung und der Meldung „… Rückgängig mit Strg+Z." Werkzeug „Auswählen", Fokus im Editor.
   - **„Verwerfen"** ändert nichts.
   - **Neues Bild:** Ein neues Bild (oder „Neu beginnen") setzt Einwilligung, Vorschlag und laufende Anfrage zurück.

Barrierefreiheit:
- Alles ist per Tastatur bedienbar. Der Fokus folgt dem Schritt, aber nur, wenn er im Bereich oder auf `body` lag.
- Eine höfliche Live-Region meldet nur Meilensteine; Fehler laufen über `role="alert"`.
- Touch-Ziele sind mindestens 44 px groß (Knöpfe, Checkbox-Zeile, Link). Das ist per E2E gemessen, im Projekt mobile.
- Für `forced-colors` gibt es eine eigene Variante der Vorschau.

Sicherheit:
- CSP-konform: keine `style`-Attribute, kein Inline-Skript, keine Fremd-Requests. Mit Flag ist der Endpunkt gemockt.

## Dateien

- **Neu:**
  - **Geometrie (rein, ohne three/DOM):** `src/lib/geometry/ki-vorschlag.ts`, exportiert über `index.ts`.
    - **Prüfung:** `pruefeVorschlag` prüft zusätzlich zum Server noch einmal die Grenzen.
    - **Umrechnung:** `bildZuPlan`/`vorschlagImPlan` rechnen mit `ursprung + norm × breitePx|hoehePx × meterProPixel` um. `breite` gilt laut Vertrag relativ zur Bildbreite.
    - **Bereinigung:**
      - Wände werden auf 0°/45°/90° begradigt (±4°).
      - Lücken an Türen und Fenstern werden geschlossen.
      - Enden werden vereint (Fang 0,2 m), lose Enden verlängert bzw. gekürzt, Stücke unter 10 cm entfallen.
    - **Aufbau:** `wendeVorschlagAn` baut über `fuegeWandHinzu`, also mit denselben Regeln für Andocken, Teilen und Kreuzungen wie beim Zeichnen. Danach `verschmelzeKollineare` und `mitRaeumen`.
    - **Öffnungen und Raumnamen:** Öffnungen setzt `platziereOeffnung` (nächste Wand ≤ 0,35 m, Breiten Tür 0,6–2,5 m, Fenster 0,4–4 m). Raumnamen setzt `raumSucher`, bei Dopplungen nummeriert.
    - **Ersetzen:** Wände, Öffnungen, Räume und Wandseiten werden ersetzt. Elektro auf Wänden entfällt; Decken- und Bodenpunkte sowie Möbel bleiben.
    - **Vorschau:** `kiVorschau` (nur Anzeige).
  - **Oberfläche** `src/islands/planner/ki/`:
    - `store.ts`: `kiStore`, Hook `useKi`; der Zustand läuft außerhalb des Projekts und des Verlaufs.
    - `antwort.ts`: Statuszuordnung und Texte.
    - `senden.ts`: JPEG, FormData, `analysiere`.
    - `GrundrissKi.tsx`
    - `ki.css`
  - **Tests:**
    - `tests/unit/geometry/ki-vorschlag.test.ts` (17)
    - `tests/unit/planer-ki.test.ts` (8)
    - `tests/e2e/planer-ki.spec.ts` (5 × chromium/mobile)
- **Geändert:**
  - `Editor2D.tsx`: Ebene `KiEbene`, `data-planer-ki-vorschau`.
  - `Seitenleiste.tsx`
  - `Planer.tsx`: Prop `ki`.
  - `start.tsx`
  - `laden.ts`: `data-planer-ki="an"` → `ki`.
  - `Startbildschirm.tsx`
  - `src/pages/raumplaner/index.astro` (Seite von page-builder, minimal):
    - `getFeatures()`
    - `data-planer-ki={floorplan_ai ? 'an' : undefined}` am Host
    - Import `ki.css`
    - Ohne Flag rendert die Seite das Attribut nicht.
- **Eigener Chunk:** Die Oberfläche steckt im Planer-Chunk und wird nur auf `/raumplaner/` geladen. ALTCHA wird erst beim Einwilligungsschritt nachgeladen.

## E2E-Methode (ohne Flag-Änderung im Repo)

- **„Flag aus" gegen den echten Build:**
  - Das HTML enthält kein `data-planer-ki`.
  - Nach Upload und Kalibrierung gibt es keinen Bereich, keinen Text „automatisch erkennen/KI-Funktion/Mistral" und keine Anfrage an `/api/floorplan`, `/api/altcha` oder `/api/csrf`.
- **„Flag an":**
  - `page.route` liefert `/raumplaner/` aus und setzt genau das Attribut, das die Seite mit Flag rendert (`data-planer-ki="an"`).
  - Weil es nur ein Attribut ist und kein Skript, bleiben die CSP-Hashes des Servers gültig und werden weiter durchgesetzt; die Tests prüfen CSP-Verstöße mit.
  - Es braucht keine Testseite, keine Staging-Variante und keine Umgebungsvariable im Repo.
  - Der Analyse-Endpunkt ist gemockt (kein Mistral-Aufruf, kein Key). CSRF und ALTCHA kommen vom echten Server.
- **404-Test:** Ein Test lässt den Endpunkt ungemockt. Der echte Server hat das Flag aus und antwortet 404; geprüft wird der Rückfall ohne Fehlerdialog.
- **Geprüft wird außerdem:**
  - der multipart-Body: Feldreihenfolge; ein JPEG 800 × 600 ohne EXIF, geprüft mit sharp
  - frische Tokens je Versuch (429 → 504 → 200)
  - Tastaturbedienung, Fokus, Touch-Ziele
  - Undo/Redo nach der Übernahme
  - der Weg ohne Kalibrierung

## Ergebnisse

- `npm run check` 0 Fehler.
- `npm test`: 60 Dateien, 757 Tests grün, Hook-Test grün.
- `npm run scan:wording` grün.
- `npm run build:staging` grün.
- **E2E:** in einer Scratchpad-Kopie von `dist`, `E2E_MAILPIT=emulator`, eigene Ports.
  - `planer-ki.spec.ts`: 10/10 grün, mit `--repeat-each=3` 30/30.
  - Bestehende Planer-, Sicherheits- und Seiten-Specs (raumplaner, planer-gestalten, planer-export, planer-api, security, seiten mit axe): 184/184 grün.
  - Gesamtlauf aller Specs: 293 grün, 5 übersprungen (bestehende Skips), 0 Fehler.
  - Nach der letzten Änderung (Überschrift, Tour-Schließen im Spec) neu gebaut: `planer-ki.spec.ts` und `raumplaner.spec.ts` mit `--repeat-each=2` 60/60 grün.
- **Im Browser angesehen** (Playwright-Screenshots 1280 px und Pixel 7, nicht eingecheckt):
  - Flag aus: kein Knopf, keine Spur.
  - Flag an per Routen-Patch: Bereich, Einwilligung, Vorschau im Plan, Übernahme mit Räumen und Flächen.
  - Daraufhin geändert: Die Überschrift hieß „Automatische Erkennung" und wurde in der schmalen Seitenleiste zu „Automati-sche" getrennt. Sie heißt jetzt „Grundriss erkennen", ohne automatische Silbentrennung.

## Behobener Fehler beim Testen

- **Ursache:** Das ALTCHA-Widget startet den Nachweis selbst, sobald das Formular den Fokus bekommt (`auto: 'onfocus'`). Ein zweites `verify()` während dieses Laufs bricht ihn ab. Der alte Lauf endet dann mit „Failed to find solution." und lässt das Widget im Fehlerzustand; das Fehler-Overlay fing Klicks ab.
- **Lösung:** `altchaNachweis` in `GrundrissKi.tsx` wartet einen laufenden Nachweis ab (Ereignis `statechange`, höchstens 30 s) und ruft `verify()` nur noch auf, wenn dann kein Nachweis vorliegt.

## Offen

- **architect (CLAUDE.md):** Den Eintrag „Grundriss-KI (Modus B)" ergänzen und dort „Oberfläche fehlt noch" streichen. Aufzunehmen sind:
  - Oberfläche `src/islands/planner/ki/` (`kiStore`, `GrundrissKi`)
  - Umrechnung `wendeVorschlagAn`/`kiVorschau`/`pruefeVorschlag` aus `lib/geometry/index.ts`
  - die Seite setzt `data-planer-ki="an"` nur bei `features.floorplan_ai`, Import `ki.css`
- **backend-api und planner-export:** `src/components/forms/kontakt-formular.ts` (`altchaPayload`) und `src/islands/planner/absenden/Absenden.tsx` (`absenden`) rufen `verify()` auf, ohne eine laufende automatische Prüfung abzuwarten. Wer schnell absendet, während der Nachweis noch läuft, kann denselben Fehlerzustand bekommen. Dort nicht geändert (fremde Dateien), Muster siehe `altchaNachweis`.
- **Modellqualität ungeprüft:** Ohne Key gab es keinen echten Mistral-Aufruf. Die Bereinigung ist mit synthetischen, verrauschten Vorschlägen getestet; ihre Parameter sind Startwerte:
  - Fang 0,2 m
  - Begradigung ±4°
  - Öffnungsradius 0,35 m
  - Nach dem Einschalten mit echten Grundrissen nachjustieren (`KI_FANG`, `KI_GERADE_GRAD`, `KI_OEFFNUNG_RADIUS`).
- **legal-compliance:** Der Hinweistext im Planer passt zum Abschnitt „Optionale KI-Grundriss-Analyse" in `datenschutz.md`. Die dort vermerkten Prüfpunkte vor der Aktivierung (AVV, Speicherdauer beim Anbieter, kein Training) gelten auch für den Planer-Text („unser Server speichert das Bild nicht" bezieht sich nur auf RAUMSTROM).
- **docs-writer (Anleitung Einschalten):** Flag `features.floorplan_ai: true` plus `MISTRAL_API_KEY`. Die Oberfläche erscheint dann ohne weitere Änderung. Antwortet der Server 404 (Key fehlt), blendet sie sich für die Sitzung aus.
- **Vertrag:** Es braucht keine Abweichung.

## Risiken

- **Ersetzen:** Die Übernahme ersetzt bereits gezeichnete Wände (Hinweis vor dem Übernehmen, Undo möglich). Elektro auf Wänden geht dabei verloren.
- **Fremde Wände:** Schräge oder gebogene Wände außerhalb von 45°-Rastern bleiben schräg. Bögen kennt das Modell nicht.
- **Gesamtzeit:** Die Grenze von 60 s im Client liegt über der Serverfrist für den Mistral-Aufruf (`MISTRAL_TIMEOUT_MS` 30 s). Antwortet Mistral nicht rechtzeitig, kommt 504 mit der Meldung „Zeitüberschreitung"; bei sehr langsamen Uploads greift zuerst der Frühabbruch von `sendeMitFortschritt`.

## Nachtrag: ALTCHA über den gemeinsamen Helfer (03.12.2026)

Anlass: Befund von backend-api und planner-export (`10-backend-api.md`, Nachtrag ALTCHA). Die eigene Fassung `altchaNachweis` in `GrundrissKi.tsx` rief nach Ablauf der 30 s trotzdem `verify()` auf. Auf langsamen Geräten brach sie damit den eigenen Lauf ab. Entscheidung des Orchestrators: Es gibt nur noch einen Helfer, `src/components/forms/altcha-nachweis.ts`. Diesen Helfer habe ich nicht geändert.

### Geändert
- **`src/islands/planner/ki/GrundrissKi.tsx`**
  - Die eigene Fassung ist entfernt; die Oberfläche nutzt `altchaNachweis` und `nachweisLaeuft` aus `components/forms/altcha-nachweis.ts`.
  - Läuft der Nachweis nach 30 s noch, wird er nicht neu gestartet. Stattdessen erscheint der Hinweis (role="alert", fokussiert): „Der Spam-Schutz ist noch nicht fertig. Bitte senden Sie das Bild in einigen Sekunden erneut.“ Der nächste Versuch nimmt den Nachweis desselben Laufs.
  - „Abbrechen“ wirkt jetzt auch während des Wartens auf den Nachweis sofort (`Promise.race` mit dem Abbruchsignal). Vorher kam die Reaktion erst nach bis zu 30 s. Der laufende Nachweis bleibt dabei unangetastet.
- **`src/islands/planner/ki/antwort.ts`**: neuer Text `KI_TEXT.spamschutzLaeuft`.

### Tests
- **Unit** `tests/unit/planer-ki.test.ts`, zwei neue Tests:
  - Der Import kommt aus dem gemeinsamen Helfer. Es gibt keine eigene Fassung, kein `.verify(` und kein `statechange` in `GrundrissKi.tsx`.
  - Es gibt den Hinweistext, seine Auswahl über `nachweisLaeuft` und den Abbruch per `Promise.race`.
- **E2E** `tests/e2e/planer-ki.spec.ts`, neuer Test „Spam-Schutz: laufender Nachweis wird abgewartet, nach 30 s Hinweis statt Neustart, Abbrechen sofort“:
  - **Aufbau:** Die erste Challenge wird per `page.route` gehalten, die 30 s überspringt `page.clock.fastForward`. CSP und echter Server bleiben aktiv.
  - **Geprüft wird:**
    - Abbrechen während des Wartens wirkt sofort.
    - Nach 30 s erscheint der Hinweis; es bleibt bei genau einem Challenge-Abruf, das Widget bleibt im Zustand `verifying`, und es geht keine Anfrage raus.
    - Nach der Freigabe ist das Widget `verified`, und der nächste Versuch schickt den Nachweis.
    - Es gibt keine ALTCHA-Konsolenmeldung und kein `.altcha-error`.
  - **Gegenprobe gegen den alten Stand** mit einer temporären, nicht eingecheckten Kopie des Tests ohne den Abbruch-Schritt: rot. Nach 30 s gab es 2 Challenge-Abrufe und „ALTCHA … verification failed Error: Failed to find solution.“; der neue Stand ist grün.
  - **Eigene Client-Adresse je Test** (`beforeEach`, `x-forwarded-for`, der E2E-Server läuft mit `TRUST_PROXY=true`):
    - Mit `--repeat-each=3` überschritten die Tests sonst das ALTCHA-Limit von 30 Challenges pro 10 min für 127.0.0.1. Daran scheiterten die 4 letzten Läufe; das ist ein Testartefakt.
    - Die Specs teilen sich dieses Budget nicht mehr.

### Geprüft
- `npm run check`: 0 Fehler, 0 Warnungen (2 Hinweise in fremden Dateien).
- `npm test`: Vitest 62 Dateien, 798/798 grün; Hook-Test 7/7.
- `npm run scan:wording`: grün.
- `npm run build:staging`: grün.
- **E2E** gegen die Kopie `scratchpad/e2e-planner-geometry-10b/dist-neu` (Port 47411, `E2E_MAILPIT=emulator`, SMTP/API 47412/47413):
  - `planer-ki.spec.ts` und `raumplaner.spec.ts`: 32/32 grün.
  - `planer-ki.spec.ts` mit `--repeat-each=3`: 36/36 grün.
  - Der neue Test mit `--repeat-each=8`: 16/16 grün.

### Offen
- **Keine fehlende Funktion im gemeinsamen Helfer.**
- **Hinweis an backend-api:** Ist das Widget beim Absenden untätig, wartet der eigene `verify()` des Helfers ohne Frist. In der KI-Oberfläche ist das unkritisch, weil „Abbrechen“ jetzt sofort wirkt.
- **architect (CLAUDE.md, optional):** Bei „Grundriss-KI (Modus B)“ vermerken, dass die Oberfläche `components/forms/altcha-nachweis.ts` nutzt.
