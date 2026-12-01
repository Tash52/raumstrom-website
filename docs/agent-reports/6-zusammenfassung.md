# Phase 6 · Zusammenfassung

Stand 01.12.2026, `main` @ 20dfa0f (plus dieser Abschluss-Commit). Ergebnis: **bestanden**. QA-Nachprüfung `6-qa-nachpruefung.md`, Sicherheit nach drei Nachprüfungen in `6-security-auditor.md` und `docs/SECURITY-REPORT.md` („Phase 6 – Nachprüfung 3"). Ein Low-Befund (P6-N-3) geht in Phase 8.

## Gebaut
- **Vertrag zuerst** (backend-api, `6-backend-api-vertrag.md`): `src/components/forms/planer-schnittstelle.ts`. Nur JSON, ohne `Accept: application/json` antwortet der Server mit 406. Teile: modell (GLB), projekt (JSON v2), renders (genau 4), fotos?. Body ≤ 25 MiB, `MAX_TEILE` 22.
- **planner-export** (`6-planner-export.md`, Abschnitte „Fixes" und „Fixes Runde 2"):
  - GLB: meshopt, ohne Texturen, Material-IDs in `extras`. Neue Abhängigkeit `meshoptimizer` (MIT).
  - 4 Renders (WebP) und Projekt-JSON v2 mit Import.
  - PDF-Zusammenfassung mit eigenem Schreiber. pdf-lib wurde nicht genommen, weil `pako` die Lizenz „MIT AND Zlib" hat.
  - Absende-Dialog mit Feldern nach 7.4, „Was wird übertragen?", Fortschrittsanzeige und Feldfehlern.
  - Entwurf nur auf Klick (localStorage, Löschen, Export/Import).
  - Viewer `/planer/ansehen/`: noindex, lokal, prüft Dateien mit `pruefeDatei` und `GLB_GRENZEN`.
- **backend-api** (`6-backend-api.md`, Fixes Runde 1–3):
  - `POST /api/planner/submit` mit Origin/CSRF, ALTCHA, Rate-Limit, Byte-Budget je Client (N-4 behoben), sharp-Neukodierung und GLB-/JSON-Prüfern (unbekannte Katalog-IDs → 422).
  - **Server erzeugt das PDF selbst** (`src/lib/mail/planer-pdf.ts`) und leitet nie ein Client-PDF weiter. Die Bestätigung an den Kunden trägt nur dieses PDF, ohne Kundennachricht.
  - Speicherbudget 128 MiB, strenge Boundary, Kopfblock-Grenzen vor CSRF.
  - Modus B `/api/floorplan/analyze` (Mistral EU), aktiv nur mit `features.floorplan_ai` und `MISTRAL_API_KEY`, ohne Oberfläche.
  - `Dockerfile` (non-root, `LAUNCH_SECRETS=laufzeit`), `compose.prod.yml` (1536m).
  - Kontaktformular: Fotos auf 2560 px verkleinert (`bild-verkleinern.ts`), Upload-Fortschritt (`hochladen.ts`), ALTCHA lädt erst bei Fokus.
- **architect** (`6-architect.md`):
  - `MALLOC_ARENA_MAX=2` und `server/early-close.mjs` (Socket nach frühem 4xx schließen).
  - SPF/DKIM/DMARC im Launch-Check, Modus B im Launch-Check, `LAUNCH_SECRETS=laufzeit`.
  - `docs/DEPLOYMENT.md`.
  - E2E-Mailpit-Ports konfigurierbar, **Mail-Emulator `E2E_MAILPIT=emulator`**: Mail-E2E laufen jetzt auch ohne Docker.
  - CLAUDE.md nachgeführt.

## Entscheidungen des Orchestrators
- **PDF in der Bestätigung:**
  - Der erste Ansatz war, Client-PDFs mit einem strengen Prüfer zuzulassen. Den hat der Auditor umgangen (P6-H-1).
  - Jetzt erzeugt der Server das PDF aus dem geprüften JSON. Das Feld `zusammenfassung` → 400.
  - Restkanal (Info, akzeptiert): Projekt- und Raumnamen (40/30 Zeichen) stehen im Bestätigungs-PDF.
- **Modus B:** keine eigene Variable `FLOORPLAN_AI`, sondern Flag in `features.yaml` plus Key.
- **Docker-Build:** Secrets werden zur Laufzeit geprüft (`LAUNCH_SECRETS=laufzeit`), nie als Build-Argument übergeben.

## Abnahmen
- **qa-verifier:**
  - Erste Runde: B1 hoch, Fokussprung im Dialog. B2/B3 niedrig.
  - Nachprüfung bestanden: 247 E2E grün, Planer-Flow bis zu beiden Mails im Browser geprüft.
- **security-auditor:**
  - Erste Runde: 1 High, 2 Medium, 3 Low.
  - Nachprüfung 1: P6-N-1, Boundary-Umgehung.
  - Nachprüfung 2: P6-N-2, Kopfzeilen-Flut vor CSRF.
  - Nachprüfung 3: **bestanden**, `npm run audit` 0, `/healthz` unter Angriffswellen ≤ 0,4 s, RSS unter Mischlast ≤ 692 MB.
- **Orchestrator, Schlussstand:** 656 Unit-Tests, `check` 0 Fehler, Lizenzen/Wording/Trend-Schema ok, `build:staging` ok. Komplette E2E-Suite mit Emulator: 249 bestanden, 5 übersprungen (absichtlich), 0 Fehler.

## Offen (in die Übergabe übernommen)
- **P6-N-3 (Low, backend-api, vor Launch):** `TeilZaehler` (`src/lib/security/body.ts:146-148`, `:213`):
  - Ein offener Kopfblock am Body-Ende bleibt ungeprüft.
  - `\r\r\n` als Kopfende wird nicht erkannt.
  - Fix-Vorschlag des Auditors: `ende()` in `leseBody`, und CR ohne LF bzw. LF ohne CR ablehnen.
- **Info-Befunde P6-I-1…5** (`6-security-auditor.md`):
  - Dependabot ohne Docker, kein Digest-Pin, kein `pids_limit` und keine Log-Rotation.
  - Chunked-Body über 25 MiB → 400 statt 413.
  - Frühe 4xx: XHR-Verhalten ungeprüft.
  - Slot-Rotation über viele IPs.
  - Modus-B-Antwort ohne Content-Length wird vor der Größenprüfung vollständig gelesen.
- **Viewer:** Eine Knotenkette der Tiefe 8000 löst einen Stack-Fehler aus, der Tab bleibt bedienbar (Info, planner-export).
- **Sehr große Projekte:** Das Raster mit 196 Räumen überschreitet `GLB_JSON_MAX` (1 MiB). Realistische Projekte liegen weit darunter (planner-export, bei Bedarf).
- **Container:** 1536m bleibt, bis ein echter `docker build` und ein Container-Lauf mit `n6.ts` und `r3b.ts` vorliegen (`docker stats` < 900 MB, `oom_kill 0`); danach 1 GB vertretbar. `docs/DEPLOYMENT.md:15` nennt noch die alten Messwerte 929/1074 MB (architect).
- **Ungeprüft:**
  - echter `docker build`, ZAP und Semgrep (Phase 8)
  - echter Mailserver (deckt die CI ab)
  - echte GPU, Firefox/Safari-Bodies
  - Modus B nur am Code und gemockt
  - Drag & Drop im Viewer nur synthetisch
- **Texte:** Dialogtexte des Planers nur vorformuliert (content-writer). Das Briefing verlangt für die Bestätigung ausdrücklich ein PDF, das jetzt der Server erzeugt; zur Kenntnis für den Betreiber.
- **Sicherungs-Branches** zum Löschen durch den Betreiber: `wip/phase6-planner-export`, `wip/phase6-backend-api`, `wip/phase6-architect`, `wip/phase6-fix-planner-export`, `wip/phase6-fix-architect`.
