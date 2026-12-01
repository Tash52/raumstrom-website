# Übergabe an die nächste Session

Stand: 01.12.2026. Phase 0–7 abgeschlossen (`docs/agent-reports/7-zusammenfassung.md`). **Nächste Phase: 8 (Gesamtaudit Sicherheit → Fixes → Re-Audit, `security-auditor`).** Nach Abschluss von Phase 8 diese Datei neu schreiben.

## Arbeitsweise (vom Betreiber festgelegt)
- **Delegieren:** Der Orchestrator gibt die Arbeit an `.claude/agents/`, und wer baut, prüft nicht.
- **Parallelität:** Höchstens 2–3 bauende Agenten parallel, dann mit `isolation: worktree`. Worktree-Branches nach dem Merge entfernen. Ein einzelner kleiner Fix-Auftrag darf im Hauptcheckout laufen (in Phase 6 bewährt).
- **Nach jeder Phase:**
  - Build und Tests grün,
  - unabhängige Abnahme,
  - Fixes durch die bauenden Agenten,
  - Nachprüfung, so oft wie nötig,
  - Commit und Push auf `main`,
  - Zusammenfassung `docs/agent-reports/<phase>-zusammenfassung.md`.
- **Jede neue Phase läuft in einer eigenen, neuen Session** (Wunsch des Betreibers, spart Tokens). Am Ende einer Phase:
  1. diese Datei neu schreiben und pushen,
  2. mit `create_session` (claude-code-remote) eine neue Session für die nächste Phase eröffnen, mit dem Auftrag „Übergabe lesen, Phase N zu Ende führen, neue Übergabe, neue Session für Phase N+1",
  3. die eigene stündliche geplante Aufgabe „nach Limit-Reset fortsetzen" deaktivieren (`list_triggers`, `update_trigger enabled=false`),
  4. die eigene Arbeit anhalten.
- **Automatisch weiterarbeiten nach Limit-Reset (Wunsch des Betreibers, 01.12.2026):** Jede Phasen-Session legt zu Beginn mit `create_trigger` eine stündliche geplante Aufgabe in die eigene Session an („Falls durch 5-Stunden- oder Wochenlimit unterbrochen: Stand prüfen, Agenten fortsetzen, Phase weiterführen; sonst nichts tun"). Weiterarbeiten, bis eine Betreiber-Entscheidung nötig ist, die nicht bis Projektende warten kann.
- **Offene Fragen an den Betreiber werden gesammelt** und erst am Ende der letzten Phase (9) geklärt, außer sie blockieren den laufenden Prozess. Neue Fragen unten ergänzen statt zu fragen.
- **Anhalten nur bei** Kosten, externen Konten, neuen Skills/Plugins (außer den unten freigegebenen SEO-Skills), nicht freigegebenen Lizenzen oder echten Blockern.
- **Berichte:** Agenten melden ≤ 15 Zeilen, Details in `docs/agent-reports/`.
- **Nutzungslimit:**
  - Worktrees unter `.claude/worktrees/`: `astro sync` scheitert dort („Tsconfig not found"). Build-, Check- und E2E-Läufe der Agenten in einer Kopie im Scratchpad ausführen (Ursache klärt architect bei Gelegenheit).
  - Halbfertiges pushen, der Container ist flüchtig.
  - Am 5-Stunden-Limit brechen alle Agenten gleichzeitig ab. Vorher unfertige Worktree-Stände als „WIP Sicherung" committen und als `wip/phase7-…` pushen.
  - Nach dem Reset mit SendMessage fortsetzen.
  - Worktrees erst nach dem Merge entfernen. Ein Worktree ohne Änderungen wird automatisch entfernt; dann den Agenten anweisen, selbst einen neuen anzulegen.
- **Vorab-Kleinaufträge**, die ein Datenmodell bzw. eine Schnittstelle festlegen, vor dem parallelen Bauen erledigen (in Phase 5 und 6 bewährt).
- **Remote-Branches** lassen sich aus dem Container nicht löschen. Sicherungs-Branches dem Betreiber nennen.

## Tests im Container (neu seit Phase 6)
- **Mail-Tests ohne Docker:** Docker fehlt, aber **`E2E_MAILPIT=emulator`** startet einen Mail-Emulator auf freien Ports (`tests/e2e/hilfen/mail-emulator.mjs`). Damit laufen alle Mail-E2E auch hier. Die komplette Suite war zuletzt 249 grün, 5 übersprungen (absichtlich), 0 rot. Die CI nutzt echtes Mailpit.
- **Isolierte Läufe:** E2E isoliert mit `E2E_PORT`/`E2E_DIST`; Mailpit-Ports über `E2E_MAILPIT_SMTP`/`E2E_MAILPIT_API`.
- **Bewährter Ablauf für Prüfer:** Der Orchestrator baut einmal `build:staging`, kopiert `dist` mit `cp -a` je Prüfer in den Scratchpad, und jeder Prüfer bekommt eigene Ports. Nicht bauen, während Prüfer messen.

## Phase 8: Schritte (Plan Abschnitt 3, `.claude/agents/security-auditor.md`, Briefing Abschnitt 8)
Gesamtaudit → Fixes durch die bauenden Agenten → Re-Audit, bis keine High/Medium-Befunde mehr offen sind. Ergebnis: `docs/SECURITY-REPORT.md` (Abschnitt „Phase 8 – Gesamtaudit").
1. **Vorbereitung (Orchestrator):**
   - Einmal `npm run build:staging` bauen und `dist` je Prüfer in den Scratchpad kopieren.
   - Für den Produktionspfad gibt es zwei Wege: `npm run build` bricht am Launch-Check ab (Platzhalter). Daher entweder Staging-Build plus Prüfung der Prod-Unterschiede per Code, oder ein Produktions-Build mit Test-`firma.yaml` in einer Kopie (nie committen).
2. **security-auditor (Gesamtaudit):**
   - Header und CSP auf allen Seiten, `/api/*` laut OWASP ASVS L2, Uploads, Mail-Injection, Secrets/fail-secure, Keystatic im Prod-Build (404), Fremd-Requests.
   - `npm audit` (Ausnahmen `scripts/audit-allowlist.json` mit Ablaufdatum: picomatch bis 31.12.2026) und Lizenzen.
   - **Semgrep:** Open-Source-CLI exakt gepinnt per `pip` (PyPI ist erreichbar), Telemetrie aus (`--metrics=off`). Die Registry semgrep.dev ist gesperrt, daher Regeln per `git clone` gepinnt, nur im Scratchpad. Trail-of-Bits-Skills sind nicht übernommen (`docs/SKILL-AUDIT.md`, Zeilen 10–13).
   - **ZAP-Baseline:** braucht Docker, das im Container fehlt. Dann als „nicht ausführbar" dokumentieren (Betreiber bzw. CI), Ersatzprüfungen mit eigenem Skript.
   - Supply-Chain: Lockfile, `ignore-scripts`, Pins, Dependabot.
   - Container-Härtung (`Dockerfile`, `compose.prod.yml`) statisch prüfen.
   - Neue SEO-Endpunkte (`robots.txt`, `llms.txt`, `/og/…`) und JSON-LD-Ausgabe (Escaping von `</script>`) mitprüfen.
3. **Offene Punkte aus Phase 6 einplanen:**
   - P6-N-3 (backend-api, `src/lib/security/body.ts`),
   - P6-I-1…5 (Docker-Digest-Pin, `pids_limit`, Log-Rotation, Dependabot für Docker; Chunked > 25 MiB → 413; XHR bei frühem 4xx; Slot-Rotation; Modus B ohne Content-Length),
   - `docs/DEPLOYMENT.md:15` Messwerte (architect).
4. **Fixes** über die zuständigen Agenten (backend-api, architect, page-builder …), höchstens 2–3 parallel im Worktree. Danach Nachprüfung durch security-auditor, so oft wie nötig.
5. **Prüfen:**
   - `npm ci`, `npm test`, `npm run check`, `npm run build:staging`,
   - `licenses -- --check`, `trend-schema -- --check`, `scan:wording`, `npm run audit`,
   - E2E komplett mit `E2E_MAILPIT=emulator`.
6. **Abschluss:** `8-zusammenfassung.md`, Push, neue Übergabe für Phase 9, **neue Session für Phase 9**.

## Offen aus Phase 7 (Details in `7-zusammenfassung.md`)
- Fachfakten der Ratgeber und FAQ (DIN 18015-3, NAV § 19 / § 14a EnWG, DGUV-V3-Fristen, Vinyl/Parkett) vor einer Veröffentlichung gegen Primärquellen prüfen. Bis dahin stehen sichtbare Platzhalter-Prüfvermerke (B1, akzeptiert, Launch-Check blockiert).
- Link auf `/ratgeber/` in Navigation oder Footer, sobald `ratgeber_anzeigen` aktiv ist (page-builder/design-system).
- `astro sync` in Worktrees unter `.claude/` (architect).
- Stichpunkte für `docs/SEO-START.md` in `7-seo-specialist.md` (docs-writer, Phase 9).

## Offen aus Phase 6 (Details in `6-zusammenfassung.md`)
- **P6-N-3 (Low, backend-api, spätestens Phase 8):** `TeilZaehler` in `src/lib/security/body.ts:146-148`/`:213` prüft einen offenen Kopfblock am Body-Ende nicht und erkennt `\r\r\n` nicht. Fix-Vorschlag: `ende()` in `leseBody`, CR ohne LF bzw. LF ohne CR ablehnen. Auditor-Skripte `q2.ts`/`q3.ts` lagen im Scratchpad (flüchtig), die Beschreibung steht in `6-security-auditor.md`.
- **Info P6-I-1…5** für Phase 8: Docker-Digest-Pin, `pids_limit`, Log-Rotation, Dependabot für Docker; Chunked > 25 MiB → 400 statt 413; XHR bei frühem 4xx; Slot-Rotation über viele IPs; Modus-B-Antwort ohne Content-Length.
- **Container:** Echter `docker build` und ein Container-Lauf unter Last fehlen (Phase 8 bzw. Betreiber). Bis dahin 1536m. `docs/DEPLOYMENT.md:15` hat veraltete Messwerte (architect, nebenbei).
- **Viewer:** Stack-Fehler bei einer Knotenkette der Tiefe 8000 (Info). `GLB_JSON_MAX` 1 MiB begrenzt sehr große Projekte (planner-export, bei Bedarf).
- **Modus B:** keine Oberfläche, nur gemockt getestet.
- **Ungeprüft:** echte GPU, Firefox/Safari-Bodies, Drag & Drop im Viewer mit echter Maus.

## Offen aus Phase 5
- Farbe `#8c5c00` (senkrechte Installationszonen) als Token übernehmen oder ersetzen (design-system).
- Hero nutzt noch die alte Kern-Schwelle ≤ 4 (motion-3d, niedrig).
- Raum-Knöpfe in der Seitenleiste unter 44 px; optionale Prop `erweiterung` in `Editor2D.tsx` gegenlesen (planner-geometry).
- Elektro-Vorschlag eines Stilpakets setzt keine Punkte automatisch; Möbel in 3D nicht ziehbar; keine Deckenzonen (planner-design, bei Bedarf).
- 60 fps des Planers auf echter GPU messen (Betreiber).

## Offen aus Phase 3/4
- Startseite LCP Lab ~2030 ms: GSAP für die Journey später laden (motion-3d), Mono-Labels über dem Falz (page-builder). Niedrig.
- Nicht rechtwinklige Wandecken in 3D ohne Gehrung (planner-geometry, bei Bedarf). Test-PDF mit JPX-Bild für den pdf.js-Worker nachreichen (planner-geometry).
- `THREE.Clock`-Deprecation-Warnung aus R3F beobachten (motion-3d).
- Texte von Slider und Journey stehen in den Komponenten, nicht im CMS. Nicht entschieden, bei Bedarf Betreiber fragen.
- `WandSchnitt.astro` wird nicht mehr verwendet und kann entfernt werden (page-builder, nebenbei).
- Schritt 3 von „So läuft's ab" zeigt `[[PLATZHALTER: Frist …]]` (Betreiber).

## Bereits entschieden (nicht erneut fragen)
- **Lizenzen:** freigegeben sind lightningcss, y-provider, GSAP, libheif/heic-to und sharp (LGPL). picomatch ist Audit-Ausnahme bis 31.12.2026. `meshoptimizer` (MIT) ist seit Phase 6 dabei. pdf-lib wurde nicht genommen (`pako` „MIT AND Zlib", müsste freigegeben werden).
- **Partner-Hinweis:** Plural bei mehreren Partner-Gewerken.
- **Pflicht-Häkchen** in Kontakt- und Planer-Formular: bedeutet Kenntnisnahme (Art. 6 Abs. 1 lit. b/f), keine Einwilligung.
- **Keystatic:** Rechtstexte bleiben drin, Inhalte ohne GFM-Tabellen.
- **Layout:** Header und Footer gehören design-system, page-builder darf sie erweitern.
- **Upload-Mindestrate:** 64 KB/s nach 5 s.
- **3D-Hero:** Poster für Software-Renderer, Start nach Interaktion bzw. 2 s nach `load`.
- **CSS bis 20 KB inline** mit CSP-Hash. `/raumplaner/` lädt sein CSS (~30 KB) als Datei.
- **Texturen:** WebP statt KTX2. Projektmodell v2 ist der Vertrag.
- **Trend-Pakete:** feste Begriffe, monatliche Routine nur als PR.
- **Planer-Versand (Phase 6):**
  - nur JSON (406 ohne Accept),
  - kein Client-PDF; der Server erzeugt die Zusammenfassung selbst,
  - die Bestätigung trägt nur das PDF, ohne Kundennachricht,
  - v1-Projekte lehnt der Server ab (der Client sendet immer v2).
- **Modus B:** nur mit `features.floorplan_ai: true` und `MISTRAL_API_KEY`, keine Variable `FLOORPLAN_AI`.
- **Docker:** Secrets nie als Build-Argument; `LAUNCH_SECRETS=laufzeit` im Build, der Server prüft beim Start.

- **SEO (Phase 7):** Regionen und Ratgeber erscheinen im Staging als Entwurf (Banner, `noindex`), in der Produktion nur freigegeben (Regionen nur mit bestätigtem Ort). Die Staging-`robots.txt` sperrt alles. `erreichbarkeit` ist vorerst nur `contactPoint.hoursAvailable`. `fontkitten` (MIT) und eine statische Archivo-Instanz (OFL) dienen den OG-Bildern. Sichtbare Prüfvermerke in FAQ sind akzeptiert.

## Offen beim Betreiber (gesammelt, Klärung am Ende von Phase 9; die Arbeit läuft mit Platzhaltern weiter)
- **Sanitär/Heizung und Parkett:** als Partner-Gewerk aufnehmen oder weglassen?
- **Rechtliches** (`docs/agent-reports/2-legal-compliance.md`):
  - Vertragsmodell (Generalunternehmer oder Direktvertrag),
  - HWK-Abgrenzung und § 7 Abs. 2 HwO,
  - Eintragung und Meister je Partnerbetrieb,
  - eGbR/Register,
  - Kleinunternehmerregelung,
  - Beschäftigtenzahl,
  - Hoster/SMTP/Mistral samt Auftragsverarbeitungsverträgen.
- **Mistral (Modus B):** EU-Verfügbarkeit des Modells bestätigen, AVV abschließen, Key nur bei Bedarf.
- **Bestätigungs-Mail:** Sie enthält ein vom Server erzeugtes PDF (Briefing 7.4). Restrisiko: Projekt- und Raumnamen (≤ 40/30 Zeichen) erscheinen darin. Alternative wäre eine Bestätigung ohne Anhang. Zur Kenntnis.
- **Mail-DNS:** raumstrom.de hat zurzeit weder SPF noch DMARC. Das sind 2 offene Launch-Punkte, DKIM-Selector des Mail-Anbieters (`DKIM_SELECTOR`).
- **Echte Logo-Datei** und **Kontakt in `security.txt`**.
- **Angebotsfrist** für „So läuft's ab".
- **Deployment** (`docs/DEPLOYMENT.md`):
  - Reverse-Proxy setzt Host und `X-Forwarded-Proto: https`, hinter TLS-Proxy `TRUST_PROXY=true`.
  - Rate-Limit und Replay-Schutz wirken nur bei einer Instanz.
  - Container 1,5 GB, bis ein Lauf 1 GB belegt.
- **Phase 7 (neu):**
  - Ist `firma.erreichbarkeit` die Öffnungszeit oder nur telefonische Erreichbarkeit? Zurzeit nur `contactPoint.hoursAvailable`.
  - Regionen: welche Orte werden wirklich bedient (`bestaetigt`)? Anfahrt, Erfahrungswerte und Referenzen je Ort, Netzbetreiber je Ort. Werneck, Gochsheim und Bad Kissingen sind noch dünn.
  - Ratgeber: Autoren (`christian-maul`, `jernar-kassimov`) bestätigen; Vorgehen bei Asbestverdacht; Prüfbefugnis für den Prüfservice (DGUV V3).
  - KI-Crawler in `robots.txt` zulassen oder sperren (zurzeit keine Regeln).
- **Sicherungs-Branches** löschen: `wip/phase4-planner`, `wip/phase5-planner-design`, `wip/phase6-planner-export`, `wip/phase6-backend-api`, `wip/phase6-architect`, `wip/phase6-fix-planner-export`, `wip/phase6-fix-architect` (Inhalt in `main`).

## Weiter verschoben
- Dependabot-Branch `origin/dependabot/npm_and_yarn/test-tools-…`: prüfen und als PR-Lauf behandeln, nicht blind mergen.
