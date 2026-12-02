---
titel: Impressum
seite: impressum
stand: 2026-12-02
entwurf: true
---
<!-- ENTWURF – vor Veröffentlichung durch Rechtstexte-Service mit Abmahnschutz oder Anwalt prüfen lassen -->

<!-- Syntax der Firmendaten-Marker (von page-builder aus getFirma() befüllt): siehe docs/agent-reports/2-legal-compliance.md, Abschnitt "Schnittstelle". Quellen: § 5 DDG, gesetze-im-internet.de/ddg/__5.html, abgerufen 18.11.2026. -->

## Angaben gemäß § 5 Digitale-Dienste-Gesetz (DDG)

{{firma.firmierung}}\
Rechtsform: {{firma.rechtsform}}\
{{firma.adresse.strasse}}\
{{firma.adresse.plz}} {{firma.adresse.ort}}\
{{firma.adresse.land}}

Gesellschafter: {{firma.gesellschafter.*.name}}

Vertreten durch die vertretungsberechtigten Gesellschafter: {{firma.vertretungsberechtigte}}

<!-- § 5 Abs. 1 Nr. 4 DDG, § 2 Abs. 1 Nr. 3 DL-InfoV: Registereintrag. Block entfällt, wenn firma.register.nummer leer ist (nicht eingetragen). -->
<!-- wenn firma.register.nummer -->

Registereintrag: {{firma.register.art}}, {{firma.register.gericht}}, {{firma.register.nummer}}

<!-- /wenn -->

## Kontakt

Telefon: {{firma.kontakt.telefon_anzeige}}\
E-Mail: {{firma.kontakt.email}}

<!-- wenn firma.steuer.ust_idnr -->

## Umsatzsteuer-Identifikationsnummer

Umsatzsteuer-Identifikationsnummer gemäß § 27a Umsatzsteuergesetz: {{firma.steuer.ust_idnr}}

<!-- /wenn -->

<!-- wenn firma.steuer.w_idnr -->

<!-- § 5 Abs. 1 Nr. 6 DDG (geprüft 18.11.2026): Angabe ist Pflicht, sobald eine W-IdNr. nach § 139c Abs. 1 AO zugeteilt ist. Ein festes Stichtagsdatum („ab Dezember 2026“) steht nicht im Gesetz; es betrifft nur den Vergabezeitplan der Finanzverwaltung (ungeprüft). -->

## Wirtschafts-Identifikationsnummer

Wirtschafts-Identifikationsnummer gemäß § 139c Abgabenordnung: {{firma.steuer.w_idnr}}

<!-- /wenn -->

## Angaben zum Handwerk

Zuständige Kammer: {{firma.handwerk.kammer}}, {{firma.handwerk.kammer_anschrift}}

<!-- wenn firma.handwerk.eintragung -->

Eintragung: {{firma.handwerk.eintragung}}

<!-- /wenn -->

<!-- wenn firma.handwerk.berufsbezeichnung -->

<!-- § 5 Abs. 1 Nr. 5 DDG / § 2 Abs. 1 Nr. 6 DL-InfoV: nur bei einem reglementierten Beruf erforderlich. Nur eine tatsächlich erworbene, gesetzlich geschützte Bezeichnung eintragen. -->

Gesetzliche Berufsbezeichnung: {{firma.handwerk.berufsbezeichnung}}, verliehen in {{firma.handwerk.staat_verleihung}}

<!-- /wenn -->

Berufsrechtliche Regelungen: Gesetz zur Ordnung des Handwerks (Handwerksordnung), abrufbar unter {{firma.handwerk.berufsrecht_url}}

## Ausführung von Leistungen

<!-- Pflegehinweis: Beispiele mit den Partner-Gewerken in src/content/settings/gewerke.yaml abgleichen (Stand 02.12.2026; HwO Anlage A geprüft 02.12.2026, gesetze-im-internet.de/hwo/anlage_a.html). -->

Wir sind Ihr Ansprechpartner für die gesamte Renovierung: Wir planen, koordinieren und führen die Gewerke selbst aus, die bei der jeweiligen Leistung nicht anders gekennzeichnet sind. Leistungen in zulassungspflichtigen Handwerken (zum Beispiel Elektroinstallation, Sanitär und Heizung, Fliesen, Parkett, Putz und Stuck, Malerarbeiten) führen unsere Meister-Partnerbetriebe aus, die dafür in der Handwerksrolle eingetragen sind. Bei jeder Leistung ist angegeben, welche Gewerke ein Partnerbetrieb übernimmt.

## Betriebshaftpflichtversicherung

<!-- § 2 Abs. 1 Nr. 11 DL-InfoV (geprüft 18.11.2026): Pflichtangabe nur, falls eine Berufshaftpflichtversicherung besteht; die Angabe einer Betriebshaftpflicht ist freiwillig und schafft Vertrauen. -->

{{firma.versicherung.art}}\
Versicherer: {{firma.versicherung.versicherer}}, {{firma.versicherung.anschrift}}\
Räumlicher Geltungsbereich: {{firma.versicherung.geltungsraum}}

## Verantwortlich für redaktionelle Inhalte

<!-- § 18 Abs. 2 Medienstaatsvertrag: Primärquelle nicht auf gesetze-im-internet.de (Staatsvertrag der Länder), am 18.11.2026 nicht geprüft. Betrifft journalistisch-redaktionelle Angebote (Ratgeber). -->

Verantwortlich nach § 18 Abs. 2 Medienstaatsvertrag:\
{{firma.redaktion.name}}\
{{firma.redaktion.anschrift}}

## Verbraucherstreitbeilegung

<!-- § 36 VSBG (geprüft 18.11.2026, gesetze-im-internet.de/vsbg/__36.html): Hinweis auf Website und in AGB. Abs. 3: Unternehmer mit höchstens zehn Beschäftigten am 31.12. des Vorjahres sind von der Informationspflicht zur Teilnahmebereitschaft ausgenommen; der Hinweis wird trotzdem freiwillig gegeben. Unabhängig davon gilt § 37 VSBG nach Entstehen einer Streitigkeit (Hinweis in Textform). -->

Wir sind nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.

## Urheberrecht

Texte, Grafiken, Fotos und der Raumplaner auf dieser Website sind urheberrechtlich geschützt. Eine Verwendung außerhalb der Grenzen des Urheberrechts bedarf unserer vorherigen Zustimmung. Illustrative Grafiken sind als solche gekennzeichnet und zeigen keine von uns ausgeführten Projekte.
