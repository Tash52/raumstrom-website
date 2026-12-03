# Phase 10 · legal-compliance (Betreiber-Antworten in Rechtstexten)

Grundlage: `docs/BETREIBER-ANTWORTEN.md` (02.12.2026), `10-architect.md`, `10-content-writer.md`. Bereich: `src/content/legal/*`. Keine Rechtsberatung. Alle Rechtstexte bleiben Entwurf (`entwurf: true`, Kopfvermerk unverändert). Ein Prüfer (Anwalt oder Rechtstexte-Service) ist noch nicht bestimmt. Nicht über Keystatic gespeichert.

## Primärquellen (gesetze-im-internet.de, abgerufen 02.12.2026)
- HwO § 1 Abs. 2 (wesentliche Tätigkeiten), § 6 (Handwerksrolle), § 7 Abs. 1 (Inhaber wird eingetragen, wenn der Betriebsleiter die Voraussetzungen erfüllt), § 7 Abs. 2 (Absolventen staatlicher oder staatlich anerkannter Fachschulen für Technik werden mit dem Handwerk ihres Schulschwerpunkts eingetragen; die Entscheidung trifft die HWK), Anlage A Nr. 25 Elektrotechniker.
- NAV § 13 Abs. 2 Satz 4 und 5 (Installateurverzeichnis; Instandhaltung ausgenommen außer zwischen Hausanschlusssicherung und Messeinrichtung), § 19 Abs. 2 (Mitteilung von Ladeeinrichtungen, Zustimmung über 12 kVA; die Grenze steht bewusst nicht im Text).
- DDG § 5 Abs. 1 (Nr. 4 jetzt „Handelsregister oder ähnliche Register“), DL-InfoV § 2 Abs. 1, BGB § 650g Abs. 4, UWG § 5a, BFSG § 2 Nr. 17 und § 3 Abs. 3 (unverändert), BDSG § 38.
- BayLDA-Anschrift: lda.bayern.de und bfdi.bund.de sind in dieser Umgebung nicht erreichbar (nicht freigegebene Hosts). Belegt habe ich die Anschrift per Websuche: Dokumente des BayLDA, darunter die Pressemitteilung pm2026_01 vom März 2026, und das Adressverzeichnis beim BfDI nennen Promenade 18, 91522 Ansbach. Vor der Veröffentlichung auf lda.bayern.de gegenprüfen.
- Nicht geprüft: § 18 Abs. 2 MStV (Staatsvertrag, nicht auf gesetze-im-internet.de) und Art. 6 DSGVO (EUR-Lex nicht freigegeben). Die Einordnungen dazu sind als Kommentar markiert.

## Geändert
- `impressum.md`
  - Rechtsform: Kommentar mit den Unterschieden GbR / Einzelunternehmen (Name bzw. Inhaber, Zeilen Rechtsform, Gesellschafter, Vertretung; Betriebsleiter nach § 7 Abs. 1 HwO; GbR kann auch ohne Vertrag entstehen; Folgen für Datenschutz, AGB und Widerruf). Dazu ein sichtbarer Platzhalter „Rechtsform … bestätigen“. Der Grund: `firma.yaml` führt `rechtsform: GbR` als Klartext, ohne Platzhalter würde der Launch-Check die offene Entscheidung nicht melden.
  - Handwerk: Quellenkommentar ergänzt.
  - „Ausführung von Leistungen“: Elektro (Installation, Wallbox, Zählerschrank) ist jetzt eigen und mit der Eintragung in die Handwerksrolle begründet. Die übrigen eigenen Gewerke sind genannt. Partner-Gewerke laut `gewerke.yaml`, mit Direktvertrag und Provision.
  - Satz zum Installateurverzeichnis (§ 13 Abs. 2 NAV) in `<!-- wenn firma.handwerk.installateurverzeichnis_bestaetigt -->`; er erscheint erst, wenn das Feld true ist.
  - Versicherung in `<!-- wenn firma.versicherung -->`. Die 4 Launch-Befunde „Leerer Wert“ sind damit weg.
  - VSBG-Kommentar: Betreiber hat 2 Beschäftigte bestätigt.
- `agb.md`
  - Vertragsmodell-Platzhalter aufgelöst (Direktvertrag). § 1 gilt nur für eigene Leistungen und die Koordination; ausdrücklich nicht für Partnerverträge.
  - § 4 neu „Eigene Leistungen und Meister-Partnerbetriebe“:
    - (1) eigene Gewerke und Vorarbeiten (Rückbau Sanitärobjekte, Untergrund für Parkett), NAV-Satz als Bedingung im Fließtext;
    - (2) Mitteilungen und Anträge beim Netzbetreiber (§ 19 Abs. 2 NAV, ohne kVA-Angabe);
    - (3) Direktvertrag mit dem Partner, RAUMSTROM ist nicht Vertragspartner und schließt nicht in fremdem Namen ab;
    - (4) Partnername spätestens mit seinem Angebot;
    - (5) Koordination ohne Berechnung an den Kunden (sofern nicht anders vereinbart), Provision vom Partner offengelegt;
    - (6) Verantwortung für Partnerleistungen liegt beim Partner, eigene und Koordinationspflichten bleiben.
  - Bindefrist 14 Tage, Zahlungsziel 14 Tage (Schlussrechnung nach Abnahme, § 650g Abs. 4 BGB).
  - § 7 ohne Partnerbetriebe. § 8 nennt zusätzlich die ausstehende Zustimmung des Netzbetreibers und Verzögerungen bei direkt beauftragten Partnern.
  - § 11 Abs. 4 ohne Partnerbetriebe. § 13 Abs. 3 ohne „führt ein Meister-Partnerbetrieb aus“ (Elektro ist eigen). § 14: Für Partnerverträge belehrt der Partner.
  - § 19 UStG: beide Varianten bleiben (Platzhalter).
- `datenschutz.md`
  - Logfiles 7 Tage; der Hoster-Platzhalter nennt die 7-Tage-Pflicht mit, der Platzhalter „führt der Hoster Protokolle?“ ist aufgelöst.
  - Löschfrist „spätestens drei Monate nach dem letzten Kontakt in dieser Sache“. Den Fristbeginn habe ich vorgeschlagen; der Betreiber bestätigt ihn (siehe Kommentar).
  - Neuer Abschnitt „Weitergabe an Meister-Partnerbetriebe“: schon zur Kalkulation; Partner als eigene Verantwortliche; lit. b, hilfsweise lit. f; Widerspruch per Nachricht, dann nur Angebot für eigene Leistungen. Prüfhinweise im Kommentar: Art. 26, Art. 14, Vereinbarung mit Partnern, Datenminimierung.
  - „Empfänger“ und „Kurz“ ergänzt.
  - „Raumplaner“ mit dem Code abgeglichen: Felder; Grundrissbild wird nicht übertragen; Bilder neu kodiert ohne Metadaten; Server-PDF; Bestätigung enthält das PDF ohne Nachricht. Missbrauchsschutz und Bestätigungslimit gelten für beide Formulare.
  - „Speicherung im Browser“ mit den drei tatsächlichen Einträgen.
  - BayLDA-Anschrift eingetragen. Der Grundriss-KI-Abschnitt bleibt unverändert hinter `features.floorplan_ai`.
  - Hinweis zur Rechtsform-Variante im Abschnitt Verantwortlicher.
- `barrierefreiheit.md`
  - Prüfergebnis aus `9-a11y-perf.md` und `9-qa-dod.md` eingetragen (02.12.2026, axe 0 Verstöße, Lighthouse, Tastatur, ohne WebGL). Ehrlich genannt: weder Screenreader noch Touch geprüft.
  - Raumplaner als „teilweise barrierefrei“ mit den konkreten Grenzen; Alternative: Kontaktformular mit Beschreibung, Maßen und Fotos.
  - Antwortfrist zwei Wochen. Die freiwillige Erklärung bleibt.
- `cookie-einstellungen.md`
  - Platzhalter „Schlüsselname“ geklärt: `raumstrom-raumplaner-entwurf` (localStorage, `src/lib/export/entwurf.ts`).
  - Zwei bisher nicht genannte Einträge ergänzt: `raumstrom:bewegung-pausiert` (localStorage, nur nach Klick auf „Animation anhalten“, `src/lib/motion/pause.ts`) und `raumstrom:3d-schwach` (sessionStorage, automatisch bei zu niedriger Bildrate, `src/lib/motion/umgebung.ts`).
  - Gegenprobe im Build: Nur diese drei Einträge und der ungenutzte Cookie-Code von ALTCHA (`setCookie` nicht gesetzt) kommen in `dist/client/_astro` vor.
- `PLATZHALTER.md` neu erzeugt. Die Rubrik Rechtliches sinkt von 31 auf 16 Punkte; in `legal/` bleiben 4 Platzhalter: Rechtsform, Hoster, SMTP-Anbieter und § 19 UStG.

## Formular-Hinweis

Kurzer Text, sichtbar ohne Klick, **als eigener Absatz direkt vor dem Pflicht-Häkchen**, nicht im Label des Häkchens. Gründe: Er soll vor dem Absenden gelesen werden und darf nicht wie eine Einwilligung wirken. Empfehlung: Das Häkchen per `aria-describedby` zusätzlich auf den Absatz verweisen lassen. Die Gewerke sind bewusst nicht aufgezählt, damit der Text bei Änderungen in `gewerke.yaml` nicht veraltet.

**Kontaktformular** (page-builder, `src/components/forms/KontaktFormular.astro`):

> Betrifft Ihre Anfrage Gewerke, die unsere Meister-Partnerbetriebe ausführen, geben wir Ihre Angaben und Fotos schon zur Angebotskalkulation an den jeweiligen Partnerbetrieb weiter. Mehr dazu in der [Datenschutzerklärung](/datenschutz/#weitergabe-an-meister-partnerbetriebe).

**Raumplaner-Versand** (planner-export, `src/islands/planner/absenden/Absenden.tsx`, im Formularschritt vor „Weiter zur Zusammenfassung“; gern zusätzlich im Zusammenfassungsschritt vor „Absenden“):

> Betrifft Ihre Planung Gewerke, die unsere Meister-Partnerbetriebe ausführen, geben wir Ihre Angaben, den Raumplan und Ihre Fotos schon zur Angebotskalkulation an den jeweiligen Partnerbetrieb weiter. Mehr dazu in der [Datenschutzerklärung (öffnet in neuem Tab)](/datenschutz/#weitergabe-an-meister-partnerbetriebe).

Der Anker `#weitergabe-an-meister-partnerbetriebe` existiert im Staging-Build.

**Passt das Pflicht-Häkchen (Kenntnisnahme, keine Einwilligung)?** Ja, mit einer Änderung am Label:
- Kontakt (`KontaktFormular.astro:88`): Der Zusatz „RAUMSTROM verwendet meine Angaben und Fotos nur zur Bearbeitung dieser Anfrage.“ widerspricht der Weitergabe an Partner, denn „RAUMSTROM … nur“ lässt sich als „keine Weitergabe“ lesen. Er sollte entfallen. Empfohlenes Label: „Ich habe die Datenschutzerklärung zur Kenntnis genommen.“
- Planer (`Absenden.tsx:359`): Der Zusatz „RAUMSTROM verarbeitet … zur Bearbeitung dieser Anfrage (Art. 6 Abs. 1 lit. b DSGVO)“ ist für die Partner-Weitergabe unvollständig (hilfsweise lit. f). Er sollte entfallen. Empfohlenes Label: „Ich habe die Datenschutzerklärung (öffnet in neuem Tab) zur Kenntnis genommen.“
- Die Mailzeile „Datenschutzhinweise zur Kenntnis genommen: ja“ (`kontakt-mails.ts:51`, `planer-mails.ts:70`) passt so. Der Code-Kommentar in `planer-schnittstelle.ts:28` („Art. 6 (1) b GDPR“) könnte „b/f“ lauten (backend-api, nicht nötig).

## Empfehlung `firma.yaml` (architect; von mir nicht geändert)
- `handwerk.eintragung`: „Handwerksrolle der Handwerkskammer für Unterfranken, Elektrotechniker-Handwerk (zulassungspflichtig, Anlage A Nr. 25 HwO), Betriebsnummer [[PLATZHALTER: Betriebsnummer laut Eintragungsbestätigung der HWK]]“.
  - Gründe: § 5 Abs. 1 Nr. 4 DDG nennt jetzt „ähnliche Register“; die Handwerksrolle kann darunter fallen, deshalb vorsorglich mit Nummer.
  - Wichtiger: Zurzeit behauptet die Website die Eintragung (Impressum, AGB, Über uns), ohne dass ein Launch-Punkt sie prüft. Die Gewerbeanmeldung folgt erst 2027. Der Platzhalter macht daraus einen Pflichtpunkt.
- `handwerk.berufsbezeichnung`: „Staatlich geprüfter Techniker, Fachrichtung Elektrotechnik (Jernar Kassimov)“.
  - Den Wortlaut aus dem Abschlusszeugnis übernehmen; je nach Land heißt der Titel etwas anders.
  - Der Name in Klammern macht klar, dass die Bezeichnung einer Person gehört und nicht der Gesellschaft oder beiden Gründern.
  - `staat_verleihung: Deutschland` passt. Kein „Meister“.
- `firmierung`-Platzhalter neutral fassen: „Name des Unternehmens: bei GbR Name der Gesellschaft mit Zusatz GbR, bei Einzelunternehmen Vor- und Nachname des Inhabers (ggf. mit Zusatz RAUMSTROM)“.
- Optional: Textfeld für den Namen des Netzbetreibers zum Installateurverzeichnis (der Impressum-Satz sagt jetzt „eines Netzbetreibers“).
- Optional, mit Prüfer abzustimmen: `redaktion` leer zulassen und den Impressum-Abschnitt an `features.ratgeber_anzeigen` binden. § 18 Abs. 2 MStV betrifft vor allem journalistisch-redaktionelle Angebote; bei ausgeblendeten Ratgebern ist die Angabe wohl entbehrlich (Primärtext ungeprüft). Zurzeit blockiert der Platzhalter in `firma.yaml` den Launch.

## Geprüft
- `npm run scan:wording`: keine Treffer.
- `npm run check`: 0 Fehler, 0 Warnungen.
- `npm test`: 744 von 747 grün. Rot sind nur die 3 bekannten backend-api-Tests zum Mail-Empfänger (`backend-api.test.ts` ×2, `planer-api.test.ts` ×1, siehe `10-architect.md`). `rechtstext`, `launch-check` und `wording`: 109/109. Hook-Test 7/7.
- `npm run platzhalter`: 29 offen, 5 ausgeblendet.
- `npm run build:staging`: grün.
- Im Build gelesen (`dist/client/{impressum,agb,datenschutz,barrierefreiheit,cookie-einstellungen}/index.html`, als Text):
  - keine Marker und keine Kommentare übrig;
  - Versicherung ausgeblendet; NAV-Sätze bei `false` ausgeblendet (der Inline-Block im AGB-Fließtext wird korrekt entfernt);
  - Gesellschafter, E-Mail-Link, Kammer, BayLDA-Link und Fristen stimmen.

## Hinweise an andere
- **content-writer (sachlich falsch seit „Elektro eigen“):** „Meisterpflichtige Gewerke übernehmen unsere festen Meister-Partnerbetriebe.“ steht in `pages/start.md:34`, `pages/leistungen.md:9`, `leistungen/komplettrenovierung.md:41` und im ausgeblendeten Ratgeber `renovierungsreihenfolge-wohnungskauf.md:41`. Das Elektrotechniker-Handwerk ist meisterpflichtig (Anlage A Nr. 25) und wird von RAUMSTROM selbst ausgeführt. Vorschlag: „Elektro führen wir selbst aus; die übrigen meisterpflichtigen Gewerke übernehmen unsere festen Meister-Partnerbetriebe.“ (§ 5 UWG, Gesamteindruck).
- **page-builder / planner-export:** Formular-Hinweis und Label-Kürzung (siehe oben) einbauen.
- **motion-3d:** `raumstrom:3d-schwach` wird ohne Klick gesetzt. Als „unbedingt erforderlich“ (§ 25 Abs. 2 Nr. 2 TDDDG) halte ich das für vertretbar und habe es offengelegt; der Prüfer sollte es bestätigen. Falls er widerspricht: den Merker nur im Arbeitsspeicher halten oder weglassen.
- **architect:** siehe Empfehlung `firma.yaml`. Gewerke-Listen in AGB § 4, Impressum und Datenschutz bleiben Handarbeit; der Vorschlag `{{gewerke.partner}}` aus Phase 9 gilt weiter.

## Betreiber-Fragen
1. Rechtsform nach der Gewerbeanmeldung. Bei Einzelunternehmen: Wer ist Inhaber, und ist Jernar Kassimov Betriebsleiter?
2. Löschpraxis: drei Monate ab letztem Kontakt?
3. Welche Angaben gehen an Partner, und ab wann Kontaktdaten? Wird mit jedem Partner eine Vereinbarung zu Zweckbindung und Löschung geschlossen?
4. Soll die Höhe der Provision auf Nachfrage genannt werden? Die Pflicht dazu klärt der Prüfer.
5. Wortlaut der Berufsbezeichnung laut Zeugnis; Betriebsnummer der HWK nach der Eintragung.

## Risiken
- Vertrags- und Provisionsmodell, Einordnung der Partner als eigene Verantwortliche und die Rechtsgrundlage lit. b für einen Drittvertrag sind Entwurfseinschätzungen; der Prüfer ist noch offen.
- Vorarbeiten (Rückbau Sanitärobjekte, Untergrund unter Parkett) können wesentliche Tätigkeiten der Partner-Handwerke sein (§ 1 Abs. 2 HwO). Der Betreiber verzichtet auf die HWK-Prüfung.
- Die Barrierefreiheitsprüfung stammt vom 02.12.2026; die in Phase 10 geänderten Seiten sind nicht nachgemessen. Vor dem Launch erneut prüfen und das Datum anpassen.

## Gegenlesen P10-Q-01 (2026-12-03)

Geprüft wurde `src/content/pages/kontakt.md:17` (Abschnitt `daten`, Commit d635333). Verglichen mit `src/components/forms/weitergabe-hinweis.ts:9-11`, `src/components/forms/KontaktFormular.astro:88-93` und `src/content/legal/datenschutz.md:167-179`.

**Ergebnis: passt.** Keine Änderung nötig.

- **Widerspruchsfrei:** Auslöser (Gewerke der Meister-Partnerbetriebe), Daten („Ihre Angaben und Fotos“), Zeitpunkt („schon … Angebotskalkulation“) und Empfänger („der jeweilige Partnerbetrieb“) stimmen mit `WEITERGABE_HINWEIS` überein; „für die“ statt „zur“ ist nur Stil. Die Datenschutzerklärung ist enger („die dafür nötigen Angaben“, Beispiele einschließlich Kontaktdaten). Der Kurzhinweis verspricht also nicht weniger, als tatsächlich weitergegeben wird. Das Häkchen-Label („Ich habe die Datenschutzerklärung zur Kenntnis genommen.“) enthält weder eine Zweckaussage noch eine Einwilligung; nichts kollidiert.
- **Kein „nur“-Missverständnis:** „nur“ ist gestrichen. Satz 1 nennt den Zweck ohne Ausschließlichkeit, Satz 2 die Weitergabe. „Betrifft sie“ bezieht sich durch das Verb im Singular eindeutig auf „Ihre Anfrage“. Eine Suche in `src/` nach weiteren Ausschließlichkeitsaussagen zur Datenverwendung („nur zur/für/um … Anfrage“, „ausschließlich“, „nicht an Dritte“, „keine Weitergabe“) fand nur den gewollten Widerspruchsweg in `datenschutz.md:175`.
- **Eigene Verantwortliche:** Der Satz sagt nur, wer was wofür erhält. Er stellt die Partner weder als Auftragsverarbeiter noch als gemeinsam Verantwortliche dar; die Einordnung steht im verlinkten Abschnitt (`datenschutz.md:173`, `:179`). Für die Kurzinformation reicht das (gestufte Information, Einschätzung). Einen Zusatz wie „für sein eigenes Angebot“ schlage ich bewusst nicht vor, damit Seitentext und Formular-Hinweis gleich lauten.
- **Anker existiert:** `markdownZuHtml` (`src/components/sections/markdown.ts:9`) übernimmt das Fragment. Mit Node gegen den aktuellen Text geprüft: `<a href="/datenschutz/#weitergabe-an-meister-partnerbetriebe">Datenschutzerklärung</a>`. Das Ziel `<h2 id="weitergabe-an-meister-partnerbetriebe">` steht in `dist/client/datenschutz/index.html` (Build 01:12 UTC, nach der letzten Änderung an `datenschutz.md` um 00:21 UTC; die Überschrift ist seitdem unverändert). Die Kontaktseite mit dem neuen Text habe ich nicht selbst gebaut (kein Build im Hauptcheckout); content-writer meldet sie als im Build gesichtet.
- **Nebenbefund:** Direkt darunter steht weiter „Zur Datenschutzerklärung“ (`src/pages/kontakt/index.astro:48`). Das ist doppelt, aber rechtlich unschädlich; page-builder kann den Link streichen.
- `npm run scan:wording`: keine Treffer.

### Betreiber-Sätze aus `10-content-writer.md` (nur rechtliche Unbedenklichkeit)

Ich verstehe darunter die zwei Aussagen, die content-writer dem Betreiber zum Gegenlesen gibt (`10-content-writer.md:46`). Sichtbar sind sie in `src/content/regionen/kitzingen.md:10`: Rückgabe von Larson und Harvey Barracks 2007 und Marshall Heights als frühere Fläche der US-Streitkräfte.
- **Ergebnis: rechtlich unbedenklich.** Es sind historische Angaben zu öffentlichen Liegenschaften. Sie nennen keine Personen, sagen nichts über Dritte oder Mitbewerber und enthalten keine Werbeaussage über RAUMSTROM (§ 5 UWG nicht berührt). Offen bleibt nur die sachliche Richtigkeit (2006 oder 2007), und die prüft der Betreiber.
- **Falls die umformulierten Einzugsgebiets-Sätze aus P10-Q-04 gemeint sind** (`gochsheim.md`, `schweinfurt.md`, `werneck.md`, `gerolzhofen.md`): ebenfalls unbedenklich. „Wir arbeiten in …“ deckt sich mit `firma.yaml` (alle Orte `bestaetigt: true`, 02.12.2026). Weder ein Sitz noch eine Anfahrtszeit wird unterstellt. Gochsheim („sollte … aufeinander abstimmen“) ist ein allgemeiner Rat ohne Leistungsversprechen.
