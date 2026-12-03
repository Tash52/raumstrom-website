# Übergabe an die nächste Session

Stand: 03.12.2026. **Phase 0–10 abgeschlossen.** Phase 10 hat die Betreiber-Antworten vom 02.12.2026 eingearbeitet: `docs/BETREIBER-ANTWORTEN.md`, Zusammenfassung in `docs/agent-reports/10-zusammenfassung.md`. Technisch ist die Website launchbereit. Es fehlen Betreiberdaten, die Rechtsprüfung und die Schritte aus `docs/LAUNCH-CHECKLISTE.md`. `npm run build` bricht ab, bis `npm run check:launch` grün ist. Stand dieses Commits: 30 offene Punkte, alle beim Betreiber oder beim Deployment.

**Nächster Schritt:** Es ist keine weitere Bauphase geplant. Der Betreiber erledigt die Punkte unter „Offen beim Betreiber“.
- Daten trägt er selbst per Keystatic ein, siehe `docs/ANLEITUNG-BEARBEITEN.md`.
- Bringt der Betreiber neue Antworten oder Änderungswünsche, startet er eine neue Session mit dem Auftrag: „Übergabe lesen, Antworten über die zuständigen Agenten einarbeiten.“
- Diese Session legt zu Beginn die stündliche geplante Aufgabe an (siehe unten). Am Ende deaktiviert sie diese wieder.

## Arbeitsweise (vom Betreiber festgelegt)
- **Delegieren:** Der Orchestrator gibt die Arbeit an `.claude/agents/`. Wer baut, prüft nicht.
- **Parallelität:**
  - Höchstens 2–3 bauende Agenten gleichzeitig, jeweils mit `isolation: worktree`. Worktree-Branches nach dem Merge entfernen.
  - Ein einzelner kleiner Auftrag ohne Build darf im Hauptcheckout laufen, etwa Gegenlesen mit Bericht.
  - **Worktrees zweigen von `origin/main` ab, nicht vom lokalen Arbeits-Branch.** Jeder Agent führt deshalb zuerst `git merge --no-edit <arbeits-branch>` aus und legt `ln -s <hauptcheckout>/node_modules node_modules` an (Phase 10).
- **Nach jeder Phase bzw. Einarbeitungsrunde:**
  - Build und Tests grün,
  - unabhängige Abnahme,
  - Fixes durch die bauenden Agenten,
  - Nachprüfung, so oft wie nötig,
  - Commit und Push auf `main`,
  - Zusammenfassung `docs/agent-reports/<phase>-zusammenfassung.md`.
- **Jede neue Phase läuft in einer eigenen, neuen Session** (Wunsch des Betreibers, spart Tokens). Am Ende:
  1. diese Datei neu schreiben und pushen,
  2. eine neue Session mit `create_session` nur eröffnen, wenn eine nächste Phase feststeht,
  3. die eigene stündliche geplante Aufgabe „nach Limit-Reset fortsetzen“ deaktivieren (`list_triggers`, `update_trigger enabled=false`),
  4. die eigene Arbeit anhalten.
- **Automatisch weiterarbeiten nach Limit-Reset:** Jede Session legt zu Beginn mit `create_trigger` eine stündliche geplante Aufgabe in die eigene Session an. Sinngemäß: „Falls durch 5-Stunden- oder Wochenlimit unterbrochen: Stand prüfen, Agenten mit SendMessage fortsetzen; sonst nichts tun.“
- **Offene Fragen an den Betreiber sammeln** und nur stellen, wenn sie den Ablauf blockieren. Neue Fragen unten ergänzen.
- **Anhalten nur bei:** Kosten, externen Konten, neuen Skills oder Plugins, nicht freigegebenen Lizenzen oder echten Blockern.
- **Berichte:** Agenten melden in höchstens 15 Zeilen, Details stehen in `docs/agent-reports/`.
- **Nutzungslimit:**
  - Am 5-Stunden-Limit brechen alle Agenten gleichzeitig ab. Ihre Worktrees bleiben mit allen Änderungen erhalten.
  - Nach dem Reset mit SendMessage fortsetzen; das hat in Phase 10 problemlos geklappt.
  - Halbfertiges pushen, denn der Container ist flüchtig.
  - Der Stop-Hook verlangt Commit und Push. Laufende Agentenstände vorher als WIP committen.
- **Vorab-Kleinaufträge**, die ein Datenmodell oder eine Schnittstelle festlegen, vor dem parallelen Bauen erledigen.
- **Remote-Branches** lassen sich aus dem Container nicht löschen. Sicherungs-Branches dem Betreiber nennen.
- **Berechtigungen:** Was das Berechtigungssystem einem Agenten verweigert, zum Beispiel `pkill` oder das Löschen von Dateien außerhalb des Projekts, holt der Orchestrator nicht auf anderem Weg nach. Er meldet es dem Betreiber. Agenten beenden ihre Server über die PID.

## Tests im Container
- **Mail-Tests ohne Docker:** `E2E_MAILPIT=emulator` startet einen Mail-Emulator auf freien Ports (`tests/e2e/hilfen/mail-emulator.mjs`). Komplette Suite zuletzt (Nachprüfung Phase 10): 307 bestanden, 7 absichtlich übersprungen, 0 rot. Die CI nutzt echtes Mailpit.
- **Isolierte Läufe:** mit `E2E_PORT`/`E2E_DIST`, Mailpit-Ports über `E2E_MAILPIT_SMTP`/`E2E_MAILPIT_API`. Prüfer arbeiten in einer Scratchpad-Kopie mit eigenen Ports. Nicht bauen, während Prüfer messen.
- **Reflow prüfen:** mit festem Viewport (320×640) ohne Geräteprofil. Im Pixel-7-Profil wächst `innerWidth` mit, ein Überlauf fällt dort nicht auf (Phase 10).

## Bekannte Restpunkte (nicht blockierend)
- **Phase 10** (Details in `10-zusammenfassung.md`):
  - Überschriften unter 48em können „Meister-Partnerbetriebe“ trennen. Bei Bedarf hilft ein Rehype-Schritt (architect) mit der Klasse `.begriff` (design-system).
  - P10-Q-11 (Info): `besonderheiten` bei Bergrheinfeld und Gochsheim wiederholt einen späteren Satz im Fließtext (content-writer, optional).
  - Auf /kontakt/ steht ein zweiter Link „Zur Datenschutzerklärung“ (page-builder, kosmetisch).
- **Phase 9:**
  - Flags `consent_manager` und `bewertungen_anzeigen` haben keine Wirkung (dokumentiert, bei Bedarf bauen).
- **Phase 8** (Details in `8-zusammenfassung.md`, `docs/SECURITY-REPORT.md`):
  - Es gibt keine High- oder Medium-Befunde.
  - Akzeptiert sind:
    - P6-I-4 (Slot-Rotation),
    - Cross-Site-403 als `text/plain`,
    - der Rest von P8-I-1 (einzelner `X-Forwarded-Host`, betrifft die Proxy-Konfiguration).
- **Phase 7:**
  - Die Ratgeber sind zurückgestellt (`ratgeber_anzeigen: false`).
  - Vor einer Freigabe Fachfakten gegen Primärquellen prüfen: DIN 18015-3, NAV/§ 14a EnWG, DGUV-V3-Fristen. Die Platzhalter blockieren erst, wenn der Schalter an ist.
- **Phase 6:**
  - Viewer: Bei einer Knotenkette der Tiefe 8000 tritt ein Stack-Fehler auf (Info).
  - `GLB_JSON_MAX` von 1 MiB begrenzt sehr große Projekte.
  - Modus B ist nur gemockt getestet; ein echter Mistral-Aufruf fehlt.
  - Nicht geprüft: echte GPU, Firefox- und Safari-Bodies, Drag & Drop mit echter Maus.
- **Phase 5:**
  - Farbe `#8c5c00` als Token übernehmen (design-system).
  - Der Hero nutzt die alte Kern-Schwelle ≤ 4 (motion-3d).
  - Die Raum-Knöpfe in der Seitenleiste sind kleiner als 44 px (planner-geometry).
  - Elektro-Vorschlag, Möbel ziehen in 3D und Deckenzonen gibt es nicht (planner-design, bei Bedarf).
- **Phase 3/4:**
  - LCP der Startseite im Labor etwa 2030 ms; GSAP später laden.
  - Nicht rechtwinklige Wandecken haben in 3D keine Gehrung.
  - Für den pdf.js-Worker fehlt ein Test-PDF mit JPX-Bild.
  - `THREE.Clock`-Deprecation beobachten.
  - Die Texte von Slider und Journey stehen in den Komponenten statt im CMS.

## Bereits entschieden (nicht erneut fragen)
- **Betreiber-Antworten 02.12.2026:** vollständig in `docs/BETREIBER-ANTWORTEN.md`. Kurzfassung:
  - **Firma:** Gesellschafter Christian Maul und Jernar Kassimov, beide vertretungsberechtigt, kein Registereintrag, `info@raumstrom.de` für alles, telefonisch Mo–Fr 7–18 Uhr, Gründung 2027.
  - **Qualifikation:** Handwerksrolle der HWK Unterfranken als Elektrotechniker. Grundlage ist Jernar Kassimov, staatlich geprüfter Techniker der Elektrotechnik, kein Meister.
  - **Vertrag:** Direktvertrag des Kunden mit dem Meister-Partnerbetrieb, RAUMSTROM koordiniert gegen Provision des Partners (offengelegt). Partner werden auf der Website nicht genannt, erst im Angebot.
  - **Gewerke:**
    - Elektroinstallation, Wallbox und Zählerschrank sind „eigen“. Launch-Pflicht: Installateurverzeichnis.
    - Bodenbelag ist eigen, ebenso die Vorarbeiten (Rückbau Sanitärobjekte, Untergrund Parkett).
    - Partner-Gewerke: Sanitär und Heizung, Parkett, Fliesen und Bad, Putz und Stuck, Malerarbeiten.
    - Auf die HWK-Prüfung der Formulierungen verzichtet der Betreiber (`hwk_pruefung_verzicht: true`). `hinweis_hwk_geprueft` bleibt false.
  - **Fristen:** Angebot 5 Werktage, Antwort 2 Werktage, Bindefrist und Zahlungsziel je 14 Tage. Konditionen für Unternehmen nur „auf Anfrage“.
  - **Datenschutz:**
    - Weitergabe an Partner schon zur Kalkulation, mit Hinweis vor dem Absenden.
    - Löschung nach 3 Monaten ohne Auftrag, Protokolle 7 Tage.
    - Die Barrierefreiheitserklärung bleibt, Antwortfrist zwei Wochen.
  - **Inhalte:**
    - Mainfranken, 11 Orte inklusive Würzburg und Kitzingen.
    - Regionalseiten sachlich, ohne Erfahrungswerte und Anfahrtszeiten.
    - Ratgeber zurückgestellt und ohne Autor.
    - Keine Team-Seite, keine Referenzen, keine Fotos.
    - Partner-Seite nur als Kontaktaufforderung.
    - Das Wortlogo ist offiziell.
  - **Asbestverdacht:** Stopp, Gutachter, zugelassene Fachfirma (TRGS 519).
  - **Grundriss-KI:** später einschalten. Die Oberfläche ist fertig, der Schalter steht auf false.
  - **Staging ohne `MAIL_TO_STAGING`** schickt an `info@raumstrom.de`; so belassen.
- **Frühere Entscheidungen (Phase 1–9):**
  - KI-Crawler in `robots.txt` zulassen.
  - Die Bestätigungs-Mail behält das vom Server erzeugte PDF.
  - `firma.erreichbarkeit` gilt nur für `contactPoint.hoursAvailable`.
  - Partner-Hinweis im Plural bei mehreren Partner-Gewerken.
  - Das Pflicht-Häkchen bedeutet Kenntnisnahme, keine Einwilligung.
  - Rechtstexte bleiben im Keystatic, aber ohne GFM-Tabellen.
  - Header und Footer gehören design-system.
  - Upload-Mindestrate 64 KB/s nach 5 s.
  - 3D-Hero mit Poster.
  - CSS bis 20 KB wird inline eingebettet.
  - WebP statt KTX2.
  - Das Projektmodell v2 ist der Vertrag.
  - Trend-Pakete nur per PR.
  - Planer-Versand nur als JSON, das PDF erzeugt der Server.
  - Modus B nur mit Flag und Key.
  - Docker-Secrets nie als Build-Argument.
  - SEO: Staging mit `noindex`, und die Staging-`robots.txt` sperrt alles.
  - Lizenz-Ausnahmen laut `THIRD-PARTY-LICENSES.md`.

## Offen beim Betreiber
- **Domain** raumstrom.de registrieren (Stand 02.12.2026: nicht registriert).
- **Gewerbeanmeldung:** wer meldet an, Rechtsform (Einzelunternehmen oder GbR), Firmierung. Danach Impressum-Variante und `firma.yaml` anpassen.
- **Steuer:** Kleinunternehmerregelung ja/nein, USt-IdNr., W-IdNr.
- **Anschrift und Telefon** per Keystatic eintragen.
- **Verantwortlicher** nach § 18 Abs. 2 MStV mit Anschrift.
- **HWK:** Betriebsnummer laut Eintragungsbestätigung eintragen und den Wortlaut der Berufsbezeichnung laut Zeugnis prüfen.
- **Installateurverzeichnis** eines Netzbetreibers. Pflicht vor dem Launch, danach `installateurverzeichnis_bestaetigt: true`.
- **TÜV-Prüfschein:** genaue Bezeichnung (Prüfservice).
- **Hoster und Mail-Anbieter** samt AVV, danach SPF, DKIM und DMARC laut Anleitung in der Launch-Checkliste.
- **Rechtstexte:** Prüfer beauftragen (Anwalt oder Rechtstexte-Service). Alle 6 Rechtstexte sind Entwürfe.
- **Partnerbetriebe** auswählen, mit Vereinbarung zu Zweckbindung und Löschung weitergegebener Anfragen.
- **Löschfrist:** Fristbeginn „ab letztem Kontakt“ bestätigen.
- **Gegenlesen:** Ortsfakten Kitzingen (Rückgabe der Kasernen 2007, Marshall Heights) und BayLDA-Anschrift (Promenade 18, 91522 Ansbach, nur Sekundärquelle).
- **Barrierefreiheit:** vor dem Launch nachmessen, Datum auf /barrierefreiheit/ anpassen.
- **Modus B:** Mistral-Key und AVV vor dem Einschalten, EU-Verfügbarkeit des Modells bestätigen.
- **Technik** (aus Phase 8/9):
  - erster echter `docker build` mit Container-Lauf unter Last,
  - Digests gegenprüfen,
  - ZAP-Baseline,
  - Proxy-Konfiguration (nginx/Caddy) mit `TRUST_PROXY`,
  - Secrets in `.env` auf dem Server.
- **Branches aufräumen** (nur GitHub, nicht aus dem Container möglich):
  - Sicherungs-Branches `phase-3-motion`, `wip/phase4-planner`, `wip/phase5-planner-design`, `wip/phase6-architect`, `wip/phase6-backend-api`, `wip/phase6-fix-architect`, `wip/phase6-fix-planner-export`, `wip/phase6-planner-export` und `claude/happy-ritchie-3thrao`.
  - Die Phasen-Inhalte stehen in `main`. Die Commits einiger Sicherungs-Branches sind dort nicht als Vorfahren enthalten, weil sie zusammengefasst übernommen wurden. Bei Zweifel vor dem Löschen vergleichen.
- **Dependabot-Branches** (Docker Node 22.23.5, astro, axe-core/playwright, nodemailer, react, test-tools): als PR mit CI prüfen, nicht blind mergen.
