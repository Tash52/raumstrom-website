# Phase 6 · architect (kleiner Auftrag)

## Geändert
1. **MALLOC_ARENA_MAX**
   - `package.json`: `"start": "MALLOC_ARENA_MAX=${MALLOC_ARENA_MAX:-2} node server/server.mjs"` (POSIX-Shell; ein gesetzter Wert hat Vorrang).
   - `server/server.mjs`: unter Linux ohne `MALLOC_ARENA_MAX` ein Start-Hinweis im Log (kein Abbruch). glibc liest den Wert nur beim Prozessstart, daher kein Setzen zur Laufzeit.
   - **Für das Dockerfile (backend-api):** `ENV MALLOC_ARENA_MAX=2`, Start `node server/server.mjs`; Container-Limit `--memory=1g` (empfohlen 1,5 GB), Neustart-Richtlinie.
   - `docs/DEPLOYMENT.md` neu: Ablauf, Speicher (Pflicht ≥ 1 GB), Proxy/Instanz, Timeouts, Mail-DNS.
2. **Socket nach frühem 408**
   - Messung vorher (Node 22, reiner `http`-Server, Antwort 408 ohne Body zu lesen, Client sendet weiter 1 Byte/500 ms): Antwort trägt `Connection: keep-alive`, Socket nach 90 s noch offen (Node verwirft den Rest-Body, solange der Client sendet).
   - `server/early-close.mjs` (`closeAfterEarlyResponse`), in `server/server.mjs` für jede Anfrage: bei Status ≥ 400 und unvollständigem Body `Connection: close`; nach `finish` Halbschluss (`socket.end()`, Antwort kommt vollständig an) und nach 1 s `socket.destroy()`. Der Nachlauf verhindert ein TCP-RST, das bei ungelesenen Daten die Antwort beim Client verwerfen könnte.
   - Test `tests/unit/server-http.test.ts` („Socket nach frühem 408"): Fake-Handler `/api/langsam` antwortet 408 ohne Body zu lesen; Socket zu nach < 3 s (gemessen ~1,3 s), `Connection: close`, Antwort vollständig; 405 auf statischem Pfad ebenso; normale Anfragen behalten Keep-Alive. Ohne Fix schlagen beide Fälle fehl (Socket nach 15 s noch offen).
   - `headersTimeout` 10 s / `requestTimeout` 60 s bleiben (requestTimeout greift nach gesendeter Antwort nicht mehr, deshalb der eigene Schluss).
3. **SPF/DKIM/DMARC im Launch-Check**
   - `scripts/lib/mail-dns.mjs`: `absenderDomain` (MAIL_FROM, sonst `firma.domain`), `txtAbfrage` (DoH JSON, `https://cloudflare-dns.com/dns-query`, 5 s Timeout, geteilte TXT-Strings zusammengefügt, SERVFAIL = Fehler, NXDOMAIN = leer), `bewerteSpf/Dmarc/Dkim`, `pruefeMailDns`.
   - Offen (blockiert `npm run build`): SPF fehlt/mehrfach/`+all`/`all`; DMARC fehlt/mehrfach/ohne gültiges `p=`; DKIM-Schlüssel fehlt/widerrufen; ungültiger Selector.
   - Hinweis (blockiert nicht): kein `DKIM_SELECTOR`, DMARC `p=none`, SPF `?all` oder ohne `all`, Absender-Domain fremd zu `firma.domain`, DoH nicht erreichbar (Meldung mit Grund, z. B. `ENOTFOUND`/Zeitüberschreitung, und betroffenen Namen).
   - `runMailDnsCheck` in `scripts/lib/launch-check.mjs` (liest `.env` + Umgebung wie Abschnitt 6), Findings `art: 'Mail-DNS'`, nicht in `PLATZHALTER.md`.
   - `scripts/check-launch.mjs`: DNS nur im vollen Check (ohne `--allow-placeholders`) oder mit `--dns`; `LAUNCH_DNS=aus` schaltet ab. Staging-Build, E2E und `npm run platzhalter` bleiben offline und deterministisch.
   - `DKIM_SELECTOR` in `.env.example` und `envSchema` (optional).
   - Test `tests/unit/mail-dns.test.ts` (DoH gemockt, prüft dass nur der DoH-Host angefragt wird); `launch-check.test.ts` CLI-Test mit `LAUNCH_DNS=aus`.
   - Live gegen cloudflare-dns.com ausgeführt: raumstrom.de hat derzeit weder SPF noch DMARC (2 offene Punkte), DKIM-Hinweis.
4. **CLAUDE.md** (74 Zeilen): `npm start`/DEPLOYMENT, Launch-Check-DNS, Planer-Versand (Verweis auf `planer-schnittstelle.ts`, `/planer/ansehen`, Entwurf nur auf Klick, Mistral-Modus B hinter `FLOORPLAN_AI=false`), early-close.

## Geprüft
- `npm test`: 32 Dateien, 501 Tests grün; Hook-Test 7/7.
- `npm run check`: 0 Fehler. `npm run scan:wording`: sauber.
- Kein Build ausgeführt (keine Build-relevanten Änderungen außer Launch-Check-CLI; `check-launch.mjs --allow-placeholders` live: Exit 0).

## Offen / Risiken
- `docs/DEPLOYMENT.md` neu angelegt; falls backend-api parallel eine eigene anlegt, beim Merge zusammenführen.
- Die CLAUDE.md-Zeile zum Planer-Versand ist nur ein Verweis; Teilnamen gegen die fertige `planer-schnittstelle.ts` gegenlesen. Unklar, ob `FLOORPLAN_AI` eine Umgebungsvariable oder `features.floorplan_ai` meint; bei Bedarf angleichen.
- `npm start` nutzt POSIX-Syntax (Windows-Betrieb nicht vorgesehen).
- CI-Schritt „Production build must refuse" fragt jetzt DNS ab (GitHub-Runner haben Netz; bei Ausfall nur Hinweis).

## Nacharbeiten nach dem Merge (architect)
- CLAUDE.md (77 Zeilen): Planer-Versand (Vertrag `planer-schnittstelle.ts`, `planer-ablauf.ts`, Prüfer `uploads/{projekt-json,glb,pdf}.ts`, `planer-mails.ts`), Planer-Export `src/lib/export/` + `src/islands/planner/export/`, Viewer, `bild-verkleinern.ts`/`hochladen.ts`, Modus B `/api/floorplan/analyze` (`grundriss-ki-schnittstelle.ts`, `kiAktiv`), `BYTE_BUDGET`/Annahme-Pools, Dockerfile/compose.prod.yml. Veraltetes „`FLOORPLAN_AI=false`" ersetzt.
- `docs/DEPLOYMENT.md`: Abschnitte Docker und Grundriss-KI.
- Launch-Check: `pruefeGrundrissKi` (Flag ohne Key bzw. Key < 16 Zeichen offen, gleiche Regel wie `kiAktiv`), `runLaunchHinweise` (Key ohne Flag nur Hinweis, in `check-launch.mjs` ausgegeben); 4 Tests in `launch-check.test.ts`. `.env.example`-Kommentar zu `MISTRAL_API_KEY` präzisiert.
- Geprüft: `npm test` 43 Dateien / 581 Tests grün, Hook 7/7; `npm run check` 0 Fehler.
- **Offen (Docker, backend-api + architect):** Im Build-Container fehlen `.env`/Secrets, daher meldet der Launch-Check im Produktions-`docker build` die Pflicht-Secrets als offen und der Build bricht ab (lokal nachgestellt). Vorschlag: Secret-Prüfung im Launch-Check per Build-Variable auf den Laufzeitstart verschieben (Server ist ohnehin fail-secure), Dockerfile setzt sie; nicht ohne Abstimmung umgesetzt. In DEPLOYMENT.md als offen vermerkt.

## Fix-Runde nach der Abnahme (architect)
- Launch-Check: `LAUNCH_SECRETS=laufzeit` (nur echte Build-Umgebung, nicht `.env`) überspringt Pflicht-Secrets und MISTRAL-Prüfung, alles andere bleibt aktiv; Hinweis mit `!!!`, anderer Wert fatal, `--write-platzhalter` gesperrt. Server-Start ohne Secrets → Exit 1 bestätigt und getestet. 6 Tests in `launch-check.test.ts`. Docker-Punkt damit gelöst, sobald backend-api `ENV LAUNCH_SECRETS=laufzeit` in der Build-Stufe setzt.
- `docs/DEPLOYMENT.md`: Abschnitt „Secrets im Build", Container-Limit 1,5 GB als Vorgabe (P6-M-2). **backend-api:** `compose.prod.yml` (`mem_limit: 1g`) und Dockerfile-Kopf (`--memory=1g`) auf 1536m ziehen.
- E2E (P6-I-6): `E2E_MAILPIT_SMTP`/`E2E_MAILPIT_API` (Standard 1025/8025) in `umgebung.ts`, `compose.test.yml` und Compose-Projekt je Portpaar; Specs nutzen ohnehin `MAILPIT_API`. `seiten.spec.ts` liest `DIST` (E2E_DIST) statt `dist/`.
- `tests/e2e/hilfen/mail-emulator.mjs` (QA-Vorlage aufgeräumt: nur 127.0.0.1, STARTTLS vor AUTH/MAIL/RCPT/DATA, Puffer nach STARTTLS verworfen, AUTH PLAIN zweistufig, Größen-/Zeilenlimits, keine Plattendateien, 500 Nachrichten). `E2E_MAILPIT=emulator` startet ihn im Global-Setup auf freien Ports; Unit-Test `mail-emulator.test.ts` (nodemailer mit Zertifikatsprüfung). CI unverändert mit Mailpit.
- Geprüft: `npm test` 44 Dateien / 589 Tests + Hook 7/7; `npm run check` 0 Fehler; `build:staging` ok; `E2E_MAILPIT=emulator E2E_PORT=47391`: 241 bestanden, 5 übersprungen, 2 fehlgeschlagen. Alle Mail-Tests (Kontakt, Planer, Planer-Export-UI) grün.
- Die 2 Fehler (chromium reproduzierbar, mobil einmal): `kontakt-api.spec.ts:197` „Ohne JavaScript …“. `check({force:true})` auf `#feld-einwilligung` ändert den Zustand nicht. Der Fehler tritt vor jedem Mailkontakt auf und hängt nicht am Emulator (backend-api prüfen).
