# Phase 6 · planner-export · Export, Absenden, Entwurf, Viewer

Stand: 29.11.2026. Branch des Worktrees `agent-a2a5a407ab4e49304`. `main` (backend-api f93bd4b) ist eingemischt.

## Ergebnis

### Export im Browser

Code: `src/lib/export/` (reines TS) und `src/islands/planner/export/` (three).

- **GLB** (`export/modell.ts`, `lib/export/glb.ts`)
  - Die Geometrie ist dieselbe wie in der 3D-Ansicht: `baueSzene` + `gestalteSzene` + `baueAusstattung`.
  - Statt der `MaterialCache` liefert `ExportMaterialien` ungetexturierte Farbmaterialien. Der Name ist die Katalog-ID, `extras.raumstrom = {kategorie, ref}` trägt die vollständige MaterialRef. Bei Türen: `{kategorie:'tuer', stil, farbe}`.
  - Knoten-`extras` tragen die Pick-Daten (`art`, `id`, `seite`, `raumId`). Die Szene-`extras` enthalten `projektVersion: 2` und den Namen.
  - Keine Texturen, kein Bodenraster, keine Installationszonen.
  - **EXT_meshopt_compression**, selbst angewendet auf den GLB des GLTFExporter: Vertex-Attribute im Modus ATTRIBUTES, Indizes TRIANGLES bzw. INDICES.
  - Die komprimierten Daten liegen im BIN-Chunk. Die Views zeigen auf einen Fallback-Buffer ohne Daten und ohne `uri`; die Erweiterung ist deshalb required.
  - Weitere Erweiterungen: höchstens `KHR_materials_emissive_strength` (Lichtvoute). Alles bleibt innerhalb von `LIMITS.modell.erweiterungen`.
  - Encoder: `meshoptimizer@1.1.1` (MIT). Neu als direkte Abhängigkeit, vorher schon transitiv da. Das WASM ist eingebettet (`'wasm-unsafe-eval'` gibt es auf `/raumplaner/` bereits), kein Worker.
  - 2-Zimmer-Vorlage: etwa 150 KB.
- **4 Renderbilder** (`export/renders.ts`, Blickpunkte in `lib/export/ansichten.ts`)
  - Eigener Offscreen-WebGLRenderer, funktioniert also auch aus dem 2D-Plan. Es gelten die Original-Materialien und Detailtexturen; vor dem Rendern wird auf die Texturen gewartet.
  - Reihenfolge `RENDER_ANSICHTEN`:
    - Iso
    - Draufsicht (orthografisch)
    - je ein Raumblick auf Augenhöhe 1,6 m aus der Ecke des größten und des zweitgrößten Raums
  - Größe 1600×1200, auf leichten Geräten 1200×900. WebP mit Qualität 0,86 → 0,72 → verkleinert, bis ≤ 2 MiB; PNG, wenn der Browser kein WebP kodiert.
  - **Ohne WebGL** entstehen vier 2D-Grundrissbilder (Canvas) mit Hinweis. Der Vertrag verlangt genau 4 Bilder.
- **PDF** (`lib/export/pdf/`)
  - Eigener, minimaler PDF-1.7-Schreiber ohne Abhängigkeit.
  - Schrift: Archivo Regular/Bold als statische TTF (aus dem lokalen variablen WOFF2 instanziiert, OFL), eingebettet als FontFile2 mit WinAnsi. Die Breiten stehen in `schriften/archivo-metriken.json`; Erzeugung mit `schriften/erzeugen.py`.
  - Inhalt:
    - Hinweis „Visualisierung, unverbindlich …“
    - Kundennachricht
    - Raumliste mit Flächen, Höhen und Summe
    - Grundriss mit Elektro-Symbolen (`kurz`) und Legende, 1-m-Maßstab
    - `raumMaterialien` je Raum, mit abweichenden Wandseiten und Stilpaket
    - `NUR_VISUALISIERUNG`
    - `elektroStueckliste` je Raum und `elektroGesamt`, inklusive „außerhalb der Installationszonen“
    - Seitenfuß
  - Keine Links, Annotationen, Formulare, Skripte, Anhänge, OpenAction oder Verschlüsselung. Metadaten als Hex-Strings.
  - Etwa 40 KB.
  - **Warum nicht pdf-lib:** Es hängt an `pako` mit der Lizenz „MIT AND Zlib“. Die liegt außerhalb der Erlaubnisliste, `licenses --check` würde scheitern.
- **Projekt-JSON**: `serialisiere` (v2). Import mit `leseProjektText`/`parseProjekt`: BOM wird entfernt, Größe und JSON werden geprüft, v1 wird migriert.

### Absende-Dialog

Code: `src/islands/planner/absenden/Absenden.tsx`, eingebunden in `Planer.tsx`.

- Natives `<dialog>` (modal).
- **Schritt 1**:
  - Pflichtfelder: Name, E-Mail, PLZ/Ort, Objektart.
  - Freiwillig: Telefon, Zeitraum, Nachricht, Fotos.
  - Honeypot `website`.
  - Kenntnisnahme-Checkbox mit Link zur Datenschutzerklärung (neuer Tab) und Art. 6 Abs. 1 lit. b DSGVO.
  - ALTCHA wird beim ersten Fokus im Formular geladen (`bindeAltchaEin`).
  - Feldfehler erscheinen am Feld und in einer Fehlerliste (`role=alert`, Links zu den Feldern).
- **Erzeugen** mit Schrittanzeige; „Es wird noch nichts gesendet“.
- **„Was wird übertragen?“**:
  - Angaben
  - Dateiliste mit Namen und Größen, Summe gegen 24 MiB
  - Vorschauen der 4 Ansichten auf `<canvas>` (die CSP erlaubt keine `blob:`-Bilder)
  - „PDF ansehen (lokal speichern)“
  - Buttons „Zurück zu den Angaben“ und **„Absenden“**
- **Senden**:
  - ALTCHA-Payload, CSRF aus `/api/csrf`.
  - `sendeMitFortschritt` aus `src/components/forms/hochladen.ts`: Fortschrittsbalken, `Accept: application/json`, Abbruch bei zu langsamer Verbindung.
  - Fotos über `verkleinereBild` (`bild-verkleinern.ts`, 2560 px). Die eigene Zwischenlösung ist entfernt.
  - Die Antwort wertet `werteAntwortAus` aus. Feldfehler führen zurück zu Schritt 1; Dateifehler bleiben in der Übersicht und werden dort markiert.

### Entwurf

Code: `absenden/Projektleiste.tsx`, `EntwurfStart.tsx`, `lib/export/entwurf.ts`.

- „Entwurf auf diesem Gerät speichern“ speichert nur auf Klick. Schlüssel `raumstrom-raumplaner-entwurf`, alle Zugriffe in try/catch, auch der Getter `localStorage`.
- „Entwurf löschen“ mit Rückfrage.
- „Als Datei exportieren“ / „Datei importieren“.
- Startbildschirm: „Entwurf vom … öffnen“ und „Projektdatei öffnen“.
- Das Grundrissbild wird nie gespeichert.

### Viewer `/planer/ansehen/`

- Code: `src/pages/planer/ansehen/index.astro`, `src/islands/viewer/`.
- `noindex`, steht nicht in der Sitemap (geprüft in `dist`), nirgends verlinkt.
- CSP: `'self' 'wasm-unsafe-eval'` nur auf dieser Seite (meshopt-Decoder, im Bundle, ohne Worker).
- JSON oder GLB per Drag & Drop oder Dateiauswahl, gelesen mit `File.arrayBuffer()`. Kein Upload; der E2E-Test prüft, dass außer GET nichts gesendet wird.
- JSON wird mit `baueAnsichtsSzene` aufgebaut. Beim GLB werden die Materialien aus den `extras` über die `MaterialCache` neu gesetzt, also Original-Materialien.
- Schräg- und Draufsicht, Decken ein/aus, Infospalte.

### Phase-5-Nacharbeiten

- Die Pipette nennt bei Bodenfliesen kein „halbhoch“ mehr (`aktionen.ts`). Test in `tests/unit/export/fixes-phase5-export.test.ts`.
- Maßlabels: Längenlabels verdecken sich nicht mehr gegenseitig. Das erste gewinnt, die übrigen werden ausgeblendet (`entflechteLabels`).

## Fremddateien geändert (bitte gegenlesen)

- `src/islands/planner/Planer.tsx`: Projektleiste (unter der Arbeitsfläche, damit sich die Zeichenfläche nicht verschiebt; über ihr brach `raumplaner.spec.ts:185` auf 720 px Höhe), Dialog, EntwurfStart. Globale Tasten ignorieren Eingaben im `<dialog>`.
- `src/islands/planner/gestalten/aktionen.ts`: nur der Text der Pipetten-Meldung.
- `src/islands/planner/szene/Ansicht3D.tsx`: `entflechteLabels`.
- `src/pages/raumplaner/index.astro`: `import absenden.css`.
- `package.json`/Lock: `meshoptimizer` 1.1.1 exakt. `THIRD-PARTY-LICENSES.md` ist neu erzeugt.
- Der Vertrag `planer-schnittstelle.ts` ist unverändert.

## Geprüft

- `npm test`: 43 Dateien, 577 Tests grün, Hook 7/7.
  - Neu in `tests/unit/export/` (6 Dateien):
    - PDF-Inhalt per pdf.js und Token-Prüfung
    - GLB-Struktur und Rundlauf über GLTFLoader mit MeshoptDecoder: gleiche Geometrie, Materialien mit ref
    - JSON-Rundlauf
    - Entwurf, auch bei gesperrtem oder vollem Speicher
    - Anfrage-Body in Vertragsreihenfolge, Antwortauswertung, Blickpunkte
    - Gegenprüfung mit den echten Server-Prüfern `pruefePdf`/`pruefeGlb`/`pruefeProjektJson` aus `src/lib/uploads/`
- `npm run check`: 0 Fehler. `npm run licenses -- --check`: ok (599). `scan:wording`: sauber (Variablen heißen „Blick“ statt „Kamera“). `build:staging`: grün.
- E2E `tests/e2e/planer-export.spec.ts` (chromium und mobile): 10/10.
  - Entwurf: speichern, neu laden, öffnen, löschen.
  - Export und Import.
  - Absenden mit gestaltetem Projekt: Body über `page.route` zerlegt; Feldreihenfolge, Signaturen von GLB, PDF, WebP und JSON v2 geprüft.
  - Feldfehler 422.
  - Viewer mit GLB und JSON.
  - **Einmal gegen die echte Route**: Der Server nimmt alle Dateien an. Ohne SMTP (Stub) kommt danach 502 „Versand“, also sind alle Prüfungen bestanden. Mit echtem Mailpit erwartet der Test 200.
  - 0 Fremd-Requests, 0 CSP-Meldungen, 0 Skriptfehler.
- E2E gesamt (`E2E_MAILPIT=extern`, nur HTTP-Stub ohne SMTP): 225 grün, 5 übersprungen. Rot sind nur die Tests, die echten Mailversand bzw. die Mailpit-API brauchen (`kontakt-api.spec.ts`, `planer-api.spec.ts`). `raumplaner.spec.ts`, `planer-gestalten.spec.ts` und `planer-export.spec.ts` liefen nach der Verschiebung der Projektleiste erneut: 40/40.
- Screenshots: `docs/agent-reports/screenshots/6-planner-export-*` (1280 und 412 px, Pixel 7), dazu die 4 Renders als WebP.

## Offen / Risiken

- **Kein echter Mailversand im Container geprüft.** Es gibt kein Docker, und das Herunterladen des Mailpit-Binärs wurde von der Berechtigungsprüfung abgelehnt. Der Erfolgsfall (200, Mail mit Anhängen) sollte mit `npm run test:e2e` und laufendem Mailpit nachgeprüft werden; der Test deckt beide Fälle ab.
- `/raumplaner/` hat jetzt 30 KB Seiten-CSS. Damit liegt es über der Inline-Grenze und wird als Datei geladen; die CSP war im E2E sauber.
- Renders wurden nur unter SwiftShader geprüft. Die Raumblicke wählen die Ecke heuristisch; bei L-förmigen Räumen gibt es einen Rückfall auf den Schwerpunkt.
- **architect** – Vorschlag für `CLAUDE.md`, Abschnitt Schnittstellen. Ich habe ihn nicht selbst eingetragen, die Datei gehört architect. Inhalt der Zeile:
  - Planer-Export in `src/lib/export/`:
    - `anfrage.ts` mit `baueFormData`/`pruefeAngaben`/`pruefeDateien`/`werteAntwortAus`
    - `pdf/zusammenfassung.ts` mit `erzeugeZusammenfassung`
    - `glb.ts` mit `komprimiereMeshopt`/`pruefeGlb`
    - `entwurf.ts`, `projekt-datei.ts`
  - three-Teil in `src/islands/planner/export/`: `exportiereGlb`, `erzeugeRenders`, `baueAnsichtsSzene`.
  - Anfrageformat: `planer-schnittstelle.ts`; Text-, dann Dateifelder; Renders in `RENDER_ANSICHTEN`-Reihenfolge.
  - Viewer `/planer/ansehen/` (noindex, `'wasm-unsafe-eval'`).
- **content-writer**: Die Texte im Dialog sind sachlich vorformuliert; die Projektleiste ist bei 412 px zweizeilig.

## Fixes (Fix-Runde nach QA/Security, 01.12.2026)

- **P6-H-1 (Client-Teil):** Der Client sendet kein PDF mehr (`baueFormData` ohne `zusammenfassung`, `FELD.zusammenfassung`/`LIMITS.zusammenfassung`/`SIGNATUR.pdf` nirgends mehr genutzt). „Was wird übertragen?" listet GLB, JSON, 4 Ansichten, Fotos und sagt: Die PDF erstellt RAUMSTROM selbst und schickt sie mit der Bestätigung; lokaler Download bleibt (`data-anfrage-pdf`).
- **`erzeugeZusammenfassung`:** API unverändert, neu ist die Option `mitNachricht?: boolean` (Standard true; `false` lässt den Abschnitt „Ihre Nachricht" ganz weg, für die Bestätigung). Läuft ohne DOM, Schriften als Bytes, `deflate` injizierbar (Unit-Test mit `zlib.deflateSync` und `null`). Den Schrift-Helfer liefert backend-api (`src/lib/mail/schriften.ts`, `?inline`), keinen eigenen.
- **B1:** `Absenden.tsx` setzt den Fokus nur noch bei einer neuen Meldung (Zähler `meldungNr`), nicht mehr bei jeder Änderung von `fehler`. E2E: nach der Fehlerliste mit `keyboard.type` in Name und E-Mail tippen, Wert vollständig, Fokus bleibt im Feld.
- **B3:** Die echte Route muss 200 liefern; der Test prüft danach in Mailpit die Anfrage (1 GLB, 4 WebP, 1 JSON, 1 PDF vom Server) und die Bestätigung ohne Kundentext. Eigene `X-Forwarded-For` pro Projekt.
- **B2:** Raumlabels in der Ansicht (`Ansicht3D.tsx`, `entflechteLabels`) und im 2D-Editor (`Editor2D.tsx`, `raumLabels`) werden nach Fläche absteigend platziert: Bei Überdeckung erst nur der Name, sonst ausgeblendet. E2E bei 390 px: 0 Überdeckungen in 2D und 3D (Screenshot `6-planner-export-labels-390.png`).
- **P6-L-3:** Neues Modul `src/islands/viewer/pruefen.ts` (`pruefeDatei`): Größe je Typ vor dem Lesen (GLB ≤ 8 MiB, JSON ≤ 2 MiB), dann die Server-Prüfer `pruefeGlb`/`pruefeProjektJson` aus `src/lib/uploads/`, zusätzlich `glbSpeicherGrenzen` (`src/lib/export/glb.ts`): keine Bilder/Texturen, jeder Accessor dicht in seiner bufferView, meshopt aus BIN mit `count*byteStride = byteLength`, dekodiert und Fallback ≤ 64 MiB. v1-Projektdateien gehen weiter über `leseProjektText`.
- **Geprüft:** `npm test` 44 Dateien/586 grün, Hook 7/7; `npm run check` 0 Fehler; `scan:wording` sauber; `build:staging` grün. E2E (Mail-Emulator auf 1025/8025): Planer- und Raumplaner-Specs grün, außer B3, das vor dem Merge mit 422 scheitert, weil der Server auf diesem Branch das PDF noch verlangt. In einer Scratch-Kopie mit dem laufenden Stand von backend-api (Vertrag, `lib/{mail,security,uploads}`) sind `planer-export.spec.ts` 10/10 und `tests/unit/export` 29/29 grün, auch mit dem verschärften `glb.ts`.
- **Offen beim Merge:** Erst zusammen mit backend-api mergen (sonst 422 bzw. 400). Die Tests von backend-api (`planer-api.test.ts`, `planer-schnittstelle.test.ts`) nutzen noch `zusammenfassung`/`SIGNATUR.pdf`, das betrifft backend-api. Die Zeile für `CLAUDE.md` (architect) lautet: Anfrage ohne PDF; `erzeugeZusammenfassung({…, mitNachricht})`; Viewer-Prüfung `pruefeDatei`.

## Fixes Runde 2 (01.12.2026)

- **P6-L-3 (Viewer):** `glbSpeicherGrenzen` prüft zusätzlich `GLB_GRENZEN` (`src/lib/export/glb.ts`): Accessoren ≤ 4096, Meshes ≤ 2048, Primitives ≤ 2048, Knoten ≤ 8192, gezeichnete Primitives (Knoten × Primitives ihres Meshes) ≤ 8192, Summe `count × Elementgröße` über alle Accessoren ≤ 64 MiB (mehrfach genutzte Views zählen mehrfach). Animationen, Skins und Morph-Targets werden abgelehnt. Server-Prüfer unverändert (backend-api).
- **Gemessen** an einem vollen Export (EFH-EG und 3-Zimmer, je 7 Räume, 285 Elektropunkte, 70 Möbel, Akzentwände, Fliesen): 425 Accessoren, 147 Meshes/Primitives, 1696 Knoten, 1308 Zeichnungen, 0,14 MiB dekodiert, GLB 416 KiB. Ein synthetisches GLB genau an allen Grenzen parst in Node in rund 0,7 s.
- **Tests:** Unit (`viewer-pruefung.test.ts`): Auditor-Bombe (6000 Accessoren, 7,6 MiB) → `6000 Accessoren`, `Accessor-Daten zu groß`, Ablehnung < 2 s; 100 × 1 MiB nur über die Byte-Summe; zu viele Knoten; Grenzfall besteht. E2E (`planer-export.spec.ts`): Viewer lehnt dieselbe Bombe ab und reagiert danach sofort (1,4–1,6 s je Lauf).
- **H1:** Neu ist `wandMasse` in `Editor2D.tsx`. Wandlängen kommen nach den Raumlabels: erst die übliche Wandseite, dann die Gegenseite, sonst ausgeblendet. Sie weichen auch einander aus. E2E bei 390 px: 0 Überdeckungen zwischen `.raum-text` und `text.mass`. Gegenprobe mit dem alten Editor: 8 Überdeckungen.
- **Geprüft:** `npm test` 45 Dateien/599 grün; `npm run check` 0 Fehler; `scan:wording` sauber; `build:staging` grün. E2E mit `E2E_MAILPIT=emulator`: `planer-export`, `raumplaner` und `planer-gestalten` 44/44 grün.
