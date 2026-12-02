# Launch-Checkliste

Stand: 02.12.2026. Diese Liste folgt Abschnitt 13 des Briefings und ergänzt die technischen Punkte. Hinter jedem Punkt steht, wer ihn erledigt:

- **Betreiber:** Sie selbst oder Ihr Dienstleister.
- **Technik:** Eine Person mit Server-Erfahrung (Entwickler oder Dienstleister).
- **Rechtsprüfung:** Rechtstexte-Service mit Abmahnschutz oder Anwalt.

Setzen Sie ein `x` in die Klammern, sobald ein Punkt erledigt ist: `- [x]`.

Der Launch-Check zeigt jederzeit den Stand der Platzhalter und Rechtstexte:

```bash
npm run check:launch
```

Ganz am Ende steht eine Zeile „Launch-Check: N offene Punkt(e)“. Erst bei 0 offenen Punkten baut der Produktions-Build durch. Die Liste aller offenen Inhalte steht zusätzlich in `PLATZHALTER.md`.

---

## A. Name, Domain, Recht und Verwaltung

- [ ] **Domain sichern** (Betreiber). Zum Beispiel raumstrom.de. Verfügbarkeit prüfen. Vorher Namensrecherche: Marken (DPMA), Handelsregister, Google Maps.
- [ ] **Rechtsform klären** (Betreiber, Rechtsprüfung). In `firma.yaml` steht die Rechtsform GbR mit zwei Gesellschaftern. Offen ist, ob die GbR ins Gesellschaftsregister eingetragen wird und ob die Angaben so bleiben.
- [ ] **Gewerbe anmelden** (Betreiber).
- [ ] **Handwerkskammer Unterfranken** (Betreiber, Rechtsprüfung):
  - Eintragungen klären (Handwerksrolle oder Verzeichnis zulassungsfreier Handwerke).
  - Werbeformulierungen und die Gewerke-Matrix prüfen lassen. Der Launch-Check nennt elf Gewerke mit `hinweis_hwk_geprueft: false` in `src/content/settings/gewerke.yaml`. Erst nach der Prüfung darf dort `true` stehen.
  - Offen ist noch: Sanitär/Heizung und Parkett als Partner-Gewerk aufnehmen oder weglassen.
- [ ] **Vertragsmodell festlegen** (Betreiber, Rechtsprüfung). Zwei Wege sind im Entwurf angelegt: RAUMSTROM als Vertragspartner mit Meister-Partnerbetrieben als Nachunternehmer (so ist der Entwurf geschrieben) oder Direktvertrag zwischen Kundin bzw. Kunde und Partnerbetrieb. Ob das erste Modell ohne eigene Eintragung in die Handwerksrolle zulässig ist, klären die Handwerkskammer Unterfranken oder ein Anwalt. Mitglieder der Handwerkskammer erhalten dort oft Muster-AGB. Danach § 4 der AGB („Ausführung durch Meister-Partnerbetriebe“) anpassen.
- [ ] **Kleinunternehmerregelung** (Betreiber). Gilt sie, muss der Satz in den AGB ersetzt werden (siehe Platzhalter in `src/content/legal/agb.md`).
- [ ] **Hoster buchen** (Betreiber). Deutscher Anbieter mit Server in Deutschland. Auftragsverarbeitungsvertrag (AVV) abschließen.
- [ ] **SMTP-Postfach einrichten** (Betreiber). Anbieter mit Sitz in der EU. AVV abschließen. Name und Anschrift des Anbieters in die Datenschutzerklärung eintragen.

## B. Inhalte und Rechtstexte

- [ ] **Firmendaten vollständig** (Betreiber) in `src/content/settings/firma.yaml`: Firmierung, Gesellschafter, Adresse, Telefon (Format +49…), E-Mail-Adressen, Empfänger der Anfragen, USt-IdNr., Wirtschafts-Identifikationsnummer (falls vorhanden), Handwerkskammer-Angaben, Versicherung, Erreichbarkeit, Einzugsgebiet.
- [ ] **Einzugsgebiet bestätigen oder bereinigen** (Betreiber). Jeder Ort in `firma.yaml` mit `bestaetigt: false` hält den Launch-Check an, auch wenn Sie den Ort gar nicht bedienen. Bedienen Sie den Ort wirklich: Kästchen „Ort wird tatsächlich bedient“ setzen. Bedienen Sie ihn nicht: Ort aus der Liste löschen. Seine Regionsseite bleibt auf Entwurf oder wird gelöscht. Bestätigte Orte erscheinen auf der Website (Fußzeile, Regionsseiten, Angaben für Suchmaschinen). Bestätigen Sie nur Orte, die Sie tatsächlich bedienen. Anleitung, Abschnitte 4.1 und 8.1.
- [ ] **Teamfotos und Referenzfotos** (Betreiber) per Keystatic hochladen oder in `src/assets/team/` ablegen. Alternativtexte ergänzen. Nur eigene Fotos oder lizenzfreie Bilder verwenden. Keine Stockfotos mit erkennbaren Personen.
- [ ] **Echtes Logo** (Betreiber, Technik). Die aktuellen Logo-Dateien sind ein Entwurf. Die finale Datei unter demselben Namen in `src/assets/brand/` ablegen. Die Regeln für Ersatzdateien stehen in `src/assets/brand/README.md`. Danach `public/favicon.svg` prüfen.
- [ ] **Rechtstexte prüfen lassen** (Rechtsprüfung). Alle Rechtstexte in `src/content/legal/` tragen den Vermerk „ENTWURF“. Der Vermerk darf erst entfernt werden, wenn die Prüfung abgeschlossen ist. Diese Punkte sind offen:
  - Impressum: alle Angaben nach § 5 DDG und § 18 Abs. 2 MStV, Verantwortliche für redaktionelle Inhalte.
  - Datenschutz: Name und Anschrift des Hosters, Speicherdauer der Server-Protokolle, Anbieter des Postfachs, Löschfristen, Weitergabe an Partnerbetriebe, BayLDA-Angaben (Anschrift und Website, am 18.11.2026 nicht geprüft).
  - AGB: Bindefrist für Angebote, Zahlungsziel, Vertragsmodell.
  - Widerruf: Belehrung und Muster-Widerrufsformular.
  - Barrierefreiheit: Ergebnis der Prüfung vor dem Launch eintragen. Bis dahin steht ein Platzhalter.
  - Cookie-Einstellungen: Schlüsselname des Planer-Entwurfs prüfen.
  - Hinweis: Die Kleinunternehmer-Regel, die Beschäftigtenzahl und die Hoster- und SMTP-Angaben beeinflussen die Texte.
- [ ] **Fachinhalte prüfen** (Rechtsprüfung, Betreiber). Ratgeber und FAQ enthalten Fachangaben (DIN 18015-3, § 19 NAV und § 14a EnWG, Prüffristen DGUV V3, Vinyl und Parkett). Vor einer Veröffentlichung gegen Primärquellen prüfen. Sichtbare Prüfvermerke bleiben, bis das erledigt ist.
- [ ] **Prüfbefugnis DGUV V3** (Betreiber). Nachweis (Ausbildung, Prüfschein, Aussteller) benennen und von der Handwerkskammer bestätigen lassen. Ein Platzhalter steht in `pruefservice-ladesaeulen.md` und im Ratgeber zu DGUV V3.
- [ ] **Denkmalschutz-Hinweise** (Betreiber). In den Regionen Gerolzhofen, Haßfurt und Werneck nur nach Rücksprache mit der Denkmalbehörde ergänzen. In Niederwerrn zuerst die Denkmalliste des Bayerischen Landesamts auswerten.
- [ ] **Keine Platzhalter mehr** (Betreiber). `npm run check:launch` listet sie alle. Der Wert muss stimmen, nicht nur ausgefüllt sein.

## C. Server und Technik

- [ ] **Server bereitstellen** (Technik). Docker installiert, Speicher und Netz wie in `docs/DEPLOYMENT.md` beschrieben.
- [ ] **`.env` anlegen** (Technik) aus `.env.example`. Nie in Git speichern.
- [ ] **Zwei getrennte Geheimnisse erzeugen** (Technik). `ALTCHA_HMAC_KEY` und `CSRF_SECRET` brauchen je mindestens 32 Zeichen und müssen verschieden sein. Gleiche Werte lassen den Server nicht starten. Befehl siehe `docs/DEPLOYMENT.md`, Abschnitt 5.
- [ ] **SMTP-Daten und Absender eintragen** (Technik): `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` (eine Adresse der eigenen Domain).
- [ ] **DKIM-Selektor eintragen** (Technik). Den Namen des Schlüssels erfragen Sie beim Mail-Anbieter. Er gehört in `DKIM_SELECTOR`.
- [ ] **Mail-DNS setzen** (Betreiber, Technik). Die drei Einträge sind Pflicht:
  - SPF: ein TXT-Eintrag mit `v=spf1 …` (genau einer pro Domain, Angaben vom Mail-Anbieter).
  - DKIM: der Schlüssel des Mail-Anbieters für den Selektor aus `DKIM_SELECTOR`.
  - DMARC: ein TXT-Eintrag unter `_dmarc.<domain>` mit `v=DMARC1; p=…`. Stand 02.12.2026 fehlen SPF und DMARC für die Domain. Der Launch-Check meldet das.
  - Nach dem Setzen mit Netz prüfen: `npm run check:launch`.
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
- [ ] **Testanfrage** (Betreiber). Einmal über das Kontaktformular eine Anfrage senden. Die Mail muss im Postfach ankommen und nicht im Spam-Ordner landen.
- [ ] **Sicherheitskontakt eintragen** (Betreiber). In `public/.well-known/security.txt` den Platzhalter in der Zeile `Contact:` durch eine Adresse ersetzen, z. B. `sicherheit@raumstrom.de`. Das Ablaufdatum (`Expires`, derzeit 17.11.2027) jährlich erneuern.

## D. Optional: Grundriss-Erkennung mit KI (Mistral)

Nur einschalten, wenn alle Punkte erledigt sind. Bis dahin bleibt die Funktion aus.

- [ ] **Oberfläche vorhanden.** Derzeit gibt es noch keine Bedienoberfläche für die Erkennung. Ohne sie bringt das Einschalten nichts. Deshalb vorerst aus lassen.
- [ ] **Mistral-Konto und AVV** (Betreiber, Rechtsprüfung). Auftragsverarbeitungsvertrag abschließen. Verfügbarkeit des Modells `mistral-medium-2508` in der EU-Region bestätigen. Ggf. Zero Data Retention vereinbaren.
- [ ] **Datenschutz-Abschnitt** (Rechtsprüfung). Der Abschnitt „Optionale KI-Grundriss-Analyse (Mistral AI)“ erscheint erst mit dem Flag. Firma, Anschrift, Verarbeitungsort und Speicherdauer beim Anbieter ergänzen und prüfen lassen.
- [ ] **Flag und Schlüssel** (Technik). In `src/content/settings/features.yaml` `floorplan_ai: true` setzen. In `.env` `MISTRAL_API_KEY` mit mindestens 16 Zeichen eintragen. Der Launch-Check meldet, wenn nur eines der beiden gesetzt ist.

## E. Consent-Manager

- [ ] **Bleibt aus** (Betreiber). Die Website setzt keine einwilligungspflichtigen Dienste ein. Das Flag `consent_manager` in `features.yaml` ist nur ein Platzhalter, eine Komponente dazu gibt es noch nicht. Siehe `docs/ANALYTICS.md`.

## F. Suchmaschinen und Verzeichnisse (nach dem Live-Gang)

- [ ] Google-Unternehmensprofil anlegen und bestätigen.
- [ ] Google Search Console einrichten (Nachweis per DNS-Eintrag) und die Sitemap einreichen.
- [ ] Bing Webmaster Tools und Bing Places einrichten.
- [ ] Entscheidung über KI-Crawler in `robots.txt` treffen (derzeit keine Regeln).
- [ ] Bewertungen nur von echten Kunden einholen.

Alle Schritte stehen ausführlich in `docs/SEO-START.md`.

## G. Aufräumen

- [ ] **Sicherungs-Branches löschen** (Technik). Auf GitHub unter „Branches“ diese Einträge entfernen, sie enthalten den Stand von `main`:
  - `wip/phase4-planner`
  - `wip/phase5-planner-design`
  - `wip/phase6-planner-export`
  - `wip/phase6-backend-api`
  - `wip/phase6-architect`
  - `wip/phase6-fix-planner-export`
  - `wip/phase6-fix-architect`
- [ ] **Dependabot-Branches prüfen** (Technik): nicht blind mergen.
- [ ] **Diese Liste abschließen** (Betreiber). Alle Punkte oben müssen abgehakt sein. Offene Punkte nennen dann den Grund.
