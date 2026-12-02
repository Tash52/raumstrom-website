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

## Texte (1)

- [ ] genaue Bezeichnung des TÜV-Prüfscheins · `src/content/leistungen/pruefservice-ladesaeulen.md:30`

## Bei Aktivierung offen (5)

Diese Inhalte sind ausgeblendet und blockieren den Launch nicht. Vor dem Einschalten des Schalters (`src/content/settings/features.yaml`) erledigen.

### Ratgeber (`ratgeber_anzeigen`, 3)

- [ ] genaue Bezeichnung des TÜV-Prüfscheins · `src/content/ratgeber/dguv-v3-ladepunkte-pruefen.md:38`
- [ ] Leistungsgrenze, Pflichten und Entgeltvorteile nach aktueller Festlegung der Bundesnetzagentur am Primärdokument prüfen · `src/content/ratgeber/wallbox-anmelden-netzbetreiber.md:37`
- [ ] aktuelle Fördermöglichkeiten recherchieren, siehe Leistungsseite Wallbox · `src/content/ratgeber/wallbox-anmelden-netzbetreiber.md:43`

### Referenzen (`referenzen_anzeigen`, 2)

- [ ] Ort, sobald ein echtes Projekt vorliegt · `src/content/referenzen/beispiel-altbauwohnung.md:3`
- [ ] Ort, sobald ein echtes Projekt vorliegt · `src/content/referenzen/beispiel-wallbox-stellplatz.md:3`
