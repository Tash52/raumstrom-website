# Phase 8 · backend-api · Offene Punkte aus Phase 6

Auftrag: P6-N-3, P6-I-2, P6-I-5, P6-I-1 (Docker-Anteil) aus `docs/agent-reports/6-security-auditor.md`.

## Ergebnis

| ID | Status | Änderung |
|---|---|---|
| P6-N-3 (Low) | behoben | `src/lib/security/body.ts`: `TeilZaehler` lehnt im Kopfblock jedes CR ohne folgendes LF und jedes LF ohne vorangehendes CR ab (also `\r\r\n`, `\r\r\r\n`, `\n\n`, `\r\n\n`, `\n\r\n`), auch im noch offenen Block (ein CR am Chunk-Ende wartet auf den nächsten Chunk). Neu `ende()`: Endet der Body in einem offenen Kopfblock, direkt nach einem Delimiter oder vor dem ersten Delimiter (auch leer), gilt `kopf`. `leseBody` ruft `ende()` bei `done` auf, Endpunkte antworten 400 vor CSRF. Die Teilegrenze greift wieder exakt (16 Teile ok, 17 → `teile`). |
| P6-I-2 | behoben (413), 403 bewusst offen | Chunked-Body über dem Adapter-Limit: Astro bricht den Request-Stream mit `Body size limit exceeded: …` ab, bevor der Chunk bei uns ankommt. `leseBody` wertet genau diesen Stream-Fehler als `zu-gross` → 413 (Planer). Kontakt hat ein eigenes, kleineres Limit (22 MiB) und lieferte schon 413; jetzt per E2E belegt. Andere Stream-Fehler bleiben `abbruch` (400). |
| P6-I-5 | behoben | `src/lib/uploads/grundriss-ki.ts`: `leseBegrenzt` (exportiert) liest die Mistral-Antwort als Stream und bricht beim ersten Chunk über 512 KiB ab (`reader.cancel()`); ungültige oder zu große `Content-Length` → sofort abgelehnt; ungültiges UTF-8 → abgelehnt statt ersetzt. |
| P6-I-1 (Docker) | behoben | `Dockerfile`: Basis-Image per Tag + Index-Digest in wörtlicher `FROM`-Zeile (Stufe `node-basis`), Stufen über `ARG NODE_IMAGE=node-basis`. `compose.prod.yml`: `pids_limit: 256`, `logging` json-file 10m × 3. `.github/dependabot.yml`: Ökosystem `docker`, Node-Majors ignoriert. |

## Details

### P6-N-3
- Ursache wie im Befund: undici beendet Kopfzeilen auch an einem einzelnen CR. Der Zähler wartete auf `\r\n\r\n`; ein offener Block unter 1 KiB am Body-Ende wurde nie geprüft, die Delimiter darin nicht gezählt.
- Unit-Test mit dem Befundmuster (`tests/unit/backend-api-phase8.test.ts`): 16 normale Teile plus 12 Teile mit `\r\r\r\n` (Rest < 1 KiB). undici liest daraus 28 Felder, der Zähler lehnt bei jeder Chunk-Größe (1 bis 64 KiB) mit `kopf` ab. Gegenprobe mit dem alten `body.ts`: Die neuen Zähler-Tests schlagen fehl, sie messen also den Fix.
- Browser-Bodies (CR/LF in Werten und Dateinamen, die FormData escaped) bestehen weiterhin, auch byteweise. Der Fuzz-Test aus Runde 3 (stückweise = am Stück) bleibt grün.
- Aufwand bleibt linear: Die CR/LF-Prüfung läuft nur über den Kopfblock (≤ 1 KiB).

### P6-I-2
- Der Fehlertext ist Astro-Verhalten (`astro/dist/core/app/node.js`, `limitAsyncIterable`). Ein Unit-Test baut den Request mit dem echten `createRequest` aus `astro/app/node` (bodySizeLimit 5000) über einen lokalen HTTP-Server. Ändert Astro den Text, schlägt der Test fehl. Astro-Interna werden nicht verändert.
- E2E (`tests/e2e/planer-api.spec.ts`): chunked 26 MiB an `/api/planner/submit` und 23 MiB an `/api/contact` → je 413 JSON `{ok:false}`.
- Cross-Site-403 als `text/plain` bleibt offen. Grund: Astros Origin-Check (`security.checkOrigin`, `core/app/origin-check.js`) läuft als eingebaute Middleware vor jedem Projektcode. JSON ginge nur auf drei Wegen. (a) `checkOrigin: false` in `astro.config.mjs` (architect): Unsere `istGleicherUrsprung`-Prüfung deckt alle drei POST-Routen ab und antwortet schon mit JSON bzw. 303. Es entfiele aber eine zweite Schutzschicht. (b) Die 403 in `server/` (architect) umschreiben. (c) Ein Eingriff in Astro. Diese Antwort sehen nur Cross-Site-Anfragen, legitime Formulare sind same-origin. Empfehlung: so lassen.

### P6-I-5
- Tests: Ein Stream ohne Content-Length mit 10 000 × 64 KiB endet nach höchstens 10 gezogenen Chunks. Ebenfalls getestet: Content-Length über dem Limit oder ungültig, die Grenze genau auf dem Limit und ein Byte darüber, ungültiges UTF-8 und `analysiereGrundriss` → `antwort`.

### P6-I-1
- Docker Hub war entgegen der Annahme erreichbar (über den Proxy). Der Digest ist nicht erfunden, sondern am 2026-12-01 gelesen mit `docker buildx imagetools inspect node:22.23.4-bookworm-slim --format '{{json .Manifest.Digest}}'`: `sha256:5ec23b7c622b00547753bc6ffd78085dd868a68aeb41c8e0a1418f033e13d96d` (Multi-Arch-Index amd64/arm64). Der Betreiber sollte ihn vor dem ersten Produktions-Build einmal selbst mit demselben Befehl gegenprüfen.
- Dependabot liest nur wörtliche `FROM`-Zeilen, keine ARG-Vorgaben (geprüft im Quelltext `dependabot-core/docker/lib/dependabot/docker/file_parser.rb`, `FROM_LINE`). Deshalb gibt es die eigene Stufe `node-basis`. Mit Digest in der Zeile hebt Dependabot Tag und Digest gemeinsam an.
- Pflege-Schritt im Kopf des `Dockerfile` und in `docs/DEPLOYMENT.md` dokumentiert, ebenso `docker run`-Optionen (`--pids-limit`, `--log-opt`).
- `pids_limit: 256`: Node braucht etwa 11 Threads, sharp läuft mit `concurrency(1)`, dazu der Healthcheck-Prozess. Reichlich Reserve, begrenzt aber Fork-/Thread-Fluten.
- `.github/dependabot.yml` gehört eigentlich architect. Es ist nur der `docker`-Eintrag ergänzt (Auftrag).
- Kein echter `docker build`, weil im Container kein Docker-Daemon läuft. `tests/unit/dockerfile.test.ts` prüft statisch: `FROM` mit Digest, Major gleich `engines`, globales ARG vor dem ersten `FROM`, Stufen `node-basis/build/deps/runtime`, `pids_limit`, `logging`, Dependabot-Eintrag. Ob BuildKit `FROM ${NODE_IMAGE}` mit einem Stufennamen auflöst, ist übliches Muster, aber hier nicht ausgeführt. Der erste echte Build in CI bzw. beim Betreiber bestätigt es.

## Geprüft
- `npm test`: 52 Dateien, 704 Tests, Hook-Test 7/7 grün.
- `npm run check`: 0 Fehler.
- `npm run build:staging` (Scratchpad-Kopie), E2E `kontakt-api`, `planer-api`, `security` mit `E2E_MAILPIT=emulator`, Port 4520, SMTP 1125, API 8125: 56/56 grün.

## Geänderte Dateien
`src/lib/security/body.ts`, `src/lib/uploads/grundriss-ki.ts`, `Dockerfile`, `compose.prod.yml`, `.github/dependabot.yml` (architect, kleine Ergänzung), `docs/DEPLOYMENT.md` (Docker-Abschnitt), `tests/unit/backend-api-phase8.test.ts` (neu), `tests/unit/dockerfile.test.ts`, `tests/e2e/planer-api.spec.ts`.

## Offen
- Cross-Site-403 als `text/plain` (siehe oben, Entscheidung Orchestrator/architect, Empfehlung: so lassen).
- Erster echter `docker build` mit dem gepinnten Digest (CI/Betreiber).

## Fixes P8-I

Auftrag: Info-Befunde P8-I-1, P8-I-3, P8-I-5 aus `docs/SECURITY-REPORT.md` („Phase 8 – Gesamtaudit“).

### P8-I-3 · gleiche Secrets
- `server/env.mjs`: `envSchema` hat jetzt ein `.refine`. Sind `ALTCHA_HMAC_KEY` und `CSRF_SECRET` gleich, meldet es `CSRF_SECRET: muss sich von ALTCHA_HMAC_KEY unterscheiden`. Die Meldung nennt nur die Namen, nie die Werte. `REQUIRED_ENV` bleibt unverändert, weil zod 4 das Objekt beim Refine nicht umhüllt.
- Wirkung: Der Server bricht den Start ab (Exit 1, „fail-secure“). Der Launch-Check (`scripts/lib/launch-check.mjs` nutzt `parseEnv`) meldet denselben Punkt, ohne dass `scripts/` geändert werden musste.
- Test-Setups:
  - `playwright.config.ts` nutzte für beide denselben `TEST_SECRET`. Es hat jetzt ein eigenes `TEST_CSRF_SECRET` (kleine Änderung an einer architect-Datei, nötig für E2E).
  - `launch-check`, `production-build`, `server`, `server-http` und `env-file` nutzen bereits verschiedene Werte.
  - Die übrigen Unit-Tests mit gleichem `SECRET` übergeben ihr Env-Objekt direkt an die Abläufe, nicht über `parseEnv`. Sie sind deshalb nicht betroffen.

### P8-I-5 · MIME-Typen
- `server/static.mjs`: `.ttf` → `font/ttf`, `.otf` → `font/otf`, `.woff` → `font/woff`.
- Live geprüft: `/_astro/archivo-bold.*.ttf` liefert `Content-Type: font/ttf`.

### P8-I-1 · X-Forwarded-Host
- `server/proxy.mjs`: Bei `TRUST_PROXY=true` behandelt die neue Funktion `forwardedHost(raw)` den Header wie die Client-IP. Sie nimmt den letzten Eintrag, weil ein anhängender Proxy seinen Wert zuletzt setzt, und prüft ihn als `host[:port]` (DNS-Name, IPv4 oder `[IPv6]`, ≤ 255 Zeichen). `prepareProxyHeaders` schreibt den Header auf diesen Einzelwert um. Ist der Wert ungültig oder leer, entfernt es den Header, dann gilt `Host`. Bei `TRUST_PROXY=false` entfernt es ihn wie bisher.
- `src/lib/security/herkunft.ts`: Bisher galt der erste Eintrag, also der Client-Wert. Kommt jetzt noch eine Liste an, wird sie abgelehnt (z. B. `astro dev` ohne Proxy-Schritt).
- Kein Schnittstellenbruch. Ein Proxy, der überschreibt (nginx `proxy_set_header X-Forwarded-Host $host`), liefert einen Einzelwert. Für ihn ändert sich nichts.
- Live (Staging-Build, `TRUST_PROXY=true`, `Origin: https://evil.example`, `Sec-Fetch-Site: same-origin`):
  - `X-Forwarded-Host: evil.example, 127.0.0.1:4531` → 403. Vorher passierte die Anfrage, weil der erste Eintrag galt.
  - `X-Forwarded-Host: evil.example` (Einzelwert) → Herkunft passiert, wie zu erwarten.
- Restrisiko: Einen einzelnen Client-Wert, den der Proxy unverändert durchreicht, kann der Server nicht erkennen. Das bleibt eine Pflicht der Proxy-Konfiguration (Doku `DEPLOYMENT.md:27`, architect).
- Den optionalen Vorschlag „im Produktions-Build nur feste Origins“ habe ich nicht umgesetzt. Er würde Betrieb unter einer weiteren Domain bzw. Vorabnahmen auf einem anderen Host brechen. Er ist außerdem durch `Sec-Fetch-Site`, Astros `checkOrigin`, CSRF und ALTCHA abgedeckt. Entscheidung beim Orchestrator.

### Geprüft
- `npm test`: 53 Dateien, 712 Tests grün, Hook-Test 7/7. Neu ist `tests/unit/backend-api-p8i.test.ts`: Env-Ablehnung plus Server-Start ohne Wert im Log, Abgleich der E2E-Secrets, MIME-Typen, `forwardedHost`/`prepareProxyHeaders`, Herkunft mit Liste.
- `npm run check`: 0 Fehler.
- `npm run build:staging` (Scratchpad-Kopie), E2E `security`, `kontakt-api`, `planer-api` mit `E2E_MAILPIT=emulator`, Port 4530, SMTP 1135, API 8135: 56/56 grün.

### Geänderte Dateien
`server/env.mjs`, `server/static.mjs`, `server/proxy.mjs`, `src/lib/security/herkunft.ts`, `playwright.config.ts`, `tests/unit/backend-api-p8i.test.ts` (neu), dieser Bericht.
