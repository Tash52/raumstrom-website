# 9 legal-compliance: Gewerke Sanitär/Heizung und Parkett (02.12.2026)

Keine Rechtsberatung. Alle Rechtstexte bleiben Entwurf (`entwurf: true`, Kopfvermerk unverändert).

## Primärquelle
- HwO Anlage A, gesetze-im-internet.de/hwo/anlage_a.html, abgerufen 02.12.2026: Nr. 24 Installateur und Heizungsbauer, Nr. 46 Parkettleger (außerdem Nr. 9 Stuckateure, Nr. 10 Maler und Lackierer, Nr. 25 Elektrotechniker, Nr. 42 Fliesen-, Platten- und Mosaikleger, Nr. 52 Raumausstatter).
- Korrektur zur Auftragsannahme: Parkettleger ist **nicht** Anlage B1, sondern seit der HwO-Novelle 2020 zulassungspflichtig (Anlage A Nr. 46); deckt sich mit 2-legal-compliance (Abruf 18.11.2026). Anlage B war am 02.12.2026 nicht abrufbar (Verbindungsabbruch), Aussagen zu B stützen sich auf den Abruf vom 18.11.2026.

## Geändert
- `src/content/legal/agb.md`: § 4 Abs. 2 um „Sanitär und Heizung" und „Parkett" ergänzt; Pflegehinweis mit Quelle als Kommentar; `stand` 2026-12-02.
- `src/content/legal/impressum.md`: Abschnitt „Ausführung von Leistungen" um beide Gewerke ergänzt; Pflegehinweis als Kommentar; `stand` 2026-12-02.
- Pflegehinweis: `renderMitFirma` kennt nur `firma.`/`features.`-Pfade, die Gewerkeliste ist daher **von Hand** mit allen `ausfuehrung: partner`-Einträgen in `gewerke.yaml` abzugleichen (AGB § 4 Abs. 2, Impressum). Vorschlag an architect: Marker `{{gewerke.partner}}` in `rechtstext.ts` (Schnittstelle, nicht geändert).

## Gegenlesen (HwO/UWG, Gesamteindruck) und Korrekturen
Behoben (eindeutig, „Bodenbeläge selbst" las sich als einschließlich Parkett bzw. „wir verlegen" auch für Parkett):
- `src/content/pages/start.md:26` Gewerkeliste ohne Sanitär/Heizung und Parkett, „Bodenbeläge" ohne Einschränkung → ergänzt, „(Vinyl, Laminat, Teppich)".
- `src/content/pages/ueber-uns.md:17`, `src/content/faq/wer-fuehrt-aus.yaml:2`, `src/content/pages/fuer-unternehmen.md:25` („Boden"), `src/content/leistungen/renovierung-mieterwechsel.md:40` → „Bodenbeläge (Vinyl, Laminat, Teppich)".
- `src/content/leistungen/wohnung-bezugsfertig.md:25` „Rückbau und Bodenbeläge führen wir selbst aus" neben Parkett als Partner → „Rückbau sowie Vinyl, Laminat und Teppich".
- `src/content/leistungen/boden.md:35` „bereiten den Untergrund vor" im Parkett-Abschnitt gestrichen (Untergrundvorbereitung gehört zum Parkettlegerhandwerk).
- `src/content/faq/boden-fussbodenheizung.yaml:2`, `src/content/ratgeber/vinyl-laminat-parkett.md:28` „bevor wir verlegen" (gilt auch für Parkett) → „bevor verlegt wird".
- `src/content/ratgeber/renovierungsreihenfolge-wohnungskauf.md:39` „Parkett und Malerarbeiten der Meister-Partnerbetrieb" → „unsere Meister-Partnerbetriebe".
- `src/content/leistungen/trockenbau.md:30` „Vorwandinstallationen im Bad" als eigene Leistung → „Vorwände im Bad (die Sanitärinstallation darin führt unser Meister-Partnerbetrieb aus)".

Ohne Befund: `bad-fliesen.md` (Abschnitt Sanitär und Heizung, Ablauf, Meta), `komplettrenovierung.md`, `faq/bad-sanitaer.yaml`, `pages/fuer-zuhause.md`, `pages/partner.md`. Partner-Hinweis an den Leistungen kommt aus `partnerHinweis()` (bad-fliesen, komplettrenovierung, wohnung-bezugsfertig Plural; boden Singular).

Gemeldet, nicht geändert:
- `src/content/leistungen/trockenbau.md` hat nur Gewerk `trockenbau`; der Partner-Hinweis zur Sanitärinstallation steht nur im Text. Ob `sanitaer-heizung` aufgenommen wird, entscheidet content-writer/Betreiber (würde die Leistung als teilweise Partner-Leistung kennzeichnen).
- `src/content/leistungen/bad-fliesen.md:21` und `faq/bad-sanitaer.yaml:2`: RAUMSTROM baut „Sanitärobjekte" selbst zurück. Abklemmen/Absperren von Wasser- und Heizungsleitungen kann Installateur-Tätigkeit sein; Abgrenzung durch HWK klären.
- `src/content/leistungen/boden.md:17-18` Ablauf „Untergrund vorbereiten" ohne Subjekt, für Parkett unscharf; vertretbar, mit HWK-Prüfung klären.
- Weiterhin offen (aus 2-legal-compliance): Bodenbelag „eigen" überschneidet sich mit Raumausstatter (A 52) und Parkettleger (A 46).

## Betreiber-Fragen
1. Welche Partnerbetriebe führen Sanitär/Heizung und Parkett aus, und sind sie für Installateur und Heizungsbauer (A 24) bzw. Parkettleger (A 46) in der Handwerksrolle eingetragen? Nachweise (Handwerkskarte) ablegen.
2. Hat der Sanitär-Partner eine Eintragung im Installateurverzeichnis des Wasserversorgers (Arbeiten an Trinkwasseranlagen)? Hat der Heizungs-Partner die nötigen Nachweise für Gasarbeiten, falls angeboten?
3. HWK Unterfranken: neue Formulierungen prüfen lassen (`hinweis_hwk_geprueft` für `parkett` und `sanitaer-heizung` bleibt `false`), dazu Rückbau von Sanitärobjekten und Untergrundvorbereitung unter Parkett durch RAUMSTROM.
4. Vertragsmodell (AGB-Platzhalter) gilt jetzt auch für Sanitär/Heizung und Parkett; Haftpflichtdeckung für Nachunternehmerleistungen (Wasserschäden) mit dem Versicherer klären.

## Prüfung
`npm run platzhalter`, `npm run scan:wording` (keine Treffer), `npm test` (Vitest 731/731, Hook 7/7), `npm run build:staging` grün; in `dist/client` AGB, Impressum und Trockenbau mit neuem Text geprüft.
