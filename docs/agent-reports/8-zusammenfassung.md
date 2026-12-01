# Phase 8 – Zusammenfassung (Gesamtaudit Sicherheit)

Stand 01.12.2026, `main` @ 6cf0a58 (plus dieser Abschluss-Commit). Ergebnis: **bestanden, keine High- und keine Medium-Befunde offen.** Gesamtaudit und Nachprüfung: `docs/SECURITY-REPORT.md` (Abschnitte „Phase 8 – Gesamtaudit" und „Phase 8 – Nachprüfung"), Details `8-security-auditor.md`.

## Ablauf
1. Gesamtaudit durch security-auditor auf Staging-Build `6b7c4ad`, parallel Fixes der offenen Phase-6-Punkte (backend-api, architect, je Worktree).
2. Fixes der neuen Befunde (architect ∥ backend-api, je Worktree).
3. Voller Prüflauf, Nachprüfung durch security-auditor auf `6cf0a58`: bestanden.

## Geprüft (security-auditor)
- Header und CSP auf 226 Dateien / 47 Seiten, 0 Fremd-Requests, Keystatic/Styleguide/Entwürfe im Prod-Pfad 404.
- `/api/*` nach OWASP ASVS L2 (Methoden, Origin, CSRF, ALTCHA-Replay, Rate-Limit, Byte-Budget, Größen-/Teilegrenzen, Fehlermeldungen), Mail-Header, Uploads, Secrets/fail-secure, Modus B 404.
- JSON-LD-Escaping, robots/llms/OG-Endpunkte.
- `npm audit` 0, Lizenzen, Supply-Chain (Lockfile, ignore-scripts, Pins, Dependabot).
- Semgrep 1.187.0 (gepinnt, `--metrics=off`, Regeln per git gepinnt): 180 Treffer, alle triagiert, keiner echt.
- Container statisch (Dockerfile, compose.prod.yml).
- **Nicht ausführbar:** ZAP-Baseline und Container-Lauf (kein Docker-Daemon im Container). Ersatz: eigene passive Prüfskripte. Bleibt beim Betreiber bzw. in der CI.

## Behoben
- **P6-N-3** (Low): `TeilZaehler` lehnt einzelnes CR/LF im Kopfblock ab, offener Kopfblock am Body-Ende → 400; Teilegrenze wieder exakt (`src/lib/security/body.ts`).
- **P6-I-1**: Node-Basis-Image per Tag+Digest (`Dockerfile`, Stufe `node-basis`), `pids_limit: 256` und Log-Rotation in `compose.prod.yml`, Dependabot `docker` und `docker-compose`.
- **P6-I-2**: chunked Body über dem Limit → 413 (Kontakt und Planer). Cross-Site-403 von Astro bleibt `text/plain` (läuft vor Projektcode, akzeptiert).
- **P6-I-5**: Mistral-Antwort gestreamt mit 512-KiB-Grenze gelesen.
- **P8-L-1** (Low): `RAUMSTROM_STAGING` aus der Umgebung macht `npm run build` nicht mehr zum Staging-Build (`scripts/lib/staging.mjs`, Launch-Check bricht ab).
- **P8-I-1**: `X-Forwarded-Host` bei `TRUST_PROXY=true` nur letzter gültiger Wert, Listen → 403; Proxy-Anleitung (nginx/Caddy) in `docs/DEPLOYMENT.md`.
- **P8-I-2**: `audit.mjs` warnt bei veralteten Allowlist-Einträgen; picomatch-Ausnahme entfernt, Allowlist leer.
- **P8-I-3**: gleiche Werte für `ALTCHA_HMAC_KEY` und `CSRF_SECRET` → Start-Abbruch (ohne Wert im Log); E2E nutzt eigenes `TEST_CSRF_SECRET`.
- **P8-I-4**: Mailpit-Image in `compose.test.yml` per Digest.
- **P8-I-5**: `.ttf`/`.otf`/`.woff` mit korrektem MIME-Typ.
- **P8-I-6**: veralteter Satz in `docs/DEPLOYMENT.md` (Orchestrator, Doku).
- Nebenbei (architect): Astro-Content-Store und Vite-Cache liegen in `.cache/`, damit Worktree-Läufe mit verlinktem `node_modules` den Hauptcheckout nicht überschreiben. „Tsconfig not found" war nicht mehr nachstellbar. `DEPLOYMENT.md`-Speicherwerte aktualisiert (VmHWM 623–649 MB, Limit 1,5 GB bleibt). P6-I-6 war bereits erledigt.

## Akzeptiert / offen (Info)
- P6-I-4: Planer-Slot-Rotation über viele IPs (Konzept, akzeptiert).
- P8-I-1-Rest: einen einzeln durchgereichten Client-`X-Forwarded-Host` erkennt der Server nicht → Proxy-Konfiguration laut `DEPLOYMENT.md`.
- Docker-Digests (Node, Mailpit) per `docker buildx imagetools inspect` gelesen, aber kein echter `docker build`/Container-Lauf: erster Build in CI bzw. beim Betreiber bestätigt.
- Ein direkter `npx astro build` ohne Projektskript liest die Staging-Variable weiter (kein dokumentierter Weg).
- Kontakt-Upload 26 MiB: Node-Client sieht teils Verbindungsabbruch statt 413 (gewolltes frühes Schließen); Chromium-XHR erhält 413 (P6-I-3 geprüft).

## Prüfungen (Orchestrator, `main` @ 6cf0a58)
- `npm ci`, `npm test` 723/723 + Hook-Test, `npm run check` 0 Fehler, `scan:wording`, `licenses -- --check`, `trend-schema -- --check`, `npm run audit` 0, `platzhalter` aktuell, `build:staging` grün, `npm run build` bricht erwartungsgemäß am Launch-Check ab (139 offene Punkte = Platzhalter).
- E2E komplett mit `E2E_MAILPIT=emulator`: 275 bestanden, 5 übersprungen (absichtlich), 0 rot.

## Hinweis zur Sitzungskette
Diese Session hat die maximale Abstammungstiefe (8) erreicht: Sie konnte weder die stündliche geplante Aufgabe „nach Limit-Reset fortsetzen" anlegen noch eine neue Session für Phase 9 eröffnen. **Der Betreiber startet Phase 9 selbst in einer neuen Session** (Auftrag in `docs/UEBERGABE.md`).
