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
