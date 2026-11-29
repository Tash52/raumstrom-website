# Betrieb und Deployment

Pflege: `architect` (Server, Launch-Check). Das Dockerfile pflegt `backend-api`.

## Ablauf
1. `npm ci`, dann `npm run build` (bricht ab, solange `npm run check:launch` offene Punkte meldet).
2. `.env` aus `.env.example` füllen (oder echte Umgebungsvariablen, die haben Vorrang). Ohne Pflicht-Secrets startet der Server nicht (fail-secure).
3. `npm start` (setzt `MALLOC_ARENA_MAX=2`, siehe unten) bzw. im Container `node server/server.mjs` mit gesetzter Variable.

## Speicher (Pflicht)
- **`MALLOC_ARENA_MAX=2`**: begrenzt die glibc-Speicher-Arenen. Bei parallelen Foto-Uploads (HEIC, große JPEG/PNG, sharp) sinkt die Spitze laut Messung um etwa 110 MB (Phase 2, `docs/agent-reports/2-backend-api-fixes.md`). glibc liest den Wert nur beim Prozessstart, er muss also in der Umgebung des Prozesses stehen:
  - `npm start` setzt ihn, falls nicht schon gesetzt (`MALLOC_ARENA_MAX=${MALLOC_ARENA_MAX:-2}`).
  - Container: `ENV MALLOC_ARENA_MAX=2` im Dockerfile (bzw. `environment:` in Compose, `Environment=` in systemd).
  - Fehlt er unter Linux, schreibt der Server beim Start einen Hinweis ins Log.
- **Container-Speicherlimit mindestens 1 GB** (empfohlen 1,5 GB, wenn der Planer-Versand mit Renderbildern und Fotos viel genutzt wird). Gemessen wurden bei gemischter Upload-Last bis 738 MB ohne `MALLOC_ARENA_MAX`; darunter beendet der OOM-Killer den Prozess. Beispiel: `docker run --memory=1g --memory-swap=1g …` bzw. `mem_limit: 1g` in Compose.
- Neustart-Richtlinie setzen (`--restart=unless-stopped` bzw. `Restart=on-failure`).

## Netz und Proxy
- Reverse-Proxy mit TLS davor, setzt `Host` und `X-Forwarded-Proto: https`; dann `TRUST_PROXY=true`. Ohne Proxy `TRUST_PROXY=false` (der Server entfernt dann alle `X-Forwarded-*`/`Forwarded`).
- Genau eine Instanz: Rate-Limit, Byte-Budget und Replay-Schutz liegen im Speicher des Prozesses.
- Timeouts des Servers: Header 10 s, Anfrage 60 s, Keep-Alive 5 s. Frühe Fehlerantworten vor dem vollständigen Body (408 zu langsamer Upload, 413, 405) gehen mit `Connection: close` hinaus; der Socket wird nach 1 s Nachlauf geschlossen, auch wenn der Client weiter sendet (`server/early-close.mjs`). Proxy-Timeouts nicht kürzer als 60 s setzen, Upload-Limit des Proxys mindestens 26 MB.

## Mail-DNS (Launch-Check)
- `npm run check:launch` (und damit `npm run build`) prüft SPF, DKIM und DMARC der Absender-Domain (Domain aus `MAIL_FROM`, sonst `firma.domain`) per DNS-over-HTTPS über `https://cloudflare-dns.com/dns-query`.
- Fehlende oder ungültige Einträge (kein bzw. mehrfaches SPF, `+all`, kein DMARC oder ohne `p=`, fehlender/widerrufener DKIM-Schlüssel) sind offene Punkte und blockieren den Produktions-Build.
- Nur Hinweise (blockieren nicht): `DKIM_SELECTOR` nicht gesetzt (Selector des Mail-Anbieters, mehrere mit Komma), DMARC `p=none`, SPF `?all`, DoH nicht erreichbar (offline). Ohne Netz den Check später mit Netz wiederholen.
- `build:staging` und `npm run platzhalter` fragen kein DNS ab (`--dns` erzwingt es). `LAUNCH_DNS=aus` schaltet die Abfrage ab (z. B. Build-Umgebung ohne Netz; dann vor dem Launch einmal mit Netz prüfen).

## Docker (Image pflegt `backend-api`)
- Dateien: `Dockerfile` (3 Stufen: `build` mit `npm ci` und `npm run ${BUILD_SCRIPT}`, `deps` mit `npm ci --omit=dev`, `runtime` auf `node:22.23.4-bookworm-slim` ohne npm/corepack, Dateien root-eigen, `USER node`, `MALLOC_ARENA_MAX=2`), `.dockerignore` (hält `.env*`, Schlüssel, `.git`, Tests und Doku aus dem Build-Kontext), `compose.prod.yml`. Zur Laufzeit braucht das Image nur `dist/`, `server/` und `node_modules/`.
- Image bauen: `docker build -t raumstrom-website .` (Produktions-Build, bricht bei offenem Launch-Check ab). Staging-Image: `--build-arg BUILD_SCRIPT=build:staging`. Build-Umgebung ohne Netz: `--build-arg LAUNCH_DNS=aus` (Mail-DNS dann vor dem Launch einmal mit Netz prüfen, `npm run check:launch`).
- **Offen:** Im Build-Container gibt es weder `.env` noch Secrets (bewusst). Der Launch-Check im Produktions-Build meldet deshalb die Pflicht-Secrets als offen, `docker build` ohne `BUILD_SCRIPT=build:staging` bricht derzeit ab. Lösung wird zwischen architect (Launch-Check) und backend-api (Dockerfile) abgestimmt; Secrets nie als Build-Argument übergeben (landen in der Image-Historie).
- Start: `docker compose -f compose.prod.yml up -d --build` oder
  `docker run --read-only --tmpfs /tmp:rw,noexec,nosuid,size=64m --memory=1g --memory-swap=1g --restart=unless-stopped --cap-drop=ALL --security-opt=no-new-privileges --env-file .env -p 127.0.0.1:8080:8080 raumstrom-website`
- Dateisystem read-only, nur `/tmp` als tmpfs: Uploads (Kontakt, Planer, Grundriss) bleiben im Speicher der Anfrage, es wird nichts auf Platte geschrieben oder gelöscht.
- Im Container `HOST=0.0.0.0`, Port 8080; nur auf 127.0.0.1 veröffentlichen, Reverse-Proxy mit TLS davor und `TRUST_PROXY=true` in `.env`.
- Healthcheck im Image und in Compose: `GET /healthz` (vom Server vor allen anderen Routen beantwortet).
- Basis-Image in Produktion per Digest pinnen (`docker buildx imagetools inspect node:22.23.4-bookworm-slim`, dann `--build-arg NODE_IMAGE=node:22.23.4-bookworm-slim@sha256:…`).
- Ein echter `docker build` wurde in der Entwicklungsumgebung nicht ausgeführt (kein Docker); `tests/unit/dockerfile.test.ts` prüft Aufbau und Härtung statisch. Erster echter Build in CI oder beim Betreiber.

## Grundriss-KI (Modus B, optional)
- Aus, solange `features.floorplan_ai` nicht `true` ist oder `MISTRAL_API_KEY` (≥ 16 Zeichen) fehlt; `/api/floorplan/analyze` antwortet dann 404.
- Launch-Check: Flag ohne (gültigen) Key ist ein offener Punkt, Key ohne Flag nur ein Hinweis.
- Vor dem Einschalten: Verfügbarkeit des Modells `mistral-medium-2508` in der EU-Region prüfen, AVV mit Mistral, ggf. Zero Data Retention; Rechtstexte (Blöcke `<!-- wenn features.floorplan_ai -->`) prüfen lassen.
