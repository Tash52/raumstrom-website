# Phase 8 – security-auditor: Gesamtaudit

Die Kurzfassung und die Befundtabelle stehen in `docs/SECURITY-REPORT.md` im Abschnitt „Phase 8 – Gesamtaudit“. Dieser Bericht enthält die Details zu Umgebung, Skripten, Rohwerten und zur Semgrep-Triage.

## Stand und Umgebung

- **Grundlage:**
  - Audit auf main `6b7c4ad` mit dem Staging-Build des Orchestrators. Kopie: `/tmp/claude-0/-home-user-raumstrom-website/4537112c-a81e-57a9-97dc-973ad97aa92e/scratchpad/dist-audit`, Server-Port 4410.
  - Während des Audits wurden die Fixes von architect (`503cb2e`) und backend-api (`a058e22`) gemergt. Die Phase-6-Punkte sind daher auf `a058e22` nachgeprüft: `git archive a058e22` in `scratchpad/fix-repo`, Staging-Build dort, Server-Port 4412.
- **Produktionspfad:** Kopie des Arbeitsbaums in `scratchpad/prod-repo`, `node scripts/astro.mjs build` ohne `--staging` und ohne Launch-Check, Server-Port 4411.
- **P8-L-1:** reproduziert in `scratchpad/stg-env-repo` (`a058e22`).
- **Server:** `node server/server.mjs` mit `RAUMSTROM_DIST`, `RAUMSTROM_ENV_FILE` (leer), Test-Secrets per `openssl rand`, `TRUST_PROXY=true` (Client-Kennung per XFF), `MALLOC_ARENA_MAX=2`.
- **SMTP:** `tests/e2e/hilfen/mail-emulator.mjs` auf 127.0.0.1:1327/8327, STARTTLS mit Wegwerf-Zertifikat (`NODE_EXTRA_CA_CERTS`). Die Mails sind roh über `/api/v1/message/<id>/raw` ausgewertet.
- **Git-Stand:** Projektcode und Git-Stand unverändert. Geschrieben wurden nur `docs/SECURITY-REPORT.md` und diese Datei.

## Skripte (Scratchpad `sec/`, flüchtig)

| Skript | Zweck |
|---|---|
| `lib.mjs` / `lib-fix.mjs` | CSRF und ALTCHA holen und lösen (altcha-lib `solveChallenge`), Kontakt-Formular, POST mit Origin/Sec-Fetch-Site/XFF |
| `h1.mjs`, `h2.mjs` (+`p`/`f`) | Header über alle Dateien in `dist/client`; CSP-Hash jedes Inline-Skripts/-Styles, `style`/`on*`-Attribute, externe `src`/`href` |
| `a1.mjs`–`a4.mjs` | Kontakt: Herkunft, Replay, Validierung, Mail-Header, Prod über simulierten Proxy |
| `a3.mjs`, `u1.mjs`, `u2.mjs` | Uploads: Polyglott-JPEG mit EXIF und bösem Dateinamen, SVG, PNG-Kopf + SVG, PNG-Bomben 20000²/60000² |
| `p1.ts` | Planer: gültig, `zusammenfassung`, 3 Renders, > 22 Teile, defektes GLB, Projekt v3, CRLF, Accept; Modus B |
| `q3.mjs`, `q4.mjs` | P6-N-3 (PoC und Varianten) |
| `i2.mjs`, `i3.mjs`, `i5.ts` | P6-I-2 (chunked), P6-I-3 (XHR in Chromium), P6-I-5 (`leseBegrenzt`) |
| `b1.mjs` | Chromium-`fetch` mit echten Browser-Bodies (Regression P6-N-3) |
| `r1.mjs`, `c1.mjs` | Rate-Limits, XFF-Spoofing, ALTCHA-Last |
| `z1.mjs` | ZAP-Ersatz: rohe Anfragen (Methoden, Pfade, Redirects, Smuggling, Verzeichnisse, Fehlerseiten) |
| `f1.mjs` | Chromium über 13 Seiten: Fremd-Requests und CSP-Meldungen |
| `redos.ts` | Laufzeit von `boundaryAus` mit gezielten Eingaben |

## Ergebnisse im Detail

### Header und CSP

- **Statische Dateien:**
  - Staging: 226 Dateien mit 200 und allen 8 Pflicht-Headern; 10 Sonderpfade mit 404, ebenfalls mit allen Headern.
  - Prod: 194 Dateien mit 200.
- **Seiten-CSP:**
  - 45 der 47 Seiten (Staging) haben die Standardpolitik.
  - `/planer/ansehen/` zusätzlich `'wasm-unsafe-eval'`.
  - `/raumplaner/` zusätzlich `'wasm-unsafe-eval'` und `worker-src 'self' blob:`.
  - Der pdf.js-Worker hat `WASM_WORKER_CSP`.
- **Inline-Inhalte:** Kein Inline-Skript und kein Inline-Style ohne Hash. JSON-LD (`application/ld+json`) braucht keinen Hash.
- **Externe Links:** Externe `href` gibt es nur als Quellenlinks in Ratgebern bzw. im Impressum (`gesetze-im-internet.de`). Das sind Navigationsziele, keine Requests.
- **MIME-Typen:** `.ttf` unter `/_astro/` geht als `application/octet-stream` raus (P8-I-5).

### API

- **Kontakt (Port 4410):**
  - gültig: 200
  - Honeypot: 200 ohne Mail
  - ohne JSON-Accept: 303 auf `/kontakt/danke/`
  - `Sec-Fetch-Site: cross-site`: früher Abbruch (EPIPE bei Node-fetch)
  - `same-site`: 403 von Astro (`text/plain`)
- **XFH-Fall (P8-I-1):** `Origin: https://evil.example` + `X-Forwarded-Host: evil.example` + `Sec-Fetch-Site: same-origin` → 200.
- **Mail-Rohdaten:**
  - `Reply-To: "Evil boss raumstrom.de utf-8?b?QWRtaW4 =" <x+tag@raumstrom.test>`
  - Betreff `Neue Anfrage: Etwas anderes`
  - Die Nachricht mit `\r\n.\r\nMAIL FROM:` und `<script>` steht unverändert im QP-Text.
- **Foto:** `foto-1.jpg`, 1752 B, beginnt mit `ffd8ffdb`. Kein `Exif`, kein „GEHEIM“, kein „script“.
- **Planer:** gültig → 200. Fehlerfälle → 400/422/406 wie im Vertrag.
- **Grenzen auf `6b7c4ad`:**
  - Chunked 26 MiB: Kontakt 413, Planer 400 (`body abbruch`).
  - Auf `a058e22` beide 413.

### P6-N-3

- **`6b7c4ad`:** 18 normale Teile → 400 `body teile`; 15 normale + 13 mit `\r\r\r\n` → **403 `csrf format`** (der Body wurde geparst).
- **`a058e22`:**
  - Derselbe PoC → 400 `body kopf`.
  - Varianten (CR-Zeilen, nur LF, offener CRLF-Kopf am Ende, Ende nach Delimiter) → 400 `body kopf`.
  - Ohne Close → 400 (undici).
  - Gültiger Body → 403 `csrf format`, also wie erwartet bis zur CSRF-Prüfung durchgelassen.
- **Browser-Regression (Chromium-`fetch`):** 5 Fotos je Anfrage, Dateinamen mit 120 × `ä`, `a"b\r\nc--zz.jpg` und 60 Emoji, Nachricht mit `\r\n--\r\n\r\n` → 3 × 200.

### P6-I-3

Chromium-XHR aus `/kontakt/` mit 30 MiB:
- `/api/contact` → 413 JSON nach 39 ms
- `/api/planner/submit` → 413 JSON nach 39 ms
- 8 MiB → 403 nach dem Lesen

### Produktionspfad

- **Seiten:** Gegenüber Staging fehlen `/styleguide/`, alle Ratgeber- und Regionsseiten.
- **`robots.txt`:** `Allow: /`, `Disallow: /api/`, Sitemap auf `raumstrom.de`.
- **`entry.mjs`:** `allowedDomains` nur `raumstrom.de`/`www.raumstrom.de` (https).
- **Keystatic:** alle 4 Pfade 404; der String `keystatic` kommt in `dist/` nicht vor.
- **Kontakt über simulierten Proxy:** Origin `https://raumstrom.de` → 200, fremd → 403.

### Semgrep-Triage

Insgesamt 180 Treffer, darunter kein echter Befund.

| Regel | Anzahl | Bewertung |
|---|---|---|
| `jsx-not-internationalized` | 144 | Stil, irrelevant (Website nur deutsch) |
| `html-in-template-string` | 13 | Build-Zeit: `markdown.ts` escaped vorher (`esc`), `rechtstext.ts` escaped Werte (CLAUDE.md), `og.ts` escaped den Titel (`:28`, `:121`), Glyphenpfade stammen aus der Schrift |
| `missing-template-string-indicator` | 10 | False Positive (Shader- bzw. Muster-Strings) |
| `missing-image-version` | 3 | `FROM ${NODE_IMAGE}`: auf `a058e22` per Digest in `node-basis` gepinnt |
| `secret-in-build-arg` | 1 | `LAUNCH_SECRETS` ist ein Schalter, kein Secret |
| `detect-redos` | 3 | `body.ts:38` gemessen linear (≤ 1,6 ms bei 8000 Zeichen); `site.mjs:20` und `mail-dns.mjs:20` bekommen nur Konfigurationswerte |
| `remote-property-injection` | 1 | `proxy.mjs:52`: konstanter Schlüssel |
| `prototype-pollution-loop` | 1 | `rechtstext.ts:49`: nur lesender Zugriff, Pfade aus eigenen Inhalten, unbekannte Pfade werfen |
| `no-stringify-keys`, `assigned-undefined`, `react-props-spreading`, `detect-non-literal-regexp` | je 1 | Stil bzw. Build-Zeit |

Hinweise zur Abdeckung:
- Parser-Fehler (partiell): `launch-check.mjs` (ganz), `markdown.ts:30`, `laden.ts:8`, `rechtstext.ts`, `jsonld.ts:78`. Diese Stellen sind von Hand geprüft.
- Die Registry ist gesperrt, Pro-Regeln fehlen („requires login“ als Zeilentext).

### Supply-Chain

- **Lockfile:** v3 mit 600 Einträgen, alle mit `integrity` und von `registry.npmjs.org`. `hasInstallScript` hat nur `fsevents`.
- **Pins und Lizenzen:** 35 direkte Abhängigkeiten, alle exakt gepinnt; `licenses --check` ok (599).
- **Audit:** `npm run audit` meldet 0 Funde. Die Allowlist-Ausnahme picomatch wird nicht mehr gemeldet, obwohl dieselben Versionen installiert sind (4.0.7, 2.3.2; P8-I-2).
- **Dependabot:** auf `a058e22` npm, github-actions und docker.
- **CI:** Actions per SHA gepinnt, `contents: read`, `npm ci --ignore-scripts`.
- **`npm audit signatures`:** „Failed to download“ über den Proxy.

### Nicht ausführbar

- **ZAP-Baseline:** Es gibt nur die Docker-CLI 29.9.3, ohne Daemon und ohne Socket. Docker Hub ist nicht freigegeben. Ein Daemon wurde nicht gestartet (Systemänderung).
- **Container:** Container-Lauf und Digest-Prüfung waren nicht möglich.
- **Browser:** Firefox und Safari nicht geprüft.
- **Modus B:** nicht live, nur `leseBegrenzt` und Code.

## Befunde und Zuständigkeit

- **P8-L-1** (Low, architect): Die geerbte Variable `RAUMSTROM_STAGING` erzeugt einen Staging-Build. Belegt mit `RAUMSTROM_STAGING=1 node scripts/astro.mjs build`: `/styleguide/`, Ratgeber-Entwürfe, `robots.txt` mit Disallow, `allowedDomains` mit localhost, Rechtstexte mit `entwurf: true` gerendert.
- **P8-I-1** (Info, backend-api/architect): `X-Forwarded-Host` im Herkunfts-Check. Proxy-Anforderung in `DEPLOYMENT.md:27` dokumentieren.
- **P8-I-2** (Info, architect): veraltete Allowlist-Ausnahme, keine Warnung bei ungenutzten Einträgen.
- **P8-I-3** (Info, backend-api): gleiche Werte für ALTCHA- und CSRF-Secret werden angenommen.
- **P8-I-4** (Info, architect): Mailpit-Image ohne Digest.
- **P8-I-5** (Info, backend-api): MIME-Typ für `.ttf` fehlt.

## Phase 8 – Nachprüfung (`6cf0a58`)

**Urteil: Es sind keine High- und keine Medium-Befunde offen.** Details stehen in `docs/SECURITY-REPORT.md`, Abschnitt „Phase 8 – Nachprüfung".

- **P8-L-1 behoben:**
  - `RAUMSTROM_STAGING=1 npm run build` bricht ab (Exit 1).
  - `RAUMSTROM_STAGING=1 node scripts/astro.mjs build` erzeugt einen echten Prod-Build: kein Styleguide, keine Entwürfe, `robots.txt` erlaubt, `allowedDomains` ohne localhost, Rechtstexte byte-gleich mit dem früheren Prod-Build.
  - Getestet in der Kopie `scratchpad/re-repo`.
- **P8-I-1:** Mehrfachwerte behoben (es zählt der letzte gültige Eintrag). Ein einzelner durchgereichter Client-Wert bleibt proxyabhängig (Info, akzeptiert).
- **P8-I-2 bis P8-I-5:** behoben (P8-I-4 nur statisch geprüft).
- **Neue Änderungen geprüft:**
  - `forwardedHost`/`HOST_RE` (linear, Länge vor der Regex geprüft, doppelte Kopfzeilen korrekt)
  - `herkunft.ts` (Listen → 403, ungültige Werte fallen auf `Host` zurück)
  - `staging.mjs` (`'0'` statt Löschen; Leser vergleichen `=== '1'`)
  - Kein neuer Befund außer P8-I-6.
- **Neu P8-I-6 (Info, architect):** `docs/DEPLOYMENT.md:29` beschreibt noch „erster Wert".
- **Regression ohne Befund:**
  - Header/CSP (226 Dateien, 47 Seiten), 0 Fremd-Requests
  - Kontakt-API 200/403/413/415/422/429, Planer-API 200/400/403/406/413/422
  - Keystatic 404 im Prod-Pfad, `npm audit` 0, Lizenzen ok
- **Skripte:** `scratchpad/sec/re/` (`xfh.mjs`, `dup.mjs`, `fix-*.mjs`, `fix-p1.mts`, `h1f.mjs`, `h2.mjs`, `f1.mjs`, `a4.mjs`).
