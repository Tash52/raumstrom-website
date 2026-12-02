# Betreiber-Antworten (02.12.2026)

Antworten des Betreibers auf die offenen Fragen aus `docs/UEBERGABE.md`, gesammelt per Fragebogen. Diese Datei ist die verbindliche Grundlage für die Einarbeitung. Kürzel für die Zuständigkeit:
- A = architect,
- L = legal-compliance,
- C = content-writer,
- P = page-builder,
- G = planner-geometry,
- E = planner-export,
- S = seo-specialist,
- D = docs-writer.

Offen bedeutet: Der Platzhalter bleibt stehen.

## Firma und Kontakt (`firma.yaml`, A)
- **Domain:** raumstrom.de ist zurzeit nicht registriert (DENIC-RDAP 404, keine DNS-Einträge, geprüft am 02.12.2026). Der Betreiber registriert sie selbst. `domain` bleibt `raumstrom.de`. Punkt für die Launch-Checkliste (D).
- **Rechtsform: offen.** Zitat Betreiber: „erstmal wird nur ein einfacher Gewerbeschein geholt und sobald wir stetiges Wachstum bemerken, gehen wir von einer GbR aus.“ Ebenfalls offen ist, wer das Gewerbe anmeldet (Einzelunternehmen eines Gründers oder beide gemeinsam, was rechtlich schon eine GbR wäre). Die Annahme „GbR“ bleibt als zu bestätigender Punkt; L weist im Impressum-Entwurf auf beide Varianten hin.
- **Kein Registereintrag:** `register.art`, `gericht`, `nummer` leer.
- **Gesellschafter bzw. Inhaber:** Christian Maul und Jernar Kassimov, beide vertretungsberechtigt.
- **Firmierung: offen.**
- **Steuer: offen.** Ob Kleinunternehmerregelung oder Regelbesteuerung ist offen; USt-IdNr. und W-IdNr. ebenfalls. Beide AGB-Varianten bleiben.
- **Anschrift und Telefon:** trägt der Betreiber selbst per Keystatic ein (Platzhalter bleiben).
- **E-Mail:** `info@raumstrom.de` für alles, also für `kontakt.email` und `kontakt.anfragen_empfaenger`.
- **`security.txt`:** Kontakt `mailto:info@raumstrom.de` (A).
- **Erreichbarkeit (telefonisch):** Montag bis Freitag, 7:00–18:00 Uhr.
- **Beschäftigte:** nur die zwei Gründer, also ein Kleinstunternehmen (für BFSG und VSBG relevant, L).
- **Handwerkskammer:** Eintragung in die Handwerksrolle (Anlage A) als **Elektrotechniker**.
  - Grundlage: Mitgründer **Jernar Kassimov**, staatlich geprüfter Techniker (Elektrotechnik), durfte sich damit eintragen lassen. Er ist **kein Meister**, die Wording-Regel bleibt unverändert.
  - Kammer: Handwerkskammer für Unterfranken, Rennweg 3, 97070 Würzburg (A trägt ein, L prüft gegen die Kammerseite, soweit erreichbar).
  - Berufsbezeichnung bzw. Gewerk und Formulierung der Eintragung: L.
- **Versicherung:** Die Angabe im Impressum entfällt. Der Abschnitt wird ausgeblendet; `versicherung` wird optional bzw. leer zulässig (A, L).
- **Verantwortlich nach § 18 Abs. 2 MStV: offen.**
- **Gründungsjahr:** 2027 (Gewerbeanmeldung 2027). Steht im Text „Über uns“ (C).

## Vertrag und Gewerke
- **Vertragsmodell: Direktvertrag.** Bei Partner-Gewerken schließt der Kunde den Vertrag direkt mit dem Meister-Partnerbetrieb; RAUMSTROM koordiniert. RAUMSTROM schließt nur über eigene Leistungen Verträge (L: AGB, Impressum, Datenschutz; C: alle Texte wie „ein Vertrag“ oder „ein Angebot aus einer Hand“ anpassen).
- **Vergütung der Koordination:** Provision vom Partnerbetrieb. Sie muss gegenüber Kunden transparent sein (L: AGB/Hinweis, C: Texte ohne Widerspruch).
- **Elektro wird eigenes Gewerk** (`gewerke.yaml`, A): `elektroinstallation`, `wallbox-installation` und `zaehlerschrank` werden alle „eigen“.
  - Grundlage: § 13 Abs. 2 Satz 4 NAV, am 02.12.2026 auf gesetze-im-internet.de gelesen. Danach darf jede Errichtung, Erweiterung und Änderung der Anlage hinter der Hausanschlusssicherung nur ein Unternehmen ausführen, das im Installateurverzeichnis eines Netzbetreibers eingetragen ist.
  - Der Eintrag wird beantragt. Der Betreiber hat entschieden, schon jetzt auf „eigen“ umzustellen, weil die Website erst nach dem Eintrag live geht.
  - Deshalb bekommt der Launch-Check einen **Pflichtpunkt „Eintrag ins Installateurverzeichnis eines Netzbetreibers bestätigt“** (A), die Launch-Checkliste den passenden Schritt (D).
- **Bodenbelag** (Vinyl, Laminat, Teppich) bleibt eigen.
- **Vorarbeiten bei Partner-Gewerken:** Den Rückbau alter Sanitärobjekte und die Untergrundvorbereitung unter Parkett macht RAUMSTROM selbst (C, L).
- **Partnerbetriebe:** Sie stehen noch nicht fest und werden auf der Website nicht namentlich genannt, erst im Angebot.
- **HWK-Prüfung der Gewerke-Formulierungen:** Der Betreiber verzichtet und trägt das Risiko. Der Launch-Check soll dafür nicht mehr blockieren. `hinweis_hwk_geprueft` darf nicht fälschlich auf „geprüft“ gesetzt werden; stattdessen ein eigenes, ehrliches Kennzeichen für den Verzicht (A entscheidet die Form, Schema + Keystatic + CLAUDE.md im Gleichlauf).

## Fristen und Zusagen
- Angebot nach dem Vor-Ort-Termin: „in der Regel innerhalb von fünf Werktagen“ (C, Startseite „So läuft's ab“).
- Bindefrist für Angebote (AGB, eigene Leistungen): 14 Tage (L).
- Zahlungsziel: 14 Tage (L).
- Antwortzeit auf Anfragen: „in der Regel innerhalb von zwei Werktagen“ (C, Kontaktseite).
- Unternehmen, Rahmenvereinbarungen und Prüfservice: Konditionen und Reaktionszeiten nur „auf Anfrage“, ohne Zahlen (C).

## Datenschutz und Dienstleister (L)
- Hoster: noch nicht gewählt (offen). Zugriffsprotokolle werden 7 Tage gespeichert.
- Mail- und SMTP-Anbieter: offen.
- Anfragen ohne Auftrag werden nach **3 Monaten** gelöscht.
- **Weitergabe an Partnerbetriebe schon zur Kalkulation.** Darauf wird vor dem Absenden im Kontakt- und im Planer-Formular hingewiesen:
  - L liefert den Hinweistext und die Einordnung (Partner als eigene Verantwortliche, vorvertragliche Maßnahme).
  - P baut ihn ins Kontaktformular ein, E ins Planer-Formular.
- BayLDA-Anschrift ergänzen (L).
- Rechtstexte-Prüfer (Anwalt oder Rechtstexte-Service): offen.
- Barrierefreiheitserklärung: Sie bleibt freiwillig bestehen. Antwortfrist zwei Wochen; das Prüfergebnis aus `docs/agent-reports/9-a11y-perf.md` wird eingetragen (L).

## Mail-DNS (D)
SPF, DKIM und DMARC: Der Betreiber bekommt eine Schritt-für-Schritt-Anleitung mit Einträgen zum Kopieren, je nach Anbieter mit Platzhaltern (`docs/DEPLOYMENT.md` oder eigener Abschnitt der Launch-Checkliste).

## Grundriss-KI (Modus B)
Später aktivieren. Die fehlende Oberfläche wird jetzt gebaut (G):
- Sie ist nur sichtbar bzw. aktiv, wenn `features.floorplan_ai: true`; das Flag bleibt `false`.
- Key und AVV mit Mistral liefert der Betreiber vor dem Einschalten.
- D ergänzt die Anleitung zum Einschalten.

## Regionen (A, C)
- Alle 9 bisherigen Orte werden bedient (`bestaetigt: true`).
- Neu: **Würzburg** (kreisfreie Stadt) und **Kitzingen** (Landkreis Kitzingen) mit eigener Regionalseite; das Umland wird im Text erwähnt.
- Einzugsgebiet in einem Satz: **Mainfranken**, sinngemäß „Wir arbeiten in ganz Mainfranken – von Bad Kissingen bis Würzburg.“
- Regionalseiten: sachlich und belegbar, **ohne erfundene Erfahrungswerte**. Anfahrtszeiten und Denkmal-Details entfallen; Platzhalter dafür ersetzen oder streichen, nichts raten.

## Inhalte (C, P)
- **Ratgeber zurückgestellt:** Sie bleiben ausgeblendet (`ratgeber_anzeigen: false`) und erscheinen ohne Autor (Redaktion RAUMSTROM, `autor` leer). Ihre Platzhalter dürfen den Launch nicht blockieren, solange sie ausgeblendet sind (A prüft den Launch-Check).
- **FAQ und Leistungen mit Fachangaben** (DIN 18015-3, DGUV-Fristen, Förderung, TAB, WEG-Recht) vorsichtig kürzen: keine Förderaussage, keine konkreten Norm-Maße oder Fristen ohne geprüfte Quelle, allgemeine Formulierungen.
- **Asbestverdacht:** Arbeiten an der Stelle stoppen, Probe durch einen Gutachter, Sanierung nur durch eine zugelassene Fachfirma (TRGS 519); RAUMSTROM koordiniert.
- **Prüfservice DGUV V3:** Es prüft Jernar Kassimov, staatlich geprüfter Techniker der Elektrotechnik, mit einem zusätzlichen Prüfschein vom TÜV. Die genaue Bezeichnung ist offen; der Platzhalter bleibt nur für den Namen des Scheins.
- **Team-Seite:** Sie entfällt zum Launch, es gibt keine Fotos (Foto-Platzhalter entfernen). Team-Inhalte, die nicht gezeigt werden, dürfen den Launch nicht blockieren (A, P).
- **„Über uns“:**
  - Gründung 2027,
  - Qualifikation Jernar Kassimov (staatlich geprüfter Techniker Elektrotechnik, Eintrag Handwerksrolle als Elektrotechniker),
  - Partner nicht namentlich,
  - ohne Arbeitgeber, ohne „Meister“ für RAUMSTROM.
- **Partner-Seite:** nur eine kurze Kontaktaufforderung, keine Anforderungen, keine Konditionen.
- **Referenzen:** Es gibt noch keine echten; die Seite bleibt ausgeblendet. Ihre Platzhalter dürfen nicht blockieren, solange sie ausgeblendet ist.
- **Logo:** Das aktuelle Wortlogo ist das offizielle Logo; der Punkt ist erledigt.

## Weiter offen beim Betreiber
- Domain registrieren.
- Gewerbeanmeldung: wer meldet an, Rechtsform, Firmierung.
- Steuerstatus, USt-IdNr. und W-IdNr.
- Anschrift und Telefon (trägt der Betreiber selbst ein).
- Verantwortlicher nach § 18 MStV.
- Hoster und Mail-Anbieter samt AVV, SPF/DKIM/DMARC.
- Installateurverzeichnis des Netzbetreibers (Pflicht vor dem Launch, weil Elektro „eigen“ ist).
- Bezeichnung des TÜV-Prüfscheins.
- Prüfer der Rechtstexte.
- Partnerbetriebe.
- Mistral-Key und AVV (vor dem Einschalten von Modus B).
- Aus Phase 8/9 weiterhin: `docker build` mit Lastlauf, ZAP-Baseline, Proxy-Konfiguration.
