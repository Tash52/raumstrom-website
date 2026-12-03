---
titel: Impressum
seite: impressum
stand: 2026-12-02
entwurf: true
---
<!-- ENTWURF – vor Veröffentlichung durch Rechtstexte-Service mit Abmahnschutz oder Anwalt prüfen lassen -->

<!-- Syntax der Firmendaten-Marker (von page-builder aus getFirma() befüllt): siehe docs/agent-reports/2-legal-compliance.md, Abschnitt "Schnittstelle". Quellen: § 5 DDG, gesetze-im-internet.de/ddg/__5.html, abgerufen 18.11.2026 und erneut 02.12.2026. -->

## Angaben gemäß § 5 Digitale-Dienste-Gesetz (DDG)

<!-- Rechtsform offen (Betreiber 02.12.2026): Die Gewerbeanmeldung folgt erst 2027. Dieser Entwurf geht wie firma.yaml (rechtsform) von einer GbR beider Gründer aus. Was je Variante anders ist:
- GbR (beide melden gemeinsam an): Abschnitt bleibt wie unten. firmierung = Name der Gesellschaft mit Zusatz „GbR“; alle Gesellschafter mit Vor- und Nachnamen, beide vertretungsberechtigt (§ 5 Abs. 1 Nr. 1 DDG, § 2 Abs. 1 Nr. 1 DL-InfoV, beide abgerufen 02.12.2026). Nicht eingetragen, daher entfällt der Registerblock. Nach einer späteren Eintragung ins Gesellschaftsregister: Zusatz „eGbR“, Registergericht und Nummer in firma.yaml (register) eintragen.
- Einzelunternehmen (ein Gründer meldet allein an): firmierung = Vor- und Nachname des Inhabers, RAUMSTROM nur als Zusatz (Geschäftsbezeichnung). Statt der Zeilen „Rechtsform“, „Gesellschafter“ und „Vertreten durch“ eine Zeile „Inhaber: …“ (Name aus firma.yaml); gesellschafter in firma.yaml nur mit dem Inhaber. Handwerksrolle: Eingetragen wird der Inhaber, wenn der Betriebsleiter die Voraussetzungen erfüllt (§ 7 Abs. 1 HwO). Meldet nicht Jernar Kassimov an, muss er als Betriebsleiter im Betrieb tätig sein.
- Arbeiten beide Gründer gemeinsam als Unternehmer, kann auch ohne schriftlichen Vertrag eine GbR entstehen (vom Prüfer zu klären).
- Dieselbe Umstellung betrifft Datenschutz (Verantwortlicher, Vertretungssatz), AGB (§ 1) und Widerruf (Name des Unternehmers). -->

[[PLATZHALTER: Rechtsform nach der Gewerbeanmeldung (2027) bestätigen: GbR (so dieser Entwurf) oder Einzelunternehmen; bei Einzelunternehmen diesen Abschnitt nach dem Kommentar im Quelltext umstellen]]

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

<!-- Quellen (gesetze-im-internet.de, abgerufen 02.12.2026): HwO Anlage A Nr. 25 Elektrotechniker (zulassungspflichtig); § 7 Abs. 1 HwO (der Inhaber wird eingetragen, wenn der Betriebsleiter die Voraussetzungen erfüllt); § 7 Abs. 2 HwO (Absolventen staatlicher oder staatlich anerkannter Fachschulen für Technik werden mit dem zulassungspflichtigen Handwerk eingetragen, dem der Schulschwerpunkt entspricht; die Entscheidung trifft die Handwerkskammer); § 5 Abs. 1 Nr. 3 bis 5 DDG; § 2 Abs. 1 Nr. 4 und 6 DL-InfoV. Grundlage laut Betreiber (02.12.2026): Jernar Kassimov, staatlich geprüfter Techniker der Elektrotechnik. Die Eintragung muss beim Launch bestehen, weil Elektro als eigenes Gewerk ausgewiesen ist. Kammer-Anschrift laut Betreiber; die Kammerseite war in dieser Umgebung nicht abrufbar. -->

Zuständige Kammer: {{firma.handwerk.kammer}}, {{firma.handwerk.kammer_anschrift}}

<!-- wenn firma.handwerk.eintragung -->

Eintragung: {{firma.handwerk.eintragung}}

<!-- /wenn -->

<!-- wenn firma.handwerk.berufsbezeichnung -->

<!-- § 5 Abs. 1 Nr. 5 DDG / § 2 Abs. 1 Nr. 6 DL-InfoV: nur bei einem reglementierten Beruf erforderlich (zulassungspflichtiges Handwerk). Nur eine tatsächlich erworbene, gesetzlich verliehene Bezeichnung eintragen, im Wortlaut des Abschlusszeugnisses, mit dem Namen der Person, die sie trägt. -->

Gesetzliche Berufsbezeichnung: {{firma.handwerk.berufsbezeichnung}}, verliehen in {{firma.handwerk.staat_verleihung}}

<!-- /wenn -->

Berufsrechtliche Regelungen: Gesetz zur Ordnung des Handwerks (Handwerksordnung), abrufbar unter {{firma.handwerk.berufsrecht_url}}

## Ausführung von Leistungen

<!-- Pflegehinweis: Gewerke von Hand mit src/content/settings/gewerke.yaml abgleichen (renderMitFirma kennt nur firma./features.-Pfade). Stand 02.12.2026: eigen = Koordination, Demontage und Entkernung, Trockenbau, Bodenbelag (Vinyl, Laminat, Teppich), Elektroinstallation, Wallbox-Installation, Zählerschrank und Unterverteilung, Prüfservice DGUV V3; partner = Sanitär und Heizung, Parkett, Fliesen und Bad, Putz und Stuck, Malerarbeiten. HwO Anlage A (abgerufen 02.12.2026): Nr. 9 Stuckateure, Nr. 10 Maler und Lackierer, Nr. 24 Installateur und Heizungsbauer, Nr. 25 Elektrotechniker, Nr. 42 Fliesen-, Platten- und Mosaikleger, Nr. 46 Parkettleger. Vertragsmodell (Direktvertrag, Provision vom Partnerbetrieb): Betreiber 02.12.2026, Einzelheiten AGB § 4. -->

Wir planen und koordinieren Ihre Renovierung. Elektroinstallation, Wallbox-Installation, Zählerschrank und Unterverteilung führen wir selbst aus; dafür sind wir mit dem Elektrotechniker-Handwerk in die Handwerksrolle eingetragen (siehe „Angaben zum Handwerk“). Ebenso führen wir Demontage und Entkernung, Trockenbau, Bodenbeläge (Vinyl, Laminat, Teppich) und den Prüfservice DGUV V3 selbst aus.

<!-- § 13 Abs. 2 Satz 4 NAV (gesetze-im-internet.de/nav/__13.html, abgerufen 02.12.2026): Arbeiten an der Anlage hinter der Hausanschlusssicherung nur durch den Netzbetreiber oder ein in ein Installateurverzeichnis eines Netzbetreibers eingetragenes Installationsunternehmen. Der Satz erscheint erst, wenn firma.yaml handwerk.installateurverzeichnis_bestaetigt auf true steht (Launch-Pflichtpunkt). -->
<!-- wenn firma.handwerk.installateurverzeichnis_bestaetigt -->

Für Arbeiten an elektrischen Anlagen hinter der Hausanschlusssicherung sind wir in das Installateurverzeichnis eines Netzbetreibers eingetragen (§ 13 Abs. 2 Niederspannungsanschlussverordnung).

<!-- /wenn -->

Sanitär und Heizung, Parkett, Fliesen, Putz und Stuck sowie Malerarbeiten führen unsere Meister-Partnerbetriebe aus, die für das jeweilige Handwerk in der Handwerksrolle eingetragen sind. Über diese Leistungen schließen Sie den Vertrag direkt mit dem jeweiligen Partnerbetrieb. Wir koordinieren die Gewerke und erhalten dafür vom Partnerbetrieb eine Provision. Bei jeder Leistung ist angegeben, welche Gewerke ein Partnerbetrieb übernimmt.

<!-- wenn firma.versicherung -->

## Betriebshaftpflichtversicherung

<!-- § 2 Abs. 1 Nr. 11 DL-InfoV (abgerufen 02.12.2026): Pflichtangabe nur, falls eine Berufshaftpflichtversicherung besteht; die Angabe einer Betriebshaftpflicht ist freiwillig. Betreiber 02.12.2026: keine Angabe im Impressum, firma.yaml versicherung leer, der Abschnitt entfällt. -->

{{firma.versicherung.art}}\
Versicherer: {{firma.versicherung.versicherer}}, {{firma.versicherung.anschrift}}\
Räumlicher Geltungsbereich: {{firma.versicherung.geltungsraum}}

<!-- /wenn -->

## Verantwortlich für redaktionelle Inhalte

<!-- § 18 Abs. 2 Medienstaatsvertrag: Primärquelle nicht auf gesetze-im-internet.de (Staatsvertrag der Länder), am 18.11.2026 nicht geprüft. Betrifft journalistisch-redaktionelle Angebote (Ratgeber). -->

Verantwortlich nach § 18 Abs. 2 Medienstaatsvertrag:\
{{firma.redaktion.name}}\
{{firma.redaktion.anschrift}}

## Verbraucherstreitbeilegung

<!-- § 36 VSBG (geprüft 18.11.2026, gesetze-im-internet.de/vsbg/__36.html): Hinweis auf Website und in AGB. Abs. 3: Unternehmer mit höchstens zehn Beschäftigten am 31.12. des Vorjahres sind von der Informationspflicht zur Teilnahmebereitschaft ausgenommen (Betreiber 02.12.2026: nur die zwei Gründer); der Hinweis wird trotzdem freiwillig gegeben. Unabhängig davon gilt § 37 VSBG nach Entstehen einer Streitigkeit (Hinweis in Textform). -->

Wir sind nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.

## Urheberrecht

Texte, Grafiken, Fotos und der Raumplaner auf dieser Website sind urheberrechtlich geschützt. Eine Verwendung außerhalb der Grenzen des Urheberrechts bedarf unserer vorherigen Zustimmung. Illustrative Grafiken sind als solche gekennzeichnet und zeigen keine von uns ausgeführten Projekte.
