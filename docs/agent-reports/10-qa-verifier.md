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

## 6. Nachprüfung nach der Fix-Runde

Stand: Branch `claude/happy-ritchie-3thrao`, HEAD `cff69cb`. Prüfdatum 03.12.2026. Gegenüber `b63aa08` kamen 12 Commits dazu: Inhalte, CSS, Doku, `CLAUDE.md` und zwei neue E2E-Tests. Während der Prüfung kam `51362ff` dazu. Er ändert nur `docs/UEBERGABE.md` und `docs/agent-reports/10-zusammenfassung.md`, kein Code. Das Ergebnis gilt deshalb auch für `51362ff`.

Arbeitsumgebung, alles im Scratchpad `…/scratchpad/qa-10n/`:
- `repo/`: `git archive cff69cb` mit eigenem `npm ci`.
- `dist/`: Kopie meines Staging-Builds aus `repo/`.
- Eigener Server auf Port 47620 mit Test-Secrets. Am Ende habe ich ihn über seine PID beendet (Node-Prozess 1428).
- Im Hauptcheckout habe ich nichts gebaut und nichts geändert. Neu sind nur dieser Abschnitt und `screenshots/10-qa/nachpruefung/`.

Werkzeuge: Playwright (Chromium) und `@axe-core/playwright` mit den Tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa` und `wcag22aa`. Browserprüfungen liefen mit festem Viewport ohne Geräteprofil (`isMobile: false`, DPR 1), wo nicht anders genannt.

### 6.1 Frische Belege (selbst ausgeführt, Kopie `repo/`)

| Befehl | Ergebnis (wörtlich) |
|---|---|
| `npm ci` | `added 521 packages, and audited 522 packages in 16s` · `found 0 vulnerabilities` · exit 0 |
| `npm run scan:wording` | `Wording-Scan: keine verbotenen Begriffe gefunden.` · exit 0 |
| `npm run check` | `Result (339 files): 0 errors, 0 warnings, 2 hints` · exit 0 |
| `npm test` | `Test Files  62 passed (62)` · `Tests  795 passed (795)` · Hook `# pass 7` `# fail 0` · exit 0 |
| `npm run licenses -- --check` · `npm run audit` · `npm run trend-schema -- --check` | `Lizenzen ok (599 Pakete).` · `npm audit: critical 0, high 0, moderate 0, low 0.` · `Trend-Schema aktuell.` · je exit 0 |
| `npm run build:staging` | `210 vorkomprimierte Dateien (105 Quellen …)` · `[build] Complete!` · exit 0 |
| `LAUNCH_DNS=aus npm run check:launch` | `Launch-Check: 30 offene(r) Punkt(e), 0 Fehler, 5 ausgeblendet.` · exit 1 (gewollt). Die Liste ist dieselbe wie in Abschnitt 2, Punkt 3. |
| `npm run check:launch -- --allow-placeholders` | `Launch-Check: 30 offene(r) Punkt(e), 0 Fehler, 5 ausgeblendet.` · `Staging: offene Punkte erlaubt (--allow-placeholders). Nicht veröffentlichen.` · exit 0 |
| `npm run build` (Produktion, ohne `RAUMSTROM_STAGING` in der Umgebung) | `Launch-Check: 32 offene(r) Punkt(e), 0 Fehler, 5 ausgeblendet.` · `Produktions-Build abgebrochen.` · exit 1. `dist/` blieb unverändert (Zeitstempel des Staging-Builds).<br>Die 2 Punkte mehr sind `[Mail-DNS] SPF fehlt` und `[Mail-DNS] DMARC fehlt`: Die DoH-Abfrage lief, die Domain ist noch nicht registriert. Dazu kommt der Hinweis „DKIM nicht geprüft: DKIM_SELECTOR nicht gesetzt“. |
| E2E komplett: `E2E_DIST=<qa-10n/dist> E2E_PORT=47611 E2E_MAILPIT=emulator E2E_MAILPIT_SMTP=47612 E2E_MAILPIT_API=47613 npx playwright test` | `7 skipped` · `307 passed (4.9m)` · exit 0 |
| Rot-Probe: die 2 neuen Regressionstests gegen den Abnahme-Build `b63aa08` (`qa-10/dist`) | `2 failed`:<br>- Viewer: `leer bei 320 px: scrollWidth ≤ clientWidth` · `Received: 384`;<br>- Silbentrennung: `"Meister-Partnerbe\|triebe"`.<br>Gegen den neuen Build sind beide grün, siehe Zeile davor. |

Zur E2E-Suite:
- **Skips:** 5 bekannte Skips (wie in Abschnitt 1). Dazu kommen 2 gewollte Skips im Projekt `mobile`:
  - `design-system.spec.ts:171`: „Breiten werden im Test gesetzt“;
  - `planer-export.spec.ts:375`: „feste Viewports ohne Geräteprofil, ein Projekt genügt“.
  - Beide neuen Tests liefen im Projekt `chromium` grün.
- **Erster Versuch:** Er scheiterte an meiner Umgebung, nicht am Projekt. Die dist-Kopie lag ohne `node_modules`-Link, daher `ERR_MODULE_NOT_FOUND 'devalue'`. Mit dem Link lief derselbe Befehl grün.

### 6.2 Bewertung je Befund

| ID | Ergebnis | Beleg |
|---|---|---|
| P10-Q-01 | **behoben** | Der neue Text steht in `src/content/pages/kontakt.md:17`. Sichtbar auf `/kontakt/` bei 390 und 1440 px (`kontakt-ihre-angaben-{390,1440}.png`).<br>- „nur, um Ihre Anfrage“ kommt im Seitentext 0-mal vor.<br>- Der Satz nennt Auslöser, Daten, Zeitpunkt und Empfänger wie der Weitergabe-Hinweis `#kontakt-weitergabe`.<br>- Der Link geht auf `/datenschutz/#weitergabe-an-meister-partnerbetriebe`. Nach einem echten Klick steht die Ziel-H2 „Weitergabe an Meister-Partnerbetriebe“ im Viewport (`kontakt-ihre-angaben-ziel-*.png`).<br>- legal-compliance hat gegengelesen: „passt“ (`10-legal-compliance.md`, Abschnitt „Gegenlesen P10-Q-01“).<br>- Eigener Scan von `src/` außerhalb der Rechtstexte nach „nur … Anfrage/bearbeiten“, „ausschließlich“, „nicht an Dritte“, „keine Weitergabe“: 0 Treffer.<br>- Rest als Info: Darunter steht weiter der Link „Zur Datenschutzerklärung“ (`src/pages/kontakt/index.astro:48`). Das ist doppelt, aber unschädlich (Nebenbefund legal-compliance, page-builder). |
| P10-Q-02 | **behoben** | Die Stellen und ihr Gegenstück im Code:<br>- **Team:** `LAUNCH-CHECKLISTE.md:85` und `ANLEITUNG-BEARBEITEN.md:160`, `:204`, gegen `src/pages/ueber-uns/index.astro:15-16` und `:31` (Illustration ohne Foto).<br>- **Grundriss-KI:** `LAUNCH-CHECKLISTE.md:122`, gegen `GrundrissKi.tsx:40` (nur mit Upload und verfügbarem Dienst) und `:207` („KI-Funktion“).<br>- **Prüfschritt:** neu in `DEPLOYMENT.md:259`, gegen `GrundrissKi.tsx:221` (Maßstab) und `Seitenleiste.tsx:397` (nur in der Ansicht 2D).<br>- Suche in `docs/*.md` nach „gerade gebaut“, „übernimmt ihn noch nicht“, „bringt nichts“, „Teamkarten noch“: 0 Treffer. |
| P10-Q-03 | **behoben** | Neue Punkte 15 bis 19 in `LAUNCH-CHECKLISTE.md:76-80`: Betriebsnummer, Berufsbezeichnung, Löschfrist, Partner-Vereinbarung, Nachmessen der Barrierefreiheit.<br>Die Keystatic-Bezeichnungen stimmen: `keystatic.config.ts:75` „Eintragung“, `:77` „Berufsbezeichnung“, `:88` „Handwerk“. Zur Reihenfolge der Punkte siehe die neue Info P10-Q-10. |
| P10-Q-04 | **behoben** | Ortsneutral umformuliert: `gochsheim.md:16`, `schweinfurt.md:22`, `werneck.md:19`, `gerolzhofen.md:19`.<br>Gesucht habe ich in allen 11 Regionen, im Quelltext und auf der gerenderten Seite, nach „kurze Wege“, „Von … aus“, „erreichen wir“, Anfahrt und Minuten: 0 Treffer. |
| P10-Q-05 | **behoben** (für Würzburg und Kitzingen) | Die neuen Fassungen stehen in `wuerzburg.md:5` gegen `:10` und `kitzingen.md:5` gegen `:10`.<br>Gemessen habe ich die Wortüberdeckung zwischen `besonderheiten` und dem ersten Fließtext-Absatz, im Build:<br>- Würzburg: 0,96 → 0,53;<br>- Kitzingen: 0,71 → 0,20.<br>Jetzt steht oben eine Zusammenfassung, darunter folgen die Einzelheiten (`region-{wuerzburg,kitzingen}-oben-390.png`). Bei Kitzingen bleibt nur „Kreisstadt am Main“ zweimal, das ist vertretbar.<br>Achtung: Meine Abnahme-Aussage, bei den 9 übrigen Orten sei die Doppelung schwächer, war falsch. Siehe den neuen Befund P10-Q-09. |
| P10-Q-06 | **behoben**, mit belegter Restlücke | Details in 6.3. Im Fließtext, in `strong`/`b`, in Hinweisen und Listen trennt der Begriff nirgends mehr mitten im Wort. Die Restlücke in Überschriften unter 48em ist genau so belegt wie beschrieben und daher kein Mangel. |
| P10-Q-07 | **behoben** | Die geänderten Stellen:<br>- `LAUNCH-CHECKLISTE.md:53` („Name des Unternehmens (Impressum)“);<br>- `:67` (§ 4 „Eigene Leistungen und Meister-Partnerbetriebe“);<br>- `:69`, `:71`, `:72` (nur noch prüfen);<br>- `ANLEITUNG-BEARBEITEN.md:135`;<br>- `SEO-START.md:18`.<br>Gegengeprüft an den Quellen: `agb.md:47`, `impressum.md:98`, `barrierefreiheit.md:27`, `cookie-einstellungen.md:17-32`, `keystatic.config.ts:42`. |
| P10-Q-08 | **behoben** | In `kontakt.md:13` und `faq/einzugsgebiet.yaml:2` kommt jede Stadt einmal vor. Auf `/kontakt/` stehen „Würzburg“ und „Bad Kissingen“ je einmal im Absatz.<br>Hinweis: Die FAQ `einzugsgebiet` ordnet keine Leistung zu (`faq[ids]`), sie erscheint daher auf keiner Seite. Prüfbar war nur der Quelltext. |
| P10-Q-V1 | **teilweise** (Rest beim Betreiber, weiter nur Vermutung) | Entfernt sind:<br>- Kitzingen: „Teilverkauf 2010“; die Bauzeit heißt jetzt „in den 1930er Jahren“ (`kitzingen.md:13`);<br>- Würzburg: „britisch“ (`wuerzburg.md:10`).<br>Im gerenderten Text kommen „2010“ und „britisch“ 0-mal vor.<br>Offen bleiben Rückgabe 2007 (die Quellen nennen 2006 oder 2007), Marshall Heights und die Würzburger Daten. Gegen Primärquellen konnte ich sie weiter nicht prüfen, die Hosts sind nicht freigegeben. Als Betreiber-Gegenlesen steht der Punkt in `docs/UEBERGABE.md:136`, nicht in der Launch-Checkliste. |
| K-1 | **behoben** | `src/components/forms/altcha-nachweis.ts:11-13` nennt die drei heutigen Nutzer. Auf den alten Pfad verweist repo-weit nur noch `tests/unit/export/absenden.test.ts:65`. Das ist gewollt, der Test prüft, dass die Datei fehlt. |
| K-2 | **behoben** | `CLAUDE.md:42`, die Datei hat 79 Zeilen. Jede Aussage habe ich am Code geprüft:<br>- **Exporte:** `altcha-nachweis.ts:23` (`NACHWEIS_WARTEZEIT_MS = 30_000`), `:48`, `:53`, `:64`.<br>- **Importe:** `kontakt-formular.ts:5`, `Absenden.tsx:35`, `GrundrissKi.tsx:12`.<br>- **Doppel-Absende-Sperren:** `kontakt-formular.ts:191-204` (`sendet`) und `Absenden.tsx:139`, `:196-197` (`sendetGerade`).<br>- **`.verify(`** steht in `src/` nur in `altcha-nachweis.ts:74`. |
| Neu: Viewer `/planer/ansehen/` (WCAG 1.4.10) | **behoben** | Details in 6.4. Ohne Überlauf in allen Breiten von 320 bis 414 px, in allen drei Zuständen (leer, JSON, GLB) und auch mit Geräteprofil. Der Regressionstest schlägt gegen den alten Build fehl, siehe 6.1. |

### 6.3 Silbentrennung (P10-Q-06)

**Im Build** (`dist/client/_astro/BaseLayout.jU-LTS2X.css`) stehen:
- `.prose,.prose :is(p,li,dd,figcaption){hyphens:manual}`;
- `strong,b{…;hyphens:manual}`;
- `@media (width>=48em){h1,h2,h3,h4{hyphens:manual}`.

**In den Komponenten** steht jeweils `hyphens: manual`:
- `KontaktFormular.astro:145`;
- `absenden.css:111`;
- `GewerkeListe.astro:56`;
- `AblaufListe.astro:124`.

**Eigene Messung** über den echten Build mit CSP:
- **Umfang:** 47 Seiten (alle `index.html` außer `/raumplaner/`), 11 Breiten (320, 360, 375, 390, 412, 430, 480, 600, 768, 1024, 1440 px), alle FAQ-`<details>` geöffnet. Geprüft habe ich jedes sichtbare Vorkommen von `Meister-Partnerbetrieb\w*` im `body`, Bruchstelle über das letzte Client-Rect je Zeichen.
- **Vorkommen:** 3256 gemessen.
- **Überlauf** (`scrollWidth > clientWidth`): 0 in allen 517 Aufrufen. Das schließt `/planer/ansehen/` bei 320 px ein.
- **`hyphens: auto` außerhalb von Überschriften:** 0 Vorkommen. Außerhalb von Überschriften kann der Begriff also auch in ungemessenen Breiten nicht automatisch getrennt werden.
- **Mitten im Wort getrennt:** 5 Fälle, alle in H2 mit `hyphens: auto` unter 48em:
  - `/datenschutz/` H2 „Weitergabe an Meister-Partnerbetriebe“ bei 360 und 375 px: „Meis|ter-Partnerbetriebe“ (`restluecke-datenschutz-h2-360.png`; bei 412 px kein Bruch, `…-412.png`);
  - `/leistungen/komplettrenovierung/` H2 „Was Meister-Partnerbetriebe übernehmen“ bei 430 px „Meister-Partner|betriebe“ (`restluecke-komplettrenovierung-h2-430.png`), bei 480 und 600 px „Meister-Partnerbe|triebe“.
- **Planer-Versanddialog**, beide Schritte, bei 320, 360, 390 und 1440 px: `hyphens: manual`, 0 Brüche im Wort, axe 0 (`planer-weitergabe-*.png`, `planer-weitergabe-senden-*.png`). Bei 360 px bricht „Meister-/Partnerbetriebe“ an seinem Bindestrich.

**Bewertung der Restlücke.** Sie ist so belegt, wie design-system sie beschreibt (`10-design-system.md`, Abschnitt „Überschriften“): zwei Überschriften, Datenschutz bei 328–376 px, Komplettrenovierung bei 420–764 px. Meine 5 Treffer liegen alle in diesen Bereichen. Ich werte das nicht als Mangel. Zwei Hinweise für die Entscheidung des Orchestrators:
- 360 und 375 px sind verbreitete Telefonbreiten. Auf `/datenschutz/` ist der Bruch also für viele Besucher sichtbar, allerdings auf einer Seite, die noch im Entwurf ist.
- Der Markup-Vorschlag (`<span class="begriff">` per Rehype-Schritt und `.begriff { hyphens: manual }`) würde beide Stellen schließen. Er steht als Option in `docs/UEBERGABE.md:48`.

### 6.4 Viewer `/planer/ansehen/` (Reflow)

Gemessen habe ich mit festem Viewport, `isMobile: false`, `hasTouch: false`, DPR 1. Geprüft wurde `scrollWidth` gegen `clientWidth` und `screen.width`, dazu die rechte Kante des Canvas und jedes Element im `main`, das über den Rand ragt. Die Testdateien:
- Projekt-JSON aus der Fixture, mit dem Namen „Dachgeschosswohnungsrenovierungsplanungsentwurfsfassungsvariante“;
- GLB aus der Fixture;
- beide mit einem 80 Zeichen langen Dateinamen ohne Trennstelle.

| Breite | leer | JSON geladen | GLB geladen | Canvas rechts |
|---|---|---|---|---|
| 320 | 320/320 | 320/320 | 320/320 | 299 |
| 360 | 360/360 | 360/360 | 360/360 | 339 |
| 375 | 375/375 | 375/375 | 375/375 | 353 |
| 390 | 390/390 | 390/390 | 390/390 | 368 |
| 414 | 414/414 | 414/414 | 414/414 | 391 |
| 1440 | 1440/1440 | 1440/1440 | 1440/1440 | 1059 |
| Pixel 7 (Geräteprofil) | 412/412 | 412/412 | 412/412 | 389 |
| 320 mobil, DPR 2 | 320/320 | 320/320 | 320/320 | 299 |

- Werte: `scrollWidth`/`clientWidth`; `screen.width` ist jeweils gleich.
- 0 Elemente ragen über den Rand.
- 0 Fremd-Requests, 0 Konsolen- und Skriptfehler, 0 CSP-Meldungen.
- axe bei 390 und 1440 px, leer und mit GLB: 0 Verstöße.
- Vorher (`b63aa08`): `scrollWidth` 384 bei 320 px, belegt durch die Rot-Probe in 6.1.
- Ursache und Fix: implizite `auto`-Spalten der Grids, jetzt `grid-template-columns: minmax(0, 1fr)` (`src/islands/viewer/ansehen.css:13`, `:24`, `:29`, `:79`, `:100`). Dazu kommen `max-width: 100%` am Datei-Input (`:45`) und `overflow-wrap: anywhere` am Status (`:49`).
- Sichtprüfung: Dateiname und Projektname brechen innerhalb der Spalte um, die Bühne folgt der Spaltenbreite (`viewer-{leer,json,glb}-{320,375,414}.png`, `viewer-*-1440.png`).

### 6.5 Sichtprüfung und axe auf den geänderten Seiten

Je bei 390 × 844 und 1440 × 900 px geprüft:
- Start, `/kontakt/`;
- die Regionen Würzburg, Kitzingen, Gochsheim, Schweinfurt, Werneck und Gerolzhofen;
- die Leistungen Bad und Fliesen, Komplettrenovierung, Boden, Wände und Decken;
- `/agb/`, `/datenschutz/`, `/planer/ansehen/`.

Ergebnis je Aufruf, 30 Aufrufe:
- Status 200, genau eine H1, kein horizontaler Überlauf.
- 0 Fremd-Requests, 0 Konsolenfehler, 0 Skriptfehler, 0 CSP-Meldungen.
- `noindex` auf `/agb/`, `/datenschutz/` (Entwurf) und `/planer/ansehen/`.
- **axe WCAG 2.2 AA: 0 Verstöße.** Ebenso 0 im Planer-Dialog (beide Schritte, 4 Breiten) und im Viewer.

Die E2E-Suite prüft axe zusätzlich auf allen Routen in beiden Profilen (`seiten.spec.ts`, `seo.spec.ts:227`), alles grün. Screenshots (Viewport): `docs/agent-reports/screenshots/10-qa/nachpruefung/` (60 Dateien). Die Ganzseiten-Aufnahmen liegen nur im Scratchpad unter `qa-10n/ganz/`.

### 6.6 Neue Befunde aus der Nachprüfung

**Belegt:**

| ID | Schwere | Ort | Befund | Zuständig |
|---|---|---|---|---|
| P10-Q-09 | niedrig | `src/content/regionen/hassfurt.md:5` gegen `:10`<br>`bergrheinfeld.md:5` gegen `:10`<br>`niederwerrn.md:5` gegen `:10`<br>Vorlage `src/pages/region/[ort].astro:29-30` | Auf drei Seiten ist dieselbe Doppelung wie bei P10-Q-05 zu sehen: Der Absatz `besonderheiten` und der erste Fließtext-Absatz stehen fast wortgleich direkt untereinander. Wortüberdeckung:<br>- Haßfurt 0,95;<br>- Bergrheinfeld 0,93;<br>- Niederwerrn 0,92.<br>Beispiel Niederwerrn: „Die ehemalige Synagoge dient heute als Gemeindebücherei.“ steht zweimal.<br>Schwächer, aber deutlich: Gerolzhofen 0,82, Bad Kissingen 0,74, Grafenrheinfeld 0,70. Zum Vergleich jetzt Würzburg 0,53 und Kitzingen 0,20.<br>Damit korrigiere ich meine Abnahme-Aussage in Befund P10-Q-05, die übrigen 9 Orte seien schwächer betroffen. Die Seiten sind veröffentlicht (`entwurf: false`).<br>Vorschlag: `besonderheiten` wie bei Würzburg und Kitzingen knapp zusammenfassen (content-writer), oder die Vorlage zeigt `besonderheiten` nicht über einem vorhandenen Fließtext (page-builder, Entscheidung Orchestrator). | content-writer (Text), page-builder (falls Vorlage) |
| P10-Q-10 | Info | `docs/LAUNCH-CHECKLISTE.md:66` gegen `:76`, `:78`, `:79` | Punkt 13 sagt „Beginnen Sie erst, wenn die Punkte 1 bis 12 erledigt sind“. Die neuen Punkte 15, 17 und 18 liefern aber Eingaben für die Rechtsprüfung: die Betriebsnummer fürs Impressum, „melden Sie das vor der Rechtsprüfung“ und „Die Rechtsprüfung fragt danach“. Vorschlag: „Punkte 1 bis 12 sowie 15, 17 und 18“. | docs-writer |

**Beobachtung ohne Befund:** Auf Port 8099 laufen zwei Node-Server (PID 313 und 314), deren Arbeitsordner ein gelöschter Worktree ist (`.claude/worktrees/agent-ac64e1f650b1c1879`). Sie gehören nicht zu meiner Prüfung, ich habe sie nicht angefasst. Der Orchestrator sollte sie über ihre PID beenden.

### 6.7 Nicht geprüft / Grenzen

- **Primärquellen der Ortsfakten:** nicht prüfbar, die Hosts sind nicht freigegeben (P10-Q-V1).
- **Browser:** nur Chromium. Firefox und Safari trennen anders, `hyphens: manual` verhält sich dort aber gleich.
- **Viewer:** nur mit Fixture-Dateien geprüft, nicht mit einem echten Export aus dem Planer. Die E2E-Suite deckt den Export separat ab.
- **Lighthouse:** nicht neu gemessen. Ebenso nicht geprüft: Screenreader und echte Touch-Geräte.

### 6.8 Gesamturteil Phase 10 nach der Nachprüfung

**Bestanden.** Die Auflagen der Abnahme sind erfüllt:
- **P10-Q-01** (mittel) ist behoben und von legal-compliance gegengelesen.
- **Behoben sind außerdem** P10-Q-02 bis Q-05, Q-07, Q-08, K-1, K-2 und der Viewer-Überlauf.
- **P10-Q-06** ist behoben. Die Restlücke in zwei Überschriften unter 48em ist belegt wie beschrieben und liegt zur Entscheidung beim Orchestrator.
- **P10-Q-V1** ist teilweise erledigt, der Rest ist ein Betreiber-Gegenlesen.

Tests, Typen, Wording, Lizenzen und Audit sind grün. Die komplette E2E-Suite meldet 307 bestanden und 7 übersprungen (gewollt), axe 0 Verstöße. Der Produktions-Build bricht wie gefordert ab. Der Launch-Check steht unverändert bei 30 offenen Punkten, alle beim Betreiber.

Neu ist ein niedriger Textbefund, P10-Q-09: die Doppelung auf drei weiteren Regionalseiten. Er ist keine Auflage für den Phasenabschluss, sollte aber vor dem Launch erledigt werden. Dazu kommt eine Doku-Info, P10-Q-10.

## 7. Zweite Nachprüfung (P10-Q-09, P10-Q-10)

Stand: Branch `claude/happy-ritchie-3thrao`. Gebaut habe ich `0992efb`. HEAD steht inzwischen auf `6dd77bd`, der Commit ändert nur `docs/UEBERGABE.md` und `docs/agent-reports/10-zusammenfassung.md`. `git diff 0992efb 6dd77bd -- src server scripts tests package.json package-lock.json` ist leer. Prüfdatum 03.12.2026.

Arbeitsumgebung, alles im Scratchpad `…/scratchpad/qa-10z/`:
- `repo/`: `git archive 0992efb` mit eigenem `npm ci`, eigenem Build und eigenen Tests.
- Prüfserver auf Port 47720 mit Test-Secrets (PID 9699, danach über die PID beendet). E2E auf eigenen Ports.
- Im Hauptcheckout habe ich nichts gebaut. Neu sind dort nur dieser Abschnitt und `docs/agent-reports/screenshots/10-qa/zweite-nachpruefung/`.

### 7.1 Frische Belege (selbst ausgeführt)

| Befehl | Ort | Ergebnis (wörtlich) |
|---|---|---|
| `npm ci` | Kopie | `added 521 packages, and audited 522 packages in 15s` · `found 0 vulnerabilities` · exit 0 |
| `npm run scan:wording` | Kopie | `Wording-Scan: keine verbotenen Begriffe gefunden.` · exit 0 |
| `npm test` | Kopie | `Test Files  62 passed (62)` · `Tests  795 passed (795)` · Hook `# pass 7` `# fail 0` · exit 0 |
| `npm run build:staging` | Kopie | `[raumstrom:precompress] 210 vorkomprimierte Dateien` · `[build] Complete!` · exit 0. Dieselben 2 Vite-Warnungen wie im Build der Nachprüfung (Chunk-Größe, `INEFFECTIVE_DYNAMIC_IMPORT`). |
| `E2E_PORT=47721 E2E_MAILPIT=emulator E2E_MAILPIT_SMTP=47722 E2E_MAILPIT_API=47723 npx playwright test tests/e2e/seo.spec.ts tests/e2e/seiten.spec.ts` | Kopie | `Running 122 tests using 2 workers` · `122 passed (1.1m)` · exit 0, beide Projekte (`chromium`, `mobile`), 0 übersprungen |
| Textvergleich `<main>` aller Seiten, alter Build (Nachprüfung, `qa-10n`) gegen neuen Build (`qa-10z/tools/textdiff.mjs`) | Scratchpad | `48 Seiten verglichen, 7 mit geändertem Text in <main>.` Je Seite ändert sich genau der Satz `besonderheiten`. |

Der E2E-Teil enthält unter anderem:
- `seo.spec.ts:227`: alle Regionalseiten, axe 0 Verstöße und eine H1;
- `seo.spec.ts:30`: Title und Description;
- `seo.spec.ts:161`: Sitemap;
- `seo.spec.ts:210`: Querverweise.

Nicht neu ausgeführt: `npm run check`, die komplette E2E-Suite und `check:launch`. Seit `a8b26c1` gab es keine Änderung an Code, Firmendaten, Gewerken oder Rechtstexten.

### 7.2 P10-Q-09: Wortüberdeckung im Build

Die Methode ist dieselbe wie in 6.6. Das Skript `regionen2.mjs` habe ich unverändert übernommen (`diff` gegen die Fassung der Nachprüfung: identisch):
- `besonderheiten` ist der erste `<p>` der ersten `.prose` in `#ort`, der Fließtext der erste `<p>` der zweiten `.prose`;
- gezählt werden Wörter ab 4 Zeichen, Maß ist |A∩B| / min(|A|, |B|).

Gegenprobe: Auf den alten Build angewendet liefert das Skript genau die Werte aus 6.6.

| Ort | vorher | nachher | gemeinsame Wörter (nachher) |
|---|---|---|---|
| Haßfurt | 0,95 | **0,25** | 2/8: haßfurt, damit |
| Bergrheinfeld | 0,93 | **0,20** | 1/5: gemeinde |
| Niederwerrn | 0,92 | **0,60** | 3/5: zwei, ortsteile, verschiedenen |
| Gerolzhofen | 0,82 | **0,33** | 2/6: mittelalterliche, altstadt |
| Bad Kissingen | 0,74 | **0,11** | 1/9: welterbe |
| Grafenrheinfeld | 0,70 | **0,43** | 3/7: kernkraftwerk, stromversorgung, thema |
| Werneck | 0,62 | **0,50** | 3/6: barockschloss, bauherren, wohnbestand |
| Würzburg (unverändert, Zielbild) | 0,53 | 0,53 | 9/17 |
| Kitzingen (unverändert, Zielbild) | 0,20 | 0,20 | 3/15 |
| Schweinfurt (unverändert) | 0,33 | 0,33 | 11/36 |
| Gochsheim (unverändert) | 0,13 | 0,13 | 4/33 |

Einordnung:
- Alle 7 geänderten Seiten liegen jetzt zwischen 0,11 und 0,60, vorher zwischen 0,62 und 0,95.
- Niederwerrn hat mit 0,60 den höchsten Wert. `besonderheiten` hat dort aber nur 5 Wörter, ein Wort verschiebt das Maß um 0,2. Ein Satz steht nicht mehr doppelt.
- Die Zahlen von content-writer weichen ab, er zählt anders (Anteil an `besonderheiten`, andere Wortgrenzen). Die Richtung stimmt überein.
- Längste gleiche Wortfolge zwischen `besonderheiten` und dem ganzen Fließtext: auf 6 der 7 Seiten höchstens 2 Wörter. Ausnahme ist Bergrheinfeld mit 4 Wörtern, nicht im ersten Absatz (siehe 7.5).

### 7.3 Sicht, Wording, Fakten und axe auf den 7 Seiten

Geprüft bei 390 × 844 px, zusätzlich bei 1440 × 900 px. Ergebnis je Aufruf, 14 Aufrufe:
- Status 200, genau eine H1, kein horizontaler Überlauf (390/390, 1440/1440).
- 0 Fremd-Requests, 0 Konsolen- und Skriptfehler, 0 CSP-Meldungen.
- **axe WCAG 2.2 AA: 0 Verstöße.**
- 0 Platzhalter.
- Wording-Regeln (`scanText` aus `scripts/lib/wording.mjs`) auf dem gerenderten Seitentext: 0 Treffer.
- `besonderheiten` umfasst bei 390 px 2 bis 3 Zeilen.

Screenshots: `docs/agent-reports/screenshots/10-qa/zweite-nachpruefung/region-<ort>-ort-{390,1440}.png` (14 Dateien). Die Ganzseiten-Aufnahmen liegen nur im Scratchpad unter `qa-10z/ganz/`.

**Sichtprüfung:** Oben steht jetzt auf allen 7 Seiten eine einsätzige Einordnung, darunter folgen die Einzelheiten. Das entspricht dem Zielbild Würzburg und Kitzingen. Kein Satz steht mehr zweimal direkt untereinander. Beispiel Niederwerrn: „Die ehemalige Synagoge dient heute als Gemeindebücherei.“ steht jetzt nur noch im Fließtext (`region-niederwerrn-ort-390.png`).

**Fakten:** Es gibt keine neuen Fakten. Jede Aussage des neuen Satzes steht schon im Fließtext derselben Seite:

| Seite | neuer Satz (Zeile 5) | steht schon in |
|---|---|---|
| Haßfurt | historischer Altstadtbestand prägt Haßfurt | `hassfurt.md:10` (Fachwerk 16. bis 18. Jh.), H2 `:12` „Fachwerk und Altstadtbestand“ |
| Bergrheinfeld | Energieinfrastruktur prägt Gemeinde und öffentliche Diskussion | `bergrheinfeld.md:13` |
| Niederwerrn | zwei Ortsteile, Wohnbestand aus verschiedenen Bauzeiten | `niederwerrn.md:10` |
| Gerolzhofen | gut erhaltene mittelalterliche Altstadt | `gerolzhofen.md:10`. „bestimmt den Gebäudebestand“ ist eine Wertung, keine neue Tatsache. |
| Bad Kissingen | Welterbe-Status und Denkmalschutz als Rahmenbedingung | `bad-kissingen.md:10`, `:12-13`. Die alte Fassung sagte schon „Denkmalschutz und Regeln für das Bauen im Bestand prägen die Stadt“. |
| Grafenrheinfeld | früheres Kernkraftwerk, Stromversorgung vertrautes Thema | `grafenrheinfeld.md:10` |
| Werneck | Barockschloss prägt den Ort, für Bauherren zählt der Wohnbestand | `werneck.md:10` |

Weitere Ergebnisse zu den Fakten:
- **Entfallen:** Diese Angaben standen nur in den alten `besonderheiten` und sind jetzt ganz von der Seite verschwunden:
  - Gerolzhofen: „Fachwerkbauten, darunter einen Renaissancebau von 1607“;
  - Werneck: „Johann Lucas von Hildebrandt“ und „Fürstbischof Friedrich Karl von Schönborn“.

  Damit stehen weniger ungeprüfte Einzelangaben auf den Seiten (vgl. P10-Q-V1). Der Quellenkommentar `gerolzhofen.md:21` nennt den Renaissancebau weiter. Er wird nicht ausgegeben, „Renaissancebau“ kommt im Build 0-mal vor.
- **Unverändert:** Title, Description, Seitenkopf und JSON-LD sind gleich geblieben, der Textvergleich zeigt nur `besonderheiten`. Das Feld wird sonst nur in `src/pages/region/[ort].astro:29` (Ausgabe) und `src/lib/seo/seiten.ts:22` (Prüfung auf eigenen Inhalt) gelesen.
- **Kein Doorway-Muster:** Die Überdeckung der 11 `besonderheiten` untereinander liegt paarweise bei höchstens 0,20. Gemeinsam sind nur Einzelwörter wie „prägt“, „Wohnbestand“ und „Bestand“.

**Stilhinweise (Info, keine Auflage, content-writer):**
- `niederwerrn.md:5` ist ein Satz ohne Verb: „Zwei Ortsteile mit Wohnbestand aus verschiedenen Bauzeiten.“
- `hassfurt.md:5`: „Altstadtbestand … Renovierung im Bestand“ wiederholt „Bestand“.
- `grafenrheinfeld.md:5` und `werneck.md:5` wiederholen die Schlussfolgerung des Absatzes darunter mit anderen Worten (`:10`: „dass Stromversorgung hier ein vertrautes Thema ist“ bzw. „Für private Bauherren ist … der Wohnbestand … von Bedeutung“). Das ist nicht wortgleich und von derselben Art wie beim Zielbild Würzburg.

### 7.4 P10-Q-10: Wortlaut und Nummern in der Checkliste

Geprüft habe ich `docs/LAUNCH-CHECKLISTE.md` auf HEAD. Seit `74bdc65` ist die Datei unverändert.

**Wortlaut:**
- **Punkt 13** (`:66`): „Beginnen Sie erst, wenn die Punkte 1 bis 12 sowie 15, 17 und 18 erledigt sind.“ Das entspricht wörtlich meinem Vorschlag. Dazu kommt ein Satz, wofür die drei Punkte gebraucht werden: Betriebsnummer, Löschfrist, Partner-Vereinbarungen.
- **Rückverweise:**
  - Punkt 15 (`:76`): „Das erledigen Sie vor der Rechtsprüfung (Punkt 13).“
  - Punkt 17 (`:78`): „vor der Rechtsprüfung (Punkt 13)“.
  - Punkt 18 (`:79`): „Die Rechtsprüfung (Punkt 13) fragt danach. Erledigen Sie diesen Punkt vor der Rechtsprüfung.“

**Inhalt gegen die Quellen:**
- **Betriebsnummer:** Platzhalter in `firma.yaml:35`, im Impressum über `impressum.md:69`.
- **Löschfrist:** `datenschutz.md:85` („spätestens drei Monate nach dem letzten Kontakt in dieser Sache“). Das passt zu `:78` und zum Prüfpunkt Datenschutz `:70` („3 Monate“).
- **Weitergabe zur Kalkulation:** `datenschutz.md:35` und `:171`, `weitergabe-hinweis.ts:10` und `:15`.

**Nummern:**
- Abschnitt A ist lückenlos von 1 bis 19 nummeriert.
- Jeder Verweis „Punkt N“ im Dokument trifft den richtigen Punkt: `:56` (13), `:60` (9), `:65` (13), `:66` (1 bis 12, 15, 17, 18), `:68` (3), `:69` (10), `:70` (8, 7), `:71` (19), `:76`, `:78` und `:79` (je 13), `:164` (1), `:166` (7).
- Eine Suche in `docs/*.md` (ohne Agentenberichte), `PLATZHALTER.md`, `scripts/` und `src/` fand keinen weiteren Verweis auf Checklisten-Nummern.

**Hinweis ohne Befund:** Punkt 16 (Berufsbezeichnung) ist bewusst keine Voraussetzung für Punkt 13 („blockiert den Launch nicht“). Ändert der Betreiber den Wortlaut, ändert sich aber das Impressum (`impressum.md:77`). Wer sicher gehen will, erledigt 16 ebenfalls vor 13. Das entscheiden docs-writer und Betreiber, ein Mangel ist es nicht.

### 7.5 Neue Beobachtung (Info)

| ID | Schwere | Ort | Befund | Zuständig |
|---|---|---|---|---|
| P10-Q-11 | Info | `src/content/regionen/bergrheinfeld.md:5` gegen `:13`<br>`gochsheim.md:5` gegen `:13` | Mit einer erweiterten Messung gegen den **ganzen** Fließtext statt nur den ersten Absatz (`qa-10z/tools/regionen3.mjs`) zeigen sich zwei Wiederholungen weiter unten:<br>- **Bergrheinfeld:** Der neue Satz übernimmt fast wörtlich den Satz aus `:13` („weil Energieinfrastruktur das Ortsbild und die öffentliche Diskussion in der Gemeinde prägt“), 5 von 5 Wörtern. Bei 390 px stehen beide auf demselben Bildschirm (`region-bergrheinfeld-ort-390.png`, unten).<br>- **Gochsheim (unverändert):** `besonderheiten` wiederholt den Abschnitt „Geschichte des Ortes“, 25 von 33 Wörtern. 9 Wörter in Folge sind gleich: „an das Hochstift Würzburg; nach dem Dreißigjährigen Krieg erstritten“. Dazwischen stehen ein Absatz und eine H2.<br>- Schweinfurt (unverändert, 26 von 36 Wörtern, längste Folge 5) fasst die drei folgenden Abschnitte zusammen. Das werte ich nicht als Befund.<br>Vorschlag, optional: Bergrheinfeld `:5` anders fassen oder `:13` kürzen; Gochsheim `:5` auf eine Einordnung kürzen wie bei den übrigen Orten. | content-writer |

Der Befund liegt außerhalb der Messmethode von P10-Q-09 (erster Absatz direkt darunter) und ist keine Auflage für Phase 10.

**Beobachtung ohne Befund:** Die zwei fremden Node-Server auf Port 8099 laufen weiter (PID 313 und 314, Arbeitsordner gelöscht, siehe 6.6). Ich habe sie nicht angefasst. Mein Prüfserver (PID 9699) ist über seine PID beendet, den E2E-Server hat Playwright selbst beendet.

### 7.6 Bewertung je Befund

| ID | Ergebnis | Beleg |
|---|---|---|
| P10-Q-09 | **behoben** | Wortüberdeckung auf den 7 geänderten Seiten von 0,62–0,95 auf 0,11–0,60 gesunken, kein Satz steht mehr doppelt (7.2).<br>Keine neuen Fakten, nur `besonderheiten` geändert (Textvergleich: 7 von 48 Seiten).<br>Bei 390 und 1440 px: axe 0, Wording 0, kein Überlauf (7.3).<br>Wording-Scan, `npm test` 795/795, Staging-Build und E2E Regionen/SEO/Seiten 122/122 sind grün.<br>Rest: Info P10-Q-11 (Bergrheinfeld weiter unten, Gochsheim). |
| P10-Q-10 | **behoben** | `LAUNCH-CHECKLISTE.md:66` mit „Punkte 1 bis 12 sowie 15, 17 und 18“ und Begründung, Rückverweise an `:76`, `:78` und `:79`. Nummern 1–19 lückenlos, alle Verweise stimmen, die Inhalte passen zu den Quellen (7.4). |

### 7.7 Grenzen

- Die Wortüberdeckung ist ein grobes Maß. Bei Sätzen mit 5 bis 9 Wörtern zählt daher die Sichtprüfung mehr als die Zahl.
- Geprüft habe ich nur in Chromium.
- Die Fakten habe ich gegen den Fließtext derselben Seite geprüft, nicht gegen Primärquellen. Deren Hosts sind nicht freigegeben, wie bei P10-Q-V1.

### 7.8 Gesamturteil Phase 10 nach der zweiten Nachprüfung

**Bestanden.**
- **P10-Q-09 und P10-Q-10** sind behoben.
- **Alle übrigen Befunde** sind laut Abschnitt 6 behoben. Seitdem gab es keine Codeänderung.

Offen bleiben nur Punkte ohne Auflage:
- **P10-Q-V1, Rest:** Gegenlesen durch den Betreiber.
- **P10-Q-06, Restlücke** in zwei H2 unter 48em: Entscheidung des Orchestrators.
- **P10-Q-11 (neu, Info, optional):** content-writer.

Die Launch-Punkte liegen unverändert beim Betreiber.
