# Phase 10 · content-writer (Betreiber-Antworten in Inhalten)

Grundlage: `docs/BETREIBER-ANTWORTEN.md` (02.12.2026). Bereich: `src/content/*` ohne `settings/` und `legal/`.

## Geändert
- **Direktvertrag und Provision** (Standardsatz: Bei Partner-Gewerken schließt der Kunde den Vertrag direkt mit dem Meister-Partnerbetrieb, RAUMSTROM koordiniert und erhält dafür eine Provision vom Partnerbetrieb): Start, Für Zuhause, Für Unternehmen, Leistungen (Kennzeichnung), Über uns, Komplettrenovierung, Wände und Decken, Mieterwechsel, Bezugsfertig, Boden, FAQ `komplett-angebot`, `komplett-ansprechpartner`, `was-bedeutet-koordination`, `wer-fuehrt-aus`, `waende-wer`, `bad-wer`, `bad-sanitaer`, `anfrage-ablauf`. „aus einer Hand“ und „ein Ansprechpartner für alles“ ersetzt durch „koordinierender Ansprechpartner“.
- **Elektro eigen**: Elektro-Modernisierung, Wallbox, Ladepunkte, Bad, Mieterwechsel, Bezugsfertig, Komplettrenovierung, Raumplaner-Hinweis und FAQ (`elektro-*`, `wallbox-*`, `bezugsfertig-elektrik`, `trockenbau-leitungen`, `bad-elektro`) sprechen von Ausführung durch RAUMSTROM. Qualifikation nur sachlich (Jernar Kassimov, staatlich geprüfter Techniker der Elektrotechnik).
- **Vorarbeiten**: Rückbau alter Sanitärobjekte und Untergrundvorbereitung unter Parkett bei RAUMSTROM (bad-fliesen, boden, komplettrenovierung, FAQ `boden-untergrund`, `bad-sanitaer`).
- **Fristen**: Start „in der Regel innerhalb von fünf Werktagen“, Kontakt „in der Regel innerhalb von zwei Werktagen“. Unternehmen, Mieterwechsel, Prüfservice, Partner: Konditionen „auf Anfrage“, keine Zahlen.
- **Mainfranken**: Start, Kontakt, FAQ `einzugsgebiet`, einzelne Metas. Platzhalter dort entfernt.
- **Prüfservice**: Jernar Kassimov mit zusätzlichem TÜV-Prüfschein; Platzhalter nur noch für die Bezeichnung des Scheins (auch im Ratgeber-Entwurf DGUV).
- **Asbest** (Ratgeber `hinter-der-wand-altbau`, `renovierungsreihenfolge-wohnungskauf`): Arbeiten stoppen, Gutachter-Probe, Sanierung nur durch zugelassene Fachfirma nach TRGS 519, RAUMSTROM koordiniert.
- **Fachangaben gekürzt**: keine DIN-18015-3-Maße (FAQ `elektro-bohren`), keine DGUV-Fristen (FAQ `pruef-frist`, Leistung Prüfservice), keine 12-kVA-Grenze (Wallbox, Ladepunkte, FAQ `wallbox-anmeldung`), keine TAB-, WEG- und Förderaussage. FAQ `wallbox-foerderung` und Förder-Abschnitt in `wallbox.md` gelöscht. Prüfvermerk-Platzhalter dadurch aufgelöst.
- **Ratgeber**: `autor` aus allen 6 Dateien entfernt; Elektro-Aussagen auf „eigen“ umgestellt, Netzbetreiber-Platzhalter ersetzt. Bleiben `entwurf: true`.
- **Regionen**: alle 9 Orte neu gefasst (nur belegte Fakten, Quellen im HTML-Kommentar, keine Anfahrt, keine Denkmal-Details, keine Erfahrungswerte, Netzbetreiber nur „örtlicher“), Querlinks auf `/region/<slug>/`. Neu: `wuerzburg.md`, `kitzingen.md` (eigener Inhalt, Umland). Alle 11 mit `entwurf: false`. Ratgeber-Inline-Links entfernt (Ratgeber ausgeblendet).
- **Über uns**: Gründung 2027, Partner nicht namentlich, Qualifikation (staatlich geprüfter Techniker der Elektrotechnik; Eintrag Handwerksrolle als Elektrotechniker), keine Arbeitgeber. **Team-yaml**: Foto-Platzhalter entfernt, Kurztexte ohne Platzhalter. **Partner-Seite**: nur Kontaktaufforderung. **Referenzen-Seite**: Platzhalter im Leerzustand entfernt.

## Geprüft
`npm run scan:wording` sauber, `npm run check` 0 Fehler, `npm test` 731/731 grün, `npm run build:staging` grün; `/region/wuerzburg/`, `/region/kitzingen/`, `/ueber-uns/`, `/partner/`, Start und Kontakt im Build gelesen (kein Platzhalter sichtbar, Team nicht angezeigt). `npm run platzhalter` ausgeführt (`PLATZHALTER.md` geändert).

## Verbleibende Platzhalter in meinem Bereich
- `leistungen/pruefservice-ladesaeulen.md`: genaue Bezeichnung des TÜV-Prüfscheins (offen beim Betreiber).
- Ausgeblendet, nicht blockierend: `ratgeber/dguv-v3-ladepunkte-pruefen.md` (Schein-Bezeichnung), `ratgeber/wallbox-anmelden-netzbetreiber.md` (Förderung, § 14a), `referenzen/beispiel-*.md` (Ort, 2 Stück).

## Offen / Hinweise an andere
- **architect/Orchestrator**: Im Worktree-Stand steht `bestaetigt: false` und Würzburg/Kitzingen fehlen in `firma.yaml` (Architect-Änderungen sind im Hauptcheckout nicht committet). Beim Zusammenführen müssen alle 11 Orte `bestaetigt: true` haben, sonst bricht der Produktionsbuild bei `entwurf: false`.
- **Betreiber vor Launch**: Der Satz „RAUMSTROM ist mit dem Elektrotechniker-Handwerk in die Handwerksrolle eingetragen“ (Über uns) muss zum Launch stimmen; Installateurverzeichnis-Eintrag ist als Launch-Check-Punkt (A) erfasst, auf der Website steht dazu nichts.
- **Betreiber**: Provisionsmodell steht jetzt in vielen Texten, abgestimmt mit den AGB (legal-compliance).
- **Würzburg/Kitzingen** nur über Websuche (Sekundärquellen), Quellen im Kommentar; vor Launch kurz gegenlesen.
- `fuer-zuhause`/`leistungen` Metas nennen teils noch „Schweinfurt“ als Schwerpunkt (bewusst, SEO).
- Keystatic-Schema: `team.foto_alt` ist optional, kein Konflikt.

## Fix: Pauschalaussage „Meisterpflichtige Gewerke“ (Phase 10)
- Befund legal-compliance: Satz falsch, seit Elektro eigenes Gewerk ist (Eintragung über staatlich geprüften Techniker, kein Meister).
- Ersetzt durch: „Elektroarbeiten führen wir selbst aus. Sanitär und Heizung, Parkett, Fliesen, Putz und Stuck sowie Malerarbeiten übernehmen unsere festen Meister-Partnerbetriebe.“ (deckt sich mit `gewerke.yaml`, Impressum, AGB).
- Stellen: pages/start.md (2x), leistungen.md, fuer-zuhause.md, fuer-unternehmen.md, leistungen/komplettrenovierung.md, ratgeber/renovierungsreihenfolge-wohnungskauf.md.
- grep auf „meisterpflicht|zulassungspflicht“ in src/content (außer legal): keine weiteren Treffer. Übrige Gewerkeaussagen (FAQ, Über uns, Regionen) waren bereits konsistent.
- Geprüft: scan:wording, check, test, build:staging, platzhalter.

## Nachbesserung nach Abnahme (2026-12-03)

- P10-Q-01: `pages/kontakt.md` (Abschnitt daten) neu. Wortlaut zum Gegenlesen durch legal-compliance: „Wir verwenden Ihre Angaben und Fotos, um Ihre Anfrage zu bearbeiten. Betrifft sie Gewerke, die unsere Meister-Partnerbetriebe ausführen, erhält der jeweilige Partnerbetrieb Ihre Angaben und Fotos schon für die Angebotskalkulation. Näheres steht in der [Datenschutzerklärung](/datenschutz/#weitergabe-an-meister-partnerbetriebe).“ Weitere „nur zur Bearbeitung“-Aussagen in `src/content/` (außer legal): keine (`referenzen.md` „nur echte Projekte“ betrifft etwas anderes). Hinweis: die Seite zeigt zusätzlich weiter den Link „Zur Datenschutzerklärung“ (page-builder).
- P10-Q-04: „kurze Wege“ (Gochsheim) und „Von Schweinfurt aus“ (Schweinfurt, Werneck, Gerolzhofen) ortsneutral umformuliert. Übrige Regionalseiten geprüft, keine Sitz-/Anfahrtsaussagen.
- P10-Q-05: Würzburg und Kitzingen: `besonderheiten` knapp zusammenfassend, Fließtext mit den Einzelheiten, keine Dopplung mehr.
- P10-Q-08: Ortsliste in `kontakt.md` und `faq/einzugsgebiet.yaml` ohne doppelte Würzburg/Bad Kissingen.
- P10-Q-V1: Kitzingen: „Teilverkauf 2010“ gestrichen (nur Wikipedia/Innopark), Bauzeit zu „1930er Jahren“ verallgemeinert. Verbleibend, vom Betreiber gegenzulesen: Rückgabe Larson und Harvey Barracks 2007 (Stars and Stripes 30.03.2007; Infranken nennt 2006 für den Auszug), Marshall Heights (wuerzburg-photos.de). Würzburg: 16.03.1945 Luftangriff und Aufnahme der Residenz am 30.10.1981 durch bayern.de (id=77004) und ICOMOS-Hefte bestätigt; „britisch“ gestrichen (nicht geprüft).
- Prüfung: scan:wording sauber, platzhalter unverändert (30 offen), npm test 795 grün, build:staging erfolgreich, Seiten /kontakt/, /region/{kitzingen,wuerzburg,gochsheim}/ im Build gesichtet.

## Nachbesserung P10-Q-09

`besonderheiten` auf eine knappe Einordnung (ein Satz) gekürzt, Einzelheiten stehen nur noch im Fließtext. Keine neuen Fakten. Geändert: Haßfurt, Bergrheinfeld, Niederwerrn, Gerolzhofen, Bad Kissingen, Grafenrheinfeld, zusätzlich Werneck (0,73). Schweinfurt (0,37) und Gochsheim (0,24) unverändert.

Überdeckung (Anteil der Wörter aus `besonderheiten`, die im ersten Fließtext-Absatz vorkommen), vorher, nachher:
- Haßfurt 0,89, 0,42
- Bergrheinfeld 0,91, 0,30
- Niederwerrn 0,95, 0,57
- Gerolzhofen 0,78, 0,38
- Bad Kissingen 0,62, 0,15
- Grafenrheinfeld 0,76, 0,55
- Werneck 0,73, 0,58
- Würzburg 0,61 und Kitzingen 0,29 unverändert (Zielbild)

Geprüft: scan:wording, npm test (795 Tests), build:staging, HTML von Niederwerrn.
