# Betrieb und Deployment

Pflege: `architect` (Server, Launch-Check). Das Dockerfile pflegt `backend-api`.

## Ablauf
1. `npm ci`, dann `npm run build` (bricht ab, solange `npm run check:launch` offene Punkte meldet). Build ohne Secrets (z. B. `docker build`): `LAUNCH_SECRETS=laufzeit`, siehe „Secrets im Build“.
2. `.env` aus `.env.example` füllen (oder echte Umgebungsvariablen, die haben Vorrang). Ohne Pflicht-Secrets startet der Server nicht (fail-secure).
3. `npm start` (setzt `MALLOC_ARENA_MAX=2`, siehe unten) bzw. im Container `node server/server.mjs` mit gesetzter Variable.

## Speicher (Pflicht)
- **`MALLOC_ARENA_MAX=2`**: begrenzt die glibc-Speicher-Arenen. Bei parallelen Foto-Uploads (HEIC, große JPEG/PNG, sharp) sinkt die Spitze laut Messung um etwa 110 MB (Phase 2, `docs/agent-reports/2-backend-api-fixes.md`). glibc liest den Wert nur beim Prozessstart, er muss also in der Umgebung des Prozesses stehen:
  - `npm start` setzt ihn, falls nicht schon gesetzt (`MALLOC_ARENA_MAX=${MALLOC_ARENA_MAX:-2}`).
  - Container: `ENV MALLOC_ARENA_MAX=2` im Dockerfile (bzw. `environment:` in Compose, `Environment=` in systemd).
  - Fehlt er unter Linux, schreibt der Server beim Start einen Hinweis ins Log.
- **Container-Speicherlimit 1,5 GB (Vorgabe)**. Beispiel: `docker run --memory=1536m --memory-swap=1536m …` bzw. `mem_limit: 1536m` in Compose.
  - Warum so viel: Wird das Limit überschritten, beendet Docker den Server sofort (OOM-Kill). Nach dem Neustart sind Rate-Limits und Replay-Schutz vergessen, laufende Anfragen gehen verloren.
  - Stand heute: Seit Phase 6 teilen sich alle Uploads (Kontakt, Planer, Grundriss-KI) ein gemeinsames Speicherbudget von 128 MiB für noch nicht verarbeitete Anfragen (`SPEICHER` in `src/lib/security/api.ts`, Pools `ANNAHME` und `ANNAHME_PLANER`). Was darüber hinaus ankommt, lehnt der Server mit 503 ab, statt mehr Speicher zu belegen.
  - Gemessen (Security-Nachprüfung 3, Stand `828835c`, `docs/agent-reports/6-security-auditor.md` Anhang „Nachprüfung 3“, Details `docs/SECURITY-REPORT.md` „Phase 6 – Nachprüfung 3“): bei gültiger Mischlast (4 Planer-Anfragen in Maximalgröße plus 12 Kontakt-Anfragen) zusammen mit Angriffswellen höchstens **623–649 MB** Spitzenverbrauch (VmHWM), ohne Angriffswellen 625 MB. Die alten Werte von 929/1074 MB stammen aus der Zeit vor dem gemeinsamen Budget.
  - Einschränkung: Gemessen wurde der Node-Prozess direkt auf dem Host, nicht im Container. Das Container-Limit zählt zusätzlich Datei-Cache und die Bildbibliothek (libvips) mit, deshalb liegt der Container-Wert höher.
  - Empfehlung: 1,5 GB beibehalten, bis ein echter Container-Lauf unter Last gemessen ist. Danach darf das Limit auf 1 GB sinken, wenn beide Bedingungen erfüllt sind:
    1. `docker stats` zeigt während der Last (Mischlast wie oben, gern mehrfach hintereinander) dauerhaft unter **900 MB** in der Spalte „MEM USAGE“.
    2. Nach dem Lauf meldet `cat /sys/fs/cgroup/memory.events` im Container (bzw. unter `/sys/fs/cgroup/…/<container>/` auf dem Host) die Zeile **`oom_kill 0`**.
    Auch im Betrieb diese beiden Werte gelegentlich ansehen; steigt `oom_kill` über 0, Limit wieder anheben und backend-api informieren.
- Neustart-Richtlinie setzen (`--restart=unless-stopped` bzw. `Restart=on-failure`).

## Netz und Proxy
- Reverse-Proxy mit TLS davor, setzt `Host` und `X-Forwarded-Proto: https`; dann `TRUST_PROXY=true`. Ohne Proxy `TRUST_PROXY=false` (der Server entfernt dann alle `X-Forwarded-*`/`Forwarded`).
- Mit `TRUST_PROXY=true` glaubt der Server diesen Headern (P8-I-1). Der Proxy muss sie daher **selbst setzen und Client-Werte überschreiben**, nie anhängen oder durchreichen:
  - `X-Forwarded-Host` = Host der Anfrage (der Server behält bei mehreren Werten nur den letzten gültigen, eine Liste lehnt der Herkunfts-Check ab; einen einzelnen, unverändert durchgereichten Client-Wert kann der Server aber nicht erkennen).
  - `X-Forwarded-Proto` = `https`.
  - `X-Forwarded-For` = Adresse des Clients. Der Server nimmt den letzten Eintrag; Überschreiben ist am sichersten, Anhängen (`$proxy_add_x_forwarded_for`) bleibt korrekt, solange genau dieser eine Proxy davor steht.
  - `Forwarded` (RFC 7239) leeren, `X-Forwarded-Port`/`-Prefix` nicht vom Client übernehmen.
  - nginx (im `location /`):
    ```nginx
    proxy_set_header Host              $host;
    proxy_set_header X-Forwarded-Host  $host;
    proxy_set_header X-Forwarded-Proto https;
    proxy_set_header X-Forwarded-For   $remote_addr;
    proxy_set_header X-Forwarded-Port  "";
    proxy_set_header X-Forwarded-Prefix "";
    proxy_set_header Forwarded         "";
    ```
  - Caddy (v2): `reverse_proxy` setzt `X-Forwarded-For/-Proto/-Host` selbst und verwirft Client-Werte, solange `trusted_proxies` **nicht** gesetzt ist (so lassen). Ausdrücklich:
    ```caddyfile
    raumstrom.de, www.raumstrom.de {
      reverse_proxy 127.0.0.1:8080 {
        header_up X-Forwarded-Host {host}
        header_up X-Forwarded-For {remote_host}
        header_up -Forwarded
      }
    }
    ```
  - Prüfen: `curl -H 'X-Forwarded-Host: evil.example' -H 'X-Forwarded-For: 1.2.3.4' https://<domain>/…` darf beim Server weder den fremden Host noch die fremde Adresse ankommen lassen (z. B. kurz im Proxy-Log bzw. per Mitschnitt auf 127.0.0.1:8080 kontrollieren).
- Genau eine Instanz: Rate-Limit, Byte-Budget und Replay-Schutz liegen im Speicher des Prozesses.
- Timeouts des Servers: Header 10 s, Anfrage 60 s, Keep-Alive 5 s. Frühe Fehlerantworten vor dem vollständigen Body (408 zu langsamer Upload, 413, 405) gehen mit `Connection: close` hinaus; der Socket wird nach 1 s Nachlauf geschlossen, auch wenn der Client weiter sendet (`server/early-close.mjs`). Proxy-Timeouts nicht kürzer als 60 s setzen, Upload-Limit des Proxys mindestens 26 MB.

## Mail-DNS (Launch-Check)
- `npm run check:launch` (und damit `npm run build`) prüft SPF, DKIM und DMARC der Absender-Domain (Domain aus `MAIL_FROM`, sonst `firma.domain`) per DNS-over-HTTPS über `https://cloudflare-dns.com/dns-query`.
- Fehlende oder ungültige Einträge (kein bzw. mehrfaches SPF, `+all`, kein DMARC oder ohne `p=`, fehlender/widerrufener DKIM-Schlüssel) sind offene Punkte und blockieren den Produktions-Build.
- Nur Hinweise (blockieren nicht): `DKIM_SELECTOR` nicht gesetzt (Selector des Mail-Anbieters, mehrere mit Komma), DMARC `p=none`, SPF `?all`, DoH nicht erreichbar (offline). Ohne Netz den Check später mit Netz wiederholen.
- `build:staging` und `npm run platzhalter` fragen kein DNS ab (`--dns` erzwingt es). `LAUNCH_DNS=aus` schaltet die Abfrage ab (z. B. Build-Umgebung ohne Netz; dann vor dem Launch einmal mit Netz prüfen).

## Secrets im Build (`LAUNCH_SECRETS=laufzeit`)
- Standard: Der Launch-Check prüft die Pflicht-Secrets (`ALTCHA_HMAC_KEY`, `CSRF_SECRET`, `SMTP_*`, `MAIL_FROM`) und bei `features.floorplan_ai` den `MISTRAL_API_KEY` aus Umgebung bzw. `.env`.
- Build-Variable `LAUNCH_SECRETS=laufzeit` (nur aus der echten Build-Umgebung, nie aus `.env`) überspringt genau diese Prüfung. Alle übrigen Launch-Punkte (Platzhalter, Rechtstexte, HWK, Domain, Mail-DNS) bleiben aktiv. Die Ausgabe zeigt dann einen Hinweis mit `!!!`. Andere Werte als `laufzeit` oder leer brechen ab. `--write-platzhalter` ist in diesem Modus gesperrt.
- Die Prüfung übernimmt dann der Server beim Start (`server/server.mjs` mit `parseEnv` aus `server/env.mjs`): Fehlt ein Pflicht-Secret oder ist es ein Platzhalter, bricht der Start mit Exit 1 ab (fail-secure). Ohne gültigen `MISTRAL_API_KEY` bleibt die Grundriss-KI aus (404), der Start läuft weiter.
- Deshalb nach jedem Deployment prüfen, dass der Container läuft (Healthcheck `GET /healthz`). Secrets nie als Build-Argument übergeben (landen in der Image-Historie).

## Docker (Image pflegt `backend-api`)
- Dateien: `Dockerfile` (3 Stufen: `build` mit `npm ci` und `npm run ${BUILD_SCRIPT}`, `deps` mit `npm ci --omit=dev`, `runtime` auf `node:22.23.4-bookworm-slim` ohne npm/corepack, Dateien root-eigen, `USER node`, `MALLOC_ARENA_MAX=2`), `.dockerignore` (hält `.env*`, Schlüssel, `.git`, Tests und Doku aus dem Build-Kontext), `compose.prod.yml`. Zur Laufzeit braucht das Image nur `dist/`, `server/` und `node_modules/`.
- Image bauen: `docker build -t raumstrom-website .` (Produktions-Build, bricht bei offenem Launch-Check ab). Staging-Image: `--build-arg BUILD_SCRIPT=build:staging`. Build-Umgebung ohne Netz: `--build-arg LAUNCH_DNS=aus` (Mail-DNS dann vor dem Launch einmal mit Netz prüfen, `npm run check:launch`).
- Im Build-Container gibt es weder `.env` noch Secrets (bewusst). Das Dockerfile setzt in der Build-Stufe `LAUNCH_SECRETS=laufzeit` (backend-api), die Secrets prüft der Server beim Containerstart (Abschnitt „Secrets im Build“).
- Start: `docker compose -f compose.prod.yml up -d --build` oder
  `docker run --read-only --tmpfs /tmp:rw,noexec,nosuid,size=64m --memory=1536m --memory-swap=1536m --restart=unless-stopped --cap-drop=ALL --security-opt=no-new-privileges --pids-limit=256 --log-opt max-size=10m --log-opt max-file=3 --env-file .env -p 127.0.0.1:8080:8080 raumstrom-website`
- Dateisystem read-only, nur `/tmp` als tmpfs: Uploads (Kontakt, Planer, Grundriss) bleiben im Speicher der Anfrage, es wird nichts auf Platte geschrieben oder gelöscht.
- Im Container `HOST=0.0.0.0`, Port 8080; nur auf 127.0.0.1 veröffentlichen, Reverse-Proxy mit TLS davor und `TRUST_PROXY=true` in `.env`.
- Healthcheck im Image und in Compose: `GET /healthz` (vom Server vor allen anderen Routen beantwortet).
- Basis-Image (P6-I-1): im `Dockerfile` per Tag und Index-Digest gepinnt (Stufe `node-basis`, wörtliche `FROM`-Zeile, amd64 und arm64). Dependabot (`.github/dependabot.yml`, Ökosystem `docker`) hebt Tag und Digest gemeinsam an, nur innerhalb von Node 22. Manuelle Pflege (z. B. Node-Sicherheitsrelease): `docker buildx imagetools inspect node:<tag>-bookworm-slim --format '{{json .Manifest.Digest}}'`, Tag und Digest in die `FROM`-Zeile, `engines` in `package.json` mitziehen. Testbuild mit anderem Image: `--build-arg NODE_IMAGE=<image>@sha256:…`.
- `compose.prod.yml` begrenzt Prozesse/Threads (`pids_limit: 256`) und rotiert die Container-Logs (`json-file`, 3 × 10 MB); bei `docker run` dieselben Optionen (`--pids-limit=256 --log-opt max-size=10m --log-opt max-file=3`).
- Ein echter `docker build` wurde in der Entwicklungsumgebung nicht ausgeführt (kein Docker); `tests/unit/dockerfile.test.ts` prüft Aufbau und Härtung statisch. Erster echter Build in CI oder beim Betreiber.

## Grundriss-KI (Modus B, optional)
- Aus, solange `features.floorplan_ai` nicht `true` ist oder `MISTRAL_API_KEY` (≥ 16 Zeichen) fehlt; `/api/floorplan/analyze` antwortet dann 404.
- Launch-Check: Flag ohne (gültigen) Key ist ein offener Punkt, Key ohne Flag nur ein Hinweis. Mit `LAUNCH_SECRETS=laufzeit` entfällt beides; dann nach dem Start prüfen, dass `/api/floorplan/analyze` nicht 404 liefert.
- Vor dem Einschalten: Verfügbarkeit des Modells `mistral-medium-2508` in der EU-Region prüfen, AVV mit Mistral, ggf. Zero Data Retention; Rechtstexte (Blöcke `<!-- wenn features.floorplan_ai -->`) prüfen lassen.
