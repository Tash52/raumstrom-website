# Offene Inhalte vor dem Launch

Automatisch erzeugt mit `npm run platzhalter` am 2026-12-02. Nicht von Hand bearbeiten, sondern die genannte Datei ändern (am einfachsten per Keystatic: `npm run dev`, dann http://localhost:4321/keystatic) und den Befehl erneut ausführen.

`npm run check:launch` schlägt fehl, solange hier etwas offen ist (ausgenommen „Bei Aktivierung offen“).

## Zu bestätigende Annahmen

- [ ] Rechtsform GbR (`src/content/settings/firma.yaml`, Feld `rechtsform`; offen bis zur Gewerbeanmeldung: Einzelunternehmen oder GbR)
- [ ] Domain `raumstrom.de` (Feld `domain`)
- [ ] Gewerke-Matrix: Ausführung eigen/partner je Gewerk (`src/content/settings/gewerke.yaml`)
- [ ] Server-Secrets auf dem Server in `.env` gesetzt (Vorlage `.env.example`; `npm run check:launch` prüft sie)

## Rechtliches (31)

- [ ] Vertragsmodell festlegen: RAUMSTROM als Vertragspartner mit Meister-Partnerbetrieben als Nachunternehmer (dieser Entwurf) oder Direktvertrag zwischen Kunde und Partnerbetrieb; danach Abschnitt „Ausführung durch Meister-Partnerbetriebe“ anpassen · `src/content/legal/agb.md:11`
- [ ] Bindefrist für Angebote, z. B. 30 Tage · `src/content/legal/agb.md:27`
- [ ] Falls die Kleinunternehmerregelung nach § 19 UStG angewendet wird: „Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.“ statt des vorstehenden Satzes · `src/content/legal/agb.md:55`
- [ ] Zahlungsziel, z. B. 14 Tage · `src/content/legal/agb.md:67`
- [ ] Ergebnis der Barrierefreiheitsprüfung vor Launch (a11y-perf-tester): z. B. „Die Website ist mit WCAG 2.2 Stufe AA weitgehend vereinbar. Geprüft am … mit automatischen Tests (axe-core) und manueller Prüfung per Tastatur und Screenreader.“ · `src/content/legal/barrierefreiheit.md:22`
- [ ] Abgleich mit Planer-Agenten und a11y-Prüfung: Welche Teile sind nicht vollständig barrierefrei, und welche Alternative gibt es (z. B. Anfrage über das Kontaktformular mit Fotos und Maßen)? · `src/content/legal/barrierefreiheit.md:34`
- [ ] Antwortfrist, z. B. fünf Werktagen · `src/content/legal/barrierefreiheit.md:40`
- [ ] Abgleich mit Planer-Agenten: Schlüsselname · `src/content/legal/cookie-einstellungen.md:20`
- [ ] Name und Anschrift des Hosters, Serverstandort Deutschland · `src/content/legal/datenschutz.md:36`
- [ ] Speicherdauer der Server-Logfiles beim Hoster, z. B. 7 Tage · `src/content/legal/datenschutz.md:48`
- [ ] beim Hoster klären, ob er oder ein vorgeschalteter Reverse-Proxy Zugriffsprotokolle führt; falls nein, die Absätze zu Logfiles und Speicherdauer anpassen · `src/content/legal/datenschutz.md:52`
- [ ] Löschfrist für Anfragen ohne Auftrag, z. B. 6 Monate · `src/content/legal/datenschutz.md:78`
- [ ] Name und Anschrift des SMTP-Anbieters und Serverstandort (EU); falls das Postfach, in dem Anfragen eingehen, bei einem anderen Anbieter liegt, auch diesen nennen · `src/content/legal/datenschutz.md:116`
- [ ] Weitergabe an Partnerbetriebe bestätigen: erst nach Ihrer Zustimmung im Angebotsgespräch oder bereits bei der Kalkulation? Rechtliche Einordnung (eigene Verantwortliche, Auftragsverarbeitung) mit dem Rechtstexte-Service klären. · `src/content/legal/datenschutz.md:146`
- [ ] Anschrift und Website des BayLDA aus der Behördenseite übernehmen (am 18.11.2026 nicht geprüft) · `src/content/legal/datenschutz.md:171`
- [ ] Marker {{firma.versicherung.art}} ist leer: in einen Bedingungsblock (wenn … /wenn) setzen oder den Wert eintragen · `src/content/legal/impressum.md:83`
- [ ] Marker {{firma.versicherung.versicherer}} ist leer: in einen Bedingungsblock (wenn … /wenn) setzen oder den Wert eintragen · `src/content/legal/impressum.md:84`
- [ ] Marker {{firma.versicherung.anschrift}} ist leer: in einen Bedingungsblock (wenn … /wenn) setzen oder den Wert eintragen · `src/content/legal/impressum.md:84`
- [ ] Marker {{firma.versicherung.geltungsraum}} ist leer: in einen Bedingungsblock (wenn … /wenn) setzen oder den Wert eintragen · `src/content/legal/impressum.md:85`
- [ ] vollständiger Name der Gesellschaft laut Gesellschaftsvertrag · `src/content/settings/firma.yaml:6`
- [ ] USt-IdNr. (DE + 9 Ziffern) oder leer lassen, falls nicht vorhanden · `src/content/settings/firma.yaml:29`
- [ ] Wirtschafts-Identifikationsnummer oder leer lassen, falls noch nicht zugeteilt · `src/content/settings/firma.yaml:30`
- [ ] Verantwortlich für redaktionelle Inhalte nach § 18 Abs. 2 MStV · `src/content/settings/firma.yaml:48`
- [ ] Anschrift der verantwortlichen Person · `src/content/settings/firma.yaml:49`
- [ ] Entwurf: vor Veröffentlichung durch Rechtstexte-Service oder Anwalt prüfen lassen · `src/content/legal/impressum.md`
- [ ] Entwurf: vor Veröffentlichung durch Rechtstexte-Service oder Anwalt prüfen lassen · `src/content/legal/datenschutz.md`
- [ ] Entwurf: vor Veröffentlichung durch Rechtstexte-Service oder Anwalt prüfen lassen · `src/content/legal/agb.md`
- [ ] Entwurf: vor Veröffentlichung durch Rechtstexte-Service oder Anwalt prüfen lassen · `src/content/legal/widerruf.md`
- [ ] Entwurf: vor Veröffentlichung durch Rechtstexte-Service oder Anwalt prüfen lassen · `src/content/legal/cookie-einstellungen.md`
- [ ] Entwurf: vor Veröffentlichung durch Rechtstexte-Service oder Anwalt prüfen lassen · `src/content/legal/barrierefreiheit.md`
- [ ] Eintrag ins Installateurverzeichnis eines Netzbetreibers bestätigen (§ 13 Abs. 2 NAV, Elektro-Gewerke sind „eigen“), dann handwerk.installateurverzeichnis_bestaetigt: true · `src/content/settings/firma.yaml`

## Kontaktdaten (5)

- [ ] Straße und Hausnummer, ladungsfähig, kein Postfach · `src/content/settings/firma.yaml:14`
- [ ] Postleitzahl · `src/content/settings/firma.yaml:15`
- [ ] Ort · `src/content/settings/firma.yaml:16`
- [ ] Telefonnummer im Format +49… · `src/content/settings/firma.yaml:19`
- [ ] Telefonnummer zur Anzeige, z. B. 09721 … · `src/content/settings/firma.yaml:20`

## Fotos (1)

- [ ] Nachweis der Prüfbefugnis des Prüfenden (Ausbildung, Prüfschein) benennen, Formulierung vom Betreiber und der Handwerkskammer bestätigen lassen · `src/content/leistungen/pruefservice-ladesaeulen.md:30`

## Texte (48)

- [ ] Einzugsgebiet vom Betreiber bestätigen lassen · `src/content/faq/einzugsgebiet.yaml:2`
- [ ] Maße gegen den Normtext prüfen, siehe Ratgeber Installationszonen · `src/content/faq/elektro-bohren.yaml:2`
- [ ] Angebotsform und Preisbindung laut AGB, von legal-compliance zu bestätigen · `src/content/faq/komplett-angebot.yaml:2`
- [ ] Fristen gegen DGUV-Primärquelle prüfen · `src/content/faq/pruef-frist.yaml:2`
- [ ] aktuelle Förderlage recherchieren · `src/content/faq/wallbox-foerderung.yaml:2`
- [ ] technische Mindestanforderungen laut TAB des örtlichen Netzbetreibers prüfen · `src/content/leistungen/elektro-modernisierung.md:41`
- [ ] Hinweis zu rechtlichen Rahmenbedingungen für Wohnungseigentümergemeinschaften nur nach Recherche · `src/content/leistungen/ladepunkte-unternehmen.md:37`
- [ ] Vertragsinhalt und Konditionen vom Betreiber · `src/content/leistungen/pruefservice-ladesaeulen.md:36`
- [ ] Konditionen für Rahmenvereinbarungen · `src/content/leistungen/renovierung-mieterwechsel.md:43`
- [ ] Hinweis auf Trendpakete (Farbwelten), sobald trends/ befüllt ist · `src/content/leistungen/waende-decken.md:35`
- [ ] aktuelle Fördermöglichkeiten (Bund, Land, Kommune, Netzbetreiber) recherchieren; bis dahin keine Förderaussage · `src/content/leistungen/wallbox.md:37`
- [ ] Konditionen und Reaktionszeiten für Rahmenvereinbarungen nur nach Freigabe durch den Betreiber · `src/content/pages/fuer-unternehmen.md:21`
- [ ] Reaktionszeit nur nennen, wenn sie vom Betreiber zugesagt wird · `src/content/pages/kontakt.md:9`
- [ ] Einzugsgebiet vom Betreiber bestätigen lassen · `src/content/pages/kontakt.md:13`
- [ ] Konditionen und Empfehlungsregelung, falls gewünscht und rechtlich geprüft · `src/content/pages/partner.md:13`
- [ ] Anforderungen und Ablauf der Partneraufnahme, vom Betreiber festzulegen · `src/content/pages/partner.md:21`
- [ ] Hinweis ersetzen, sobald erste echte Referenzen mit Einverständnis vorliegen · `src/content/pages/referenzen.md:13`
- [ ] Frist für die Angebotserstellung vom Betreiber bestätigen · `src/content/pages/start.md:33`
- [ ] Einzugsgebiet vom Betreiber bestätigen lassen · `src/content/pages/start.md:42`
- [ ] Gründungsjahr und Gründungsgeschichte vom Betreiber · `src/content/pages/ueber-uns.md:9`
- [ ] Partnerbetriebe namentlich nennen, sofern gewünscht und abgestimmt · `src/content/pages/ueber-uns.md:17`
- [ ] Qualifikationsnachweise der Gründer (Abschlüsse, Prüfscheine) mit genauer Bezeichnung, geprüft durch legal-compliance und Betreiber · `src/content/pages/ueber-uns.md:21`
- [ ] Anfahrtszeit und Entfernung ab Firmensitz, sobald die Adresse feststeht · `src/content/regionen/bad-kissingen.md:6`
- [ ] konkrete Vorgaben der Stadt und der Denkmalbehörde (Kern- und Pufferzone, Gestaltungsregeln) recherchieren, bevor Aussagen zu Genehmigungen erfolgen · `src/content/regionen/bad-kissingen.md:14`
- [ ] Erfahrungen des Betreibers mit Kurstadt-Bestand, etwa Wohnungen in repräsentativen Altbauten · `src/content/regionen/bad-kissingen.md:17`
- [ ] Anfahrtszeit und Entfernung ab Firmensitz, sobald die Adresse feststeht · `src/content/regionen/bergrheinfeld.md:6`
- [ ] Beobachtungen des Betreibers zum Gebäudebestand in Bergrheinfeld (Siedlungshäuser, Altbestand), Netzbetreiber der Gemeinde · `src/content/regionen/bergrheinfeld.md:14`
- [ ] Erfahrungswerte zu Baujahren und typischen Befunden in Bergrheinfeld, vom Betreiber · `src/content/regionen/bergrheinfeld.md:17`
- [ ] Anfahrtszeit und Entfernung ab Firmensitz, sobald die Adresse feststeht · `src/content/regionen/gerolzhofen.md:6`
- [ ] Auskunft der Denkmalbehörde zu Anforderungen im Altstadt-Ensemble einholen; Hinweis, ob die Stadt einen Gestaltungsleitfaden für die Altstadt anwendet · `src/content/regionen/gerolzhofen.md:14`
- [ ] Erfahrungen des Betreibers zu Altstadt-Bestand in Gerolzhofen · `src/content/regionen/gerolzhofen.md:17`
- [ ] Anfahrtszeit und Entfernung ab Firmensitz, sobald die Adresse feststeht · `src/content/regionen/gochsheim.md:6`
- [ ] Erfahrungswerte oder Beobachtungen zu Gebäudebestand in Gochsheim, vom Betreiber · `src/content/regionen/gochsheim.md:17`
- [ ] Anfahrtszeit und Entfernung ab Firmensitz, sobald die Adresse feststeht · `src/content/regionen/grafenrheinfeld.md:6`
- [ ] konkrete Beobachtungen zum Bestand vor Ort, vom Betreiber; zuständiger Netzbetreiber für Grafenrheinfeld · `src/content/regionen/grafenrheinfeld.md:14`
- [ ] Anfahrtszeit und Entfernung ab Firmensitz, sobald die Adresse feststeht · `src/content/regionen/hassfurt.md:6`
- [ ] Erfahrungen des Betreibers mit Fachwerk- und Altbaubestand in Haßfurt · `src/content/regionen/hassfurt.md:14`
- [ ] Hinweis nach Rücksprache mit der Denkmalbehörde · `src/content/regionen/hassfurt.md:17`
- [ ] Anfahrtszeit und Entfernung ab Firmensitz, sobald die Adresse feststeht · `src/content/regionen/niederwerrn.md:6`
- [ ] Beobachtungen des Betreibers zum Bestand in Niederwerrn und Oberwerrn · `src/content/regionen/niederwerrn.md:14`
- [ ] Auszug der Bayerischen Denkmalliste für Niederwerrn auswerten, bevor Aussagen zu einzelnen Gebäuden erfolgen · `src/content/regionen/niederwerrn.md:17`
- [ ] Anfahrtszeit und Entfernung ab Firmensitz, sobald die Adresse feststeht · `src/content/regionen/schweinfurt.md:6`
- [ ] Erfahrungswerte RAUMSTROM zu typischen Baujahren und Befunden in Schweinfurt, vom Betreiber · `src/content/regionen/schweinfurt.md:14`
- [ ] Bezug zu konkreten Quartieren erst nach Prüfung, ob RAUMSTROM dort tätig ist · `src/content/regionen/schweinfurt.md:17`
- [ ] Anmeldeverfahren und Unterlagen der Stadtwerke Schweinfurt für Wallboxen am Primärdokument prüfen · `src/content/regionen/schweinfurt.md:20`
- [ ] Anfahrtszeit und Entfernung ab Firmensitz, sobald die Adresse feststeht · `src/content/regionen/werneck.md:6`
- [ ] Erfahrungen des Betreibers mit Bestand im Ortskern und in den Ortsteilen von Werneck · `src/content/regionen/werneck.md:14`
- [ ] Hinweis zu Denkmalschutz nur nach Rücksprache mit Fachstelle (Landratsamt, Denkmalamt) · `src/content/regionen/werneck.md:17`

## Bei Aktivierung offen (11)

Diese Inhalte sind ausgeblendet und blockieren den Launch nicht. Vor dem Einschalten des Schalters (`src/content/settings/features.yaml`) erledigen.

### Ratgeber (`ratgeber_anzeigen`, 5)

- [ ] Nachweis der Prüfbefugnis (Ausbildung, Prüfschein, Aussteller) benennen, Formulierung vom Betreiber und der Handwerkskammer bestätigen lassen · `src/content/ratgeber/dguv-v3-ladepunkte-pruefen.md:39`
- [ ] Vorgehen von RAUMSTROM bei Asbestverdacht (Gutachter, Entsorgung, Zuständigkeit) vom Betreiber festlegen und rechtlich prüfen lassen · `src/content/ratgeber/hinter-der-wand-altbau.md:39`
- [ ] zuständige Netzbetreiber für Schweinfurt und die Orte des Einzugsgebiets recherchieren und Anmeldeverfahren (Portal, Formular) je Netzbetreiber eintragen · `src/content/ratgeber/wallbox-anmelden-netzbetreiber.md:33`
- [ ] Leistungsgrenze, Pflichten und Entgeltvorteile nach aktueller Festlegung der Bundesnetzagentur am Primärdokument prüfen · `src/content/ratgeber/wallbox-anmelden-netzbetreiber.md:38`
- [ ] aktuelle Fördermöglichkeiten recherchieren, siehe Leistungsseite Wallbox · `src/content/ratgeber/wallbox-anmelden-netzbetreiber.md:44`

### Referenzen (`referenzen_anzeigen`, 2)

- [ ] Ort, sobald ein echtes Projekt vorliegt · `src/content/referenzen/beispiel-altbauwohnung.md:3`
- [ ] Ort, sobald ein echtes Projekt vorliegt · `src/content/referenzen/beispiel-wallbox-stellplatz.md:3`

### Team (`team_anzeigen`, 4)

- [ ] persönlicher Kurztext, Werdegang ohne Nennung früherer oder aktueller Arbeitgeber, vom Betreiber · `src/content/team/christian-maul.yaml:3`
- [ ] Alternativtext zum Foto, sobald ein Foto vorliegt · `src/content/team/christian-maul.yaml:4`
- [ ] genaue Abschlussbezeichnung und Bezeichnung des Prüfscheins mit Aussteller, vom Betreiber und legal-compliance bestätigen lassen · `src/content/team/jernar-kassimov.yaml:3`
- [ ] Alternativtext zum Foto, sobald ein Foto vorliegt · `src/content/team/jernar-kassimov.yaml:4`
