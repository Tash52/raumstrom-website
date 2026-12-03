# Launch-Checkliste

Stand: 02.12.2026. Grundlage sind die Betreiber-Antworten in `docs/BETREIBER-ANTWORTEN.md`. Die Liste zeigt, was Sie selbst erledigen, was die technische Person übernimmt und was die Rechtsprüfung klärt.

Hinter jedem Punkt steht, wer ihn erledigt:

- **Betreiber:** Sie selbst oder Ihr Dienstleister.
- **Technik:** Eine Person mit Server-Erfahrung (Entwickler oder Dienstleister).
- **Rechtsprüfung:** Rechtstexte-Service mit Abmahnschutz oder Anwalt.

Setzen Sie ein `x` in die Klammern, sobald ein Punkt erledigt ist: `- [x]`.

Arbeiten Sie die Abschnitte in der Reihenfolge ab. Die Domain braucht Ihr Server und Ihre Mail-Einrichtung. Die Firmendaten braucht die Rechtsprüfung.

Der Launch-Check zeigt jederzeit den Stand der offenen Punkte:

```bash
npm run check:launch
```

Am Ende steht eine Zeile „Launch-Check: N offene(r) Punkt(e)“. Erst bei 0 offenen Punkten baut der Produktions-Build durch. Die Liste aller offenen Inhalte steht zusätzlich in `PLATZHALTER.md`.

---

## Bereits erledigt (Stand 02.12.2026)

Diese Punkte sind abgeschlossen. Sie brauchen nichts mehr zu tun.

- [x] **Erreichbarkeit:** Montag bis Freitag, 7:00 bis 18:00 Uhr (in den Firmendaten eingetragen).
- [x] **E-Mail-Adressen:** `info@raumstrom.de` für Kontakt und Anfragen. Auch der Sicherheitskontakt in `public/.well-known/security.txt` steht darauf.
- [x] **Einzugsgebiet:** Alle 11 Orte sind bestätigt, auch Würzburg und Kitzingen. Der Satz lautet „Wir arbeiten in ganz Mainfranken – von Bad Kissingen bis Würzburg.“
- [x] **Logo:** Das aktuelle Wortlogo ist das offizielle Logo.
- [x] **Gesellschafter:** Christian Maul und Jernar Kassimov, beide vertretungsberechtigt.
- [x] **Gründungsjahr:** 2027. Der Text „Über uns“ nennt es.
- [x] **Gewerke-Matrix:** Elektroinstallation, Wallbox-Installation und Zählerschrank sind „eigen“. Sanitär und Heizung, Parkett, Fliesen und Bad, Putz und Stuck sowie Malerarbeiten sind „Partner“.
- [x] **HWK-Prüfung:** Sie verzichten bewusst auf die Prüfung der Gewerke-Formulierungen durch die Handwerkskammer. Das Risiko tragen Sie. Der Launch-Check blockiert deshalb nicht mehr, er nennt es nur als Hinweis. „Geprüft“ ist damit nichts.
- [x] **Referenzen und Ratgeber:** Beide Bereiche bleiben ausgeblendet. Ihre Platzhalter blockieren den Launch nicht, solange die Schalter aus sind.
- [x] **Team:** Es gibt zum Launch keine Fotos. Die Foto-Platzhalter sind entfernt.
- [x] **Keine Versicherungsangabe im Impressum:** Ihre Entscheidung. Der Abschnitt entfällt (siehe Rechtsprüfung unten).

**Zusagen auf der Website:** Die Website sagt zu, dass ein Angebot nach dem Vor-Ort-Termin „in der Regel innerhalb von fünf Werktagen“ kommt. Anfragen beantwortet sie „in der Regel innerhalb von zwei Werktagen“. Halten Sie diese Zeiten ein, sonst ändern Sie den Text zuerst.

---

## A. Verwaltung und Firma

- [ ] **1. Domain raumstrom.de registrieren** (Betreiber). Am 02.12.2026 war die Domain nicht registriert. Vorher eine Namensrecherche machen: Marken (DPMA), Handelsregister, Google Maps. Die Domain bleibt `raumstrom.de`. Ohne sie gibt es keine Mail-Einrichtung.
- [ ] **2. Gewerbe anmelden** (Betreiber, geplant für 2027). Entscheiden Sie vorher, wer anmeldet:
  - Ein Gründer allein. Dann ist es ein Einzelunternehmen.
  - Beide gemeinsam. Dann liegt rechtlich eine GbR vor.
- [ ] **3. Firmendaten nach der Anmeldung eintragen** (Betreiber, Rechtsprüfung). In Keystatic unter **Firmendaten**:
  - **Rechtsform:** Bisher steht „GbR“ als Annahme. Bestätigen oder ändern Sie das.
  - **Name des Unternehmens (Impressum):** Der vollständige Name laut Gewerbeschein oder Gesellschaftsvertrag. So heißt das Feld in Keystatic.
  - **USt-IdNr. und W-IdNr.:** Nur eintragen, wenn Sie welche haben. Sonst leer lassen.
  - **Registereintrag:** Leer lassen, solange nichts im Register steht.
  - Ob Kleinunternehmerregelung oder Regelbesteuerung gilt, klären Sie mit Ihrem Steuerberater oder dem Finanzamt. Davon hängt ein Satz in den AGB ab (Punkt 13).
- [ ] **4. Anschrift und Telefon eintragen** (Betreiber, per Keystatic). Die Anschrift muss ladungsfähig sein, kein Postfach. Das Telefon steht im Format `+49…`. Außerdem die gleiche Nummer in der Schreibweise für die Anzeige, zum Beispiel `09721 …`.
- [ ] **5. Eintrag ins Installateurverzeichnis eines Netzbetreibers** (Betreiber). Das ist Pflicht nach § 13 Abs. 2 NAV. Elektroinstallation, Wallbox und Zählerschrank führen Sie selbst aus. Deshalb beantragen Sie den Eintrag beim Netzbetreiber Ihres Gebiets. Erst wenn der Eintrag vorliegt, setzen Sie in Keystatic unter **Firmendaten, Handwerk** das Kästchen „Eintrag ins Installateurverzeichnis … bestätigt“. Bis dahin bleibt dieser Punkt im Launch-Check offen.
- [ ] **6. Eintragung in die Handwerksrolle nachweisen** (Betreiber). Die Website schreibt, dass RAUMSTROM als Elektrotechniker in der Handwerksrolle der Handwerkskammer für Unterfranken steht. Bewahren Sie den Bescheid oder den Auszug auf. Liegt er noch nicht vor, melden Sie das vor dem Launch, damit der Satz geändert wird.
- [ ] **7. Mail-Anbieter wählen und Auftragsverarbeitungsvertrag (AVV) schließen** (Betreiber). Der Anbieter sollte in der EU sitzen. Name und Anschrift des Anbieters tragen Sie später in die Datenschutzerklärung ein (Rechtsprüfung). Sie brauchen die Angaben für SPF und DKIM, siehe Punkt 9.
- [ ] **8. Hoster wählen und AVV schließen** (Betreiber). Deutscher Anbieter mit Server in Deutschland. Name und Anschrift des Hosters gehen in die Datenschutzerklärung.
- [ ] **9. Mail-DNS setzen** (Betreiber, Technik). SPF, DKIM und DMARC sind Pflicht. Die Schritte mit Einträgen zum Kopieren stehen im **Anhang: Mail-DNS Schritt für Schritt** weiter unten.
- [ ] **10. Verantwortlich nach § 18 Abs. 2 MStV benennen** (Betreiber). In den Firmendaten im Feld „Verantwortlich nach § 18 Abs. 2 MStV“ Name und Anschrift eintragen. Wer das ist, entscheiden Sie. Die Rechtsprüfung prüft die Angabe.
- [ ] **11. Bezeichnung des TÜV-Prüfscheins eintragen** (Betreiber). Jernar Kassimov prüft Ladesäulen, Wallboxen und Ladekabel nach DGUV V3. Dafür hat er einen zusätzlichen Prüfschein vom TÜV. Die genaue Bezeichnung des Scheins fehlt noch. Sie steht in der Leistung „Prüfservice DGUV V3“ (`src/content/leistungen/pruefservice-ladesaeulen.md`, Zeile 30). Den Platzhalter ersetzen Sie in Keystatic.
- [ ] **12. Partnerbetriebe finden** (Betreiber). Für Sanitär und Heizung, Parkett, Fliesen und Bad, Putz und Stuck sowie Malerarbeiten brauchen Sie Partner, bevor Sie Angebote abgeben. Die Website nennt die Partner nicht namentlich. Die Partner erscheinen erst im Angebot. Bei Partner-Gewerken schließt der Kunde den Vertrag direkt mit dem Partnerbetrieb. RAUMSTROM koordiniert und erhält dafür eine Provision vom Partnerbetrieb. Diese Provision muss die Rechtsprüfung transparent machen (Punkt 13).
- [ ] **13. Rechtstexte prüfen lassen** (Rechtsprüfung). Beginnen Sie erst, wenn die Punkte 1 bis 12 sowie 15, 17 und 18 erledigt sind. Die Rechtstexte hängen davon ab. Punkt 15 liefert die Betriebsnummer für das Impressum, Punkt 17 die Löschfrist für Anfragen, Punkt 18 die Vereinbarungen mit den Partnerbetrieben. Wählen Sie einen Rechtstexte-Service mit Abmahnschutz oder einen Anwalt. Die Prüfung umfasst:
  - **Vertragsmodell:** Direktvertrag mit Partnerbetrieben und Provision. Die AGB (§ 4 „Eigene Leistungen und Meister-Partnerbetriebe“) und der Hinweis zur Provision müssen dazu passen.
  - **AGB:** Bindefrist für Angebote 14 Tage. Zahlungsziel 14 Tage. Bei Kleinunternehmerregelung den Satz nach § 19 UStG einsetzen (Punkt 3).
  - **Impressum:** Verantwortliche Person (Punkt 10). Der Versicherungsabschnitt entfällt (Ihre Entscheidung). Der Text ist dafür schon umgesetzt: Der Abschnitt erscheint nur, wenn Sie alle vier Versicherungsfelder ausfüllen. Die Rechtsprüfung prüft das.
  - **Datenschutz:** Name und Anschrift des Hosters (Punkt 8) und des Mail-Anbieters (Punkt 7). Speicherdauer der Zugriffsprotokolle 7 Tage. Löschfrist für Anfragen ohne Auftrag 3 Monate. Hinweis, dass Anfragen schon zur Kalkulation an Partnerbetriebe gehen. Anschrift und Website des BayLDA prüfen, sie waren am 18.11.2026 nicht geprüft.
  - **Barrierefreiheit:** Das Ergebnis der Prüfung steht schon auf `/barrierefreiheit/`. Die Antwortfrist beträgt zwei Wochen. Zum Datum der Prüfung und zum Nachmessen siehe Punkt 19 in Abschnitt A.
  - **Cookie-Einstellungen:** Die Namen der Einträge im Browser stehen schon auf `/cookie-einstellungen/` (Abgleich mit dem Code am 03.12.2026). Prüfen Sie sie mit den Entwicklerwerkzeugen Ihres Browsers, bevor die Seite online geht.
  - **Widerruf:** Belehrung und Muster-Widerrufsformular.
  - Danach entfernen Sie in jeder Datei unter `src/content/legal/` den Vermerk „ENTWURF“ und setzen `entwurf: false` im Kopf der Datei. Vorher bleibt der Vermerk stehen.
- [ ] **14. Keine Platzhalter mehr in den Firmendaten** (Betreiber). `npm run check:launch` listet sie alle. Der Wert muss stimmen, nicht nur ausgefüllt sein.
- [ ] **15. HWK-Betriebsnummer eintragen** (Betreiber). Die Nummer steht in der Eintragungsbestätigung der Handwerkskammer. In Keystatic unter **Firmendaten**, Bereich **Handwerk**, im Feld **Eintragung** ersetzen Sie den Platzhalter durch die Nummer. Der Launch-Check meldet den Platzhalter, bis er ersetzt ist. Das erledigen Sie vor der Rechtsprüfung (Punkt 13).
- [ ] **16. Berufsbezeichnung prüfen** (Betreiber, kein Launch-Punkt). Die Website nennt „Staatlich geprüfter Techniker, Fachrichtung Elektrotechnik (Jernar Kassimov)“. Vergleichen Sie den Wortlaut mit dem Abschlusszeugnis. Weicht er ab, ändern Sie das Feld **Berufsbezeichnung** unter **Firmendaten**, Bereich **Handwerk**, in Keystatic. Dieser Punkt blockiert den Launch nicht.
- [ ] **17. Löschfrist bestätigen** (Betreiber, Rechtsprüfung). Der Datenschutztext sagt: Anfragen ohne Auftrag löschen wir spätestens drei Monate nach dem letzten Kontakt in dieser Sache. Bestätigen Sie, dass Sie so vorgehen. Wenn nicht, melden Sie das vor der Rechtsprüfung (Punkt 13), damit der Text geändert wird.
- [ ] **18. Vereinbarung mit Partnerbetrieben** (Betreiber, Rechtsprüfung). Die Website sagt, dass Anfragen schon zur Kalkulation an Partnerbetriebe gehen. Schließen Sie mit jedem Partnerbetrieb eine Vereinbarung zu Zweckbindung und Löschung der weitergegebenen Anfragen. Die Rechtsprüfung (Punkt 13) fragt danach. Erledigen Sie diesen Punkt vor der Rechtsprüfung.
- [ ] **19. Barrierefreiheit nachmessen** (Technik). Die Prüfung stammt vom 02.12.2026. Seitdem kamen Seiten dazu, zum Beispiel die Regionen Würzburg und Kitzingen. Messen Sie vor dem Launch nach und passen Sie das Datum der Prüfung auf `/barrierefreiheit/` an.

## B. Inhalte und Rechtstexte (Restarbeiten)

- [ ] **Testanfrage über das Formular** (Betreiber). Senden Sie einmal eine Anfrage über die Kontaktseite. Die Mail muss im Postfach `info@raumstrom.de` ankommen und darf nicht im Spam-Ordner landen. Das machen Sie nach dem Server-Start (Abschnitt C).
- [ ] **Team und Referenzen später** (Betreiber). Das Team und die Referenzen bleiben zum Launch aus. Die Schalter dafür stehen in den Funktionen (Feature-Flags). Der Schalter „Team auf „Über uns“ anzeigen“ ist umgesetzt. Ist er aus, zeigt „Über uns“ kein Team. Ist er an, erscheinen die Teamkarten, ohne Foto mit einer Illustration.
- [ ] **Fachinhalte prüfen** (Rechtsprüfung). Die Ratgeber sind ausgeblendet. Die FAQ und Leistungsseiten enthalten Fachangaben zu Elektrotechnik, Prüfung und Fristen. Die Fassung ist bereits gekürzt. Prüfen Sie die Stellen, die bleiben, gegen die Primärquellen, bevor Sie sie veröffentlichen.

## C. Server und Technik

- [ ] **Server bereitstellen** (Technik). Docker installiert, Speicher und Netz wie in `docs/DEPLOYMENT.md` beschrieben.
- [ ] **`.env` anlegen** (Technik) aus `.env.example`. Nie in Git speichern.
- [ ] **Zwei getrennte Geheimnisse erzeugen** (Technik). `ALTCHA_HMAC_KEY` und `CSRF_SECRET` brauchen je mindestens 32 Zeichen und müssen verschieden sein. Gleiche Werte lassen den Server nicht starten. Befehl siehe `docs/DEPLOYMENT.md`, Abschnitt 5.
- [ ] **SMTP-Daten und Absender eintragen** (Technik): `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`. `MAIL_FROM` ist eine Adresse der eigenen Domain, zum Beispiel `info@raumstrom.de`.
- [ ] **DKIM-Selector eintragen** (Technik). Den Namen erfragen Sie beim Mail-Anbieter. Er gehört in `DKIM_SELECTOR` in der `.env`.
- [ ] **`MAIL_TO_STAGING` leer lassen** (Technik). Auf dem Produktionsserver bleibt die Zeile leer. Die Variable gilt nur für Testserver, siehe `docs/DEPLOYMENT.md`, Abschnitt 6.
- [ ] **Reverse-Proxy mit HTTPS** (Technik). Der Proxy setzt die Kopfzeilen wie in `docs/DEPLOYMENT.md`, Abschnitt 3 beschrieben. Dann `TRUST_PROXY=true` in `.env`.
- [ ] **Proxy-Test** (Technik). Der Befehl mit falschen `X-Forwarded-*`-Werten darf dem Server keine fremden Werte weitergeben. Beschreibung in `docs/DEPLOYMENT.md`, Abschnitt 3.
- [ ] **Speichereinstellung** `MALLOC_ARENA_MAX=2` gesetzt (Technik). Im Container steht sie im Dockerfile. Bei `npm start` setzt das Skript sie selbst.
- [ ] **Speicherlimit 1536 MB** (Technik) im Container. Das Limit bleibt, bis die Messung unter Last ein Absenken erlaubt.
- [ ] **Basis-Image-Digest prüfen** (Technik). Der Node-Digest im Dockerfile und der Digest des Mailpit-Images in `compose.test.yml` werden mit `docker buildx imagetools inspect …` gegengeprüft. Befehle in `docs/DEPLOYMENT.md`, Abschnitt 6.
- [ ] **Dependabot-Pull-Request prüfen** (Technik). Branch `dependabot/docker/node-22.23.5-bookworm-slim` schlägt ein neues Node-Image vor. Prüfen, nicht blind übernehmen. Falls übernommen, auch die Digest-Zeile im Dockerfile anpassen.
- [ ] **Erster echter `docker build`** (Technik) mit `docker build -t raumstrom-website .`. Der Build bricht ab, solange der Launch-Check offene Punkte meldet. Ergebnis hier festhalten.
- [ ] **Container-Lauf unter Last** (Technik). Mischlast wie in `docs/DEPLOYMENT.md`, Abschnitt 2, mehrfach wiederholen. Dabei `docker stats` beobachten. Danach im Container `cat /sys/fs/cgroup/memory.events`: die Zeile `oom_kill 0` muss stehen. Ergebnisse hier festhalten. Erst dann entscheiden, ob das Limit auf 1 GB sinken darf.
- [ ] **Gesundheitsprüfung** (Technik). `/healthz` antwortet über den Proxy mit Erfolg.
- [ ] **Keystatic nicht erreichbar** (Technik). Die Seite `https://raumstrom.de/keystatic/` darf im Produktivbetrieb keine Verwaltungsoberfläche zeigen. Keystatic läuft nur in der Entwicklungsumgebung.
- [ ] **`npm run check:launch` grün** (Technik). Mit Netz, damit die Mail-DNS mitgeprüft wird. Am Ende steht 0 offene Punkte.
- [ ] **`npm run build` erfolgreich** (Technik). Der Befehl ruft den Launch-Check selbst auf.
- [ ] **Sicherheits-Header prüfen** (Technik). Mit `curl -I https://raumstrom.de/` die Kopfzeilen ansehen. Die Angaben Strict-Transport-Security, Content-Security-Policy und X-Frame-Options müssen vorhanden sein.
- [ ] **ZAP-Baseline-Scan** (Technik, Betreiber). Der Scan läuft mit Docker gegen die Website. Ziel: ohne Befunde der Stufen „High“ und „Medium“. Befehl:

  ```bash
  docker run -t --network host ghcr.io/zaproxy/zaproxy:stable zap-baseline.py -t https://raumstrom.de
  ```

  Nur gegen eigene Systeme ausführen. Das Ergebnis trägt die Technik in `docs/SECURITY-REPORT.md` nach. Bisher ist der Scan nicht gelaufen.
- [ ] **Abhängigkeiten prüfen** (Technik). Befehl `npm run audit` ohne Befunde der Stufen „High“ und „Critical“.
- [ ] **HSTS-Preload erwägen** (Betreiber, Technik). Die Website sendet heute `Strict-Transport-Security: max-age=63072000; includeSubDomains`. Die Aufnahme in die Preload-Liste der Browser ist eine Entscheidung: Sie braucht den Zusatz `preload` im Header und einen Eintrag bei hstspreload.org. Der Eintrag lässt sich nur schwer zurücknehmen. Erst entscheiden, wenn HTTPS dauerhaft läuft.
- [ ] **Testanfrage senden** (Betreiber). Siehe Abschnitt B.

## D. Optional: Grundriss-Erkennung mit KI (Mistral)

Die Funktion bleibt bis auf Weiteres aus. Sie schalten sie erst ein, wenn alle Punkte hier erledigt sind. Die Bedienoberfläche ist fertig. Sie erscheint im Raumplaner nur, wenn der Schalter gesetzt und der Schlüssel auf dem Server eingetragen ist. Die Schritte zum Prüfen stehen in `docs/DEPLOYMENT.md`, Abschnitt 7.

- [ ] **Mistral-Konto und AVV** (Betreiber, Rechtsprüfung). Schlüssel und Auftragsverarbeitungsvertrag mit Mistral besorgen. Die Verarbeitung findet in der EU statt. Das Modell `mistral-medium-2508` muss dort verfügbar sein.
- [ ] **Datenschutz-Abschnitt ergänzen** (Rechtsprüfung). Der Abschnitt „Optionale KI-Grundriss-Analyse (Mistral AI)“ erscheint erst mit dem Schalter. Firma, Anschrift, Verarbeitungsort und Speicherdauer bei Mistral ergänzen und prüfen lassen.
- [ ] **Einschalten** (Technik). Die Schritte stehen in `docs/DEPLOYMENT.md`, Abschnitt 7.

## E. Consent-Manager

- [ ] **Bleibt aus** (Betreiber). Die Website setzt keine einwilligungspflichtigen Dienste ein. Das Flag `consent_manager` in den Funktionen ist nur ein Platzhalter, eine Komponente dazu gibt es noch nicht. Siehe `docs/ANALYTICS.md`.

## F. Suchmaschinen und Verzeichnisse (nach dem Live-Gang)

- [ ] Google-Unternehmensprofil anlegen und bestätigen.
- [ ] Google Search Console einrichten (Nachweis per DNS-Eintrag) und die Sitemap einreichen.
- [ ] Bing Webmaster Tools und Bing Places einrichten.
- [ ] Entscheidung über KI-Crawler in `robots.txt` treffen (derzeit keine Regeln).
- [ ] Bewertungen nur von echten Kunden einholen.

Alle Schritte stehen ausführlich in `docs/SEO-START.md`.

## G. Aufräumen und Pflege

- [ ] **Sicherungs-Branches löschen** (Technik). Auf GitHub unter „Branches“ diese Einträge entfernen, sie enthalten den Stand von `main`:
  - `wip/phase4-planner`
  - `wip/phase5-planner-design`
  - `wip/phase6-planner-export`
  - `wip/phase6-backend-api`
  - `wip/phase6-architect`
  - `wip/phase6-fix-planner-export`
  - `wip/phase6-fix-architect`
- [ ] **Dependabot-Branches prüfen** (Technik): nicht blind mergen.
- [ ] **Sicherheitskontakt jährlich erneuern** (Technik). In `public/.well-known/security.txt` steht das Ablaufdatum `Expires` (derzeit 17.11.2027). Vor diesem Datum verlängern.
- [ ] **Diese Liste abschließen** (Betreiber). Alle Punkte oben müssen abgehakt sein. Offene Punkte nennen dann den Grund.

---

## Anhang: Mail-DNS Schritt für Schritt (SPF, DKIM, DMARC)

Mit diesen drei Einträgen landen Ihre Anfragen-Mails nicht im Spam-Ordner. Sie tragen die Einträge beim Anbieter ein, bei dem die Domain verwaltet wird. Das ist oft derselbe Anbieter, bei dem Sie die Domain gekauft haben. Die Verwaltung heißt dort „DNS“, „DNS-Einstellungen“ oder „Zone“.

**Was Sie vorher brauchen:**

- Die Domain `raumstrom.de` (Punkt 1).
- Zugang zur DNS-Verwaltung der Domain.
- Vom Mail-Anbieter (Punkt 7) drei Angaben:
  - die SPF-Angabe, meist `include:` mit einer Adresse des Anbieters,
  - den DKIM-Namen (Selector), zum Beispiel `s1`,
  - den DKIM-Schlüssel, eine lange Zeichenfolge.

**Wichtig zu den Platzhaltern:** Die Werte unten enthalten Stellen in Großbuchstaben mit Unterstrichen, zum Beispiel `HIER_ANBIETER_EINTRAGEN`. Diese Stellen ersetzen Sie durch die Angabe Ihres Mail-Anbieters. Der Mail-Anbieter steht noch nicht fest. Solange das so ist, legen Sie die Einträge noch nicht an.

### Schritt 1: SPF anlegen

Ein SPF-Eintrag legt fest, welche Server im Namen von `raumstrom.de` Mails verschicken dürfen.

| Feld | Eintragen |
|---|---|
| Typ | `TXT` |
| Name (Host) | `@` (manche Anbieter verlangen stattdessen das Feld leer oder `raumstrom.de`) |
| Wert | siehe Block unten |

```text
v=spf1 include:HIER_ANBIETER_EINTRAGEN -all
```

- Ersetzen Sie `HIER_ANBIETER_EINTRAGEN` durch die SPF-Angabe des Mail-Anbieters, zum Beispiel `include:spf.anbieter.example`. Den genauen Wert nennt der Anbieter.
- Es darf nur **ein** SPF-Eintrag für die Domain geben. Haben Sie schon einen, ergänzen Sie den bestehenden. Legen Sie keinen zweiten an.
- `-all` heißt: Nur die genannten Absender dürfen Mails im Namen der Domain senden. Nutzen Sie weitere Dienste (zum Beispiel einen Newsletter), müssen die ebenfalls in den Eintrag.
- `+all` ist verboten. Der Launch-Check blockiert dann.

### Schritt 2: DKIM anlegen

DKIM signiert Ihre Mails. Der Empfänger prüft die Signatur mit dem Schlüssel im DNS.

| Feld | Eintragen |
|---|---|
| Typ | `TXT` |
| Name (Host) | `HIER_SELECTOR._domainkey` (den Selector ersetzen, zum Beispiel `s1._domainkey`) |
| Wert | den vollständigen DKIM-Wert des Anbieters, meist beginnend mit `v=DKIM1; k=rsa; p=` |

- Kopieren Sie den Wert ganz. Keine Zeilenumbrüche und keine Leerzeichen am Anfang oder Ende.
- Die Anführungszeichen, die manche Anbieter anzeigen, gehören nicht zum Wert. Lassen Sie sie weg, außer das Eingabefeld verlangt sie.
- Den Selector tragen Sie zusätzlich in die `.env` auf dem Server ein:

  ```bash
  DKIM_SELECTOR=HIER_SELECTOR
  ```

  Mehrere Selectoren trennen Sie mit Komma. Der Wert in `.env` und der Name im DNS müssen gleich sein. Die technische Person setzt die Zeile in `.env` (Abschnitt C).

### Schritt 3: DMARC anlegen (Start)

DMARC legt fest, was mit Mails passiert, die SPF oder DKIM nicht bestehen. Der Start ist bewusst mild: Die Richtlinie `p=none` nur beobachtet und blockiert nichts.

| Feld | Eintragen |
|---|---|
| Typ | `TXT` |
| Name (Host) | `_dmarc` (manche Anbieter verlangen `_dmarc.raumstrom.de`) |
| Wert | siehe Block unten |

```text
v=DMARC1; p=none; rua=mailto:info@raumstrom.de
```

- `rua=` bestimmt die Adresse, an die Berichte gehen. Die Berichte kommen als Dateianhang (oft XML oder gepackt). Das ist normal.
- Der Launch-Check meldet `p=none` nur als Hinweis. Er blockiert den Build nicht.

**Nach 2 bis 4 Wochen umstellen.** Wenn die Berichte zeigen, dass Ihre echten Mails bestehen, ändern Sie den Eintrag auf:

```text
v=DMARC1; p=quarantine; rua=mailto:info@raumstrom.de
```

`p=reject` setzen Sie erst später und nur nach Rücksprache mit der technischen Person. Dann werden Fälschungen sofort abgelehnt.

### Schritt 4: Warten und prüfen

Änderungen im DNS brauchen Zeit. Meist wirken sie nach wenigen Minuten, manchmal erst nach 24 bis 48 Stunden.

Prüfen Sie im Terminal im Projektordner. Der Befehl braucht eine Internetverbindung:

```bash
npm run check:launch
```

Suchen Sie nach den Zeilen mit `[Mail-DNS]`. Diese Meldungen bedeuten:

| Meldung im Launch-Check | Was fehlt | Was Sie tun |
|---|---|---|
| `SPF fehlt` | Schritt 1 | SPF-Eintrag anlegen |
| `SPF: 2 Einträge für …` | Schritt 1 | Die Einträge zu einem zusammenfassen |
| `DMARC fehlt` | Schritt 3 | DMARC-Eintrag anlegen |
| `DKIM-Schlüssel fehlt unter …` | Schritt 2 | Selector und Schlüssel prüfen |
| `DKIM nicht geprüft: DKIM_SELECTOR nicht gesetzt` | nur Hinweis | Selector in `.env` eintragen |
| `DMARC für … steht auf p=none` | nur Hinweis | nach Schritt 3 umstellen |

Mit diesen Befehlen sehen Sie die Einträge direkt (Windows: in der Eingabeaufforderung, macOS und Linux: im Terminal):

```bash
nslookup -type=TXT raumstrom.de
```

```bash
nslookup -type=TXT _dmarc.raumstrom.de
```

Der Launch-Check ist das Maß. Erst wenn er bei Mail-DNS keine Punkte mehr meldet, gilt die Mail-Einrichtung als erledigt. Danach schicken Sie die Testanfrage aus Abschnitt B.
