# Phase 10 docs-writer (Rückmeldung, vom Orchestrator abgelegt)

Der Agent hat keine eigene Berichtsdatei angelegt; dies ist seine Rückmeldung. Commit 6e39962.

## Geändert (nur docs/)
- `docs/LAUNCH-CHECKLISTE.md`: neu nach Reihenfolge gegliedert:
  - Domain, Gewerbe, Firmendaten,
  - Installateurverzeichnis, Nachweis der Handwerksrolle,
  - Mail-Anbieter und Hoster, Mail-DNS,
  - TÜV-Schein, Partner, Rechtstexte.

  Erledigtes steht oben abgehakt. Neu ist der Anhang „Mail-DNS Schritt für Schritt“:
  - SPF-, DKIM- und DMARC-Einträge zum Kopieren, mit den Platzhaltern HIER_ANBIETER_EINTRAGEN und HIER_SELECTOR,
  - DMARC-Start mit p=none,
  - eine Tabelle mit den Meldungen des Launch-Checks.
- `docs/DEPLOYMENT.md`:
  - `MAIL_TO_STAGING`: hat im Staging Vorrang, die Produktion ignoriert es, bei Platzhalter antwortet der Server mit 503.
  - Mail-DNS als Verweis auf die Launch-Checkliste.
  - Abschnitt 7 zur Grundriss-KI: Einschalten und Ausschalten.
- `docs/ANLEITUNG-BEARBEITEN.md`:
  - neue Felder bzw. Schalter: Rechtsform, Steuer, Installateurverzeichnis, Versicherung optional, § 18 MStV, Schalter für Team, Referenzen und Ratgeber, HWK-Verzicht, Ratgeber-Autor optional,
  - Gruppe „Bei Aktivierung offen“,
  - Screenshots ks-features, ks-firma und ks-gewerke neu.
- `docs/README.md`: Reihenfolge angepasst, Verweis auf den Anhang.

## Geprüft
- `scan:wording` ist sauber.
- Mit dem DMARC-Beispiel p=none meldet der Launch-Check nur einen Hinweis, mit quarantine nichts.
- `check:launch` meldet SPF und DMARC als fehlend und den DKIM-Selector als nicht gesetzt.

## Offen
- page-builder: `team_anzeigen` ist noch nicht verdrahtet.
- legal-compliance: Versicherungsblock im Impressum.
- Die Mail-DNS-Werte bleiben Platzhalter, bis Mail-Anbieter und Domain feststehen.

## Nachbesserung nach Abnahme (P10-Q-02, Q-03, Q-07)

Geprüft gegen den Code vor dem Schreiben. Zeilennummern aus dem Bericht waren teils verschoben; geändert wurde nach Textinhalt.

### P10-Q-02 (veraltet)
- `docs/LAUNCH-CHECKLISTE.md`, Abschnitt B („Team und Referenzen später“): Der Schalter „Team auf „Über uns“ anzeigen“ ist umgesetzt. Quelle: `src/pages/ueber-uns/index.astro:15` (`zeigeTeam`). Ist er aus, zeigt die Seite kein Team.
- `docs/LAUNCH-CHECKLISTE.md`, Abschnitt D: „wird gerade gebaut“ und „bringt nichts“ entfernt. Die Oberfläche ist fertig (Titel „Grundriss erkennen“, `src/islands/planner/ki/GrundrissKi.tsx:207`). Sie erscheint in der 2D-Ansicht (`Seitenleiste.tsx:397`) nur bei Schalter und Schlüssel.
- `docs/DEPLOYMENT.md`, Abschnitt 7.1: Die Aussage „wird gerade gebaut“ entfernt. Neuer Prüfschritt 5 für den Raumplaner (Grundriss hochladen, Ansicht „2D-Plan“, Bereich „Grundriss erkennen“, Erkennung erst nach Maßstab).
- `docs/ANLEITUNG-BEARBEITEN.md`, Abschnitt 4.2 (Kästchen-Tabelle) und Abschnitt 6 (Team): Team-Aussagen an den Code angepasst.

### P10-Q-03 (Launch-Checkliste, Abschnitt A)
- Neue Punkte 15 bis 19 hinter Punkt 14 angehängt, damit die bisherigen Punktnummern (Verweise „Punkt 8, 10, 13“) gleich bleiben:
  - 15 HWK-Betriebsnummer im Feld „Eintragung“ (Launch-Check meldet den Platzhalter).
  - 16 Berufsbezeichnung nach Zeugnis prüfen, ausdrücklich kein Launch-Punkt.
  - 17 Löschfrist „ab letztem Kontakt“ bestätigen (Quelle: `src/content/legal/datenschutz.md:83`).
  - 18 Vereinbarung mit Partnerbetrieben zu Zweckbindung und Löschung.
  - 19 Barrierefreiheit nachmessen, Datum auf `/barrierefreiheit/` anpassen (Quelle: `src/content/legal/barrierefreiheit.md`, Kommentar in Zeile 23).

### P10-Q-07 (Kleinigkeiten)
- AGB-Bezeichnung auf „§ 4 Eigene Leistungen und Meister-Partnerbetriebe“ geändert (Quelle: `src/content/legal/agb.md:47`).
- Versicherungsblock, Barrierefreiheitsergebnis und Cookie-Einträge als „umgesetzt, nur noch prüfen“ formuliert (Quellen: `impressum.md:98`, `barrierefreiheit.md:23`, `cookie-einstellungen.md:17`).
- Keystatic-Bezeichnung „Firmierung“ durch „Name des Unternehmens (Impressum)“ ersetzt (`keystatic.config.ts:42`), in `LAUNCH-CHECKLISTE.md` und `ANLEITUNG-BEARBEITEN.md`.

### Zusätzlich gefunden und korrigiert
- `docs/ANLEITUNG-BEARBEITEN.md`, Kästchen-Tabelle: Zeile „Referenzen anzeigen“ stand doppelt. Die erste Zeile ohne Launch-Hinweis entfernt.
- `docs/SEO-START.md:18`: „Firmierung“ durch den Keystatic-Namen ersetzt.

### Geprüft
- Suche nach veralteten Aussagen in `docs/*.md` und `PLATZHALTER.md` (Stichworte: „gerade gebaut“, „übernimmt ihn noch nicht“, „Firmierung“, „Ausführung durch Meister“, „Schlüsselname“). Keine Treffer mehr außer Quellen (`BETREIBER-ANTWORTEN.md`) und dem neuen Text.
- `npm test`: Unit 62 Dateien, 795 Tests grün. Hook-Test 7 von 7 grün. `PLATZHALTER.md` ist unverändert, der Aktualitätstest ist grün.
- Keine Inhalte unter `src/content/` geändert, daher kein `npm run platzhalter` nötig.

### Offen
- Keine Befunde offen in diesem Auftrag.
- Die Barrierefreiheit wurde nicht nachgemessen (Punkt 19 ist eine Aufgabe für den Launch).
- Nichts gepusht.
