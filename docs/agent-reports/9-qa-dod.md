# Phase 9 · Abschlussprüfung gegen die Definition of Done (qa-verifier)

Stand: `main` @ `5b7a767`. Der Hauptcheckout ist unverändert (`git status` leer). Gebaut wurde nur in Scratchpad-Kopien.

Prüfgrundlage:
- Staging-Build `dist-qa` (Kopie des Orchestrators), Server auf Port 4800 mit eigenen Test-Secrets (verschieden, ≥ 32 Zeichen).
- Zusätzlich zwei eigene Builds aus `git archive 5b7a767` im Scratchpad:
  - `qa9-prod`: Produktions-Modus über `node scripts/astro.mjs build`, also ohne Launch-Check, mit den Platzhaltern. Server auf Port 4801.
  - `qa9-exp`: Staging-Build mit geänderten Test-Werten in `firma.yaml`, `features.yaml` und `team` (nie committet). Server auf Port 4802.

Werkzeuge: Playwright 1.63 (Chromium 1243), `@axe-core/playwright` 4.14, Lighthouse 13.6 (Mobile-Standardprofil), `gh` (nur lesend).

## Frische Belege (selbst ausgeführt)

| Befehl / Prüfung | Ergebnis |
|---|---|
| `npm test` (Kopie `qa9-prod`) | `Test Files 57 passed (57)`, `Tests 727 passed (727)`, Hook-Test `# pass 7`, `# fail 0`, exit 0 |
| `npm run audit` | `npm audit: critical 0, high 0, moderate 0, low 0.` exit 0 |
| `npm run licenses -- --check` | `Lizenzen ok (599 Pakete).` exit 0 |
| `npm run trend-schema -- --check` | `Trend-Schema aktuell.` exit 0 |
| `npm run scan:wording` | `Wording-Scan: keine verbotenen Begriffe gefunden.` exit 0 |
| `LAUNCH_DNS=aus npm run build` (Kopie) | exit 1: `Launch-Check: 139 offene(r) Punkt(e), 0 Fehler.` und `Produktions-Build abgebrochen.` |
| `RAUMSTROM_STAGING=1 node scripts/check-launch.mjs` | `Produktions-Build abgebrochen: RAUMSTROM_STAGING="1" ist in der Umgebung gesetzt.` |
| `npm run platzhalter` (Kopie), danach `diff` ohne Kopfzeilen gegen das committete `PLATZHALTER.md` | keine Abweichung, die Datei ist aktuell |
| CI-Lauf 46825780378 auf `5b7a767…` (`gh run view`) | `success`. Darin: Typen `0 errors`, Unit `727 passed`, Audit 0, Build-Abbruch greift, Staging-Build ok. **E2E gegen echtes Mailpit** (Container `mailpit … Healthy`): `283 passed`, `5 skipped` |

Ohne Neulauf übernommen: der E2E-Lauf des Orchestrators mit Emulator (283/5/0). Er stimmt mit dem CI-Lauf überein.

## DoD (Briefing Abschnitt 12) je Punkt

| # | DoD-Punkt | Ergebnis | Beleg |
|---|---|---|---|
| 1 | Lighthouse Mobile: Inhaltsseiten Perf ≥ 90 / A11y 100 / BP 100 / SEO 100. Raumplaner Perf ≥ 70 / A11y ≥ 95 | **bestanden** | Alle 45 Seiten sind in `9-a11y-perf.md` gemessen. SEO 66 im Staging kommt nur von `robots.txt` `Disallow: /`. Eigene Nachmessung am Produktions-Modus-Build (Port 4801): `/` 98 bzw. 99/100/100/100 (der erste Lauf scheiterte mit `NO_NAVSTART`, zweimal wiederholt). `/leistungen/bad-fliesen/`, `/kontakt/` und `/ueber-uns/` je 100/100/100/100. `/raumplaner/` 100/**100**/100/100, der Fix aus `9-planner-export.md` wirkt also (vorher A11y 99). Damit ist SEO 100 in Produktion jetzt gemessen und nicht mehr nur vermutet. |
| 2 | axe-core 0 Verstöße (WCAG 2.2 AA) | **bestanden** | `9-a11y-perf.md`: 45 Seiten mit 0 Verstößen. Eigene Stichprobe auf `/`, `/leistungen/`, `/leistungen/bad-fliesen/`, `/impressum/`, `/kontakt/`, `/raumplaner/` und der 404-Seite, je mit Reduced Motion bei 390 px und im Standardlauf bei 1280 px: 0 Verstöße, `heading-order` 0, `transition-duration` im Footer `0s`. Der Fix aus `9-design-system.md` (`src/styles/base.css:297-298`) ist damit bestätigt. |
| 3 | 0 Requests an fremde Domains (automatisierter Test) | **bestanden** | `tests/e2e/security.spec.ts:107` (Crawl), in CI grün. Eigene Stichprobe: 12 Seitenaufrufe (6 Seiten × 2 Breiten), Planer mit 3D und Lauf ohne WebGL, insgesamt 0 Fremd-Requests. |
| 4a | Security-Header vollständig | **bestanden** | `curl -I` auf HTML, 404, `/api/csrf` und eine statische Datei, im Staging- und im Produktions-Modus-Build: HSTS, CSP (Seiten mit Hashes, sonst `default-src 'none'`), XFO DENY, nosniff, Referrer-Policy, Permissions-Policy, COOP, CORP. `'wasm-unsafe-eval'` steht nur auf `/raumplaner/`. Der Phase-8-Bericht stimmt damit überein. |
| 4b | ZAP-Baseline ohne High/Medium | **beim Betreiber** | Im Container gibt es kein Docker. Der Befehl steht in `docs/LAUNCH-CHECKLISTE.md` (Abschnitt C). Ersatzprüfungen stehen in `SECURITY-REPORT.md` Phase 8: keine High/Medium-Befunde. |
| 4c | `npm audit` ohne High/Critical | **bestanden** | siehe Tabelle oben, lokal und in CI |
| 5 | `/keystatic` im Produktions-Build nicht erreichbar | **bestanden** | Code: `astro.config.mjs:22-34` lädt Keystatic nur bei `command === 'dev'`, `server/server.mjs:89` antwortet vorab mit 404. Produktions-Modus-Build: `/keystatic`, `/keystatic/`, `/api/keystatic`, `/api/keystatic/github/login` und `/styleguide/` liefern 404. In `dist` gibt es weder Datei noch Import mit `keystatic`; der einzige Treffer ist ein Kommentar in einem Rechtstext. Gegenprobe: `astro dev` in der Kopie liefert `/keystatic` mit 200. |
| 6 | E2E: Kontaktformular und kompletter Raumplaner-Flow inkl. Mail mit allen Anhängen (gegen Mailpit) | **bestanden** | CI auf `5b7a767` mit echtem Mailpit: 283 bestanden. Die Anhänge prüfen `tests/e2e/kontakt-api.spec.ts:118`, `tests/e2e/planer-api.spec.ts:114-128` (GLB, 4 Renders, PDF, JSON, Foto; Bestätigung nur mit PDF) und `tests/e2e/planer-export.spec.ts:414` (UI-Flow). |
| 7 | Ohne WebGL und mit `prefers-reduced-motion` voll bedienbar | **bestanden** | `9-a11y-perf.md` (Start, Planer, Viewer, Tastatur). Eigene Stichprobe mobil mit Reduced Motion und abgeschaltetem WebGL: Hero `poster` mit 0 Canvas. Im Planer: Vorlage laden, „3D-Ansicht" zeigt „3D-Ansicht ist in diesem Browser nicht verfügbar … kein WebGL 2", zurück auf 2D-Plan (16 SVG), 0 Skriptfehler. |
| 8 | Wording-Regeln (automatischer Textscan) | **bestanden** | `scan:wording` lokal und in CI grün. Stichprobe über den sichtbaren Text aller HTML-Seiten im Staging: „Meister" kommt nur in „Meister-Partnerbetrieb(e/en)" (329×) und „Meisterpflichtige" (8×, laut `scripts/lib/wording.mjs:6` erlaubt) vor. Keine Treffer für Innung, Fachbetrieb, Sicherheitstechnik, Alarm, Kamera, Festpreis, Preisgarantie, „Nr. 1", „Top". Einmal steht „am besten" als Adverb (`/ratgeber/renovierungsreihenfolge-wohnungskauf/`), das ist kein Superlativ über die Firma. |
| 8b | Gewerke-Kennzeichnung (Briefing 2) | **bestanden** | Skript gegen `gewerke.yaml` und alle 11 Leistungen: Jede Leistung mit Partner-Gewerk zeigt den Hinweis im richtigen Numerus. Ohne Partner sind boden, pruefservice-ladesaeulen und trockenbau, dort fehlt der Hinweis richtigerweise. Die Gewerke-Tabelle auf der Startseite und den Leistungsseiten unterscheidet sichtbar „Eigene Ausführung" und „Meister-Partnerbetrieb". |
| 9 | Docs vollständig (10 Dateien) | **bestanden**, mit Doku-Befunden (siehe unten) | Alle 10 Dateien sind vorhanden. `CLAUDE.md` hat 79 Zeilen und bleibt damit unter der Grenze von 80. `PLATZHALTER.md` ist aktuell. Die 13 Bilder in `docs/img/anleitung/` liegen in Git und sind alle in `ANLEITUNG-BEARBEITEN.md` verlinkt, kein Link ist tot. `LAUNCH-CHECKLISTE.md` deckt Briefing 13, Punkte 1–9, vollständig ab, dazu ZAP, `docker build`, Mail-DNS und getrennte Secrets. |

**Gesamturteil:** Alle prüfbaren DoD-Punkte sind bestanden. Offen beim Betreiber bleiben nur die ZAP-Baseline und der Produktions-Build mit echten Daten (`check:launch` meldet 139 offene Punkte, gewollt). Die Befunde unten betreffen nur die Dokumentation und den Launch-Check-Ablauf. Keiner blockiert die Abnahme.

## Briefing 11 (Bearbeitbarkeit ohne Code), Stichprobe im Experiment `qa9-exp`

| Punkt | Ergebnis | Beleg |
|---|---|---|
| 11.1 `firma.yaml` als einzige Quelle | bestanden | Test-Werte für Telefon, E-Mail und Adresse eingesetzt. Sie erscheinen im Footer (`tel:+499721000000`, „Teststraße 1"), auf der Kontaktseite, im Impressum und im JSON-LD (`telephone`, `streetAddress`, `email`). `check:launch` sinkt von 139 auf 132 offene Punkte. |
| 11.2 Feature-Flags | bestanden | Mit `ratgeber_anzeigen: true` erscheint `/ratgeber/` mit Querverweisen von Leistungsseiten. In der Navigation und im Footer fehlt der Link weiterhin (bekannt aus Phase 7, Befund I-3). |
| 11.3 Team ohne Foto | bestanden, mit Befund N-2 | Die Blueprint-Illustration mit Initialen sieht hochwertig aus (Screenshot `desktop-team-ohne-foto.png`). `src/assets/team/` existiert noch nicht; Keystatic legt den Ordner an (`keystatic.config.ts:281`). |
| 11.4 Texte in Keystatic | bestanden | `astro dev` in der Kopie: `/keystatic` liefert 200. Die Bezeichnungen in der Anleitung stimmen mit `keystatic.config.ts` überein: Firmendaten, Funktionen (Feature-Flags), Gewerke-Matrix, Seitentexte, Stilpakete (Trends), „Ort wird tatsächlich bedient", „Illustrativer Platzhalter", „Formulierung von der HWK geprüft", Rechtstexte nur lesen. |
| 11.5/11.8 Platzhalter, `PLATZHALTER.md` | bestanden | Die Datei ist gruppiert (Annahmen, Rechtliches 48, Kontaktdaten 18, Fotos 4, Texte 62) und aktuell. |
| 11.6 Launch-Check | bestanden | Er listet Platzhalter, Entwurfsvermerke, 11× HWK-Prüfung und fehlende Secrets und endet mit exit 1. `npm run build` bricht ab. Mit `--allow-placeholders` läuft er im Staging durch. |
| 11.7 Anleitung | bestanden, mit Befunden N-3 und I-1 | Alle geforderten Themen sind abgedeckt, mit Screenshots, auf Deutsch und gut verständlich: kurze Sätze, jeder Befehl in einem eigenen Kasten, Fachbegriffe erklärt. |

## Seiten im Browser (1280 px und 390 px, deviceScaleFactor 1)

Geprüft wurden: Startseite, `/leistungen/bad-fliesen/`, `/kontakt/`, `/raumplaner/` (Start, 2D mit Vorlage, 3D per SwiftShader, mobil ohne WebGL), `/impressum/`, 404 (`/gibtsnicht/`), dazu mobiles Menü, Footer und `/ueber-uns/` ohne Foto.
- Alle Seiten antworten mit dem erwarteten Status (404 mit Status 404). Es gibt genau eine h1, keinen horizontalen Überlauf und 0 Skriptfehler. Die einzige Konsolenmeldung ist die 404-Antwort der 404-Seite selbst.
- `noindex` steht auf Impressum (Entwurf) und 404. Auf `/impressum/` zeigt das Staging das Entwurfsbanner und 23 sichtbare Platzhalter. Der Produktions-Modus-Build zeigt stattdessen „Dieser Text wird derzeit erstellt …" mit `noindex`, die Entwurfsregel greift also.
- Produktions-Modus-Build: Die Sitemap hat 20 URLs, ohne Regionen, Ratgeber und Styleguide. `robots.txt` enthält `Allow: /`, `Disallow: /api/` und die Sitemap. Die Links „Orte im Einzugsgebiet" erscheinen nur im Staging, solange kein Ort bestätigt ist. Interne Links und Ressourcen in beiden Builds: 38 bzw. 54 Pfade geprüft, alle liefern 200.
- Optisch habe ich keine Mängel gefunden. Leere Flächen in den Ganzseiten-Screenshots (gepinnte Journey, Footer mit `content-visibility`, eingeblendeter Skip-Link bzw. Header mitten auf der Seite) entstehen nur bei der Ganzseiten-Aufnahme. Gezielte Aufnahmen am Viewport zeigen Footer, Hero und Skip-Link korrekt.
- Hinweis: Das Datei-Feld im Kontaktformular zeigt in Headless-Chromium „Choose Files". Das ist die native Beschriftung des Browsers und richtet sich nach dessen Sprache, nicht nach der Seite. Kein Befund.

Screenshots (nur Scratchpad): `/tmp/claude-0/-home-user-raumstrom-website/4537112c-a81e-57a9-97dc-973ad97aa92e/scratchpad/qa9/shots/` (Viewport- und Ganzseiten-Aufnahmen, `desktop-planer-3d.png`, `mobil-planer-ohne-webgl.png`, `desktop-team-ohne-foto.png`) und `…/qa9/tiles/` (Ganzseiten-Aufnahmen in Stücken).

## Befunde

Schwere: mittel = Betreiber kann falsch handeln oder hängt fest; niedrig = Unstimmigkeit in der Doku; Info = Hinweis.

| ID | Schwere | Ort | Befund | Status | Zuständig |
|---|---|---|---|---|---|
| N-1 | mittel | `docs/DEPLOYMENT.md:182`, `.env.example:10`, `Dockerfile:60` | Der Einzelbefehl `docker run … --env-file .env …` übernimmt `HOST=127.0.0.1` aus der `.env`, die nach Vorlage `.env.example` angelegt wurde. Laufzeit-Variablen überschreiben das `ENV HOST=0.0.0.0` des Images. Der Server hört dann nur auf dem Loopback im Container. Der Healthcheck im Container meldet `healthy`, über `-p 127.0.0.1:8080:8080` ist er aber nicht erreichbar. `compose.prod.yml:11` setzt `HOST: 0.0.0.0` ausdrücklich und ist nicht betroffen. Fix: im `docker run` `-e HOST=0.0.0.0 -e PORT=8080` ergänzen oder in `.env.example` und `DEPLOYMENT.md` darauf hinweisen. | belegt per Konfiguration (Docker-Vorrangregel), nicht mit Docker ausgeführt | backend-api (Docker-Doku), docs-writer |
| N-2 | mittel | `scripts/lib/launch-check.mjs:119-123`, `docs/ANLEITUNG-BEARBEITEN.md:136`, `docs/LAUNCH-CHECKLISTE.md:38` | Jeder Ort mit `bestaetigt: false` ist ein offener Launch-Punkt, auch wenn RAUMSTROM ihn gar nicht bedient. Die Meldung lautet nur „bestätigen, dass der Ort bedient wird". Keine Doku sagt, dass nicht bediente Orte aus der Liste zu entfernen sind. Folge: Der Betreiber kommt nicht auf 0, oder er bestätigt Orte gegen die Wahrheit. Bestätigte Orte erscheinen dann im Footer, in `areaServed` und als Regionsseite, also eine irreführende Angabe. Fix: Meldung „bestätigen oder aus der Liste entfernen" und einen Satz in Anleitung und Checkliste. | belegt (Code + Launch-Check-Ausgabe) | architect (Meldung), docs-writer |
| N-3 | niedrig | `docs/DEPLOYMENT.md:24-36` | Reihenfolge in „Vor dem ersten Start": `check:launch` (Schritt 2) und `npm run build` (Schritt 3) kommen vor dem Anlegen der `.env` (Schritt 4). Der Launch-Check verlangt aber die Secrets aus `.env` (Ausgabe „Technik (7) … ALTCHA_HMAC_KEY: fehlt (.env)"), also scheitern Schritt 2 und 3 zwangsläufig. Fix: `.env` als Schritt 2. | belegt | docs-writer |
| N-4 | niedrig | `docs/ANLEITUNG-BEARBEITEN.md:203`, `src/content/team/*.yaml:4` | Team ohne Foto: Der Platzhalter in `foto_alt` blockiert den Launch-Check (Gruppe „Fotos"), obwohl kein Foto da ist. Die Anleitung sagt nicht, dass das Feld ohne Foto leer bleiben darf. Getestet: `foto_alt: ""` wird angenommen, ein offener Punkt weniger, die Seite zeigt die Illustration. Fix: Satz in der Anleitung, oder der Launch-Check zählt `foto_alt` nur, wenn `foto` gesetzt ist. | belegt (Experiment) | docs-writer oder architect |
| N-5 | niedrig | `docs/ANLEITUNG-BEARBEITEN.md:329`, `:341`, `:343`, `:353` | Unstimmigkeiten in Abschnitt 12 und 13: „Der Befehl hinter der Zeile nennt die Datei" (gemeint ist die Dateiangabe). Abhaken mit `[x]` steht neben „Ändern Sie diese Datei nie von Hand"; der nächste Lauf überschreibt die Häkchen. „Die Liste enthält keine Einträge zum Server (`.env`)" widerspricht `PLATZHALTER.md:12`. Laut Abschnitt 13 hat `check:launch` „dieselben Gruppen", tatsächlich kommt „Technik" dazu und „Zu bestätigende Annahmen" fehlt. | belegt | docs-writer |
| N-6 | niedrig | `docs/DEPLOYMENT.md:311` | `docker logs raumstrom-website`: Einen Container dieses Namens gibt es nicht. Compose nennt ihn `raumstrom-web-1`, `docker run` ohne `--name` vergibt einen Zufallsnamen. Fix: `docker compose -f compose.prod.yml logs` bzw. `--name raumstrom-website` im `docker run`. | belegt per Konfiguration | docs-writer |
| N-7 | niedrig | `docs/DEPLOYMENT.md:78-84` gegen `:108-110` | Das nginx-Beispiel enthält weder `client_max_body_size 26m;` noch `proxy_read_timeout`/`proxy_send_timeout` ≥ 60 s, obwohl der Text beides verlangt. Der nginx-Standard von 1 MB würde Foto- und Planer-Uploads mit 413 abweisen, wenn jemand das Beispiel kopiert. | belegt (Doku), nginx-Standard laut Doku | docs-writer |
| I-1 | Info | `docs/SKILL-AUDIT.md:3` | Die Kopfzeile sagt noch „Offen: Zeile 6–8 (SEO, Anpassung in Phase 1)". Erledigt ist das im Abschnitt „Phase 7" desselben Dokuments. | belegt | docs-writer |
| I-2 | Info | Projektstamm | Es gibt keine `README.md` im Stamm, die Startseite des Repos bleibt leer. Ein Verweis auf `docs/README.md` und die Anleitung würde dem Betreiber helfen. | belegt | docs-writer |
| I-3 | Info, bekannt | Header/Footer | Auch mit `ratgeber_anzeigen: true` gibt es keinen Link auf `/ratgeber/` in Navigation oder Footer (Phase 7, in `SEO-START.md` erwähnt). | belegt (Experiment) | design-system / page-builder |
| I-4 | Info, bekannt | `scripts/astro.mjs` | `node scripts/astro.mjs build` erzeugt einen Produktions-Build ohne Launch-Check. So habe ich `qa9-prod` gebaut. Der Weg ist nicht dokumentiert, `npm run build` und das Dockerfile prüfen korrekt. Bereits als Info aus Phase 8 bekannt. | belegt | architect |

## Nicht geprüft / Grenzen

- ZAP-Baseline, `docker build` und Container unter Last: kein Docker. Das gehört in die Launch-Checkliste beim Betreiber.
- Produktions-Build mit echten Daten: Der Launch-Check ist absichtlich rot. Mein Produktions-Modus-Build umgeht ihn und enthält Platzhalter. Er diente nur zur Prüfung von Keystatic-404, Sitemap, robots und Lighthouse-SEO.
- Lighthouse habe ich nur für 5 Seiten im Produktions-Modus nachgemessen. Die Vollmessung über alle Seiten stammt aus `9-a11y-perf.md` (vor den zwei Kleinfixes; diese Stellen sind per axe und Lighthouse nachgeprüft).
- Echte GPU, Firefox/Safari, Screenreader, Touch-Gesten: nicht geprüft.
- `npm run check` habe ich nicht lokal wiederholt, belegt ist es über den CI-Lauf auf `5b7a767` mit `0 errors`.

## Nachprüfung (main @ `57be3b9`, 02.12.2026)

Grundlage: Diff `b93d89d..57be3b9` (Doku-Fixes `a55b540`/`57be3b9`, Footer `0b1a303`/`ff0a299`), Berichte `9-docs-writer-fixes.md` und `9-page-builder.md`. Im Hauptcheckout nichts gebaut (dort lief E2E); `git status` dort zeigt nur die neuen Screenshots unter `docs/`.

Frische Belege:

| Prüfung | Ergebnis |
|---|---|
| Staging-Build `dist-qa2` (Kopie von `57be3b9`), Server Port 4810 | Footer der Startseite enthält `/ratgeber/`; `GET /ratgeber/` → 200; Link in 47 von 47 HTML-Seiten |
| Playwright 390 px und 1440 px: Klick auf „Ratgeber" im Footer | Ziel `/ratgeber/`, Status 200, 0 Fremd-Requests. Screenshots `screenshots/9-qa-nach/staging-footer-1440.png`, `staging-footer-viewport-390.png`, `staging-ratgeber-390.png`, `staging-ratgeber-1440.png` |
| Produktions-Modus-Build `qa9b-prod` (`git archive 57be3b9`, `node scripts/astro.mjs build`, ohne Launch-Check) | `exit 0`. `dist/client/ratgeber` existiert nicht, 0 von 30 HTML-Seiten verlinken `/ratgeber/`, Footer: 14 Links ohne Ratgeber |
| Interne Links (eigenes Skript über alle HTML, `/api/` ausgenommen) | Produktion: 950 Links, 0 tot. Staging: 1720 Links, 0 tot |
| `npm test` (Kopie `qa9b-prod`) | `Test Files 58 passed (58)`, `Tests 731 passed (731)`, Hook `# pass 7`, `# fail 0`, exit 0 (enthält `tests/unit/footer-ratgeber-link.test.ts`) |
| `npm run scan:wording` (Kopie) | `Wording-Scan: keine verbotenen Begriffe gefunden.` |
| `LAUNCH_DNS=aus node scripts/check-launch.mjs` (Kopie) | `Launch-Check: 139 offene(r) Punkt(e), 0 Fehler.` und Abbruch wie zuvor |
| Links/Pfade in `README.md`, `docs/README.md`, `DEPLOYMENT.md`, `ANLEITUNG-BEARBEITEN.md`, `LAUNCH-CHECKLISTE.md`, `SKILL-AUDIT.md` | alle Markdown-Links auflösbar (Dateien und Anker). Nicht vorhanden nur `src/assets/team/` (bekannt, legt Keystatic an, siehe 11.3) und `QUELLE.md` in `SKILL-AUDIT.md` (Gattungsname je Skill-Ordner) |
| `WandSchnitt` / `data-hero-visual` in `src`, `tests` | keine Treffer mehr |

### Befunde aus der Erstprüfung

| ID | Behoben | Beleg |
|---|---|---|
| N-1 | ja | `docs/DEPLOYMENT.md:203` enthält `--env-file .env -e HOST=0.0.0.0`, Erklärung `:206`, Problemzeile `:336`. Nicht mit Docker ausgeführt (kein Daemon) |
| N-2 | ja (Doku), Meldung unverändert | `ANLEITUNG-BEARBEITEN.md:136-139` (bestätigen oder löschen, nicht gegen die Wahrheit bestätigen), `:246-248`, `LAUNCH-CHECKLISTE.md:38`. Die Aussage „veröffentlichte Regionsseite ohne bestätigten Ort bricht ab" stimmt mit `src/lib/seo/seiten.ts:35-36`. Die Launch-Check-Meldung `scripts/lib/launch-check.mjs:122` lautet weiter nur „bestätigen, dass der Ort bedient wird"; der architect-Teil des Fix-Vorschlags ist offen (optional, Doku deckt es ab) |
| N-3 | ja | `DEPLOYMENT.md:24-50` (nach `npm ci`): `.env` anlegen, `check:launch`, `build`, `npm start`. Verweis „Abschnitt 5" zeigt auf „5. Secrets" (`:149`) |
| N-4 | ja (Doku) | `ANLEITUNG-BEARBEITEN.md:210`. Platzhalter in `src/content/team/*.yaml:4` bleibt bis der Betreiber ihn leert (so beabsichtigt) |
| N-5 | ja | `ANLEITUNG-BEARBEITEN.md:348-352` (Dateiangabe, keine Häkchen, `.env`-Zeile stimmt mit `PLATZHALTER.md:12`), `:362` Gruppen stimmen mit `KATEGORIEN` in `scripts/lib/launch-check.mjs:17`. Neue Unschärfe siehe NP-2 |
| N-6 | ja | `DEPLOYMENT.md:203` `--name raumstrom-website`, `:335` getrennt für `docker run` und Compose |
| N-7 | ja, mit NP-1 | nginx `DEPLOYMENT.md:84-87` (`client_max_body_size 26m` = 26 MiB ≥ 25 MiB, Timeouts 65 s ≥ Server 60 s). Caddy siehe NP-1 |
| I-1 | ja | `SKILL-AUDIT.md:3` |
| I-2 | ja | `README.md` neu, Befehle stimmen mit `package.json` überein, `"license": "UNLICENSED"` (`package.json:6`) |
| I-3 | ja | Footer-Link nur bei erzeugter Seite: `navigation.ts:34-36` nutzt dieselbe Regel `ratgeberErzeugt` (`src/lib/seo/seiten.ts:43-45`) wie `src/lib/seo/daten.ts:33`. Staging sichtbar und funktionierend, Produktion ohne toten Link (siehe Belege) |
| I-4 | nein (nicht beauftragt) | unverändert, Info für architect |

### Neue Befunde

| ID | Schwere | Ort | Befund | Zuständig |
|---|---|---|---|---|
| NP-1 | niedrig | `docs/DEPLOYMENT.md:108` | Caddy `max_size 26MB` sind 26 000 000 Byte: Caddy parst mit go-humanize (`modules/caddyhttp/requestbody/caddyfile.go:41` `humanize.ParseBytes`, dort `"mb": MByte = 1000²`, `"mib": MiByte`). Der Planer erlaubt `25 * MiB` = 26 214 400 Byte (`planer-schnittstelle.ts:87`, `astro.config.mjs:177`). Planer-Anfragen zwischen 26,0 MB und 25 MiB würden von Caddy mit 413 abgewiesen, obwohl der Server sie annimmt. Fix: `max_size 26MiB` (passt dann zu nginx `26m`) | docs-writer |
| NP-2 | niedrig | `docs/ANLEITUNG-BEARBEITEN.md:365` | „Diese Hinweise stehen am Ende und blockieren nicht. Ein fehlender Eintrag blockiert aber den Build." widerspricht sich. Laut `scripts/lib/launch-check.mjs:196-216` und `scripts/check-launch.mjs:26-31` ist ein fehlender SPF/DKIM/DMARC-Eintrag ein offener Punkt in der Gruppe Technik (blockiert); nur nicht prüfbare Fälle (offline, `LAUNCH_DNS=aus`) stehen am Ende unter „Hinweise (blockieren nicht)". Fix: so formulieren | docs-writer |
| NP-3 | Info | `docs/ANLEITUNG-BEARBEITEN.md:367-368` | Leerzeile vor „Für eine Vorschau mit offenen Punkten …" fehlt, Markdown fügt beide Absätze zusammen | docs-writer |
| NP-4 | Info | `src/components/layout/Footer.astro:6`, `:9` | zwei getrennte Importe aus `lib/content/index.ts` (`getFirma, isPlaceholder` und `getFeatures`), rein kosmetisch | page-builder |

Hinweis zum Screenshot: Ein Element-Screenshot des Footers bei 390 px zeigte den Skip-Link und den Header über dem Footer. Das ist ein Artefakt des Playwright-Element-Screenshots (Skip-Link laut `getBoundingClientRect` bei `top: -53,8`, nicht fokussiert). Ersetzt durch den Viewport-Screenshot `staging-footer-viewport-390.png`, kein Befund.

Nicht geprüft: `docker run`, nginx und Caddy nicht ausgeführt (nicht installiert); Keystatic-Löschen eines Orts nicht im Browser nachgeklickt.

### Gesamturteil Nachprüfung

**Bestanden.** N-1 bis N-7, I-1, I-2 und I-3 sind behoben (N-2 in der Doku; die Launch-Check-Meldung ist ein optionaler architect-Rest). Der Footer-Link funktioniert im Staging und erzeugt in der Produktion keinen toten Link. Durch die Änderungen ist kein Mangel an Seiten, Links oder Tests entstanden. Neu sind zwei niedrige Doku-Befunde (NP-1 Caddy-Einheit, NP-2 DNS-Satz) und zwei Info-Punkte. Keiner davon blockiert die DoD.
