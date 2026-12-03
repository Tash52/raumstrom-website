# Phase 10 – Zusammenfassung (Einarbeitung der Betreiber-Antworten)

Stand 03.12.2026, `main` (dieser Abschluss-Commit). Ergebnis: **bestanden** (Abnahme mit Auflagen, Nachprüfung und zweite Nachprüfung bestanden). Grundlage: `docs/BETREIBER-ANTWORTEN.md` (Fragebogen vom 02.12.2026). Abnahme und Nachprüfung: `10-qa-verifier.md`.

## Gebaut
- **architect:**
  - `firma.yaml`: Gesellschafter Christian Maul und Jernar Kassimov, beide vertretungsberechtigt. E-Mail `info@raumstrom.de`. Handwerksrolle Unterfranken (Anlage A Nr. 25, Elektrotechniker). Berufsbezeichnung. Erreichbarkeit Mo–Fr 7–18 Uhr. Einzugsgebiet Mainfranken mit 11 bestätigten Orten. Kein Registereintrag.
  - Neue Felder, jeweils in Schema, Keystatic und CLAUDE.md:
    - `handwerk.installateurverzeichnis_bestaetigt` (§ 13 Abs. 2 NAV),
    - `gewerke.hwk_pruefung_verzicht`,
    - `features.team_anzeigen`.
  - `versicherung` ist jetzt optional.
  - Launch-Check:
    - Platzhalter in ausgeblendeten Ratgebern, Referenzen und Teamseiten blockieren nicht mehr (`AUSBLENDBAR`).
    - Pflichtpunkt Installateurverzeichnis.
    - Neue Meldung „Leerer Wert“.
  - `wenn`-Blöcke akzeptieren auch ganze Abschnitte.
  - `security.txt` nennt jetzt einen Kontakt.
- **backend-api:**
  - Empfänger: Der Staging-Build erkennt sich selbst (`build-modus.ts`) und nimmt ein gesetztes `MAIL_TO_STAGING`. Die Produktion nimmt nur `anfragen_empfaenger`.
  - Gemeinsamer ALTCHA-Helfer `src/components/forms/altcha-nachweis.ts` (behebt den doppelten `verify()`-Aufruf in Kontakt, Planer und Grundriss-KI).
- **content-writer:**
  - Direktvertrag mit dem Meister-Partnerbetrieb, Provision offengelegt.
  - Elektro als eigenes Gewerk.
  - Fristen: Angebot 5 Werktage, Antwort 2 Werktage.
  - 11 Regionalseiten veröffentlicht, neu Würzburg und Kitzingen, sachlich ohne erfundene Erfahrungswerte.
  - Vorgehen bei Asbestverdacht.
  - Prüfservice durch Jernar Kassimov.
  - „Über uns“ mit Gründung 2027.
  - Partner-Seite nur als Kontaktaufforderung.
  - Ratgeber ohne Autor.
  - Förder-, DIN- und DGUV-Angaben entschärft.
- **legal-compliance:**
  - Impressum: NAV-Satz und Versicherung nur bei gesetzten Daten, Rechtsform in zwei Varianten.
  - AGB: neuer § 4 „Eigene Leistungen und Meister-Partnerbetriebe“, Bindefrist und Zahlungsziel je 14 Tage.
  - Datenschutz:
    - Abschnitt „Weitergabe an Meister-Partnerbetriebe“, Weitergabe schon zur Kalkulation,
    - Löschfrist 3 Monate,
    - Protokolle 7 Tage,
    - BayLDA.
  - Barrierefreiheit: Antwortfrist zwei Wochen, Prüfergebnis eingetragen.
  - Cookie-Seite: aktuelle Speicherschlüssel.
- **page-builder:**
  - Weitergabe-Hinweis vor dem Häkchen im Kontaktformular, neues Häkchen-Label.
  - Teamkarten nur bei `team_anzeigen`, `/referenzen/` in der Produktion nur bei Schalter.
  - Ratgeber zeigen „Redaktion RAUMSTROM“.
- **planner-export:** Weitergabe-Hinweis im Planer (zweimal, vor dem Häkchen und vor „Absenden“), gemeinsamer ALTCHA-Helfer.
- **planner-geometry:** Oberfläche der Grundriss-KI (Modus B), nur bei `features.floorplan_ai: true` und gesetztem Key, „Abbrechen“ wirkt sofort.
- **docs-writer:**
  - Launch-Checkliste neu gegliedert, mit Schritt-für-Schritt-Anhang zu Mail-DNS (SPF, DKIM, DMARC).
  - DEPLOYMENT (`MAIL_TO_STAGING`, Modus B ein- und ausschalten).
  - Anleitung mit drei neuen Screenshots.

## Abnahme und Fix-Runde
- **Abnahme** (`10-qa-verifier.md`): „bestanden mit Auflagen“.
  - 1 mittlerer Befund (P10-Q-01: „nur“-Satz zum Datenschutz auf /kontakt/), 7 niedrige bzw. Info-Befunde (P10-Q-02 bis Q-08, V1), dazu K-1 und K-2.
  - E2E: 305 bestanden, 5 absichtlich übersprungen, 0 rot. axe: 0 Verstöße.
- **Fixes durch die bauenden Agenten:**
  - content-writer: Q-01, Q-04, Q-05, Q-08 und V1 („Teilverkauf 2010“ gestrichen, weil nicht belegt).
  - legal-compliance: hat Q-01 gegengelesen („passt“).
  - docs-writer: Q-02, Q-03 (Checkliste Punkte 15–19), Q-07.
  - page-builder und design-system: Q-06.
    - „Meister-Partnerbetrieb(e)“ wird im Fließtext, in Komponenten und in `strong` nicht mehr mitten im Wort getrennt (0 statt 12 Stellen auf Pixel 7).
    - Neuer Regressionstest in `tests/e2e/design-system.spec.ts`.
  - backend-api: K-1.
  - architect: K-2.
- **Nebenbefund behoben:** `/planer/ansehen/` lief bei 320–414 px horizontal über (WCAG 1.4.10).
  - Ursache war die Grid-Spalte des Datei-Eingabefelds.
  - Fix in `src/islands/viewer/ansehen.css` (planner-export), mit Regressionstest.
- **Nachprüfung** (Abschnitt 6 in `10-qa-verifier.md`): **bestanden.**
  - Alle Befunde sind behoben. Bei V1 liest der Betreiber die Rückgabe 2007 gegen.
  - Wording grün, `check` 0 Fehler, `npm test` 795/795 plus Hook 7/7, Staging-Build grün. `npm run build` bricht wie gefordert ab.
  - E2E (Emulator): 307 bestanden, 7 absichtlich übersprungen, 0 rot. Die beiden neuen Regressionstests schlagen gegen den alten Stand fehl.
  - axe: 0 Verstöße auf 30 Seitenaufrufen bei 390 und 1440 px.
  - Die Silbentrennung ist auf 47 Seiten in 11 Breiten gemessen. Sie bleibt nur in den zwei bekannten H2.
- **Kleinbefunde aus der Nachprüfung:**
  - P10-Q-09: `besonderheiten` auf weiteren Regionalseiten fast wortgleich mit dem Fließtext. content-writer hat das auf 7 Seiten gekürzt (Überdeckung z. B. Niederwerrn 0,95 → 0,57, Bergrheinfeld 0,91 → 0,30).
  - P10-Q-10: Voraussetzungen der Rechtsprüfung in der Checkliste, korrigiert von docs-writer.
- **Zweite Nachprüfung** (Abschnitt 7 in `10-qa-verifier.md`): **bestanden.**
  - Q-09 und Q-10 sind behoben.
  - Die Überdeckung auf den 7 Seiten liegt jetzt bei 0,11–0,60. Es gibt keine doppelten Sätze und keine neuen Fakten.
  - Wording grün, `npm test` 795/795 plus Hook 7/7, Staging-Build grün. E2E Regionen/SEO/Seiten: 122 bestanden.
  - axe 0, kein Überlauf, keine Fremd-Requests.

## Bekannte Restpunkte (nicht blockierend)
- **Überschriften unter 48em** trennen weiter automatisch. Betroffen sind zwei H2 (/leistungen/komplettrenovierung/ und /datenschutz/), dort kann der Begriff mitten im Wort brechen.
  - Mit CSS allein lässt sich das nicht lösen, sonst brechen lange Wörter ohne Trennstrich.
  - Lösung bei Bedarf: Ein Rehype-Schritt packt den Begriff in `<span class="begriff">` (architect), dazu `.begriff { hyphens: manual }` (design-system).
- **P10-Q-11 (Info, optional, content-writer):** Gemessen gegen den ganzen Fließtext wiederholt `besonderheiten` bei Bergrheinfeld (`:5` gegen `:13`) und Gochsheim (`:5` gegen `:13`) einen späteren Satz. Dazu kommen Stilhinweise zu Niederwerrn, Haßfurt, Grafenrheinfeld und Werneck. Das ist keine Auflage.
- **/kontakt/** hat unter dem Datenschutz-Absatz einen zweiten Link „Zur Datenschutzerklärung“ (page-builder, rein kosmetisch).
- **Ortsfakten** zu Kitzingen (Rückgabe der Kasernen 2007, Marshall Heights) liest der Betreiber gegen. Die Würzburg-Angaben sind durch bayern.de und ICOMOS belegt.
- **Rechtsform** „GbR“ ist im Entwurf eine Annahme. Impressum und Platzhalter beschreiben beide Varianten.

## Launch-Check (Stand dieses Commits)
30 offene Punkte, 0 Fehler, 5 ausgeblendet (Ratgeber 3, Referenzen 2).
- **Rechtliches (17):**
  - Steuersatz Kleinunternehmer ja/nein, Hoster, SMTP-Anbieter;
  - Rechtsform und Firmierung, USt-IdNr. und W-IdNr., HWK-Betriebsnummer;
  - Verantwortlicher nach § 18 MStV;
  - 6 Rechtstext-Entwürfe prüfen lassen;
  - Installateurverzeichnis.
- **Kontaktdaten (5):** Anschrift und Telefon.
- **Texte (1):** Bezeichnung des TÜV-Prüfscheins.
- **Technik (7):** Secrets in `.env` auf dem Server.
- **Nur im vollen Lauf mit DNS:** SPF, DKIM, DMARC, sobald Domain und Mail-Anbieter stehen.

## Beim Betreiber offen
Siehe `docs/UEBERGABE.md`, Abschnitt „Offen beim Betreiber“, und `docs/LAUNCH-CHECKLISTE.md`.
