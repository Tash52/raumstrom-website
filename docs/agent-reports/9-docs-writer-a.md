# Phase 9, docs-writer A: Betreiber-Anleitung

Stand: 2026-12-02. Branch: `worktree-agent-a7e7f57822316ffc1` (Basis `646acb5`). Agent: docs-writer (Auftrag A).

## Geändert
- `docs/ANLEITUNG-BEARBEITEN.md` (neu): Voraussetzungen, Projekt holen und starten, Keystatic, Firmendaten und Feature-Flags, Seitentexte, Leistungen, FAQ, Team, Referenzen, Regionen, Ratgeber, Gewerke-Matrix, Stilpakete (Verweis auf `docs/TREND-UPDATE.md`), Rechtstexte (nicht über Keystatic), Platzhalter, `npm run platzhalter`, `npm run check:launch`, `npm run scan:wording`, Speichern und Veröffentlichen (Verweis auf `docs/DEPLOYMENT.md`), Fehlerhilfe.
- `docs/img/anleitung/` (neu): 13 WebP-Screenshots, je unter 50 KB, 1600 px breit. Zehn Keystatic-Ansichten (`ks-*.webp`) und `site-kontakt.webp` (Website, lokaler Dev-Server).
- `PLATZHALTER.md`: mit `npm run platzhalter` neu erzeugt. Einzige Änderung ist das Datum im Kopf (2026-12-02). Der Inhalt ist unverändert: 141 Punkte, gruppiert nach Zu bestätigende Annahmen, Rechtliches (48), Kontaktdaten (18), Fotos (4), Texte (62).

## Geprüft
- Befehle ausgeführt: `npm run dev`, `npx astro dev stop`, `npm run scan:wording` (grün), `npm run check:launch` (Exit 1, 141 Punkte, 0 Fehler, wie erwartet), `npm run platzhalter`, `npm test` (56 Dateien, 723 Tests grün, Hook-Test 7/7).
- Keystatic im Browser aufgerufen (Playwright, Chromium, DSF 2): alle Collections und Singletons laden mit Status 200, Formulare für Firmendaten, Team und Feature-Flags geprüft.
- Felder und Regeln im Code nachgesehen: `keystatic.config.ts`, `src/lib/seo/seiten.ts` (Regionen, Ratgeber), `src/lib/schemas/team.ts`, `src/pages/ueber-uns/index.astro` (Blueprint-Fallback), `scripts/lib/launch-check.mjs`.

## Offen (für architect / Betreiber)
1. **Fehlt in `PLATZHALTER.md` (architect):** `scripts/lib/launch-check.mjs` nimmt Umgebungsvariablen (`.env`) und Mail-DNS (SPF, DKIM, DMARC) bewusst aus der Liste. Damit stehen die zwei offenen DNS-Punkte aus der Übergabe (SPF fehlt, DMARC fehlt) nur in `npm run check:launch`, nicht in `PLATZHALTER.md`. Die Anleitung weist darauf hin. Entscheidung: eigene Gruppe „Technik“ aufnehmen oder so lassen.
2. **Dev-Server im Worktree (Hinweis für qa-verifier und alle Browser-Prüfungen):** Der Worktree-`node_modules` ist ein Symlink auf den Hauptcheckout. Vite verweigert Module außerhalb des Projektwurzel mit 403. Folge: `/keystatic` und die Client-Module laden nicht, die Seite bleibt leer. Umgehung ohne Projektänderung: eine Konfigurationsdatei unter `.cache/` (gitignoriert), die `server.fs.allow` um den Hauptcheckout erweitert und `astro.config.mjs` importiert, dann `npm run dev -- --config .cache/<datei>`. Die Datei ist nicht committet. Empfehlung: im Worktree-Setup `node_modules` als echte Kopie (Hardlinks) anlegen oder `server.fs.allow` dauerhaft setzen (architect).
3. **Betreiber:** Adresse des Git-Repositorys fehlt in der Anleitung (Platzhalter in Abschnitt 1 und 2.1).
4. **Fachfakten Ratgeber:** Die Anleitung weist darauf hin, dass sie vor der Veröffentlichung geprüft werden müssen (Übergabe, Phase 7, offen).
5. **Auf dem Server aktualisieren:** Die Anleitung verweist für den Server auf `docs/DEPLOYMENT.md`. Dort steht kein `git pull`-Schritt. Der Betreiber muss den Weg festlegen (architect, DEPLOYMENT-Pflege).

## Nicht geändert
`docs/SEO-START.md`, `docs/LAUNCH-CHECKLISTE.md`, `docs/DEPLOYMENT.md`, `docs/TREND-UPDATE.md`, `docs/ANALYTICS*` (gehört dem zweiten docs-writer). Kein Projektcode, keine Inhalte in `src/`.

## Hinweise
- Der Dev-Server des Worktrees ist beendet (`npx astro dev stop`).
- Der temporäre Konfigurationsweg aus Punkt 2 ist nur lokal und nicht committet (`.cache/`).
