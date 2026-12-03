# Phase 10 · Unabhängige Abnahme „Betreiber-Antworten einarbeiten" (qa-verifier)

Stand: Branch `claude/happy-ritchie-3thrao`, Commit `b63aa08`. Prüfdatum 03.12.2026.

Der Hauptcheckout ist unverändert geblieben: `git status` ist leer bis auf diesen Bericht und `docs/agent-reports/screenshots/10-qa/`. Dort habe ich nichts gebaut. Ausgeführt habe ich nur Leseläufe: Wording, Lizenzen, Trend-Schema, Launch-Check.

Prüfgrundlage:
- `docs/BETREIBER-ANTWORTEN.md`. Sie ist die Definition of Done.
- Die Berichte `docs/agent-reports/10-*.md`.
- `CLAUDE.md` und `docs/AGENTEN-REGELN.md`.

Arbeitsumgebung, alles im Scratchpad `…/scratchpad/qa-10/`:
- `dist/`: Staging-Build `b63aa08`, Kopie vom Orchestrator.
- `repo/`: `git archive b63aa08` mit eigenem `npm ci`.
- `prod/`: eigener Produktions-Modus-Build. Ich habe ihn mit `node scripts/astro.mjs build` gebaut, also ohne Launch-Check und mit Platzhaltern. Er dient nur zur Prüfung der Sichtbarkeitsregeln.
- Eigener Server auf Port 47520 mit Test-Secrets. Die E2E-Läufe hatten eigene Ports.

Werkzeuge: Playwright 1.63 (Chromium) und `@axe-core/playwright` 4.14 mit den Tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa` und `wcag22aa`.

## 1. Frische Belege (selbst ausgeführt)

| Befehl | Ort | Ergebnis (wörtlich) |
|---|---|---|
| `npm ci` | Kopie `repo/` | `added 521 packages, and audited 522 packages in 15s` · `found 0 vulnerabilities` · exit 0 |
| `npm test` | Kopie | `Test Files  62 passed (62)` · `Tests  795 passed (795)` · Hook `# pass 7` `# fail 0` · exit 0 |
| `npm run check` | Kopie | `Result (339 files): 0 errors, 0 warnings, 2 hints` · exit 0 |
| `npm run audit` | Kopie | `npm audit: critical 0, high 0, moderate 0, low 0.` · exit 0 |
| `npm run scan:wording` | Hauptcheckout | `Wording-Scan: keine verbotenen Begriffe gefunden.` · exit 0 |
| `npm run licenses -- --check` | Hauptcheckout | `Lizenzen ok (599 Pakete).` · exit 0 |
| `npm run trend-schema -- --check` | Hauptcheckout | `Trend-Schema aktuell.` · exit 0 |
| `LAUNCH_DNS=aus npm run check:launch` | Hauptcheckout, nur lesend | `Launch-Check: 30 offene(r) Punkt(e), 0 Fehler, 5 ausgeblendet.` · exit 1 (gewollt), Details unter Punkt 3 |
| E2E komplett: `E2E_DIST=<qa-10/dist> E2E_PORT=47511 E2E_MAILPIT=emulator E2E_MAILPIT_SMTP=47512 E2E_MAILPIT_API=47513 npx playwright test` | Kopie gegen `qa-10/dist` | `5 skipped` · `305 passed (4.7m)` · exit 0 |
| Gezielt, mit ausführlicher Ausgabe: `vitest run --reporter=verbose`<br>production-build, backend-api, planer-api, backend-api-altcha-nachweis, export/absenden, planer-ki, launch-check | Kopie | `Test Files  7 passed (7)` · `Tests  130 passed (130)` |
| Produktions-Modus-Build `node scripts/astro.mjs build --outDir qa-10/prod` | Kopie | `[build] Complete!` · exit 0 |

Die 5 übersprungenen E2E-Tests sind dieselben gerätespezifischen Skips wie in Phase 9 (dort 283 bestanden und 5 übersprungen):
- `design-system.spec.ts:107`, `:121` und `:150`;
- `motion-3d.spec.ts:207` und `:225`.

## 2. Bewertung je Prüfpunkt des Auftrags

### Punkt 1: Tests, Typen, Wording, Lizenzen, Trend-Schema, E2E: **bestanden**
Die Belege stehen in Abschnitt 1. Die E2E-Suite ist komplett grün: 305 bestanden, 5 übersprungen (bekannt), 0 Fehler.

### Punkt 2: Entscheidungen aus BETREIBER-ANTWORTEN.md im Build

| Entscheidung | Ergebnis | Beleg |
|---|---|---|
| Gesellschafter, Kammer, Eintragung, Register leer, Versicherung ausgeblendet | bestanden | `dist/client/impressum/`:<br>- „Gesellschafter: Christian Maul und Jernar Kassimov“, beide vertretungsberechtigt;<br>- Handwerkskammer für Unterfranken, Rennweg 3, 97070 Würzburg;<br>- Eintragung Anlage A Nr. 25 HwO mit Platzhalter für die Betriebsnummer;<br>- kein Registerabschnitt, kein Versicherungsabschnitt. |
| Rechtsform und Firmierung offen, Hinweis auf beide Varianten | bestanden | Impressum mit Platzhalter „Rechtsform … bestätigen: GbR … oder Einzelunternehmen“ (`src/content/legal/impressum.md:19`). Firmierung-Platzhalter in `firma.yaml:6`. |
| Erreichbarkeit Mo–Fr 7:00–18:00 | bestanden | Footer, Kontakt „Montag bis Freitag: 7:00–18:00 Uhr“. JSON-LD `OpeningHoursSpecification` Monday–Friday, 07:00–18:00. |
| `info@raumstrom.de` überall | bestanden | `firma.yaml:21-22`, Footer, Kontakt, Impressum, JSON-LD `email` und `contactPoint`. |
| `security.txt` | bestanden | `GET /.well-known/security.txt` (Server 47520): `Contact: mailto:info@raumstrom.de`. |
| Mainfranken | bestanden | Footer und Kontakt: „Wir arbeiten in ganz Mainfranken – von Bad Kissingen bis Würzburg.“ (`firma.yaml:52`). |
| 11 Regionalseiten inkl. Würzburg und Kitzingen | bestanden, mit Hinweisen P10-Q-04 und P10-Q-05 | Staging und Produktions-Modus: `region/` mit 11 Orten. Produktion indexierbar, in der Sitemap (30 URLs, davon 11 Regionen). JSON-LD `areaServed` mit 11 Orten. Keine Anfahrtszeiten, keine Erfahrungswerte im Sinne von „wir kennen, seit Jahren, viele Projekte“. Kein Platzhalter. |
| Elektro „eigen“, kein Partner-Hinweis an Elektro-Leistungen | bestanden | Skript über alle 11 Leistungen gegen `gewerke.yaml`:<br>- `elektro-modernisierung`, `wallbox`, `ladepunkte-unternehmen` und `pruefservice-ladesaeulen` haben keinen Hinweis;<br>- die Gewerke-Tabelle zeigt bei Elektroinstallation, Wallbox und Zählerschrank „Eigene Ausführung“ (Startseite und Leistungsseiten). |
| Partner-Hinweis an Sanitär, Parkett, Fliesen, Putz und Maler | bestanden | Partner-Hinweis im richtigen Numerus:<br>- `boden` (nur Parkett) im Singular;<br>- `bad-fliesen`, `komplettrenovierung`, `wohnung-bezugsfertig`, `renovierung-mieterwechsel` und `waende-decken` im Plural.<br>`trockenbau` hat keinen eigenen Hinweis (richtig, nur eigen). |
| Direktvertrag und Provision widerspruchsfrei | bestanden, mit Befund P10-Q-01 (Datenschutzsatz) | Die Aussage steht in AGB § 1 Abs. 2 und § 4 Abs. 1, 3, 5 und 6, im Impressum („Ausführung von Leistungen“), auf der Startseite, in Über uns und auf allen 6 Leistungen mit Partner-Gewerk, ebenso in den FAQ (Komplettrenovierung „Was enthält das Angebot?“). Ein Volltext-Scan aller Seiten fand nichts zu „aus einer Hand“, „ein Vertrag für“, Subunternehmer, „in unserem Auftrag“ oder Gesamtrechnung: 0 Treffer. |
| Angebot 5 Werktage, Antwort 2 Werktage | bestanden | Startseite „So läuft's ab“ (nach der Besichtigung), Komplettrenovierung-FAQ und Kontakt „in der Regel innerhalb von zwei Werktagen“. |
| Bindefrist und Zahlungsziel je 14 Tage | bestanden | AGB § 2 Abs. 2 und § 6 Abs. 3. |
| Logs 7 Tage, Löschfrist 3 Monate | bestanden | Datenschutz: „Die Logfiles werden nach 7 Tagen gelöscht“ und „spätestens drei Monate nach dem letzten Kontakt“. Der App-Server protokolliert nur Ereignisnamen ohne personenbezogene Daten (`src/lib/security/api.ts:176-178`). |
| Unternehmen, Prüfservice, Partner: Konditionen nur „auf Anfrage“ | bestanden | „Konditionen (und Reaktionszeiten) nennen wir auf Anfrage“ steht auf Für Unternehmen, Mieterwechsel, Prüfservice und Partner. Keine Zahlen. |
| Weitergabe-Hinweis im Kontaktformular mit Anker | bestanden | `#kontakt-weitergabe` ist ein eigener Absatz vor dem Häkchen. `aria-describedby="kontakt-weitergabe"`. Link `/datenschutz/#weitergabe-an-meister-partnerbetriebe`; nach einem echten Klick steht das Ziel-H2 „Weitergabe an Meister-Partnerbetriebe“ im Viewport (1280 und Pixel 7). Screenshots `kontakt-weitergabe-*.png` und `kontakt-weitergabe-ziel-*.png`. |
| Weitergabe-Hinweis im Planer-Formular mit Anker | bestanden | Der Hinweis steht in beiden Schritten:<br>- vor dem Häkchen (`#planer-anfrage-weitergabe`);<br>- vor „Zurück zu den Angaben / Absenden“ (`#planer-anfrage-weitergabe-senden`).<br>Der Link öffnet einen neuen Tab mit `/datenschutz/#weitergabe-an-meister-partnerbetriebe`, das Ziel ist sichtbar. Screenshots `raumplaner-versand-*.png`. |
| Häkchen = Kenntnisnahme | bestanden | Kontakt: „Ich habe die Datenschutzerklärung zur Kenntnis genommen. (Pflichtfeld)“. Planer: „Ich habe die Datenschutzerklärung (öffnet in neuem Tab) zur Kenntnis genommen. (Pflichtfeld)“. Kein Einwilligungstext. |
| Barrierefreiheitserklärung, Frist zwei Wochen, Prüfergebnis | bestanden | `/barrierefreiheit/`: Prüfung vom 2. Dezember 2026, axe und Lighthouse, Grenzen genannt; „Wir antworten in der Regel innerhalb von zwei Wochen“. |
| Team auf `/ueber-uns/` ausgeblendet, keine Personen im JSON-LD | bestanden | Staging und Produktion: keine Teamkarten, nur 5 H2-Abschnitte. JSON-LD-Skript über alle Seiten (Staging 24, Produktion 12 Organisationsknoten): `Personen: keine`, keine Platzhalter, kein Rating. |
| Referenzen nur im Staging | bestanden | Staging: `/referenzen/` mit `noindex`, nicht in der Sitemap. Produktions-Modus: `client/referenzen` existiert nicht, 0 Seiten verlinken `/referenzen/`, im Footer kein Eintrag. |
| Ratgeber ohne Autor | bestanden | Alle 6 Ratgeber zeigen „Von Redaktion RAUMSTROM“, Article-`author` ist die Organisation, Staging mit `noindex`. Produktions-Modus: kein `client/ratgeber`, 0 Links darauf. |
| Asbest-Vorgehen | bestanden | Die Frage kam aus dem Ratgeber-Block (`docs/UEBERGABE.md:119`). Umgesetzt in `/ratgeber/hinter-der-wand-altbau/` und `/ratgeber/renovierungsreihenfolge-wohnungskauf/`: Arbeiten stoppen, Gutachter-Probe, zugelassene Fachfirma nach TRGS 519, RAUMSTROM koordiniert. |
| Prüfservice mit Jernar Kassimov und TÜV-Platzhalter | bestanden | `/leistungen/pruefservice-ladesaeulen/`: Text mit Platzhalter nur für die Scheinbezeichnung (`pruefservice-ladesaeulen.md:30`). Keine DGUV-Fristen. |
| Gründung 2027 | bestanden | Über uns: „RAUMSTROM, gegründet 2027.“ und „2027 von Christian Maul und Jernar Kassimov gegründet“. |
| Über uns: Qualifikation, keine Arbeitgeber, Partner nicht namentlich | bestanden | Über uns: Abschnitt „Qualifikation“; „Die Partnerbetriebe nennen wir Ihnen im Angebot.“ |
| Partner-Seite nur Kontaktaufforderung | bestanden | `/partner/`: Für Handwerksbetriebe gibt es nur „Schreiben Sie uns …“, keine Anforderungen. „Konditionen nennen wir auf Anfrage“ steht nur bei Verwaltungen. |
| Keine Förder- und Normaussagen ohne Quelle | bestanden | Scan der sichtbaren Inhalte außerhalb der Rechtstexte nach Förderung, KfW, BAFA, DIN-Maßen, TAB, WEG, § 14a, kVA, Prüffristen: Treffer gibt es nur in Titeln ausgeblendeter Ratgeber (Staging). Die FAQ zu Installationszonen nennt keine Maße. |
| Nirgends „Meister“ für RAUMSTROM | bestanden | Sichtbarer Text aller Seiten: 0 Treffer für „Meister“ ohne „-Partnerbetrieb“ und 0 für Innung, Fachbetrieb, Sicherheitstechnik, Alarm, Kamera, Festpreis, Preisgarantie, „Nr. 1“, „Top“. Auch im rohen HTML, im JSON-LD und in `llms.txt` gibt es keinen solchen Treffer. Einziger Superlativ-Treffer: „am besten“ als Adverb im ausgeblendeten Ratgeber, bekannt aus Phase 9. |

### Punkt 3: Launch-Check: **bestanden**
Offene Punkte (30), Ausgabe wörtlich gekürzt:
- **Rechtliches (17):**
  - § 19 UStG (`agb.md:67`), Hoster (`datenschutz.md:39`), SMTP-Anbieter (`datenschutz.md:135`);
  - Rechtsform (`impressum.md:19`), Firmierung (`firma.yaml:6`);
  - USt-IdNr. und W-IdNr. (`:29`, `:30`), Betriebsnummer HWK (`:35`);
  - Redaktion § 18 MStV (`:49`, `:50`);
  - 6 Rechtstexte im Entwurf;
  - `[Installateurverzeichnis] … § 13 Abs. 2 NAV …`.
- **Kontaktdaten (5):** Straße, PLZ, Ort, Telefon, Telefon-Anzeige.
- **Texte (1):** TÜV-Prüfschein.
- **Technik (7):** Server-Secrets (keine `.env` im Hauptcheckout, erwartet).

Nicht blockierend:
- „Bei Aktivierung offen“: Ratgeber 3, Referenzen 2.
- Hinweis: „HWK-Prüfung … Der Betreiber verzichtet … 13 Gewerk(e) ungeprüft“.
- Hinweis: „SPF/DKIM/DMARC nicht geprüft“ (offline).

Abgleich mit „Weiter offen beim Betreiber“:
- **Im Launch-Check abgedeckt:** Gewerbe, Rechtsform und Firmierung; Steuer; Anschrift und Telefon; § 18 MStV; Hoster und Mail-Anbieter; Installateurverzeichnis; TÜV-Schein; Rechtstexte-Prüfer.
- **Nur online geprüft:** Domain und Mail-DNS.
- **Bewusst ohne Launch-Punkt:** Partnerbetriebe (werden nicht genannt) und Mistral (Flag aus).

Fälschlich erledigt ist kein Punkt. `hinweis_hwk_geprueft` steht überall auf false (`gewerke.yaml`).

Grenzfall, nur als Hinweis (P10-Q-03): Der Wortlaut der Berufsbezeichnung laut Zeugnis ist nach `10-architect.md` beim Betreiber offen. Er steht ohne Platzhalter in `firma.yaml:37` und blockiert daher nicht. Das hat der architect bewusst so entschieden.

### Punkt 4: Grundriss-KI bei `floorplan_ai: false`: **bestanden**
- `dist/client/raumplaner/index.html` enthält kein `data-planer-ki` (0 Treffer).
- Eigene Browser-Sitzung (1280 und Pixel 7):
  - Vorlage geladen, Versand-Dialog geöffnet;
  - kein Text „Grundriss erkennen / KI-Funktion / Mistral“;
  - 0 Requests auf `/api/floorplan`;
  - einzige API-Anfrage `GET /api/altcha` (Versand-Dialog).
- E2E `planer-ki.spec.ts`: 12/12 grün (6 Tests × chromium/mobile), darunter „Flag aus (Build): keine Spur und keine Anfrage nach Upload und Kalibrierung“.

### Punkt 5: ALTCHA über den gemeinsamen Helfer: **bestanden**
- Den Import aus `src/components/forms/altcha-nachweis.ts` haben genau drei Stellen:
  - `kontakt-formular.ts:5`;
  - `islands/planner/absenden/Absenden.tsx:35`;
  - `islands/planner/ki/GrundrissKi.tsx:12`.
- Ein `.verify(` und `'statechange'` gibt es in `src/` nur im Helfer selbst (`altcha-nachweis.ts:68`, `:72`).
- `src/islands/planner/absenden/altcha-nachweis.ts` ist gelöscht. Restkopien gibt es keine.
- Die gezielten Unit-Tests sind grün: Helfer 10, Absenden 7, KI 11.
- Die drei E2E-Spam-Schutz-Tests sind grün (Kontakt ×2, Planer, KI).

### Punkt 6: Mail-Empfänger: **bestanden**
- **Logik:** `empfaenger()` (`src/lib/security/kontakt-ablauf.ts:79-83`) nimmt `MAIL_TO_STAGING` nur bei `staging` (`STAGING_BUILD`, `build-modus.ts`).
- **Unit-Tests:**
  - `backend-api.test.ts`: „Empfänger: Staging-Build immer MAIL_TO_STAGING (falls gesetzt), Produktion nur firma.yaml“ und „Empfänger je Build (P10) …“;
  - `planer-api.test.ts`: „recipient per build (P10)“.
- **Regressionstest Produktion:** `production-build.test.ts` „ignoriert MAIL_TO_STAGING (Modus beim Build eingesetzt, Log ohne Adresse)“ ist grün. Er baut selbst einen Produktions-Build.
- **E2E Staging:** `kontakt-api.spec.ts` (20) und `planer-api.spec.ts` laufen grün. Die Mailsuche nach `TEST_EMPFAENGER` greift, obwohl `firma.yaml` `info@raumstrom.de` enthält.

### Punkt 7: Sichtprüfung und axe: **bestanden**, mit Info P10-Q-06
Seiten (je Desktop 1280 × 800 und Pixel 7):
- Start, `/ueber-uns/`, `/kontakt/`, `/partner/`;
- `/leistungen/elektro-modernisierung/`, `/leistungen/wallbox/`, `/leistungen/komplettrenovierung/`;
- `/region/wuerzburg/`, `/region/kitzingen/`;
- `/impressum/`, `/agb/`, `/datenschutz/` (Anker direkt und per Link), `/barrierefreiheit/`, `/referenzen/`;
- Raumplaner-Versand-Dialog (Formularschritt und Zusammenfassung).

Ergebnis je Seite und Profil:
- Status 200, genau eine H1, kein horizontaler Überlauf.
- 0 Fremd-Requests, 0 Konsolenfehler, 0 Skriptfehler, 0 CSP-Meldungen.
- `noindex` auf Rechtstexten (Entwurf) und `/referenzen/`.
- **axe WCAG 2.2 AA: 0 Verstöße auf allen 28 Seitenaufrufen.** Ebenso 0 im Dialog, in beiden Schritten und beiden Profilen. Gegenüber Phase 9 (0 Verstöße) gibt es keine neuen Befunde.
- Optisch habe ich keine Mängel gefunden, außer P10-Q-06 (Silbentrennung) und P10-Q-05 (Doppelung im Text).

Screenshots (Viewport): `docs/agent-reports/screenshots/10-qa/` (44 Dateien). Die Ganzseiten-Aufnahmen liegen nur im Scratchpad unter `qa-10/shots-ganz/`, wegen der Größe (30 MB).

### Punkt 8: Doku: **teilweise**, Befunde P10-Q-02, P10-Q-03, P10-Q-07
- Vorhanden und passend:
  - **`MAIL_TO_STAGING`:** `DEPLOYMENT.md:191-195` stimmt mit `kontakt-ablauf.ts:79-83` überein, ebenso `LAUNCH-CHECKLISTE.md:90` und `.env.example:36-37`.
  - **Grundriss-KI einschalten:** `DEPLOYMENT.md` Abschnitt 7.
  - **Mail-DNS-Anhang:** `LAUNCH-CHECKLISTE.md:153-263`, mit Platzhaltern zum Kopieren.
  - **Neue Felder:** in `ANLEITUNG-BEARBEITEN.md:135-138`, `:156`, `:166`, `:271` und `:290`. Die Keystatic-Bezeichnungen stimmen mit `keystatic.config.ts` überein (KI-Grundrissanalyse, Team-Schalter, HWK-Verzicht, Installateurverzeichnis, Versicherung, § 18 MStV).
- **`CLAUDE.md`:**
  - 79 Zeilen (≤ 80);
  - aktuell zu firma, features, gewerke, Empfängerregel (`:42`), KI-Oberfläche (`:58`) und Weitergabe-Hinweis (`:61`);
  - es fehlt nur der gemeinsame ALTCHA-Helfer (bekannt, K-2).
- Veraltet bzw. lückenhaft sind mehrere Stellen der Betreiber-Doku (P10-Q-02, P10-Q-03).

## 3. Befunde

Schwere:
- **mittel:** Aussage auf der Website widerspricht einer Betreiber-Entscheidung, oder der Betreiber handelt falsch.
- **niedrig:** Unstimmigkeit mit geringer Wirkung.
- **Info:** Hinweis.

### Belegt

| ID | Schwere | Ort | Befund | Zuständig |
|---|---|---|---|---|
| P10-Q-01 | mittel | `src/content/pages/kontakt.md:17`, sichtbar auf `/kontakt/` (Abschnitt „Ihre Angaben“, unter dem Formular) | „Wir verwenden Ihre Angaben und Fotos **nur**, um Ihre Anfrage zu bearbeiten.“ Das steht auf derselben Seite wie der neue Weitergabe-Hinweis und widerspricht ihm.<br>legal-compliance hat genau diese Konstruktion im Häkchen-Label beanstandet: „RAUMSTROM … nur“ lässt sich als „keine Weitergabe“ lesen (`10-legal-compliance.md:427`). page-builder hat das Label geändert, der Seitentext von content-writer blieb.<br>Vorschlag: „nur“ streichen und die Weitergabe an Partnerbetriebe zur Angebotskalkulation nennen, oder auf den Anker verweisen. legal-compliance liest gegen. | content-writer (Text), legal-compliance (Gegenlesen) |
| P10-Q-02 | niedrig | `docs/LAUNCH-CHECKLISTE.md:80`, `:117`<br>`docs/DEPLOYMENT.md:260`<br>`docs/ANLEITUNG-BEARBEITEN.md:161`, `:205` | Die Doku ist in zwei Punkten veraltet:<br>- **Team:** Sie behauptet, die Website setze den Team-Schalter „noch nicht“ um und „Über uns“ zeige die Teamkarten. Belegt ist das Gegenteil: Die Karten sind ausgeblendet, siehe Punkt 2.<br>- **Grundriss-KI:** Laut Doku „wird die Bedienoberfläche gerade gebaut“, und das Einschalten „bringt nichts“. Die Oberfläche ist fertig (`src/islands/planner/ki/`, E2E grün).<br>Folge: Der Betreiber wartet auf eine Entwicklung, die schon da ist. Beim Prüfschritt `DEPLOYMENT.md:258` fehlt außerdem „im Raumplaner erscheint nach Upload und Maßstab der Bereich ‚Grundriss erkennen‘“. | docs-writer |
| P10-Q-03 | niedrig | `docs/LAUNCH-CHECKLISTE.md` Abschnitt A (Punkte 6 und 13, `:59`, `:66-74`) | Offene Betreiber-Fragen aus `10-legal-compliance.md:460-465` und `10-architect.md` fehlen in der Checkliste:<br>- **Betriebsnummer der HWK eintragen:** Der Launch-Check meldet sie (`firma.yaml:35`), Punkt 6 nennt sie nicht.<br>- **Berufsbezeichnung:** Wortlaut laut Zeugnis prüfen (`firma.yaml:37`, ohne Launch-Punkt).<br>- **Löschfrist:** Fristbeginn „ab letztem Kontakt“ bestätigen.<br>- **Partnerbetriebe:** Vereinbarung zu Zweckbindung und Löschung der weitergegebenen Anfragen.<br>- **Barrierefreiheit:** vor dem Launch nachmessen und das Datum in `/barrierefreiheit/` anpassen (`10-legal-compliance.md:470`). | docs-writer (mit legal-compliance) |
| P10-Q-04 | niedrig | `src/content/regionen/gochsheim.md:16` („profitiert von kurzen Wegen“)<br>`schweinfurt.md:22`, `werneck.md:19`, `gerolzhofen.md:19` („Von Schweinfurt aus …“) | Diese Sätze setzen einen Firmensitz in oder bei Schweinfurt voraus. Die Anschrift ist aber Platzhalter, und laut BETREIBER-ANTWORTEN entfallen Anfahrtsangaben: „nichts raten“. „Kurze Wege“ ist inhaltlich eine Anfahrtsaussage.<br>Briefing Abschnitt 1 (`docs/BRIEFING.md:68`) nennt die Region „Schweinfurt und Umland“, bestätigt ist der Sitz nicht. Vorschlag: ortsneutral formulieren, z. B. „Wir arbeiten auch in …“. | content-writer |
| P10-Q-05 | niedrig | `src/content/regionen/wuerzburg.md:5` gegen `:10`, `kitzingen.md:5` gegen `:10` und `:13` | Der Absatz `besonderheiten` (Vorlage `src/pages/region/[ort].astro:29`) und der erste Fließtext-Absatz sind fast wortgleich: Würzburg 16. März 1945, Altstadt, Residenz 1981; Kitzingen Larson und Harvey Barracks, 2007. Sichtbar ist das auf `/region/wuerzburg/` (Screenshot `region-wuerzburg-pixel7.png`).<br>Bei den 9 übrigen Orten fasst `besonderheiten` den Fließtext zusammen, dort ist die Doppelung schwächer. Die Seiten sind jetzt veröffentlicht (`entwurf: false`). | content-writer |
| P10-Q-06 | Info | `src/components/forms/KontaktFormular.astro:143` (`.weitergabe`), `src/islands/planner/absenden/absenden.css:106` (`.anfrage-weitergabe`) | Die automatische Silbentrennung teilt den Pflichtbegriff im Weitergabe-Hinweis: Kontakt „Meister-Partnerbe-triebe“ (Pixel 7, `kontakt-weitergabe-pixel7.png`), Planer „Meister-Partner-betriebe“ (`raumplaner-versand-weitergabe-pixel7.png`). `GewerkeHinweis.astro` nutzt dafür `hyphens: manual`. Rein typografisch. | page-builder, planner-export |
| P10-Q-07 | Info | `docs/LAUNCH-CHECKLISTE.md:67`, `:69`, `:71`, `:72`; `docs/ANLEITUNG-BEARBEITEN.md:135` | Kleinigkeiten in der Doku:<br>- **AGB-Abschnitt:** Er heißt „§ 4 Eigene Leistungen und Meister-Partnerbetriebe“, nicht „Ausführung durch Meister-Partnerbetriebe“.<br>- **Erledigte Aufgaben:** Versicherungsblock, Barrierefreiheitsergebnis und Schlüsselname hat legal-compliance schon umgesetzt. Die Rechtsprüfung prüft sie nur noch.<br>- **Keystatic-Feld:** Es heißt jetzt „Name des Unternehmens (Impressum)“, nicht „Firmierung“. | docs-writer |
| P10-Q-08 | Info | `src/content/pages/kontakt.md:13`, `src/content/faq/einzugsgebiet.yaml:2` | „… von Bad Kissingen bis Würzburg, unter anderem in Schweinfurt, Würzburg, … und Bad Kissingen.“ Würzburg und Bad Kissingen stehen doppelt im Satz. Rein stilistisch. | content-writer |
| K-1 | bekannt, bestätigt | `src/components/forms/altcha-nachweis.ts:11` | Der Kommentar verweist auf die gelöschte Datei `src/islands/planner/absenden/altcha-nachweis.ts`. | backend-api |
| K-2 | bekannt, bestätigt | `CLAUDE.md:42`, `:58` | Der gemeinsame ALTCHA-Helfer (`altchaNachweis`, `nachweisLaeuft`, `nachweisVorhanden`) ist nicht genannt. | architect |

### Vermutung (nicht belegt)

| ID | Ort | Punkt | Zuständig |
|---|---|---|---|
| P10-Q-V1 | `src/content/regionen/kitzingen.md:5`, `:13`; `wuerzburg.md:5` | Die Ortsfakten (Larson Barracks 1936–1938, Teilverkauf 2010, Rückgabe 2007; Würzburg 16.03.1945, Residenz 1981) konnte ich nicht gegen Primärquellen prüfen, weil die Hosts nicht freigegeben sind. Laut `10-content-writer.md:315` stammen sie aus Sekundärquellen (Websuche). Würzburg-Angaben halte ich für allgemein bekannt und plausibel. Kitzingen „Teilverkauf 2010“ ist ungeprüft. Vor dem Launch gegenlesen. | content-writer |

## 4. Nicht geprüft / Grenzen

- **Mail-DNS online:** `check:launch` mit DNS (Abfrage über cloudflare-dns.com) habe ich nicht ausgeführt. Der Auftrag sah `LAUNCH_DNS=aus` vor. Den Fall `p=none` hat docs-writer geprüft.
- **Echter Produktions-Build:** Ein Produktions-Build mit echten Daten ist nicht möglich, weil der Launch-Check offen ist. Mein Produktions-Modus-Build umgeht ihn und enthält Platzhalter.
- **Grundriss-KI mit Flag an:** Mit echtem Mistral habe ich nichts ausgeführt. Belegt ist nur der E2E mit gemocktem Endpunkt.
- **Lighthouse:** nicht neu gemessen. Ebenso nicht geprüft: Screenreader, echte Touch-Geräte, Firefox und Safari.
- **Rechtliche Bewertung:** Bewertet habe ich nur Widerspruchsfreiheit und Übereinstimmung mit BETREIBER-ANTWORTEN, nicht die rechtliche Richtigkeit, etwa ob „Staatlich geprüfter Techniker“ eine gesetzliche Berufsbezeichnung im Sinne des DDG ist.

## 5. Gesamturteil

**Bestanden mit Auflagen.** Jede Entscheidung aus `docs/BETREIBER-ANTWORTEN.md` ist im Build umgesetzt oder als offen markiert (Platzhalter bzw. Launch-Check-Punkt). Das gilt für Staging und Produktions-Modus. Tests, Typen, Wording, Lizenzen, Audit und die komplette E2E-Suite sind grün, axe meldet 0 Verstöße.

Zu beheben ist ein mittlerer Befund, P10-Q-01: der Datenschutzsatz „nur, um Ihre Anfrage zu bearbeiten“ auf `/kontakt/`. Dazu kommen niedrige Doku- und Textbefunde (P10-Q-02 bis P10-Q-05). Keiner davon blockiert den Launch-Check.
