# Phase 10 · architect (Vorab: Betreiber-Antworten in Daten und Verträge)

Grundlage: `docs/BETREIBER-ANTWORTEN.md` (02.12.2026). Nicht committet (Hauptcheckout).

## 1. Firmendaten (`src/content/settings/firma.yaml`)
- Gesellschafter Christian Maul und Jernar Kassimov, beide vertretungsberechtigt. `register` alle drei leer.
- `kontakt.email` und `kontakt.anfragen_empfaenger` = `info@raumstrom.de`.
- `erreichbarkeit`: Montag bis Freitag, `7:00–18:00 Uhr` (Gedankenstrich).
- `handwerk.kammer_anschrift`: Rennweg 3, 97070 Würzburg.
- Vorschläge, die legal-compliance abstimmt (ohne „Meister“):
  - `handwerk.eintragung`: „Handwerksrolle der Handwerkskammer für Unterfranken, Elektrotechniker-Handwerk (zulassungspflichtig, Anlage A HwO)“
  - `handwerk.berufsbezeichnung`: „Staatlich geprüfter Techniker, Fachrichtung Elektrotechnik“
  - `berufsbezeichnung` darf jetzt auch leer sein; dann entfällt die Zeile im Impressum (Block `wenn firma.handwerk.berufsbezeichnung`).
- `einzugsgebiet.beschreibung`: „Wir arbeiten in ganz Mainfranken – von Bad Kissingen bis Würzburg.“
- Orte: alle 11 mit `bestaetigt: true`.
  - Neu: Würzburg (`wuerzburg`, `landkreis: kreisfreie Stadt`) und Kitzingen (`kitzingen`, Landkreis Kitzingen).
  - Schweinfurt korrigiert auf `kreisfreie Stadt`; vorher stand dort „Schweinfurt“ als Landkreis, obwohl die Stadt kreisfrei ist. `landkreis` wird nirgends ausgegeben.
- Offen (Platzhalter bleiben): Firmierung, Rechtsform (Annahme GbR, Kommentar ergänzt), Anschrift, Telefon, Steuer, Redaktion.

## 2. Versicherung optional
- Schema: `versicherung` ist ein Objekt aus vier Texten, Standard leer (`VERSICHERUNG_LEER`). Fehlt der Schlüssel oder sind alle vier leer, gibt es keine Angabe. Sonst müssen alle vier gefüllt sein (Platzhalter zählen als gefüllt); halb gefüllt ist ein Schemafehler.
- `firma.yaml`: alle vier leer.
- Keystatic: Label nennt die Regel.
- `renderMitFirma`: Eine Bedingung darf jetzt auch ein Abschnitt sein. Sie ist erfüllt, wenn darin mindestens ein Wert gesetzt ist (nicht leerer Text, true oder nicht leere Liste). `null` gilt als nicht gesetzt. Unbekannte Pfade brechen weiter ab.
- Syntax für legal-compliance (Impressum, Zeilen 79–85):
  ```
  <!-- wenn firma.versicherung -->

  ## Betriebshaftpflichtversicherung
  …{{firma.versicherung.art}} … {{firma.versicherung.versicherer}} …

  <!-- /wenn -->
  ```
- Neue Prüfung im Launch-Check, Art „Leerer Wert“ (blockiert, nicht fatal): Ergibt ein Marker `{{…}}` außerhalb eines Bedingungsblocks leeren Text, ist das ein offener Punkt. Zurzeit meldet er die vier Versicherungs-Marker in `impressum.md:83–85`; sie verschwinden, sobald legal-compliance den Block einfügt. Bis dahin zeigt das Staging-Impressum die Überschrift ohne Werte.

## 3. Gewerke
- `elektroinstallation`, `wallbox-installation` und `zaehlerschrank` stehen auf `eigen`.
- Neu auf oberster Ebene: `hwk_pruefung_verzicht: true` (Schema, Standard false; Keystatic-Checkbox; Kommentar in `gewerke.yaml`). `hinweis_hwk_geprueft` bleibt überall false.
- Launch-Check bei Verzicht: keine HWK-Punkte mehr, nur der Hinweis „Betreiber verzichtet …; 13 Gewerk(e) ungeprüft“. Fehlt das Feld, gilt das als kein Verzicht.

## 4. Installateurverzeichnis (§ 13 Abs. 2 NAV)
- Feld `firma.handwerk.installateurverzeichnis_bestaetigt` (Standard false; Keystatic-Checkbox).
- Neue Konstante `ELEKTRO_GEWERKE_NAV` in `src/lib/schemas/gewerke.ts`.
- Launch-Check (Art „Installateurverzeichnis“, Kategorie Rechtliches) meldet einen offenen Punkt, solange eines dieser Gewerke `eigen` ist und das Feld nicht true ist.
- Fehlen alle drei IDs in der Matrix, gilt der Punkt ebenfalls als nötig, damit eine Umbenennung ihn nicht still abschaltet.
- Der Punkt steht in PLATZHALTER.md unter Rechtliches.

## 5. Ausgeblendete Inhalte
- Neues Flag `features.team_anzeigen` (Standard false), in Schema, Keystatic, `features.yaml` und CLAUDE.md.
- `scripts/lib/launch-check.mjs` definiert `AUSBLENDBAR`:
  - `ratgeber_anzeigen` → `src/content/ratgeber/`
  - `referenzen_anzeigen` → `src/content/referenzen/`
  - `team_anzeigen` → `src/content/team/`
- Steht ein Schalter auf false, bekommen Platzhalter in diesem Ordner `ausgeblendet: <flag>`.
  - `blockiert(f)` zählt sie nicht.
  - `check:launch` nennt nur die Anzahl.
  - PLATZHALTER.md listet sie unter „## Bei Aktivierung offen“, je Schalter, zurzeit Ratgeber 5, Referenzen 2, Team 4.
- Schalter an = blockierend. Bei ungültiger `features.yaml` ist nichts ausgeblendet (fail-secure).
- Vorher zählten diese Platzhalter immer. Nur Platzhalter in Rechtstext-Blöcken mit abgeschaltetem `features.x` zählten nicht.
- Nicht ausgeblendet ist `src/content/pages/referenzen.md`: `/referenzen/` wird bei abgeschaltetem Schalter mit Leerzustand erzeugt, und der Platzhalter im Abschnitt `leer` ist dort sichtbar.
- Ratgeber ohne Autor:
  - Läuft überall, wenn `autor` fehlt: `autorName(null)` gibt null zurück, die Seite zeigt kein „Von …“, Article-JSON-LD nimmt die Organisation als Autor.
  - Das Schema nimmt zusätzlich `''` an.
  - Bitte das Feld weglassen statt `autor:` (null) zu schreiben: Keystatic liest null bei Relationship-Feldern nicht.

## 6. Nebenbefund behoben: Keystatic und leere Felder
- Keystatic speichert leere Textfelder nicht (`serialize`: `'' → undefined`). Wer zum Beispiel `ust_idnr` in Keystatic leert und speichert, hätte bisher einen Schemafehler und damit einen Build-Abbruch ausgelöst.
- Betroffen waren `register.*`, `steuer.*`, `handwerk.eintragung`, `handwerk.berufsbezeichnung` und `versicherung.*`. Fehlende Schlüssel gelten jetzt als `''` (`leerErlaubt` in `firma.ts`).

## 7. Sonstiges
- `public/.well-known/security.txt`: `Contact: mailto:info@raumstrom.de`.
- PLATZHALTER.md neu erzeugt.
- CLAUDE.md aktualisiert (79 Zeilen): firma, features, gewerke, ratgeber.autor, Bedingungs-Semantik, Verweis auf `docs/BETREIBER-ANTWORTEN.md`.

## Geprüft
- `npm run check`: 0 Fehler, 0 Warnungen.
- `npm run scan:wording`: grün.
- `npm run build:staging`: grün.
- Hook-Test: 7/7.
- `npm test`: 744 von 747 grün. Die 3 roten Tests gehören backend-api (siehe Offen).
- Neue oder angepasste Tests:
  - `launch-check.test.ts`: Verzicht, Installateurverzeichnis, Versicherung, leerer Wert, ausgeblendete Inhalte, fail-secure.
  - `schemas.test.ts`: Betreiberdaten, Keystatic-Leerfelder, Versicherung ganz oder gar nicht, Autor.
  - `rechtstext.test.ts`: Abschnitt als Bedingung.
  - `gewerke.test.ts`: Beispiele auf Partner-Gewerke umgestellt, die Partner bleiben.
  - `keystatic.test.ts`: Gewerke-Singleton gegen `gewerkeSchema`.
- `npm run check:launch`: rot, wie erwartet (94 offen, 11 ausgeblendet). Es meldet Installateurverzeichnis, die 4 leeren Versicherungs-Marker, SPF/DMARC und den HWK-Verzicht als Hinweis.
- Staging-HTML angesehen:
  - Impressum: Gesellschafter, E-Mail-Link, Kammer-Anschrift, Eintragung, Berufsbezeichnung.
  - Footer: Mainfranken-Satz und 11 Orte.
  - Kontakt: E-Mail und 7:00–18:00 Uhr.

## Offen
- **backend-api (rot):** Mit echtem `anfragen_empfaenger` greift `MAIL_TO_STAGING` nicht mehr (`empfaenger()` in `src/lib/security/kontakt-ablauf.ts:73`). Damit gehen Staging- und Testanfragen an `info@raumstrom.de`.
  - Rot in Unit-Tests: `backend-api.test.ts:375` und `:412`, `planer-api.test.ts:122`.
  - Rot in E2E: belegt `kontakt-api.spec.ts` (2 Tests, Mailpit-Suche nach `TEST_EMPFAENGER`). Vermutet gleich: `planer-api.spec.ts:108` und `planer-export.spec.ts:413`.
  - Vorschlag: Im Staging-Build gewinnt ein gesetztes `MAIL_TO_STAGING`, im Produktions-Build wird es ignoriert. Tests nutzen eine Fixture-Firma.
- **legal-compliance:**
  - Versicherungs-Block in `impressum.md` mit `<!-- wenn firma.versicherung -->` einschließen.
  - Absatz „Ausführung von Leistungen“ (`impressum.md:77`): nennt Elektroinstallation noch als Partner-Leistung.
  - Endgültige Formulierung von `handwerk.eintragung` und `berufsbezeichnung` an architect melden (`firma.yaml` gehört architect); leer ist zulässig.
  - Optional: `<!-- wenn firma.handwerk.installateurverzeichnis_bestaetigt -->` für einen Satz zum Installateurverzeichnis.
- **page-builder:**
  - Team auf `/ueber-uns/` hinter `features.team_anzeigen` ausblenden. Der Launch-Check behandelt Team-Platzhalter schon jetzt als nicht blockierend.
  - Entscheiden, ob `/referenzen/` bei abgeschaltetem Schalter ganz entfällt.
  - Styleguide-Beispiele mit `elektroinstallation`/`zaehlerschrank` zeigen jetzt keinen Partner-Hinweis mehr.
- **content-writer:** Platzhalter „Einzugsgebiet vom Betreiber bestätigen“ in `faq/einzugsgebiet.yaml`, `pages/kontakt.md` und `pages/start.md` sind jetzt erledigt. Regionalseiten für Würzburg und Kitzingen anlegen.
- **seo-specialist / page-builder (optional):** Ratgeber ohne Autor zeigen keine Zeile „Redaktion RAUMSTROM“. Die Daten funktionieren, sichtbar ist nur nichts.

## Nachtrag (Abschluss Phase 10, 03.12.2026)

Grundlage: `10-legal-compliance.md` (Empfehlung `firma.yaml`), `10-backend-api.md` und `10-planner-geometry.md` (Offen), `10-page-builder.md`. Nicht committet (Hauptcheckout).

### Geändert
- `src/content/settings/firma.yaml`
  - `handwerk.eintragung`: „Handwerksrolle der Handwerkskammer für Unterfranken, Elektrotechniker-Handwerk (zulassungspflichtig, Anlage A Nr. 25 HwO), Betriebsnummer [[PLATZHALTER: Betriebsnummer laut Eintragungsbestätigung der HWK]]“. Der Wert steht in Anführungszeichen, weil „: “ im Platzhalter sonst das YAML bricht.
  - Nr. 25 geprüft: Anlage A HwO auf gesetze-im-internet.de, abgerufen 03.12.2026 (Fundstelle BGBl. I 2020, 142–143). Dort steht „25 Elektrotechniker“, die Nummer stimmt. (Nr. 26 ist Elektromaschinenbauer.)
  - `handwerk.berufsbezeichnung`: „Staatlich geprüfter Techniker, Fachrichtung Elektrotechnik (Jernar Kassimov)“. Der Wortlaut laut Zeugnis bleibt beim Betreiber offen. Das steht als YAML-Kommentar und, dauerhaft, in der Keystatic-Beschreibung des Feldes. Kein Platzhalter: der Wert blockiert den Launch nicht.
  - `firmierung`: neutraler Platzhalter „Name des Unternehmens: bei GbR Name der Gesellschaft mit Zusatz GbR, bei Einzelunternehmen Vor- und Nachname des Inhabers (ggf. mit Zusatz RAUMSTROM)“.
- `keystatic.config.ts`: Feld `firmierung` heißt jetzt „Name des Unternehmens (Impressum)“ und nennt beide Varianten. `eintragung` nennt die Betriebsnummer, `berufsbezeichnung` den Wortlaut laut Zeugnis. Grund: Keystatic schreibt YAML mit `js-yaml` `dump`, beim ersten Speichern entfallen alle Kommentare in `firma.yaml`. Der Betreiber trägt Anschrift und Telefon per Keystatic ein, die Kommentare sind dann weg.
- `server/env.mjs`: Kommentar zu `MAIL_TO_STAGING` beschreibt die neue Regel (Staging-Build: gesetzter Wert hat Vorrang, auch vor einer echten Adresse; Produktion: immer ignoriert, einmal geloggt ohne Adresse, Platzhalter = 503; Modus beim Build festgelegt in `build-modus.ts`).
- `tests/unit/production-build.test.ts`: neuer Regressionstest. Die Test-`.env` setzt `MAIL_TO_STAGING`; nach `GET /api/csrf` muss das Log „MAIL_TO_STAGING im Produktions-Build ignoriert“ enthalten, die Adresse nicht. Gegenprobe: Im Staging-Bundle (`dist/server`) fehlt die Log-Zeile (toter Code), der Test würde bei einem falsch eingesetzten Modus also rot.
- `CLAUDE.md` (79 Zeilen): Empfängerregel (`empfaenger()`, `STAGING_BUILD` aus `build-modus.ts`); Grundriss-KI-Oberfläche (`src/islands/planner/ki/`, `ki-vorschlag.ts`, `data-planer-ki="an"`), „Oberfläche fehlt noch“ gestrichen; Weitergabe-Hinweis nur aus `weitergabe-hinweis.ts`; `/referenzen/` nur bei Schalter bzw. im Staging (`hauptnavigation(flag, STAGING)`). Die csrf-Klammer im Kontaktformular-Eintrag gekürzt.
- `PLATZHALTER.md` neu erzeugt: Rechtliches 17 (neu: Betriebsnummer; Firmierung mit neuem Text).

### Geprüft
- `npm run scan:wording`: keine Treffer.
- `npm run check`: 0 Fehler, 0 Warnungen (2 Hinweise, unverändert).
- `npm test`: Vitest 60 Dateien, 776/776 grün; Hook-Test 7/7.
- `npm run build:staging`: grün. Impressum im Build gelesen: Firmierung-Platzhalter, Eintragung mit Nr. 25 und Betriebsnummer-Platzhalter, Berufsbezeichnung mit Namen, „verliehen in Deutschland“.
- `npm run check:launch`: rot wie erwartet, 32 offene Punkte, 0 Fehler, 5 ausgeblendet; meldet `[Platzhalter] Betriebsnummer laut Eintragungsbestätigung der HWK (src/content/settings/firma.yaml:35)`.

### Optionen für den Betreiber (nicht umgesetzt)
- Textfeld für den Namen des Netzbetreibers zum Installateurverzeichnis (der Impressum-Satz sagt zurzeit „eines Netzbetreibers“).
- `redaktion` leer zulassen und den Impressum-Abschnitt an `features.ratgeber_anzeigen` binden; mit dem Rechtstexte-Prüfer abstimmen (§ 18 Abs. 2 MStV ungeprüft). Zurzeit blockieren die beiden `redaktion`-Platzhalter den Launch.

### Offen (andere)
- planner-export: `src/islands/planner/absenden/Absenden.tsx` nutzt `WEITERGABE_HINWEIS_PLANER` noch nicht (kein Treffer); Label-Kürzung laut legal-compliance ebenfalls offen.
- backend-api / planner-export: ALTCHA-`verify()` ohne Abwarten eines laufenden Nachweises (`kontakt-formular.ts:61`, `Absenden.tsx:181`), siehe `10-planner-geometry.md`.
- Betreiber: Wortlaut der Berufsbezeichnung laut Zeugnis, Betriebsnummer nach der Eintragung, Firmierung nach der Gewerbeanmeldung.

## Nachbesserung nach Abnahme (K-2 aus `10-qa-verifier.md`, 03.12.2026)
- `CLAUDE.md`, Zeile „Kontakt-API“ beim Widget: Kontakt, Planer-Absenden und Grundriss-KI holen den ALTCHA-Nachweis nur über `src/components/forms/altcha-nachweis.ts` (`altchaNachweis` wartet höchstens 30 s auf eine laufende Prüfung, ruft kein zweites `verify()` auf, parallele Aufrufe teilen einen Lauf; `nachweisLaeuft`, `nachweisVorhanden`). Die Doppel-Absende-Sperre liegt je Aufrufer (`kontakt-formular.ts` `sendet`, `Absenden.tsx` `sendetGerade`, `GrundrissKi.tsx` Phasenprüfung vor dem ersten `await`). Zeilenzahl unverändert 79.
- Per grep geprüft: Exporte in `altcha-nachweis.ts:46`, `:51`, `:62` (`NACHWEIS_WARTEZEIT_MS = 30_000`, `:21`); Importe in `kontakt-formular.ts:5`, `Absenden.tsx:35`, `GrundrissKi.tsx:12`; kein direktes `verify()` in den drei Aufrufern.
- Damit ist der Punkt „ALTCHA-`verify()` ohne Abwarten“ unter „Offen (andere)“ erledigt.
- Geprüft: `npm test` (62 Dateien, 795 Tests, Hook-Test 7/7). Einen Test auf `CLAUDE.md` (Zeilenzahl, Gleichlauf) gibt es nicht.
