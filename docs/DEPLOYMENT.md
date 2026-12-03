# Betrieb und Veröffentlichung (Deployment)

Stand: 02.12.2026. Pflege: `architect` (Server, Launch-Check), `backend-api` (Docker-Image und Compose-Datei).

Diese Anleitung richtet sich an die Person, die den Server einrichtet und betreibt. Sie braucht Grundkenntnisse in Linux, Docker und Webservern. Die Schritte in der Launch-Checkliste (`docs/LAUNCH-CHECKLISTE.md`) fassen alles zusammen, was vor dem Start erledigt sein muss.

## Was läuft auf dem Server

- Die Website besteht aus fertigen Seiten (statisch) und einem kleinen Server. Der Server beantwortet nur die Formulare unter `/api/…` (Kontakt, Raumplaner, optional Grundriss-Erkennung) und die Gesundheitsprüfung `/healthz`.
- Der Server läuft als **ein einziger Prozess**. Er zählt Anfragen und Speicher im eigenen Arbeitsspeicher. Deshalb nie mehrere Kopien gleichzeitig starten.
- Vor dem Server steht ein **Reverse-Proxy mit HTTPS** (z. B. nginx oder Caddy). Nur der Proxy spricht mit der Außenwelt.
- Der Server schreibt keine Dateien. Hochgeladene Fotos bleiben im Speicher und werden nach der Verarbeitung verworfen.

## 1. Vor dem ersten Start

Alle Punkte müssen erledigt sein. Die Launch-Checkliste führt sie auf.

1. Abhängigkeiten installieren:

   ```bash
   npm ci
   ```

2. Die Umgebungsdatei `.env` anlegen. Sie wird aus der Vorlage `.env.example` im Projektstamm kopiert:

   ```bash
   cp .env.example .env
   ```

   Danach tragen Sie die Werte in `.env` ein. Die Vorlage erklärt jede Variable. Die Zufallswerte für die Geheimnisse erzeugen Sie wie in Abschnitt 5 beschrieben. Die Datei wird nie in Git gespeichert und nie an Dritte weitergegeben.

   Der Launch-Check (Schritt 3) und der Server lesen diese Datei. Ohne sie melden beide fehlende Werte.

3. Launch-Check ausführen. Er listet alle offenen Punkte. Am Ende steht „Launch-Check: 0 offene Punkt(e)“, wenn alles erledigt ist:

   ```bash
   npm run check:launch
   ```

4. Produktions-Build erstellen. Der Build bricht ab, solange der Launch-Check offene Punkte meldet:

   ```bash
   npm run build
   ```

5. Server starten (ohne Docker). Der Server startet nicht, solange ein Pflichtwert in `.env` fehlt oder noch ein Platzhalter steht. Das ist gewollt.

   ```bash
   npm start
   ```

   `npm start` setzt die Speichereinstellung `MALLOC_ARENA_MAX=2` automatisch, falls sie nicht schon gesetzt ist. Echte Umgebungsvariablen haben Vorrang vor der Datei `.env`.

## 2. Speicher (Pflicht)

- **Speichereinstellung `MALLOC_ARENA_MAX=2`.** Sie begrenzt, wie viel Speicher der Prozess beim Verarbeiten paralleler Fotos (HEIC, große JPEG und PNG) belegt. Laut Messung sinkt die Spitze dadurch um etwa 110 MB.
  - Der Wert wird nur beim Start des Prozesses gelesen. Er muss deshalb in der Umgebung stehen, nicht später.
  - `npm start` setzt ihn. Im Container steht er im Dockerfile. Bei systemd: `Environment=MALLOC_ARENA_MAX=2`.
  - Fehlt er unter Linux, schreibt der Server beim Start einen Hinweis ins Protokoll.

- **Speicherlimit des Containers: 1,5 GB (1536 MB).** Das ist die Vorgabe. Wird das Limit überschritten, beendet Docker den Server sofort. Danach sind Begrenzungen und Schutzmechanismen vergessen und laufende Anfragen gehen verloren.
  - Gemessen wurde der Prozess direkt auf dem Host, bei einer Mischlast aus 4 Planer-Anfragen in Maximalgröße und 12 Kontakt-Anfragen plus Angriffswellen. Der Spitzenwert lag bei 623 bis 649 MB. Der Container zählt zusätzlich Datei-Cache und die Bildbibliothek mit. Deshalb liegt der Container-Wert höher.
  - Gemeinsames Speicherbudget: Alle Uploads (Kontakt, Raumplaner, Grundriss-Erkennung) teilen sich 128 MiB für Anfragen, die noch nicht fertig verarbeitet sind. Was darüber hinaus kommt, wartet oder wird mit 503 abgelehnt. Der Server belegt dadurch nicht unbegrenzt Speicher.
  - **Limit auf 1 GB senken** erst, wenn beide Bedingungen nach einem echten Container-Lauf unter Last erfüllt sind:
    1. `docker stats` zeigt während der Last dauerhaft unter 900 MB in der Spalte „MEM USAGE“.
    2. Im Container meldet `cat /sys/fs/cgroup/memory.events` die Zeile `oom_kill 0`.
  - Im Betrieb ab und zu nachsehen. Steigt `oom_kill` über 0, Limit wieder auf 1536 MB anheben und `backend-api` informieren.

- **Neustart-Regel setzen:** `--restart=unless-stopped` (Docker) bzw. `Restart=on-failure` (systemd).

## 3. Netz und Reverse-Proxy

- **Der Proxy übernimmt HTTPS.** Der Proxy setzt `Host` und `X-Forwarded-Proto: https`. Dann steht in `.env`: `TRUST_PROXY=true`.
- **Ohne Proxy** steht `TRUST_PROXY=false`. Der Server entfernt dann alle Header `X-Forwarded-*` und `Forwarded`, die ein Besucher mitschickt.
- **Wichtig:** Mit `TRUST_PROXY=true` vertraut der Server diesen Headern. Der Proxy muss sie deshalb selbst setzen und Werte von Besuchern überschreiben. Er darf sie nie unverändert durchreichen. Das Beispiel für nginx unten zeigt, wie es geht.
  - `X-Forwarded-Host`: Host der Anfrage.
  - `X-Forwarded-Proto`: `https`.
  - `X-Forwarded-For`: Adresse des Besuchers.
  - `Forwarded` leeren. `X-Forwarded-Port` und `X-Forwarded-Prefix` nicht vom Besucher übernehmen.

  Beispiel für nginx (im Abschnitt `location /`). Die ersten vier Zeilen legen Größe und Zeitgrenzen fest. Der nginx-Standard von 1 MB würde Fotos und Planer-Dateien mit Fehler 413 abweisen:

  ```nginx
  client_max_body_size 26m;
  proxy_request_buffering off;
  proxy_read_timeout 65s;
  proxy_send_timeout 65s;

  proxy_set_header Host              $host;
  proxy_set_header X-Forwarded-Host  $host;
  proxy_set_header X-Forwarded-Proto https;
  proxy_set_header X-Forwarded-For   $remote_addr;
  proxy_set_header X-Forwarded-Port  "";
  proxy_set_header X-Forwarded-Prefix "";
  proxy_set_header Forwarded         "";
  ```

  Was die Zeilen bedeuten:
  - `client_max_body_size 26m`: größte erlaubte Anfrage. Der Planer lässt 25 MiB zu, der Kontakt bis 20 MB Fotos plus Text.
  - `proxy_request_buffering off`: nginx leitet den Upload sofort weiter, statt ihn zuerst auf die Festplatte zu schreiben. So greifen die Schutzmechanismen des Servers (Speicherbudget, Abbruch bei zu langsamem Upload).
  - `proxy_read_timeout` und `proxy_send_timeout`: 65 Sekunden. Der Server beantwortet jede Anfrage spätestens nach 60 Sekunden. Der Proxy darf nicht früher abbrechen. Werte unter 60 Sekunden sind falsch.

  Beispiel für Caddy (Version 2). Caddy setzt die Header selbst und verwirft Werte von Besuchern, solange `trusted_proxies` nicht gesetzt ist. Diese Einstellung nicht ändern. Die Größengrenze setzt der Block `request_body`:

  ```caddyfile
  raumstrom.de, www.raumstrom.de {
    request_body {
      max_size 26MiB
    }
    reverse_proxy 127.0.0.1:8080 {
      header_up X-Forwarded-Host {host}
      header_up X-Forwarded-For {remote_host}
      header_up -Forwarded
    }
  }
  ```

  Caddy hat standardmäßig keine kurze Zeitgrenze für Anfragen. Diese Zeitgrenze also nicht selbst verkürzen. Nach dem Einrichten die Datei mit `caddy validate` prüfen lassen, wenn Caddy installiert ist.

- **Proxy-Test.** Nach der Einrichtung einmal prüfen, dass der Server fremde Header nicht übernimmt. Der Befehl schickt absichtlich falsche Werte mit:

  ```bash
  curl -H 'X-Forwarded-Host: evil.example' -H 'X-Forwarded-For: 1.2.3.4' https://raumstrom.de/
  ```

  Im Proxy-Protokoll oder per Mitschnitt auf `127.0.0.1:8080` darf beim Server weder der fremde Host noch die fremde Adresse ankommen.

- **Zeitgrenzen.**
  - Der Server wartet auf die Kopfzeilen einer Anfrage 10 Sekunden, auf die ganze Anfrage 60 Sekunden. Eine bestehende, untätige Verbindung hält er 5 Sekunden offen.
  - Die Zeitgrenzen des Proxys dürfen nicht unter 60 Sekunden liegen.
  - Das Upload-Limit des Proxys muss mindestens 26 MB betragen (der Planer lässt 25 MiB zu).
- **Frühe Fehlerantworten.** Antwortet der Server vor dem vollständigen Upload (408 bei zu langsamem Upload, 413 bei zu großen Dateien, 405 bei falscher Methode), schließt er die Verbindung nach einer Sekunde. Das bremst Angriffe aus, die Daten endlos senden.
- **Eine Instanz.** Begrenzung der Anfragen, Speicherbudget und Schutz gegen Wiederholung liegen im Speicher des Prozesses. Mit mehreren Instanzen greifen sie nicht mehr.

## 4. Mail-DNS (SPF, DKIM, DMARC)

Ohne diese drei Einträge landen Anfragen aus dem Formular oft im Spam-Ordner.

Die Einträge mit Schritt-für-Schritt-Anleitung und Werten zum Kopieren stehen im Anhang „Mail-DNS Schritt für Schritt“ in `docs/LAUNCH-CHECKLISTE.md`. Hier stehen die technischen Hinweise.

- `DKIM_SELECTOR` in `.env` setzen (Name des Schlüssels beim Mail-Anbieter). Der Launch-Check liest ihn aus `.env`.
- Die Platzhalter für den Mail-Anbieter (SPF-Angabe, DKIM-Selector) bleiben, bis der Anbieter feststeht.

- `npm run check:launch` prüft SPF, DKIM und DMARC der Absender-Domain. Die Domain stammt aus `MAIL_FROM`, sonst aus `firma.yaml`. Die Abfrage läuft über `https://cloudflare-dns.com/dns-query`.
- Fehlt ein Eintrag oder ist er ungültig (z. B. kein oder doppeltes SPF, `+all`, kein DMARC, fehlender DKIM-Schlüssel), blockiert das den Produktions-Build.
- Nur Hinweise, sie blockieren nicht:
  - `DKIM_SELECTOR` ist nicht gesetzt. Er steht in `.env` und ist der Name des Schlüssels beim Mail-Anbieter. Mehrere Selektoren werden mit Komma getrennt.
  - DMARC mit `p=none`.
  - SPF mit `?all`.
  - DNS nicht erreichbar.
- Ohne Netz: `LAUNCH_DNS=aus` schaltet die DNS-Abfrage ab. Dann den Check vor dem Launch mit Netz wiederholen.
- Beim Staging-Build (`build:staging`) und bei `npm run platzhalter` wird kein DNS abgefragt.

## 5. Secrets (Geheimnisse)

- In `.env` stehen mindestens diese Werte. Jeder Wert ist ein eigenes Geheimnis:
  - `ALTCHA_HMAC_KEY`: Schlüssel für den Spam-Schutz, mindestens 32 Zeichen.
  - `CSRF_SECRET`: Schlüssel für das Formular-Token, mindestens 32 Zeichen. **Muss sich von `ALTCHA_HMAC_KEY` unterscheiden.** Gleiche Werte lassen den Server nicht starten.
  - `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` für den Mailversand.
  - `MAIL_FROM`: Absender, eine Adresse der eigenen Domain.
- Zufällige Werte erzeugen (Ausgabe ist 64 Zeichen lang, das reicht). Den Befehl für jeden Schlüssel neu ausführen:

  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```

- **Build ohne Secrets.** Beim `docker build` gibt es bewusst keine `.env` und keine Secrets. Das Dockerfile setzt deshalb `LAUNCH_SECRETS=laufzeit`. Dann überspringt der Launch-Check nur die Prüfung der Server-Secrets. Alle anderen Punkte (Platzhalter, Rechtstexte, Installateurverzeichnis, Domain, Mail-DNS) bleiben aktiv.
  - Erlaubt sind `laufzeit` oder ein leerer Wert (dann gilt die volle Prüfung). Andere Werte brechen den Build ab.
  - Die Prüfung übernimmt dann der Server beim Start. Fehlt ein Pflicht-Secret oder ist es ein Platzhalter, bricht der Start mit Fehlercode 1 ab.
  - Secrets nie als Build-Argument (`--build-arg`) übergeben. Sie blieben sonst in der Image-Geschichte.
- Nach jedem Start prüfen, dass der Container läuft: `GET /healthz` antwortet mit Erfolg.

## 6. Docker-Image

- Dateien im Projekt:
  - `Dockerfile`: drei Stufen. Die erste baut die Website, die zweite installiert nur die Pakete für den Betrieb, die dritte ist das Laufzeit-Image. Es basiert auf `node:22.23.4-bookworm-slim`, hat kein npm und läuft als Benutzer `node`. Alle Dateien gehören root und sind nur lesbar.
  - `.dockerignore`: hält `.env`, Schlüssel, Git, Tests und Dokumentation aus dem Image.
  - `compose.prod.yml`: Beispiel für den Betrieb mit Docker Compose.
- Image bauen. Der Befehl bricht ab, solange der Launch-Check offene Punkte meldet:

  ```bash
  docker build -t raumstrom-website .
  ```

  Für eine Testversion mit Platzhaltern (Staging-Image):

  ```bash
  docker build --build-arg BUILD_SCRIPT=build:staging -t raumstrom-website:staging .
  ```

  Das Staging-Image schickt Anfragen (Kontakt und Raumplaner) an die Adresse `MAIL_TO_STAGING` aus `.env`, wenn sie gesetzt ist. Der Wert hat Vorrang vor `kontakt.anfragen_empfaenger` in den Firmendaten. Ist `MAIL_TO_STAGING` leer, geht die Anfrage an die Adresse in den Firmendaten, also an `info@raumstrom.de`. Ist dort noch ein Platzhalter und `MAIL_TO_STAGING` leer, nimmt der Server keine Anfrage an (Antwort 503).

  Das Produktions-Image ignoriert `MAIL_TO_STAGING` vollständig. Es sendet nur an die Adresse aus den Firmendaten. Steht die Variable trotzdem in der `.env` eines Produktionsservers, schreibt der Server beim ersten Formularaufruf einen Hinweis ins Protokoll. Die Adresse steht nicht darin.

  Regel für Sie: Auf Testservern `MAIL_TO_STAGING` auf eine Testadresse setzen. Auf dem Produktionsserver die Zeile leer lassen.

  Ohne Netz im Build-Rechner:

  ```bash
  docker build --build-arg LAUNCH_DNS=aus -t raumstrom-website .
  ```

  Die Mail-DNS dann vor dem Launch einmal mit Netz prüfen (`npm run check:launch`).

- Starten mit Compose:

  ```bash
  docker compose -f compose.prod.yml up -d --build
  ```

- Starten mit Docker (ein Befehl, alle Schutzeinstellungen enthalten):

  ```bash
  docker run --name raumstrom-website --read-only --tmpfs /tmp:rw,noexec,nosuid,size=64m --memory=1536m --memory-swap=1536m --restart=unless-stopped --cap-drop=ALL --security-opt=no-new-privileges --pids-limit=256 --log-opt max-size=10m --log-opt max-file=3 --env-file .env -e HOST=0.0.0.0 -p 127.0.0.1:8080:8080 raumstrom-website
  ```

  Wichtig: `-e HOST=0.0.0.0` gehört in den Befehl. In `.env` steht `HOST=127.0.0.1` (Vorlage für den Betrieb ohne Docker). Ohne den Zusatz hört der Server im Container nur auf seiner eigenen Loopback-Adresse. Dann meldet Docker den Container als gesund, aber der Proxy erreicht ihn nicht. Den Wert `HOST` in `.env` für Docker nicht ändern, der Zusatz `-e` reicht.

- Was die Einstellungen bedeuten:
  - Der Name `raumstrom-website` hilft bei den Befehlen für Protokoll und Status unten.
  - Dateisystem nur lesbar, nur `/tmp` ist beschreibbar (im Arbeitsspeicher).
  - Der Container bekommt 1,5 GB Speicher und höchstens 256 Prozesse oder Threads.
  - Die Protokolle werden gedreht (3 Dateien mit je 10 MB). Sie enthalten keine personenbezogenen Daten.
  - Der Port 8080 ist nur auf `127.0.0.1` veröffentlicht. Von außen erreicht man ihn nur über den Proxy.
  - Im Container hört der Server auf `0.0.0.0` und Port 8080. Mit Compose setzt `compose.prod.yml` das selbst. Beim Befehl `docker run` sorgt `-e HOST=0.0.0.0` dafür.
- Gesundheitsprüfung: `GET /healthz` (im Image und in Compose eingebaut). Der Server beantwortet sie vor allen anderen Routen.
- **Basis-Image prüfen.** Das Dockerfile nennt das Basis-Image mit Version und Digest (eindeutiger Fingerabdruck). Der Digest wurde am 01.12.2026 aus Docker Hub gelesen. Vor dem ersten Live-Betrieb einmal gegenprüfen:

  ```bash
  docker buildx imagetools inspect node:22.23.4-bookworm-slim --format '{{json .Manifest.Digest}}'
  ```

  Der Wert muss mit dem Digest in der Zeile `FROM node:22.23.4-bookworm-slim@sha256:…` im Dockerfile übereinstimmen. Dasselbe gilt für das Mailpit-Image in `compose.test.yml` (nur für Tests, nicht im Produktivbetrieb).
- **Pflege.** Dependabot (automatische Updates, `.github/dependabot.yml`) hebt Version und Digest gemeinsam an, nur innerhalb von Node 22. Offene Dependabot-Pull-Requests prüfen und nicht blind übernehmen.
- **Erster echter Lauf.** Der erste `docker build` und ein Lauf unter Last wurden bisher nicht ausgeführt, weil in der Entwicklungsumgebung kein Docker verfügbar war. Beides beim Betreiber bzw. in der CI durchführen und die Ergebnisse in `docs/LAUNCH-CHECKLISTE.md` festhalten.

## 7. Grundriss-Erkennung mit KI (optional, Mistral)

Die Funktion ist aus. Sie wird nur aktiv, wenn beide Bedingungen erfüllt sind:

- Der Schalter **KI-Grundrissanalyse (Modus B)** ist gesetzt. Sie finden ihn in Keystatic unter **Funktionen**. Gleichbedeutend ist `floorplan_ai: true` in `src/content/settings/features.yaml`.
- In `.env` steht `MISTRAL_API_KEY` mit mindestens 16 Zeichen.

Ohne beides antwortet `/api/floorplan/analyze` mit 404. Der Launch-Check meldet: Schalter gesetzt ohne Schlüssel ist ein offener Punkt. Schlüssel ohne Schalter ist nur ein Hinweis.

### 7.1 Einschalten

Gehen Sie in dieser Reihenfolge vor. Vorher müssen der Mistral-Vertrag (AVV) und der Datenschutz-Abschnitt geklärt sein (Abschnitt D in `docs/LAUNCH-CHECKLISTE.md`).

1. Schlüssel in `.env` eintragen (ersetzen Sie den Platzhalter durch Ihren Schlüssel):

   ```text
   MISTRAL_API_KEY=HIER_IHREN_SCHLUESSEL
   ```

2. Schalter setzen: In Keystatic unter **Funktionen** das Kästchen **KI-Grundrissanalyse (Modus B)** setzen und **Save** klicken.
3. Neuen Stand bauen und den Server neu starten. Dafür gilt der Abschnitt „Neuen Stand ausrollen“. Der Schalter wirkt erst nach dem neuen Build.
4. Prüfen: Im Browser die Datenschutzerklärung öffnen. Dort erscheint der Abschnitt „Optionale KI-Grundriss-Analyse (Mistral AI)“.
5. Im Raumplaner prüfen: Öffnen Sie `/raumplaner/` im Browser. Laden Sie einen Grundriss hoch und wechseln Sie zur Ansicht „2D-Plan“. Danach erscheint in der Seitenleiste der Bereich „Grundriss erkennen“ mit der Kennzeichnung „KI-Funktion“. Die Erkennung startet erst, wenn Sie den Maßstab festgelegt haben. Erscheint der Bereich nicht, prüfen Sie Schalter und Schlüssel.

### 7.2 Ausschalten

1. In Keystatic unter **Funktionen** das Kästchen **KI-Grundrissanalyse (Modus B)** entfernen und **Save** klicken.
2. Neuen Stand bauen und den Server neu starten (wie in 7.1, Schritt 3).

Der Schlüssel in `.env` darf bleiben. Ohne gesetzten Schalter bleibt die Funktion aus. Entfernen Sie den Schlüssel, wenn Sie die Funktion dauerhaft nicht mehr nutzen wollen.

## Neuen Stand ausrollen

Ein Push auf `main` ändert die Website auf dem Server nicht. Es gibt keinen automatischen Versand (der Workflow in `.github/workflows/ci.yml` prüft nur, er stellt nichts bereit). Der neue Stand kommt erst online, wenn Sie auf dem Server die Schritte unten ausführen.

Vorher gilt:

- Der Server ist im Projektordner, also dort, wo `compose.prod.yml` (mit Docker) bzw. `package.json` liegt.
- Die Datei `.env` bleibt auf dem Server. Sie gehört nicht ins Git. Ohne `.env` startet der Container nicht (Compose liest sie beim Start).
- Im Projektordner dürfen keine eigenen Änderungen liegen. Prüfen Sie das mit `git status`. Bei Änderungen fragen Sie zuerst die technische Person, statt `git pull` zu erzwingen.

Die Befehle sind je nach Betriebsart verschieden. Wählen Sie den Abschnitt, der bei Ihnen gilt.

### Variante A: mit Docker (Compose)

1. Neuen Stand holen:

   ```bash
   git pull
   ```

2. Neues Image bauen. Der laufende Server bleibt dabei in Betrieb. Der Build bricht ab, solange der Launch-Check offene Punkte meldet. Dann läuft die alte Version weiter:

   ```bash
   docker compose -f compose.prod.yml build
   ```

3. Container mit dem neuen Image neu starten. Dabei gibt es nur einen kurzen Halt:

   ```bash
   docker compose -f compose.prod.yml up -d
   ```

4. Gesundheitsprüfung. Die Antwort muss `ok` lauten:

   ```bash
   curl -s http://127.0.0.1:8080/healthz
   ```

   Danach zeigt dieser Befehl den Status des Containers. Nach kurzer Zeit steht dort `(healthy)`:

   ```bash
   docker compose -f compose.prod.yml ps
   ```

5. Bei Fehlern die letzten Protokollzeilen ansehen:

   ```bash
   docker compose -f compose.prod.yml logs --tail 50
   ```

### Variante B: ohne Docker

1. Neuen Stand holen:

   ```bash
   git pull
   ```

2. Abhängigkeiten installieren (mit den genauen Versionen aus `package.json`):

   ```bash
   npm ci
   ```

3. Produktions-Build erstellen. Der Build bricht ab, solange der Launch-Check offene Punkte meldet. Dann läuft die alte Version weiter:

   ```bash
   npm run build
   ```

4. Server neu starten. Beenden Sie zuerst den laufenden Server (im Terminal mit Strg + C, bzw. den Dienst über Ihren Systemdienst stoppen). Starten Sie ihn dann neu:

   ```bash
   npm start
   ```

5. Gesundheitsprüfung. Ersetzen Sie `8080` durch den Wert von `PORT` in `.env`, falls Sie einen anderen gesetzt haben:

   ```bash
   curl -s http://127.0.0.1:8080/healthz
   ```

   Die Antwort muss `ok` lauten.

### Nach dem Ausrollen

- Prüfen Sie die Website einmal im Browser über die echte Domain. Achten Sie auf HTTPS.
- Stimmt etwas nicht, sichern Sie die Protokolle und informieren Sie die technische Person. Rollen Sie nicht eigenmächtig auf einen älteren Stand zurück, sonst weiß niemand mehr, welcher Stand läuft.

## Probleme und erste Hilfe

| Was Sie sehen | Was zu tun ist |
|---|---|
| Server startet nicht, Meldung „Start abgebrochen … Fehlende oder ungültige Umgebungsvariablen“ | `.env` prüfen: Pflichtwerte gesetzt, Schlüssel mindestens 32 Zeichen, `CSRF_SECRET` und `ALTCHA_HMAC_KEY` verschieden, keine Platzhalter mehr. Die Meldung nennt nur die Namen der Variablen, nie die Werte. |
| `npm run build` oder `docker build` bricht ab | `npm run check:launch` zeigt, was offen ist. Erst dann erneut bauen. |
| Formulare antworten mit 503 oder 429 | Viele Anfragen oder Uploads gleichzeitig. Kurz warten. Bleibt das so, Protokolle prüfen und `backend-api` informieren. |
| Container startet ständig neu | `docker stats` und `cat /sys/fs/cgroup/memory.events` prüfen (Speicherlimit, `oom_kill`). Protokoll ansehen: bei `docker run` mit `docker logs raumstrom-website`, bei Compose mit `docker compose -f compose.prod.yml logs --tail 100`. |
| Container läuft (`healthy`), aber `/healthz` über den Proxy oder `127.0.0.1:8080` antwortet nicht | Beim Befehl `docker run` fehlt `-e HOST=0.0.0.0`. Den alten Container beenden und entfernen, dann den Befehl aus Abschnitt 6 mit dem Zusatz erneut ausführen. |
| Mail-Anfragen kommen nicht an | SMTP-Daten in `.env` prüfen. SPF, DKIM und DMARC mit `npm run check:launch` prüfen. Spam-Ordner kontrollieren. |
| `/healthz` antwortet nicht | Container-Status und Protokoll prüfen. Ist der Proxy richtig eingerichtet (Ziel `127.0.0.1:8080`)? |
