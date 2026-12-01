# Phase 6 · backend-api · Planer-Versand, Modus B, Dockerfile, Formular-Upload

Branch `worktree-agent-a6316ee339e50d6ad` (main mit Phase-6-architect eingemergt). Vertrag `src/components/forms/planer-schnittstelle.ts` unverändert.

## Geändert / neu

**`POST /api/planner/submit`** (`src/pages/api/planner/submit.ts`, Ablauf `src/lib/security/planer-ablauf.ts`)
- Reihenfolge: 406 ohne `Accept: application/json` → Origin/Sec-Fetch-Site (403) → nur multipart (415) → Content-Length > 25 MiB (413) → Rate-Limit `planer` 5/15 min je Client, `planerNetz` 20/15 min je IPv6-/48 (429) → max. 2 parallel je Client → Byte-Budget (429) → eigener Annahme-Pool `ANNAHME_PLANER` (4 Slots × 25 MiB, 503) → Body lesen (Frist/Mindestrate wie Kontakt, 408/413) → strikte Zerlegung (unbekannte/doppelte Felder 400) → CSRF (403) → Honeypot (200 ohne Mail) → zod-Texte + Dateizahl/-größen inkl. 24 MiB gesamt (422, Fehler unter dem Dateifeld) → ALTCHA mit Replay-Schutz (403 laut Vertrag) → CSRF verbrauchen → globales Budget `planerGesamt` 30/h lesen → Sperre nach 3 abgelehnten Dateien/h (`planerAbgelehnt`, eigener Text) → `PLANER_PARALLEL` (2 + 4 wartend) → Strukturprüfungen JSON, GLB, PDF → Bilder seriell (`BILD_SLOT`) → Versand (Budget erst direkt davor gezählt).
- Validierung `src/lib/security/planer-validierung.ts` (Steuerzeichen/CRLF in einzeiligen Feldern abgelehnt, Nachricht ≤ 4000, Objektart-Enum, `kenntnisnahme=ja`).
- Renders: nur PNG/WebP per Signatur, lange Kante 320–2048 px (nur Header gelesen), neu kodiert als WebP. Fotos: JPEG/PNG/WebP/HEIC, neu kodiert als WebP ≤ 2560 px ohne Metadaten. `src/lib/uploads/bild.ts`: neues `kodiereBild(daten, {format, maxKante, erlaubt, kante})`, `kodiereNeu` (Kontakt, JPEG) unverändert im Verhalten.
- Projekt-JSON `src/lib/uploads/projekt-json.ts`: UTF-8 strikt ohne BOM, erstes Zeichen `{`, `version === 2` (v1 wird laut Vertrag abgelehnt, nicht migriert), `parseProjekt`; angehängt wird die normalisierte Serialisierung (unbekannte Felder entfallen).
- GLB `src/lib/uploads/glb.ts`: siehe unten.
- PDF `src/lib/uploads/pdf.ts`: siehe unten.
- Mails `src/lib/mail/planer-mails.ts`: Betreiber-Mail an `anfragen_empfaenger` (Staging `MAIL_TO_STAGING`), From = `MAIL_FROM`, Kunde nur `Reply-To` (bereinigter Anzeigename), Betreff fest + Objektart, Text mit Kundendaten, Raumliste/Flächen aus dem geprüften Projekt, Anhänge in fester Reihenfolge mit Servernamen (`ANHANG`): GLB, 4 Renders, PDF, JSON, Fotos. Bestätigung an den Kunden: fester Text, nur das geprüfte PDF, keine Werbung, keine Kundeneingaben im Text; Limits wie Kontakt (2/Adresse/23 h, 20/h gesamt, gemeinsam).
- Keine Dateien auf Platte: alles bleibt im Speicher der Anfrage, Referenzen werden nach Gebrauch verworfen (auch im Fehlerfall über `finally`). Damit gibt es nichts zu löschen; im Container ist das FS read-only (nur `/tmp` als tmpfs).
- Logs nur Ereignisnamen (`planer: zusammenfassung abgelehnt aktiv /JavaScript`, `planer: gesendet (1 fotos)`), keine Inhalte, Adressen oder IPs.

**Byte-Budget pro Client (N-4)** `src/lib/security/speicher.ts`, `api.ts`
- Fix 1: `Annahme` verdrängt zusätzlich Leser, die ihre Frist bei aktueller Rate rechnerisch nicht schaffen (`aussichtslos`; `leseBody` setzt `erwartet`/`fristBis`). Gilt für Kontakt (`ANNAHME`) und Planer.
- Fix 2: `BYTE_BUDGET` (gemeinsam für Kontakt, Planer, Grundriss-KI): je Client gleichzeitig höchstens ein Maximal-Body (25 MiB) in Reservierung und 150 MiB angekündigte Bytes pro Stunde. Sonst 429.
- Nicht nachgemessen (kein Lasttest mit 8 Adressen in dieser Phase): Nachtest der N-4-Reproduktion durch security-auditor.

**Modus B (Mistral)** – aktiv nur bei `features.floorplan_ai: true` UND gesetztem `MISTRAL_API_KEY` (≥ 16 Zeichen), sonst 404 vor allem anderen; Standard aus.
- Vertrag `src/components/forms/grundriss-ki-schnittstelle.ts` (Endpoint, Felder `grundriss`, `einwilligung_ki=ja`, `altcha`, `csrf`, Antwort `GrundrissVorschlag` in normierten Bildkoordinaten 0–1).
- Route `src/pages/api/floorplan/analyze.ts`, Ablauf `src/lib/security/grundriss-ablauf.ts`: Accept/Origin/multipart/Größe (10 MiB), Rate-Limit 3/h je Client, 40 je 12 h gesamt (vor dem Aufruf gezählt), Byte-Budget, CSRF, ausdrückliche Einwilligung, ALTCHA; Bild neu kodiert (JPEG ≤ 1600 px, ohne Metadaten).
- Client `src/lib/uploads/grundriss-ki.ts`: fester Endpunkt `https://api.eu.mistral.ai/v1/chat/completions`, Modell `mistral-medium-2508` (Vision, datiert gepinnt), `response_format: {type: 'json_schema', json_schema: {name, schema, strict: true}}`, Bild als `image_url`-Data-URL, `temperature 0`, Timeout 30 s, `redirect: 'error'`, Antwort ≤ 512 KB, Modellausgabe per zod validiert (Zahlen 0–1, Anzahlen begrenzt, Raumnamen bereinigt). Fehler/Timeout → 502/504 mit Hinweis auf Modus A. API-Fehlertexte werden weder geloggt noch zurückgegeben. Format gegen die Doku (docs.mistral.ai Regional inference, Vision) und die Typen des offiziellen TS-Clients geprüft.
- Tests nur gemockt (`tests/unit/grundriss-ki.test.ts`).

**Dockerfile** (+ `.dockerignore`, `compose.prod.yml`)
- 3 Stufen: `build` (npm ci, `npm run ${BUILD_SCRIPT}`, Standard `build`), `deps` (`npm ci --omit=dev`), `runtime` (`node:22.23.4-bookworm-slim`, npm/corepack entfernt, Dateien root-eigen, `USER node`, `MALLOC_ARENA_MAX=2`, `HEALTHCHECK` auf `/healthz` per `node -e fetch`, `CMD ["node","server/server.mjs"]`). Laufzeit braucht nur `dist/`, `server/`, `node_modules/` (Inhalte sind im Server-Bundle, geprüft).
- Docker und hadolint fehlen hier (Download des hadolint-Binärs wurde von der Rechteprüfung abgelehnt). Ersatz: `tests/unit/dockerfile.test.ts` prüft Anweisungen, JSON-Exec-Form, Stufenverweise, Node ≥ engines, nur Prod-Abhängigkeiten, non-root nach allen COPY/RUN, MALLOC_ARENA_MAX, Healthcheck, `.dockerignore` (Secrets), Compose (read-only, tmpfs, 1 GB, cap_drop). Ein echter `docker build` steht aus (CI oder Betreiber).

**Kontaktformular (Client)**
- `src/components/forms/bild-verkleinern.ts` (wiederverwendbar für planner-export): `verkleinereBild(file, {maxKante=2560, qualitaet=0.85})`, `verkleinereBilder(files)`, `zielGroesse()`. createImageBitmap + OffscreenCanvas → JPEG; nicht dekodierbare Dateien (HEIC außerhalb Safari) unverändert.
- `src/components/forms/hochladen.ts` (wiederverwendbar): `sendeMitFortschritt(url, formData, {onFortschritt, timeoutMs, serverFristMs})` per XHR mit `Accept: application/json`, Frühabbruch `zu-langsam`, wenn die gemessene Rate die 55-s-Frist des Servers nicht schafft (`prognoseZuLangsam`).
- `kontakt-formular.ts`: ALTCHA-Widget erst bei erstem `focusin`/`pointerdown` im Formular (spätestens beim Absenden), Rechenaufgabe startet direkt nach dem Laden; Fotos vor dem Senden verkleinert, Größenprüfung danach; Fortschrittsbalken (`KontaktFormular.astro`: `<progress id="kontakt-fortschritt">`, kleine Ergänzung im page-builder-Markup).

## PDF-Prüfung: Verfahren und Grenzen
- Signatur `%PDF-` / `%%EOF` in den letzten 1024 Bytes. Eigener Lexer über die ganze Datei: Namen werden mit `#xx`-Dekodierung gelesen und ohne Groß-/Kleinschreibung gegen die Liste geprüft; Namen in Strings `(…)`, Hex-Strings und Kommentaren zählen nicht (keine Fehlalarme durch die Kundennachricht).
- Liste: Vertrag (`/JavaScript /JS /OpenAction /AA /Launch /EmbeddedFile /RichMedia /XFA /URI /SubmitForm /GoToR`) + `/GoToE /EmbeddedFiles /AcroForm /ImportData /ResetForm /Rendition /Movie /Sound /Encrypt`.
- Streams: Objektströme (`/Type /ObjStm` oder `/First`) und alle übrigen außer Bild-XObjects, Font-Programmen, XMP und XRef werden entpackt und gleich gescannt. Erlaubt nur ohne Filter oder genau `/FlateDecode` ohne Predictor; andere Filterketten, Predictor, externe Streams (`/F`, `/FFilter`) und defekte Flate-Daten → Ablehnung. Entpacken asynchron mit `maxOutputLength` (16 MiB je Stream, 32 MiB gesamt), max. 5000 Streams, Tiefe 64, Verschachtelung 3.
- Grenzen: (1) Ein Reader, der stark beschädigte Dateien repariert, könnte Objekte anders lesen; der Lexer bricht bei offenen Strings/Dicts und `stream` ohne Dict ab. (2) Als Bild/Font/XMP/XRef markierte Streams ohne `/First` werden nicht gescannt; ein Reader müsste sie ohne `/First` als Objektstrom lesen. (3) Verschlüsselte PDFs werden abgelehnt. (4) Geprüft werden Namen, nicht das Rendering: sichtbarer Text, der wie eine URL aussieht, ist kein Link und bleibt erlaubt. (5) Bilder im PDF werden nicht neu kodiert. Restrisiko des Relays über die Bestätigung: nur passive PDFs, 2 je Adresse/Tag, 20/h gesamt.

## GLB-Prüfung
Header (Magic, Version 2, Länge = Dateigröße, Vielfaches von 4), Chunk 0 JSON (ausgerichtet, ≤ 1 MiB, UTF-8 strikt, Padding nur Leerzeichen), optional Chunk 1 BIN, danach Dateiende. JSON: `asset.version` 2.0, kein Schlüssel `uri` irgendwo, `extensionsUsed/Required` und jeder Schlüssel in jedem `extensions`-Objekt nur aus `LIMITS.modell.erweiterungen`, Required ⊆ Used, buffer 0 ≤ BIN, weitere Buffer nur als meshopt-Fallback, bufferViews in den Grenzen, accessors/images mit gültigen Verweisen (Bilder nur eingebettet PNG/JPEG/WebP), Arrays ≤ 20 000, Tiefe ≤ 32.

## Getestet
- `npm test`: 38 Dateien, 553 Tests grün (neu: `planer-dateien` 16, `planer-api` 13, `grundriss-ki` 5, `formular-upload` 4, `dockerfile` 5).
- `npm run check` 0 Fehler, `npm run licenses -- --check` ok (keine neuen Abhängigkeiten), `scan:wording` ok, `trend-schema -- --check` ok, `npm run build:staging` ok.
- E2E `tests/e2e/planer-api.spec.ts` (Erfolg mit allen Anhängen + Bestätigung nur mit PDF; 406/415/405/403; aktives PDF und GLB mit externer URI → 422 ohne Mail) und `kontakt-api.spec.ts` grün mit `E2E_MAILPIT=extern` gegen einen lokalen Mailpit-Ersatz (SMTP mit Pflicht-STARTTLS und Wegwerf-Zertifikat + HTTP-API-Teilmenge, nicht eingecheckt). Echtes Mailpit: CI.
- Gesamte E2E-Suite mit dem Ersatz: 233 bestanden, 5 übersprungen (bestehende Skips), 0 Fehler.
- `kontakt-api.spec.ts` angepasst: Widget erscheint erst nach Fokus; vor dem Fokus keine `/api/altcha`-Anfrage; Checkbox-Label im Endzustand „Überprüft".

## Offen / Abstimmung
- **planner-export:** `bild-verkleinern.ts` und `hochladen.ts` nutzen; Renders 320–2048 px als PNG/WebP; PDF ohne Links/Formulare/Anhänge/Verschlüsselung und nur mit FlateDecode (bzw. unkomprimiert) in Nicht-Bild-Streams, keine Predictors in Objektströmen; GLB nur mit den vier Erweiterungen, ohne `uri`. Projekt-JSON immer v2.
- **Vertrag (Rücksprache):** `LIMITS.zusammenfassung.verboten` um die zusätzlichen Namen ergänzen, damit Client und Doku gleich sind (der Server prüft sie bereits über `VERBOTEN` in `pdf.ts`).
- **architect:** CLAUDE.md um `/api/floorplan/analyze` + `grundriss-ki-schnittstelle.ts`, `bild-verkleinern.ts`/`hochladen.ts` ergänzen; Launch-Check-Hinweis, wenn `floorplan_ai: true` ohne `MISTRAL_API_KEY` (Modus B bleibt dann aus).
- **planner-geometry / page-builder:** Modus-B-Oberfläche (Einwilligung, Aufruf, Übernahme des Vorschlags) ist nicht gebaut; der Server-Teil ist fertig.
- **Betreiber (Launch):** Verfügbarkeit von `mistral-medium-2508` in der EU-Region prüfen, AVV mit Mistral, ggf. Zero Data Retention.

## Für DEPLOYMENT.md (architect)
- Image bauen: `docker build -t raumstrom-website .` (Produktions-Build; bricht bei offenem Launch-Check ab), Staging: `--build-arg BUILD_SCRIPT=build:staging`, ohne Netz: `--build-arg LAUNCH_DNS=aus` (dann DNS-Check später).
- Start: `docker run --read-only --tmpfs /tmp:rw,noexec,nosuid,size=64m --memory=1g --memory-swap=1g --restart=unless-stopped --cap-drop=ALL --security-opt=no-new-privileges --env-file .env -p 127.0.0.1:8080:8080 raumstrom-website` bzw. `docker compose -f compose.prod.yml up -d --build`.
- Healthcheck im Image (`/healthz`), Port 8080, `HOST=0.0.0.0` im Container, nur auf 127.0.0.1 veröffentlichen (Proxy davor, `TRUST_PROXY=true`).
- Basis-Image in Produktion per Digest pinnen.

## Risiken
- Planer-Body bis 25 MiB muss in 55 s ankommen (≈ 3,7 Mbit/s); typische Planer-Sendungen (GLB 1–2 MB, Renders, PDF) liegen bei 3–6 MB. Der Client sollte Fotos verkleinern (Helfer vorhanden).
- Byte-Budget: zwei gleichzeitige große Uploads eines Clients (z. B. Kontakt und Planer im selben Moment) → der zweite erhält 429.
- Modus B ist ohne echten API-Aufruf getestet (gemockt); Modellqualität und EU-Verfügbarkeit offen.

## Fixes (Security-Abnahme Phase 6)
- **P6-H-1/L-2:** Der Server erzeugt die PDF-Zusammenfassung selbst aus dem geprüften Projekt (`src/lib/mail/planer-pdf.ts`, `erzeugeZusammenfassung` + `node:zlib`, Archivo per `?inline` aus `src/lib/mail/schriften.ts`). Projektname ≤ 40, Raumnamen ≤ 30 Zeichen, einzeilig. Die Bestätigung kommt mit `mitNachricht: false`. Im Vertrag entfallen `zusammenfassung` (FELD/DATEIFELDER/PFLICHTFELDER), `LIMITS.zusammenfassung` und `SIGNATUR.pdf`; ein mitgesendetes Teil ergibt 400. `ANHANG.zusammenfassung` bleibt (Server-Anhang). `src/lib/uploads/pdf.ts` ist entfernt, damit ist auch L-1 erledigt.
- **P6-M-1:** `TeilZaehler`/`boundaryAus` in `body.ts` zählen die Delimiter während des Lesens und brechen über der Grenze mit `teile` ab (400, vor CSRF). Grenzen: Planer `MAX_TEILE` 22 (Vertrag), Kontakt `KONTAKT_MAX_TEILE` 16, Modus B 4. Auditor-Welle (4 × 24,9 MiB Planer + 16 × 21,9 MiB Kontakt): alle 400, `/healthz` ≤ 251 ms (vorher 16,3 s).
- **P6-M-2:** `SpeicherBudget` `SPEICHER` hat 128 MiB über `ANNAHME` und `ANNAHME_PLANER`. Ein Body zählt von der Annahme bis zum Ende der Anfrage. Langsame Leser werden poolübergreifend verdrängt. `ANNAHME_KLEIN` bleibt außerhalb, damit Uploads Anfragen ohne Foto nie blockieren. Außerdem `ANNAHME_PLANER` 2 Slots, `PLANER_PARALLEL(2, 1)`.
  - Messung mit `t6.ts` (Kopie ohne PDF, Planer mit 5 Fotos; 4 Planer + 12 Kontakt mit 3 × 5,5-MiB-JPEG, zweimal, Host-Prozess, `MALLOC_ARENA_MAX=2`): VmHWM 614/614 MB, zuvor 929/1074. Mit 200 MiB Budget waren es 832/865 MB.
  - Preis: unter dieser Maximal-Last bekommen mehr Anfragen 503 bzw. EPIPE (early-close).
  - `compose.prod.yml`/Dockerfile stehen auf 1536m, bis der Nachtest im Container vorliegt.
- **P6-L-3:** `glb.ts` lehnt `images`/`textures`/`samplers` ab. Accessoren brauchen eine bufferView und müssen in sie passen, `sparse` ist verboten. meshopt verlangt Quelle in einem Nicht-Fallback-Buffer, Grenzen von Offset und Länge, Stride und Modus, sowie `count × byteStride ≤ view`. Fallbacks dürfen zusammen höchstens 64 MiB groß sein. Echter Export besteht weiter (`server-pruefung.test.ts`).
- **Docker:** `ARG/ENV LAUNCH_SECRETS=laufzeit` in der Build-Stufe. Bestätigt: `server/server.mjs` beendet sich beim Start (exit 1), wenn Secrets fehlen, zu kurz oder Platzhalter sind (`server/env.mjs`).
- **E2E `kontakt-api.spec.ts:197`:** Ursache ist `scroll-behavior: smooth` (base.css): Mit `force` klickte Playwright während des Scrollens daneben. Der Kontext ohne JS nutzt jetzt `reducedMotion: 'reduce'`, ohne `force`. Grün, auch wiederholt.
- **Geprüft** (gemeinsamer Stand mit main a454d34 und planner-export): `npm test` 598/598, `npm run check` 0 Fehler, `build:staging` ok. E2E (`E2E_MAILPIT=emulator`): `planer-api`, `kontakt-api` und `planer-export` 36/36, darunter „Absenden gegen die echte Route: 200".
- **Offen:** GLB-Bomben im Viewer (planner-export, `pruefen.ts`) nicht selbst nachgestellt. P6-I-2 und P6-I-5 sind unverändert.

## Fixes Runde 2

- **P6-N-1:** `boundaryAus` (`src/lib/security/body.ts`) parst streng. Erlaubt ist genau ein `boundary` (Name ohne Rücksicht auf Groß/Klein), 1–70 RFC-2046-bchars, als Token oder in Anführungszeichen ohne `\`. Andere Parameter müssen wohlgeformt sein. Kein Leerraum um `=`, Leerraum nur um `;`. Die Prüfung läuft vor Budget und Lesen, sonst 400 (bzw. 415 wie bisher). `formDataAus(daten, boundary)` setzt den Content-Type mit `multipartKopf(boundary)` neu, der Client-Header geht nicht mehr an undici. Tests: `tests/unit/backend-api-runde2.test.ts` (Kontakt, Planer, Modus B; Body bleibt ungelesen). Nachtest `n4.ts` gegen den eigenen Server: `"z\z"` und `q"; boundary=zz` je 20 × 400, healthz ≤ 321 ms, RSS ≤ 109 MB.
- **P6-L-2:** `src/lib/uploads/projekt-katalog.ts` (`unbekannteKatalogId`) kommt nach `pruefeProjektJson` im Planer-Ablauf. Abgelehnt mit 422 `projekt` wird jede ID, die der Katalog nicht kennt: Material (`materialVon`), Muster/Tapete, Format, Tür-/Fensterstil, Zarge, Glas, Fensterbank, Elektro-Typ, Möbel-Typ, Stilpaket. Die Stilpaket-IDs liefert die Route aus `getCollection('trends')`. Fehlt die Menge, wird jedes Stilpaket abgelehnt. Im PDF stehen sonst nur noch Projekt- und Raumname (gekürzt), Hex-Farben (Schema) und Katalognamen. Die Bestätigungsmail enthält keinen Freitext.
- **P6-L-3:** `GLB_GRENZEN` in `src/lib/uploads/glb.ts`:
  - Accessoren ≤ 10 000, Meshes und Primitive ≤ 4 000, Knoten ≤ 20 000, Szenen ≤ 8.
  - Summe `count × Elementgröße` über alle Accessoren ≤ 64 MiB.
  - Referenzierte Bytes je Primitive ≤ 64 MiB, gezeichnete Bytes je Knoteninstanz ≤ 256 MiB.
  - meshopt-Summe ≤ 64 MiB, dazu `count × stride == view`.
  - Gültige Verweise in Meshes und Primitiven. Der Knotenbaum hat höchstens einen Elternknoten je Knoten, keine Zyklen, jede Wurzel einmal.
  - Gemessen: voll ausgestattete Vorlage 350/123/858, 0,13 MB. Extremraster mit 196 Räumen: 7036/2089/15 978, 2,9 MB, gezeichnet 24,5 MB. Dessen JSON hat 4,1 MiB und scheitert schon an `GLB_JSON_MAX`. Der Planer kann also so große Projekte nicht senden, dafür ist planner-export zuständig.
  - Die Grenzen liegen über denen des Viewers (4096/2048/8192). Die Datei `bombe-accessoren.glb` → `umfang`.
- **Geprüft** (nach `git merge main` 08136c7): `npm test` 641/641 plus Hook, `npm run check` 0 Fehler, `build:staging` ok. E2E `E2E_MAILPIT=emulator E2E_PORT=4733` mit `planer-api`, `kontakt-api` und `planer-export`: 38/38, auch „echte Route: 200". Nicht nachgestellt: `n6.ts`-Mischlast und Container-Lauf.

## Fixes Runde 3

- **P6-N-2:** `TeilZaehler` (`src/lib/security/body.ts`) prüft beim Lesen die Struktur im selben Zähler wie die Teilegrenze, linear (`indexOf`, Kopfblöcke einmal gelesen): Body beginnt mit dem Delimiter (keine Preamble), danach genau `--` oder CRLF (kein Transport-Padding), Kopfblock je Teil ≤ 1 KiB und ≤ 4 Zeilen, ohne Delimiter und ohne `Content-Transfer-Encoding` (base64-Dekodierung vor CSRF), Summe aller Kopfblöcke ≤ 16 KiB (`KOPF_GRENZEN`). Sonst `leseBody` → `kopf` → 400 nach höchstens 2 Chunks, vor `formDataAus`. Damit sind Disposition-/Content-Type-Parameter, Feld- und Dateinamen vor CSRF auf 1 KiB begrenzt. Abgleich mit undici 6.29.1 (Node 22): jeder Kopfblock, den undici parst, beginnt hinter einem geprüften Delimiter und endet spätestens am ersten CRLF CRLF. 255 UTF-8-Zeichen Dateiname passen.
- **Tests:** `tests/unit/backend-api-runde3.test.ts` (Auditor-Varianten `header`, `name`, `ctype`, `filename`, 14 × 1 MiB, Padding, Preamble je 24 MiB → `kopf` in < 1 ms; Browser-/undici-Bodies bei jedem Chunk-Schnitt gültig; Grenzwerte; Zufalls-Bodies stückweise = am Stück; Kontakt, Planer, Modus B je 400 in < 300 ms, Kontrolle 403). Zwei Alt-Tests auf gültige Kopfblöcke angepasst.
- **Server-Welle** (`r3.ts`, eigener Port 4717, Staging-Build, 4 Planer + 16 Kontakt): `header`, `ctype`, `teile` je 20 × 400, `name` 17 × 400 + 3 EPIPE (früher Abbruch), `/healthz` max 273–334 ms (vorher 1,9–4,6 s), RSS ≤ 108 MB. Rest: undici-Inhaltssuche bei `\r\n--z`-Inhalt 155 ms je 30 MiB (linear, unverändert).
- **Geprüft:** `npm test` 656/656 plus Hook, `npm run check` 0 Fehler, `build:staging` ok, E2E `E2E_MAILPIT=emulator E2E_PORT=4733` (`planer-api`, `kontakt-api`, `planer-export`) 38/38 inkl. nativer POST 303. Nicht nachgestellt: `n6.ts` mit `r3.ts`, Container-Lauf.
