# Offene Inhalte vor dem Launch

Automatisch erzeugt mit `npm run platzhalter` am 2026-12-03. Nicht von Hand bearbeiten, sondern die genannte Datei ändern (am einfachsten per Keystatic: `npm run dev`, dann http://localhost:4321/keystatic) und den Befehl erneut ausführen.

`npm run check:launch` schlägt fehl, solange hier etwas offen ist (ausgenommen „Bei Aktivierung offen“).

## Zu bestätigende Annahmen

- [ ] Rechtsform GbR (`src/content/settings/firma.yaml`, Feld `rechtsform`; offen bis zur Gewerbeanmeldung: Einzelunternehmen oder GbR)
- [ ] Domain `raumstrom.de` (Feld `domain`)
- [ ] Gewerke-Matrix: Ausführung eigen/partner je Gewerk (`src/content/settings/gewerke.yaml`)
- [ ] Server-Secrets auf dem Server in `.env` gesetzt (Vorlage `.env.example`; `npm run check:launch` prüft sie)

## Rechtliches (17)

- [ ] Falls die Kleinunternehmerregelung nach § 19 UStG angewendet wird: „Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.“ statt des vorstehenden Satzes · `src/content/legal/agb.md:67`
- [ ] Name und Anschrift des Hosters, Serverstandort Deutschland; dabei sicherstellen, dass Zugriffsprotokolle des Hosters bzw. eines vorgeschalteten Reverse-Proxys nach 7 Tagen gelöscht werden · `src/content/legal/datenschutz.md:39`
- [ ] Name und Anschrift des SMTP-Anbieters und Serverstandort (EU); falls das Postfach, in dem Anfragen eingehen, bei einem anderen Anbieter liegt, auch diesen nennen · `src/content/legal/datenschutz.md:135`
- [ ] Rechtsform nach der Gewerbeanmeldung (2027) bestätigen: GbR (so dieser Entwurf) oder Einzelunternehmen; bei Einzelunternehmen diesen Abschnitt nach dem Kommentar im Quelltext umstellen · `src/content/legal/impressum.md:19`
- [ ] Name des Unternehmens: bei GbR Name der Gesellschaft mit Zusatz GbR, bei Einzelunternehmen Vor- und Nachname des Inhabers (ggf. mit Zusatz RAUMSTROM) · `src/content/settings/firma.yaml:6`
- [ ] USt-IdNr. (DE + 9 Ziffern) oder leer lassen, falls nicht vorhanden · `src/content/settings/firma.yaml:29`
- [ ] Wirtschafts-Identifikationsnummer oder leer lassen, falls noch nicht zugeteilt · `src/content/settings/firma.yaml:30`
- [ ] Betriebsnummer laut Eintragungsbestätigung der HWK · `src/content/settings/firma.yaml:35`
- [ ] Verantwortlich für redaktionelle Inhalte nach § 18 Abs. 2 MStV · `src/content/settings/firma.yaml:49`
- [ ] Anschrift der verantwortlichen Person · `src/content/settings/firma.yaml:50`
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
