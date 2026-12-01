# SECURITY-REPORT

Pflege: `security-auditor`. Jede Prüfphase als eigener Abschnitt. Befunde mit Schweregrad, `Datei:Zeile`, Reproduktion, Fix-Vorschlag; „belegt" = am laufenden Server reproduziert, „Vermutung" = aus dem Code abgeleitet, nicht vollständig nachgewiesen.

---

## Phase 2 – Kontakt-API

- **Stand:** `8a1a7f7` (main), frischer Klon `/tmp/sec2`, `npm ci`, `npm run build:staging` (`npm run build` bricht wegen offener Platzhalter ab, wie vorgesehen). Es gibt also nur einen Staging-Build. Er hat dieselbe Server- und API-Logik wie der Produktions-Build, nur `allowedDomains` enthält zusätzlich `localhost` und `127.0.0.1`.
- **Umgebung:** `node server/server.mjs` mit Test-Secrets, zweimal gestartet: A auf `:18480` mit `TRUST_PROXY=false` und B auf `:18481` mit `TRUST_PROXY=true`, damit wechselnde Client-Kennungen per XFF getestet werden können. Eigener Mailpit-Container `sec2-mailpit` auf `127.0.0.1:21025/28025` mit STARTTLS und Wegwerf-Zertifikat über `NODE_EXTRA_CA_CERTS`. Nach dem Test wurde alles beendet bzw. entfernt.
- **Werkzeuge:** eigene Node-Skripte (fetch/net/http, ALTCHA über `altcha-lib` `solveChallenge` gelöst), curl, sharp und pillow-heif für die Testbilder, `npm audit`, Semgrep 1.186.0 mit lokalen Regeln aus `semgrep/semgrep-rules` (javascript, typescript, html, generic/secrets), OWASP ZAP Baseline (`zaproxy/zap-stable`, Docker, `--network host`).

### Gesamturteil

**Bedingt bestanden, mit 1 High und 2 Medium.** Die Sicherheitslogik hält: Origin/CSRF, ALTCHA mit Replay-Schutz, Validierung, Uploads (Signatur und Neukodierung), Mail-Header, Fehlermeldungen, Logs und Header. Es gab keine Injection, kein XSS, keinen Pfad-Ausbruch, keine Secrets im Repo oder in `dist/` und keine Stacktraces in Antworten. Die Schwächen betreffen die **Verfügbarkeit**: Ein einzelner Client ohne Token kann das Formular für eine Stunde sperren (H-1). Die Per-Client-Drosselung lässt sich bei `TRUST_PROXY=false` per `X-Forwarded-For` umgehen (M-1). HEIC-Uploads kosten unverhältnismäßig viel Speicher (M-2). Vor dem Livegang müssen H-1, M-1 und M-2 behoben und erneut geprüft werden.

| ID | Schwere | Kurz | Status |
|---|---|---|---|
| H-1 | High | Globales Limit und Parallel-Slots werden vor jeder Authentifizierung verbraucht: ein Client sperrt das Formular für 1 h | belegt |
| M-1 | Medium | `TRUST_PROXY=false` vertraut trotzdem dem ersten `X-Forwarded-For` (über Astros `clientAddress`), Per-Client-Limits umgehbar | belegt |
| M-2 | Medium | HEIC-Pfad: 4 Anfragen mit je 5 × 24 KB HEIC ergeben 1,78 GB RSS, die nicht wieder freigegeben werden; der Event-Loop blockiert bis 1,6 s | belegt |
| L-1 | Low | Protokoll-relative Weiterleitung `/%2Fkontakt` → `Location: //kontakt/` | belegt |
| L-2 | Low | `TRACE` auf `/api/*` → 500 und Astro-Stacktrace im Log | belegt |
| L-3 | Low | RFC-2047-Encoded-Word im Reply-To-Anzeigenamen bleibt stehen | belegt (Header), Wirkung im Client: Vermutung |
| L-4 | Low | Eingangsbestätigung an beliebige Adressen (fester Text), bis 60/h | belegt (Design) |
| I-1…I-5 | Info | siehe unten | – |

### H-1 · High · Unauthentifizierte Sperre des Kontaktformulars (globales Limit und Parallel-Slots)

- **Ort:** `src/lib/security/kontakt-ablauf.ts:71-76` (`LIMITS.kontaktGesamt.pruefe('gesamt')` läuft bei **jeder** Anfrage, auch wenn das Per-Client-Limit schon greift, und noch vor CSRF/ALTCHA). `src/lib/security/kontakt-ablauf.ts:78` belegt den Parallel-Slot, bevor der Body gelesen wird (`:86`). `src/lib/security/api.ts:48` (60/h global) und `:58` (`Parallelitaet(4)`).
- **Reproduktion (belegt, Server B):**
  1. Ein Client (fester XFF `203.0.113.7`) sendet 70 × `POST /api/contact` mit gleichem Origin, `multipart` und nur `name=x`, also ohne CSRF und ohne ALTCHA. Ergebnis: 5 × 403, danach 65 × 429.
  2. Danach eine vollständig gültige Anfrage (CSRF und gelöstes ALTCHA) von einem **anderen** Client (`198.51.100.99`) → **429, `Retry-After: 3526`**. Das Formular ist für alle gesperrt, rund 59 min.
  3. Variante Slowloris: 4 Verbindungen mit `Content-Length: 1000000`, die 1 Byte pro 5 s senden. Eine gültige Anfrage während dieser Zeit → **503**. Die Slots werden erst nach `requestTimeout` (60 s, `server/server.mjs:103`) mit 408 frei. Dafür braucht es kein Token, nur Origin und Content-Type, die ein Nicht-Browser-Client beliebig setzt.
- **Wirkung:** Der wichtigste Geschäftskanal (Anfragen) lässt sich mit einer curl-Schleife (rund 60 Anfragen pro Stunde) dauerhaft abschalten. CVSS 3.1 etwa 7.5 (AV:N/AC:L/PR:N/UI:N/A:H).
- **Fix-Vorschlag (backend-api):**
  - Das globale Budget nur für Anfragen zählen, die das Per-Client-Limit bestanden haben, besser erst **nach** gültigem CSRF und gültigem ALTCHA (also für echte Versandversuche). Für rohe Last reicht das Per-Client-Limit, das nach M-1 an der echten Adresse hängt.
  - Den Parallel-Slot erst nach der CSRF-Prüfung belegen. Dafür den CSRF-Token zusätzlich als Header (`X-CSRF-Token`) senden, damit er vor dem Body-Parsing prüfbar ist, oder den Slot erst nach `formData()` belegen und das Body-Lesen mit einem eigenen kurzen Timeout begrenzen (z. B. 20 s statt 60 s).
  - Optional: globales Limit als Schutz des SMTP-Kontingents nur auf erfolgreich versandte Mails anwenden und eine Alarm-Logzeile ausgeben, wenn es greift.
- **Nachtest:** Schritte 1 bis 3 wiederholen. Erwartung: Eine legitime Anfrage von einem zweiten Client erhält 200.

### M-1 · Medium · `TRUST_PROXY=false` schützt nicht: Astro setzt `clientAddress` aus dem ersten `X-Forwarded-For`

- **Ort:** `src/lib/security/anfrage.ts:5-10` (`context.clientAddress`) und `src/lib/security/schluessel.ts:42-48` (ohne `TRUST_PROXY` wird `socketAdresse` direkt übernommen). Ursache in Astro 7.4.12: `node_modules/astro/dist/core/app/node.js:62-64`. Ist der Host gegen `security.allowedDomains` validiert, ist `clientAddress` der **erste** XFF-Eintrag, also vom Client gesetzt.
- **Reproduktion (belegt, Server A, `TRUST_PROXY=false`):** Mit `Host: raumstrom.de`, `X-Forwarded-Proto: https`, `Origin: https://raumstrom.de` und wechselndem `X-Forwarded-For: 192.0.2.$i` → 8 × 403 (CSRF), **nie 429**. Mit festem XFF → 5 × 403, dann 429. `GET /api/altcha` 40 × mit wechselndem XFF → 40 × 200 (Limit 30/10 min). Derselbe Effekt trat im Staging-Build auch mit `Host: 127.0.0.1:18480` auf.
- **Wirkung:** Die Per-Client-Limits (Kontakt 5/15 min, CSRF/ALTCHA 30/10 min) sind für jeden Client umgehbar. Das gilt im Produktionsbetrieb direkt (der Angreifer setzt `X-Forwarded-Proto: https` selbst) und ebenso hinter einem Proxy, der XFF anhängt. Gegenmittel bleiben nur das globale Limit (das wiederum H-1 auslöst) und der ALTCHA-Arbeitsnachweis. Der dokumentierte Sicherheitshinweis „TRUST_PROXY nur hinter eigenem Proxy" kehrt sich damit um: Der Standardwert ist der unsichere.
- **Fix-Vorschlag (backend-api, Rücksprache architect wegen `server/server.mjs`):** Die Socket-Adresse nicht aus `context.clientAddress` nehmen, sondern in `server/server.mjs` vor `astroHandler` als `req.socket.remoteAddress` durchreichen (z. B. per Symbol oder `locals` am Request bzw. eigenem Header, den der Server immer **überschreibt**). Alternativ setzt `server/server.mjs` bei `TRUST_PROXY=false` `delete req.headers['x-forwarded-for']` (sowie `-host`, `-proto` und `-port`), bevor Astro den Request baut. Dazu ein Unit- oder E2E-Test: `TRUST_PROXY=false` plus wechselnder XFF → 429 nach 5.
- **Nachtest:** Reproduktion wiederholen. Erwartung: 429 nach der fünften Anfrage, auch bei wechselndem XFF.

### M-2 · Medium · HEIC-Dekodierung: Speicherverstärkung und blockierter Event-Loop

- **Ort:** `src/lib/uploads/bild.ts:50-73` (`heicZuRoh`): libheif-WASM dekodiert synchron im Haupt-Thread. `:66` legt RGBA mit bis zu 40 MP × 4 = 160 MB als JS-Puffer an, dazu kommen die Puffer im WASM-Heap. `:79` übergibt das Ergebnis als rohe Eingabe an sharp. Das `timeout` von sharp (`:89`) gilt nicht für den libheif-Schritt. Der WASM-Speicher wächst und schrumpft nicht.
- **Reproduktion (belegt, Server B):** `flach.heic` mit 8000 × 5000 einfarbigen Pixeln ist nur **24 KB** groß (pillow-heif).
  - 1 Anfrage mit 5 Fotos: 200, 5,6 s, `/healthz` bis **675 ms** blockiert, VmHWM **970 MB**.
  - 4 Anfragen parallel mit je 5 Fotos (zusammen rund 0,5 MB Upload): 4 × 200, 11,3 s, `/healthz` bis **1,6 s** blockiert, VmHWM **1,78 GB**, RSS danach dauerhaft **1,63 GB**.
  - Zum Vergleich: PNG mit 39,7 MP (128 KB) über sharp, 5 Stück in 3,1 s, unauffällig.
- **Wirkung:** Ein Container mit 1 bis 1,5 GB Speicherlimit (Phase 6) wird beendet (OOM), der Server blockiert für alle Seiten. Für jede Anfrage braucht es ein gelöstes ALTCHA (rund 1 s), die Per-Client-Limits sind nach M-1 umgehbar, und vier Anfragen genügen.
- **Fix-Vorschlag (backend-api):**
  - Eigenes, niedrigeres Pixellimit für HEIC, z. B. 24 MP (iPhone-Fotos 12 bis 48 MP; 48-MP-ProRAW kommt als HEIC selten vor) oder Begrenzung auf 1 HEIC je Anfrage.
  - HEIC-Dekodierung in einen `worker_thread` mit `resourceLimits` (z. B. `maxOldGenerationSizeMb`) und hartem Timeout auslagern; den Worker nach jeder Anfrage beenden, damit der WASM-Heap freigegeben wird.
  - Für HEIC eine eigene Parallelitätsgrenze von 1 setzen.
  - Für den Container (Phase 6) Speicherlimit und Neustart-Richtlinie vorsehen.
- **Nachtest:** Reproduktion wiederholen. Ziel: VmHWM unter 600 MB, `/healthz`-Latenz unter 200 ms.

### L-1 · Low · Protokoll-relative Weiterleitung über kodierten Schrägstrich

- **Ort:** `server/static.mjs:70`. Die Weiterleitung wird aus dem **dekodierten** `pathname` gebaut.
- **Reproduktion (belegt):** `curl -s --path-as-is -o /dev/null -w '%{http_code} %header{location}' 'http://127.0.0.1:18480/%2Fkontakt'` → `308 //kontakt/`. `/%2F%2Fkontakt` → `///kontakt/`, `/%2Fleistungen` → `//leistungen/`. Browser lösen das als `https://kontakt/` auf.
- **Wirkung:** Weiterleitung nur auf einteilige Hostnamen, die als Verzeichnis in `dist/client` existieren (kontakt, leistungen, fonts …). Relevant nur in Netzen mit DNS-Suchdomäne (Intranet). Kein Ziel frei wählbar.
- **Fix-Vorschlag (architect):** `return { redirect: '/' + segments.join('/') + '/' }` und Segmente beim Zusammensetzen URL-kodieren (`encodeURIComponent`).

### L-2 · Low · `TRACE`/`CONNECT` auf `/api/*` → 500 und Stacktrace im Log

- **Ort:** `server/server.mjs:72-76`. Astro baut `new Request()` mit der Methode TRACE, undici wirft, `@astrojs/node` loggt `[ERROR] Could not render /api/contact` mit vollem Stack.
- **Reproduktion (belegt):** `curl -si -X TRACE http://127.0.0.1:18480/api/contact` → `500 Internal Server Error` (Text „Internal Server Error", keine Interna in der Antwort). Im Log stehen 10 Zeilen Stack je Anfrage. Das bläht das Log auf und widerspricht der Vorgabe „Log ohne Interna".
- **Fix-Vorschlag (architect):** In `server/server.mjs` vor dem Astro-Aufruf nur `GET, POST` (und `HEAD`) für `/api/*` zulassen, sonst `plain(res, 405, …, { Allow: 'GET, POST' })`.

### L-3 · Low · Encoded-Word im Reply-To-Anzeigenamen

- **Ort:** `src/lib/mail/kontakt-mails.ts:16-18` (`anzeigeName` entfernt `" < > , ; : \ @`, aber nicht `=?…?=`).
- **Reproduktion (belegt):** Name `Eve "Boss" <ceo@firma.de>, x@y.de; =?utf-8?B?QmNjOiB2QHguZGU=?=` → Header `Reply-To: "Eve Boss ceo firma.de x y.de =?utf-8?B?QmNjOiB2QHguZGU=?=" <eve+tag@sub.example.org>`. Die Adresse bleibt korrekt, es entsteht **kein** neuer Header (CRLF wird vorher mit 422 abgelehnt, belegt).
- **Wirkung (Vermutung):** Manche Clients dekodieren Encoded-Words auch in Quoted-Strings (RFC 2047 verbietet das) und zeigen dann einen frei gewählten Anzeigenamen samt `<…@…>` an, also Anzeige-Spoofing gegenüber dem Betreiber.
- **Fix-Vorschlag (backend-api):** In `anzeigeName` zusätzlich `=?` und `?=` entfernen (z. B. `.replace(/=\?|\?=/g, ' ')`). Unit-Test ergänzen.

### L-4 · Low · Eingangsbestätigung an fremde Adressen

- **Ort:** `src/lib/security/kontakt-ablauf.ts:150-158`.
- **Befund (belegt, Design):** Wer CSRF und ALTCHA löst, kann eine Bestätigung an jede Adresse schicken. Der Inhalt ist fest, ohne Nutzereingaben (belegt im Mailpit-Rohtext) und mit `Auto-Submitted: auto-replied`. Die Grenze liegt bei 2 je Adresse in 23 h und über das globale Limit bei 60/h. Kein Spam-Relay, aber Backscatter mit Reputationsrisiko für die Absenderdomain.
- **Vorschlag:** Akzeptabel. Optional die Bestätigung nur senden, wenn das globale Limit weit unterschritten ist (z. B. höchstens 20/h), und SPF/DKIM/DMARC für `MAIL_FROM` im Launch-Check aufnehmen.

### Info

- **I-1 · `X-Forwarded-Host` mit `TRUST_PROXY=true`** (`src/lib/security/herkunft.ts:25`): Wird der erste XFH-Eintrag genommen, besteht `Origin: https://evil.example` plus `X-Forwarded-Host: evil.example` die Herkunftsprüfung (belegt, 200). Ein Browser kann XFH cross-site nicht setzen, und `Sec-Fetch-Site: cross-site` wird vorher abgewiesen (belegt, Astro-`checkOrigin` 403). Das ist also kein CSRF. Empfehlung: Nur dem Proxy-Wert vertrauen (letzter Eintrag) oder XFH ganz ignorieren und nur die feste Domain erlauben.
- **I-2 · ALTCHA `solution.counter`** wird bei signiertem Schlüssel nicht geprüft. Ein Payload mit `counter+1` wurde akzeptiert (belegt). Maßgeblich ist `derivedKey` gegen `keySignature`, der Arbeitsnachweis bleibt nötig. Der Replay-Schutz über die Nonce griff anschließend für das Original (422 „wiederholt", belegt). Kein Befund.
- **I-3 · EinmalSpeicher-Verdrängung** (`src/lib/security/speicher.ts:58-68`): Bei 50 000 Einträgen fallen die ältesten heraus, ein Replay wird theoretisch möglich. Wegen des globalen Limits (60/h) ist das praktisch nicht erreichbar. Kein Handlungsbedarf, solange H-1 das globale Limit nicht entfernt. Bei einer Änderung erneut bewerten.
- **I-4 · PNG-Header-Bombe** 20000 × 20000 liefert „Foto konnte nicht gelesen werden" statt „zu groß" (die libvips-Meldung passt nicht auf `/pixel limit/i`, `src/lib/uploads/bild.ts:99`). Sicher abgewiesen, nur die Meldung ist ungenau.
- **I-5 · Semgrep** (17 Treffer, 0 im Prüfumfang mit Laufzeitrisiko): `detect-redos` `server/site.mjs:20` (nur zur Build-Zeit auf eigener Domain), `lazy-load-module` `src/lib/uploads/bild.ts:43` (bewusst), `html-in-template-string` `src/components/sections/markdown.ts`, `src/lib/content/rechtstext.ts` (Build-Zeit aus Repo-Inhalten, außerhalb Phase 2, in Phase 7 mit Fokus auf Keystatic-Eingaben ansehen), `prototype-pollution-loop` `src/lib/content/rechtstext.ts:49` (Build-Zeit). 3 Parser-Fehler bei `.astro`-Dateien.

### Geprüft ohne Befund (belegt)

| Bereich | Test | Ergebnis |
|---|---|---|
| Origin | fehlt / fremd / `null` / ohne `Sec-Fetch-Site` mit falschem Origin | 403 (eigene Meldung) |
| Sec-Fetch-Site | `cross-site`, `same-site` | 403 (Astro `checkOrigin`) |
| CSRF | fehlt / manipuliert / Ablauf verändert / zweite Nutzung | 403, kein Versand |
| ALTCHA | fehlt / Müll / `expiresAt` verlängert / `cost=1` / Replay | 422, kein Versand |
| Felder | unbekanntes Feld, doppeltes Feld, Datei in Textfeld | 400 |
| Validierung | CRLF in Name und E-Mail, Komma-/Quoted-Adresse, unbekanntes `anliegen` (`../../etc`), Nachricht 4001 Zeichen, `skizze` kein JSON, Einwilligung fehlt | 422 mit deutscher Feldmeldung |
| Honeypot | `website` gefüllt | 200, kein Versand |
| Content-Type | `text/plain`, `x-www-form-urlencoded` → 415; falsche Boundary → 400 | ok |
| Größe | `Content-Length` 30 MB → 413; `Content-Length: abc` → 400; chunked 40 MB ohne Länge → 400 nach 128 ms; Datei 11 MB → 422; 6 Dateien → 422; leere Datei → 422 | ok |
| Magic Bytes | HTML als `image/jpeg`, SVG (auch `image/svg+xml`), AVIF, GIF → 422 „Format"; JPEG-Signatur plus HTML → 422 „defekt" | ok |
| Polyglot | gültiges JPEG plus angehängtes `<script>` → 200, Anhang neu kodiert, ohne Fremdbytes | ok |
| Pixel-Flut | PNG 39,7 MP (128 KB), 5 Stück → 2560 × 2560-JPEGs in 3,1 s; Header-Bombe 20000² → 422 | ok |
| EXIF/GPS | JPEG mit Make/Model/Copyright/GPS und Orientation 6 → Anhang `foto-1.jpg` 480 × 640, ohne EXIF/ICC/XMP; Dateiname `../../etc/passwd.jpg` ignoriert | ok |
| HEIC | Fixture → 200, Anhang JPEG (Last siehe M-2) | ok |
| Mail | From immer `MAIL_FROM`, Kunde nur `Reply-To`, Betreff fest; `text/plain`, HTML/Links/`.`/`QUIT` in der Nachricht bleiben wirkungsloser Text (quoted-printable); Bestätigung ohne Nutzereingaben | ok |
| 303-Pfad | ohne `Accept: application/json` → `303 /kontakt/danke/` | ok |
| Methoden | PUT/DELETE/OPTIONS/PATCH/GET auf `/api/contact` → 405 `Allow: POST`; POST/HEAD `/api/csrf` → 405; Seiten: Nicht-GET → 405 (TRACE: L-2) | ok |
| Keystatic | `/keystatic`, `/keystatic/`, `/api/keystatic`, `/api/keystatic/x` → 404 | ok |
| Pfade | `%2e%2e`, `..%2f`, `%5c`, `%00`, `/.env`, `/.git/config`, `/_headers.json`, `/../server/entry.mjs`, `/server/`, `/client/index.html` → 404; `/.well-known/security.txt` → 200 | ok (Redirect: L-1) |
| Host-Header | `Host: evil.example` → relative `Location`, keine Host-Übernahme; Query mit `%0d%0a` bleibt kodiert, kein `Set-Cookie` | ok |
| TRUST_PROXY=true | letzter XFF-Eintrag zählt; erster Eintrag wechselnd → 429 nach 5 | ok |
| Fehlerantworten | nur feste deutsche Texte; 500 nur „Internal Server Error" bzw. eigene Meldung | ok |
| Logs | nur Ereignisnamen (`[api] kontakt: …`); keine Namen, Adressen, IPs, Tokens (grep auf `@`, IPv4, Testnamen: 0 Treffer außer Startzeile/Astro-Pfad) | ok (Ausnahme L-2) |
| Header | Seiten und API: HSTS (2 J., includeSubDomains), nosniff, XFO DENY, Referrer-Policy, Permissions-Policy (20 Features aus, fullscreen self), COOP/CORP same-origin, OAC, X-Permitted-Cross-Domain-Policies | ok |
| CSP | alle 30 HTML-Seiten mit eigener Policy aus `_headers.json`; Skripte/Styles per SHA-256; kein `unsafe-inline`/`unsafe-eval`/`wasm-unsafe-eval` im Staging-Build; `frame-ancestors 'none'`, `object-src 'none'`, `base-uri`/`form-action 'self'`, `upgrade-insecure-requests`; Fallback für Assets/API `default-src 'none'`; 0 `style=`/`on*=` im HTML | ok |
| Formular-Client | nur `textContent`, `?anliegen=` nur gegen Optionsliste, kein `innerHTML` | ok |
| Secrets | Repo/Historie: nur Test-Fixtures (`'a'.repeat(40)` u. ä.), keine `.env`/Schlüssel committet; `dist/` ohne Secrets, ohne Sourcemaps | ok |
| `npm audit` | 0/0/0/0; `npm run audit` ok. `npm audit signatures` konnte nicht laufen (Download blockiert, Netzrichtlinie) | ok / offen |
| ZAP Baseline | 60 PASS, 0 FAIL, 2 WARN informativ: 10109 „Modern Web Application" (noscript-Hinweis), 10031 „User Controllable Attribute" bei `?anliegen=` (Falsch-Positiv: statisches HTML, Client prüft gegen Optionsliste) | ok |

### Nicht geprüft / Grenzen

- Kein echter Produktions-Build (`check:launch` offen). Unterschied zu Staging: `allowedDomains` ohne localhost; M-1 wurde mit `Host: raumstrom.de` plus `X-Forwarded-Proto: https` nachgestellt.
- Container-Härtung, Mistral, Planer-Versand: Phase 6.
- `npm audit signatures` und Trail-of-Bits-`supply-chain-risk-auditor`: nicht ausgeführt (Netz bzw. nicht im Auftrag).
- Mozilla Observatory: kein Zugriff auf den externen Dienst. Nach den Headern zu urteilen ist A+ zu erwarten, mit einem Abzug, falls Observatory `X-Frame-Options` neben `frame-ancestors` anders bewertet.

### Rückgabe an die bauenden Agenten

- **backend-api:** H-1, M-1 (zusammen mit architect), M-2, L-3, optional L-4, I-1, I-4.
- **architect:** L-1, L-2 (`server/server.mjs`, `server/static.mjs`), Server-Anteil von M-1.
- Nach den Fixes prüft der security-auditor H-1, M-1, M-2, L-1, L-2 und L-3 mit den oben genannten Reproduktionen erneut.

### Phase 2 – Nachprüfung

- **Stand:** `main` @ `0065724` (enthält `41b1886` backend-api und `fbf8971` architect). `npm run build:staging` frisch gebaut (124 vorkomprimierte Dateien). Unit-Tests `backend-api-fixes` und `server-http`: 53/53 grün.
- **Umgebung:** `node server/server.mjs` mit Test-Secrets (ohne `.env`), A auf `:18480` mit `TRUST_PROXY=false`, B auf `:18481` mit `TRUST_PROXY=true` (wechselnde Client-Adressen per XFF). Kein Docker und kein Mailpit: SMTP zeigt auf einen geschlossenen Port, **502 heißt also „alle Prüfungen bestanden, nur der Versand scheitert"**. ALTCHA wurde mit `altcha-lib` `solveChallenge` gelöst. HEIC-Testbilder kamen aus pillow-heif 1.8.1 (Scratch-venv). Speicher gemessen als VmHWM/VmRSS des Serverprozesses (`/proc/<pid>/status`), Latenz über `/healthz` alle 50 ms. Für jede Messung wurde B neu gestartet.

#### Gesamturteil

**Nicht bestanden, knapp.** M-1, L-1, L-2, L-3 und L-4 sind behoben (belegt). Die ursprünglichen Reproduktionen zu H-1 und M-2 schlagen nicht mehr an. Der Event-Loop bleibt frei, und ein Client ohne Token sperrt niemanden mehr. Es gibt aber zwei neue, belegte Wege zur Sperre (N-1, N-2, je Medium). Außerdem liegt der Spitzenspeicher bei HEIC über dem Nachtest-Ziel (M-2-Rest). Alle drei Fixes sind klein und lokal. Danach ist ein kurzer Nachtest nötig.

| ID | Status | Kurz |
|---|---|---|
| H-1 | **teilweise** (Repro behoben, Rest = N-1, N-2) | Flut ohne Token und Slowloris mit 1 B/2 s sperren nicht mehr |
| M-1 | **behoben** (belegt) | XFF, `Forwarded`, `X-Real-IP` und `x-raumstrom-client-ip` vom Client wirken nicht mehr |
| M-2 | **teilweise** (belegt) | Event-Loop frei, 40 MP abgewiesen, Dekodierung seriell; Spitze 690–850 MB statt < 600 MB |
| L-1 | **behoben** (belegt) | keine protokoll-relative Weiterleitung |
| L-2 | **behoben** (belegt) | TRACE und andere Methoden → 405, kein Stack im Log |
| L-3 | **behoben** (belegt, Header) | `=?`/`?=`, Bidi und Zero-Width werden entfernt |
| L-4 | **behoben** (Code und Unit-Test; ohne SMTP nicht dynamisch geprüft) | 20 Bestätigungen/h gesamt |
| Kompression | **ohne Befund** (belegt) | `.br`/`.gz` nicht direkt abrufbar, Vary korrekt, API unkomprimiert |
| N-1 | **neu · Medium · belegt** | globales Budget mit gelösten ALTCHA ohne einzige Mail aufbrauchbar |
| N-2 | **neu · Medium · belegt** | `ANNAHME`-Slots (8) gelten für die ganze Anfrage; 4 Adressen sperren das Formular für 55 s je Runde |
| N-3 | neu · Info · belegt | libheif schreibt Fehlerobjekte per `console.log` ins Server-Log |

#### H-1 · teilweise behoben

- **Belegt (Server B):** 70 × `POST /api/contact` ohne Token von `203.0.113.7` → 5 × 403, 65 × 429. Danach eine gültige Anfrage von `198.51.100.99` → **502** (früher 429, `Retry-After: 3526`).
- **Belegt, Slowloris wie im Original (1 Byte alle 2 s, 4 Verbindungen von 2 Adressen):** Eine gleichzeitige gültige Anfrage → **502 nach 15 ms**. Die Slowloris-Verbindungen erhalten **408 nach 10,0 s** (`src/lib/security/body.ts:18-19`, Mindestrate nach Schonfrist).
- Das globale Limit steht jetzt hinter CSRF und ALTCHA (`src/lib/security/kontakt-ablauf.ts:148`). Das entspricht dem Fix-Vorschlag. Es steht aber noch **vor** der Bildprüfung und vor dem Versand, siehe N-1. Die Slot-Logik lässt sich mit regelkonformer Rate weiter belegen, siehe N-2.

#### N-1 · Medium · Globales Budget ohne Mailversand aufbrauchbar (belegt)

- **Ort:** `src/lib/security/kontakt-ablauf.ts:148` (`kontaktGesamt.pruefe` verbraucht das Budget). Bilder werden erst danach geprüft (`:160-171`, `erkenneBildTyp`/`kodiereNeu`), der Versand folgt bei `:182`. Limit 60/h in `src/lib/security/api.ts:53`.
- **Reproduktion (Server B):** 12 Adressen (`192.0.2.120–131`) × 5 Anfragen mit gültigem CSRF, gelöstem ALTCHA und einem „Foto" `kein bild` als `image/jpeg`. Ergebnis: 422 „Foto" für jede Anfrage, **keine Mail**, Dauer **31,7 s**. Danach eine gültige Anfrage eines anderen Clients → **429, `Retry-After: 3321`**. Das Formular ist rund 55 min für alle gesperrt. Im Log stehen nur `foto abgelehnt typ` und `WARNUNG globales limit erreicht`.
- **Wirkung:** Die Annahme im Fix-Bericht („dabei gehen aber 60 echte Mails beim Betreiber ein") stimmt nicht. Die Sperre bleibt still und kostet 60 ALTCHA-Lösungen (rund 1 s je Lösung) sowie 12 Adressen. Mit IPv6 genügt ein /56, weil jedes /64 einen eigenen Bucket bekommt (`src/lib/security/schluessel.ts:25`). Bei 3 Adressen dauert es eine Stunde. CVSS etwa 5.3 (AV:N/AC:L/PR:N/UI:N/A:L).
- **Fix-Vorschlag (backend-api):** Das Budget vor der teuren Arbeit nur **lesen** (z. B. `RateLimiter.reicht()` ohne Zählung). **Verbrauchen** erst unmittelbar vor `d.sende` (`:182`), also nachdem alle Bilder neu kodiert sind, oder erst nach erfolgreichem Versand. Unit-Test: 60 gültige Anfragen mit defektem Foto, danach eine gültige Anfrage → 200 bzw. 502. Optional bei IPv6 zusätzlich ein Bucket je /48 mit höherem Limit.

#### N-2 · Medium · `ANNAHME`-Slots über die ganze Anfrage, Mindestrate erlaubt 55 s Belegung (belegt)

- **Ort:** `src/lib/security/kontakt-ablauf.ts:92` belegt `ANNAHME` (8, `src/lib/security/api.ts:66`). Freigegeben wird erst in `finally` (`:200`), also nach Bildbearbeitung und SMTP, obwohl der Kommentar (`:85`) und `api.ts` „Body lesen" sagen. Die Mindestrate von 16 KB/s (`src/lib/security/body.ts:19`) erlaubt jeder Verbindung bis zu 55 s (`:18`).
- **Reproduktion 1 (Server B, ohne Token):** 4 Adressen × 2 Verbindungen senden je 20 KB/s (`Content-Length: 20000000`). Eine gültige Anfrage einer fünften Adresse → **503 nach 21 ms** (`Retry-After: 60`). Die 8 Verbindungen enden erst nach **55,1 s** mit 408. Bandbreite insgesamt rund 160 KB/s.
- **Reproduktion 2 (mit ALTCHA):** 8 Anfragen (4 Adressen) mit je 5 × HEIC 24 MP, Rauschen, 0,7 MB je Bild. Eine legitime Anfrage **ohne Foto** 1 s später → **503 nach 0,0 s**. Die Anfragen 5–8 erhalten nach 20,3 s ebenfalls 503 (`PARALLEL`-Wartezeit).
- **Wirkung:** Jede Adresse hat 5 Versuche je 15 min. Für eine dauerhafte Sperre braucht es rund 26 Adressen (8 Slots × 900 s / (5 × 55 s)), mit IPv6 ein einziges /56. Für Runden von 55 s genügen 4 Adressen. In Produktion (`TRUST_PROXY=false`) müssen es echte Adressen sein (Nachstellung per XFF auf B). CVSS etwa 5.3 (A:L).
- **Fix-Vorschlag (backend-api):**
  1. `freiAnnahme()` direkt nach `leseBody`/`formDataAus` aufrufen. Der Speicher danach ist durch `PARALLEL` (4 + 8 Wartende) begrenzt.
  2. `ANNAHME` deutlich erhöhen (z. B. 32) und stattdessen ein **globales Byte-Budget** für Bodys im Lesen führen. Ist es voll, wird die langsamste Verbindung abgebrochen statt die neue abgewiesen.
  3. Die Mindestrate nach der Schonfrist erhöhen (z. B. 64 KB/s, das sind 0,5 Mbit/s) oder an `Content-Length` koppeln: Höchstdauer = Länge / Mindestrate.
  4. IPv6-Bucket wie bei N-1.
  - **Nachtest:** Reproduktion 1 und 2 → die legitime Anfrage erhält 502/200.

#### M-1 · behoben (belegt)

- **Code:** `server/proxy.mjs` löscht bei `TRUST_PROXY=false` alle `x-forwarded-*` und `forwarded` und setzt `x-raumstrom-client-ip` immer neu (`server/server.mjs:82`). Astro baut die Request-Header aus `req.headers` (`node_modules/astro/dist/core/app/node.js:304-318`), also wirkt das Löschen. Kein Code unter `src/` nutzt `clientAddress` (grep). Die Routen lesen nur den Server-Header (`src/lib/security/anfrage.ts:19`).
- **Server A (`TRUST_PROXY=false`), je 8 × `POST /api/contact`:**
  - XFF wechselnd mit `Host: raumstrom.de`, `Origin: https://raumstrom.de`, `X-Forwarded-Proto: https` → 5 × 403, 3 × 429.
  - XFF wechselnd, `x-raumstrom-client-ip` wechselnd, `Forwarded: for=` wechselnd, `X-Real-IP` wechselnd, XFF-Kette mit wechselndem letzten Eintrag → jeweils 8 × 429 (gemeinsamer Socket-Bucket).
  - `GET /api/altcha` 40 × mit XFF und `x-raumstrom-client-ip` wechselnd → 30 × 200, 10 × 429. `GET /api/csrf` ebenso → 30/10.
- **Server B (`TRUST_PROXY=true`):** Erster XFF-Eintrag wechselnd, letzter fest → 5 × 403, 3 × 429. Fester XFF und `x-raumstrom-client-ip` wechselnd → 5/3. Zwei XFF-Header → 5/3. Ungültiger letzter Eintrag → Socket-Bucket. Wechselt der **letzte** Eintrag, entsteht je Eintrag ein eigener Bucket. Das ist gewollt (der eigene Proxy hängt an) und nur sicher, wenn der Port ausschließlich über den Proxy erreichbar ist. Hinweis für Phase 6: Container-Port nicht öffentlich binden, wenn `TRUST_PROXY=true`.

#### M-2 · teilweise behoben (belegt)

| Szenario (Server B, frisch gestartet, Basis ~81 MB) | Ergebnis | Dauer | `/healthz` max | VmHWM | RSS danach |
|---|---|---|---|---|---|
| 1 × 5 × `flach-40mp.heic` (8000 × 5000, 24 KB) | 422 „zu hohe Auflösung" | 0,2 s | 28 ms | 127 MB | 116 MB |
| 1 × 1 × 5000 × 5001 (knapp über 25 MP) | 422 „zu hoch" | 0,2 s | 37 ms | 126 MB | 115 MB |
| 1 × 1 × `flach-24mp` (5712 × 4284) | 502 | 1,3 s | 51 ms | 394 MB | 233 MB |
| 1 × 1 × 10-Bit-RGBA 24 MP | 502 | 1,4 s | 27 ms | **511 MB** | 234 MB |
| 1 × 1 × 30 Top-Level-Bilder à 24 MP (174 KB) | 502 | 1,1 s | 14 ms | 394 MB | 233 MB |
| 1 × 5 × `flach-24mp` | 502 | 5,5 s | 39 ms | 672 MB | 397 MB |
| 1 × 5 × `rausch-24mp` (0,7 MB je Bild) | 502 | 12,0 s | 26 ms | 689 MB | 430 MB |
| 4 × 5 × `flach-24mp` | 4 × 502 | 13,9 s | 39 ms | 715 MB | 438 MB |
| 4 × 5 × `rausch-24mp` | 4 × 502 | 37,6 s | 28 ms | 770 MB | 488 MB |
| 8 × 5 × `flach-25mp` (5000²) | 8 × 502 | 28,6 s | 64 ms | **828 MB** | 462 MB |
| 8 × 5 × `rausch-24mp` | 4 × 502, 4 × 503 (20,3 s) | 38,1 s | – | 821 MB | – |
| defektes / abgeschnittenes HEIC | 422 „nicht gelesen" | 0,1–0,2 s | – | – | – |

- **Behoben:**
  - Der Event-Loop bleibt frei: höchstens 64 ms statt 1,6 s.
  - 40-MP-Bomben werden vor dem Puffer abgewiesen.
  - Die Dekodierung läuft seriell. Beleg: 20 Bilder in 37,6 s, das entspricht rund 1,8 s je Bild nacheinander; dazu der Code `HEIC_SLOT = Parallelitaet(1, 4)`, `src/lib/uploads/heic.ts:19`.
  - Die Spitze ist gegenüber 1,78 GB mehr als halbiert, der Restspeicher sinkt von 1,63 GB auf etwa 0,45 GB.
- **Offen (belegt):** Das Ziel „VmHWM < 600 MB" wird verfehlt. Schon **eine** Anfrage mit 5 HEIC erreicht 672–689 MB, die Spitze liegt bei 828 MB. Bei einem Container-Limit von 1 GB bleibt wenig Reserve, sobald gleichzeitig PNG/JPEG mit bis zu 40 MP über sharp laufen (`MAX_PIXEL`, nicht nachgemessen).
- **Ursachen:**
  - **Vermutung, aus Code und Messung abgeleitet:**
    1. `resourceLimits` (`heic.ts:95`) begrenzen nur den V8-Heap des Workers. WASM-Speicher und ArrayBuffer-Backing-Stores zählen nicht dazu. Ein einzelnes 10-Bit-RGBA-Bild hebt den Spitzenwert um rund 430 MB.
    2. `void worker.terminate()` (`heic.ts:102`) wartet nicht. Der Slot wird in `:129` freigegeben, bevor der WASM-Speicher des alten Workers tatsächlich frei ist. Der nächste Worker startet also überlappend.
    3. Nach dem Slot liegen bis zu 4 RGBA-Puffer à ~100 MB gleichzeitig bei sharp (`PARALLEL` 4), weil der HEIC-Slot nur die Dekodierung umfasst, nicht die Neukodierung.
  - **Belegt:** Die Allokator-Fragmentierung lässt RSS dauerhaft bei 400–490 MB.
- **Fix-Vorschlag (backend-api):**
  - `await worker.terminate()` vor `frei()`.
  - Den HEIC-Slot bis nach `toBuffer()` halten, also Dekodieren und Neukodieren zusammen seriell.
  - Optional `MAX_PIXEL_HEIC` auf 24 MP senken (iPhone 24 MP = 24,47 MP passt weiterhin).
  - Für Phase 6: Container-Limit ≥ 1,5 GB, `MALLOC_ARENA_MAX=2` oder jemalloc prüfen, Neustart-Richtlinie.
  - **Nachtest:** Zeilen „1 × 5 × rausch" und „8 × 5 × flach-25mp".

#### L-1 · behoben (belegt, Server A, `curl --path-as-is`)

- `/%2Fkontakt`, `/%2fkontakt`, `/%2F%2Fkontakt`, `/%5Ckontakt`, `/kontakt%2F`, `/kontakt/%2F`, `/%252Fkontakt`, `/%09/kontakt`, `/%E2%80%AE/kontakt`, `/%40evil.example`, `/kontakt;/` → **404 ohne `Location`** (`server/static.mjs:55`).
- `/kontakt` → `308 /kontakt/`. `/kontakt?x=//evil.example` → `308 /kontakt/?x=//evil.example` (relativ, harmlos). `/%2e%2e/kontakt` → `308 /kontakt/` (WHATWG normalisiert). Die Weiterleitung hat immer genau einen führenden `/` und kodierte Segmente (`:75`).
- **I-6 (Info, belegt):** `//kontakt`, `///kontakt`, `/\kontakt` → **200 Startseite**. `new URL('//x', base)` (`server/server.mjs`, `handle`) liest die Request-Target als Authority, der Pfad wird `/`. Es gibt keine Weiterleitung und keine fremde Ressource, also kein Risiko. Optional: `req.url` mit `//` am Anfang auf 404 setzen.

#### L-2 · behoben (belegt, Server A)

- `TRACE`, `PROPFIND`, `MKCOL`, `LOCK`, `SEARCH`, `PURGE`, `QUERY` auf `/api/contact`, `/api/csrf`, `/api/x` → **405 `Allow: GET, HEAD, POST`**. Auf `/kontakt/` → 405 `Allow: GET, HEAD` (`server/server.mjs:52`, `:79`). `TRACK` → 400 (Node). `CONNECT` → Verbindung ohne Antwort beendet (Node).
- `OPTIONS`/`PUT`/`DELETE`/`PATCH`/`HEAD` erreichen die Routen und erhalten dort 405 mit eigenem `Allow`. Das Server-Log von A enthält **0** Zeilen mit `error`/Stack.
- **I-7 (Info):** `HEAD /api/altcha` → 405 `Allow: GET`. Das ist uneinheitlich mit dem Server-`Allow`, aber kein Risiko.
- **Keystatic (Regression):** `/keystatic`, `/api/keystatic/github/login`, `/%6Beystatic`, `/api/%6Beystatic`, `/api//keystatic`, `/api/./keystatic`, `/API/keystatic` → 404. `dist/server` enthält keine Keystatic-Route.

#### L-3 · behoben (belegt am erzeugten Header, nodemailer MailComposer)

- Der Original-Payload ergibt `Reply-To: "Eve Boss ceo firma.de x y.de utf-8?B?QmNjOiB2QHguZGU =" <e@f.de>`, ohne `=?…?=`.
- `==??utf-8?B?QQ==?==?=` → `"= ?utf-8?B?QQ= = ="`. Zero-Width zwischen `=` und `?` → entfernt, kein neues Paar. Bidi-Override (U+202E) → entfernt.
- Umlaute werden von nodemailer selbst kodiert (`=?UTF-8?Q?J=C3=BCrgen…?=`), wie erwartet. `src/lib/mail/kontakt-mails.ts:21-26`.

#### L-4 · behoben (Code, Unit-Test)

- `darfBestaetigen` (`src/lib/security/kontakt-ablauf.ts:206-211`): erst das Limit je Adresse, dann gesamt 20/h (`api.ts:62`). Bestätigt wird nur nach erfolgreichem Versand der Anfrage. Ohne SMTP wurde das nicht dynamisch geprüft. Die Unit-Tests sind grün.

#### Kompression · ohne Befund (belegt, Server A)

- **Pfade:** `/index.html.br`, `.gz`, `/_astro/*.js.br`/`.gz`, `/index.html.BR`, `/index.html.br/`, `/index.html%2ebr`, `/index.html.b%72`, `/index.html.br.`, `/sitemap-index.xml.gz`, `/kontakt/index.html.br` → 404 (`server/static.mjs:66`, Prüfung nach dem Dekodieren).
- **Aushandlung:**
  - `br, gzip` → br; `gzip` → gzip; ohne Header, `identity` oder `br;q=0, gzip;q=0` → unkomprimiert; `*` → br; `*, br;q=0` → gzip.
  - Content-Type kommt immer vom Original. CSP der Seite auch bei br; 404 auch als br mit 404.
  - `Vary: Accept-Encoding` bei 200 und 304 (`:152`). Ein br-ETag liefert bei `If-None-Match` 304, bei `gzip` nicht (eigenes ETag).
  - woff2/png ohne Vary und ohne Kodierung.
- **Integrität:** Alle 124 Varianten in `dist/client` dekomprimieren byte-gleich zum Original, es gibt keine Variante ohne Original.
- **API:** `/api/csrf` und `/api/altcha` mit `Accept-Encoding: br, gzip` → kein `Content-Encoding`. Die Token-Antworten sind damit nicht BREACH-anfällig. Statische Dateien enthalten keine Geheimnisse.
- **Fremd-Fallback:** Nicht-HTML-Antworten behalten `default-src 'none'`.

#### N-3 · Info · libheif-Ausgaben im Server-Log (belegt)

- **Ort:** Im Worker-Code (`src/lib/uploads/heic.ts:36-66`) werden `print`/`printErr` stummgeschaltet, `console.log` aber nicht. Der JS-Wrapper von libheif-js loggt damit selbst.
- **Reproduktion:** Ein abgeschnittenes HEIC erzeugt 5 Zeilen `Decoding image failed heif_image_handle {} { … message: 'Invalid input: … file position 381' }` je Bild.
- **Wirkung:** Keine personenbezogenen Daten, aber Interna und Zeilen, die ein Client auslöst (begrenzt durch ALTCHA und Limits). Das widerspricht der Vorgabe „Log nur Ereignisnamen".
- **Fix:** Am Anfang des Worker-Codes `console.log = console.warn = console.error = () => {};` setzen.

#### Nicht geprüft / Grenzen

- Ohne Mailpit und Docker gab es keinen erfolgreichen Versand. Mail-Inhalt, Anhänge und L-4 dynamisch sowie der volle E2E-Lauf fehlen (CI oder Docker).
- Kein Produktions-Build (`check:launch` offen). Die Produktions-Hosts wurden über `Host`/`Origin` nachgestellt.
- Kein IPv6-Socket-Test (Server nur auf 127.0.0.1). PNG/JPEG-Speicher unter gleichzeitiger HEIC-Last wurde nicht gemessen.
- Ein Neustart von Server B schlug im Messlauf einmal ohne Logzeile fehl, das ließ sich in 8 Wiederholungen nicht reproduzieren. Ich werte das als Effekt des Test-Harness (Neustart nach 1 s), nicht als Befund.

#### Rückgabe

- **backend-api:** N-1 (Budget erst vor `sende` verbrauchen), N-2 (`ANNAHME` nach dem Lesen freigeben, Byte-Budget bzw. Mindestrate), M-2-Rest (`await terminate`, Slot bis nach sharp), N-3.
- **architect (Phase 6):** Container-Speicher und Allokator (M-2), Port nicht öffentlich bei `TRUST_PROXY=true` (M-1), optional I-6.
- Nach den Fixes prüft der security-auditor N-1, N-2 und M-2 mit den obigen Reproduktionen erneut.

### Phase 2 – zweite Nachprüfung

- **Stand:** `main` @ `1910ac8` (Fixes aus `docs/agent-reports/2-backend-api-fixes.md`, Nachtrag). `npm run build:staging` frisch (124 vorkomprimierte Dateien). Nach einem Container-Neustart wurden die Server neu gestartet. Der Build ist unverändert, der Arbeitsbaum sauber.
- **Umgebung wie in der ersten Nachprüfung:** A `:18480` mit `TRUST_PROXY=false`, B `:18481` mit `TRUST_PROXY=true`, Test-Secrets, SMTP auf einem geschlossenen Port. **502 heißt also „alle Prüfungen bestanden, nur der Versand scheitert".** Kein Docker und kein Mailpit. Für jede Messung wurde B neu gestartet. Gemessen wurde VmHWM/VmRSS aus `/proc/<pid>/status` und `/healthz` alle 50 ms. Die HEIC-Dateien sind dieselben wie in der ersten Nachprüfung (`rausch-24mp` 0,7 MB).

#### Gesamturteil

**Bestanden mit Restpunkten.** N-1, N-2 (beide Original-Reproduktionen), N-3 und I-7 sind behoben (belegt). Bei H-1 und M-1 gibt es keine Regression. Der M-2-Rest ist für reine HEIC-Last behoben: Die Spitze liegt bei 459–550 MB. Es ist kein Medium-Befund mehr offen. Neu sind zwei Low-Befunde (N-4, N-5) und ein Info-Befund (N-6). Keiner davon blockiert Phase 3. N-5 macht `MALLOC_ARENA_MAX=2` in Phase 6 zur Pflicht.

| ID | Status | Kurz |
|---|---|---|
| N-1 | **behoben** (belegt) | 12 × 5 Nicht-Bilder mit gelöstem ALTCHA → 36 × 422, 24 × 429 (Foto-Sperre); danach legitime Anfrage 502 nach 20 ms bzw. mit 12-MP-JPEG 502 nach 1,5 s |
| N-2 | **behoben** (belegt) | Repro 1 und 2 → legitime Anfrage 502 statt 503 |
| M-2-Rest | **behoben für HEIC** (belegt), Rest siehe N-5 | Spitze 459–550 MB |
| N-3 | **behoben** (belegt) | Log enthält nur `kontakt: foto abgelehnt defekt` |
| I-7 | **behoben** (belegt) | `HEAD` 200 bzw. 429 mit `Retry-After`, ohne Body; `PUT`/`DELETE` → 405 `Allow: GET, HEAD` |
| H-1, M-1 | **keine Regression** (belegt) | Werte wie in der ersten Nachprüfung |
| N-4 | **neu · Low · belegt** | Schnelle Leser (≥ 256 KB/s) füllen das Byte-Budget und sperren Foto-Uploads 55 s je Runde |
| N-5 | **neu · Low · belegt** | Gemischte Last HEIC + 40-MP-JPEG/PNG: 687–738 MB; mit `MALLOC_ARENA_MAX=2` 550–563 MB |
| N-6 | neu · Info · belegt | Kleiner Pool: 32 Adressen × 2 sperren Textanfragen rund 5 s je Runde |

#### N-1 · behoben (belegt, Server B)

- Original-Reproduktion: 12 Adressen (`192.0.2.120–131`) × 5 Anfragen mit gültigem CSRF, gelöstem ALTCHA und dem „Foto" `kein bild` als `image/jpeg`.
  - Ergebnis: **36 × 422, 24 × 429** (ab der 4. Anfrage je Adresse `rate-limit fotos`, `src/lib/security/kontakt-ablauf.ts:184-188`).
  - Danach erhält ein anderer Client ohne Foto **502 nach 20 ms**, mit einem 12-MP-JPEG **502 nach 1,5 s**. Vorher waren es 429 mit `Retry-After: 3321`.
  - Eine neue Adresse mit Nicht-Bild erhält weiter 422, die Sperre trifft also nur den eigenen Client.
- Im Code (`kontakt-ablauf.ts:175` nur `stand()`, gezählt erst bei `:223` nach dem `VERSAND`-Slot) gibt es kein Race: `pruefe()` vor `sende` ist die harte Grenze.
- **Restrisiko (akzeptiert, wie im Fix-Bericht):** 60 gültige Textanfragen je Stunde erschöpfen das Budget weiterhin. Dabei gehen 60 Mails beim Betreiber ein, die Sperre ist also sichtbar. Empfehlung für Phase 6: Die Logzeile `WARNUNG globales limit erreicht` per Alarm melden.

#### N-2 · behoben (belegt, Server B)

- **Repro 1** (4 Adressen × 2 Verbindungen à 20 KB/s, `Content-Length: 20000000`):
  - Eine legitime Anfrage ohne Foto erhält **502 nach 33 ms**, mit 12-MP-Foto **502 nach 1,4 s**.
  - Die langsamen Verbindungen erhalten **408 nach 5,2 s** (`src/lib/security/body.ts:21-25`).
- **Repro 2** (8 Anfragen von 4 Adressen mit je 5 × HEIC 24 MP, Rauschen 0,7 MB):
  - Eine Anfrage ohne Foto 1 s später erhält **502 nach 16 ms**.
  - Die Last-Anfragen erhalten 6 × 502 (23,7–54,2 s) und 2 × 503 nach 30,2 s (`PARALLEL`-Wartezeit).
- **Chunked ohne `Content-Length`** (8 × 20 KB/s): Die legitime Anfrage erhält 502 nach 24 ms, die Angreifer 408 nach 5,0 s.
- **Slowloris wie H-1** (1 B/2 s, 2 × 2): Die gültige Anfrage erhält 502 nach 36 ms, die Angreifer 408 nach 5,1 s.
- **Beobachtung (bekannt, architect):** Der Socket schließt nach einem frühen 408 erst nach 11–13 s, bei 55-s-Abbruch nach 61 s. Das Body-Budget ist bis dahin schon frei (`kontakt-ablauf.ts:123`). Es bleibt nur ein Socket offen, keine Sperre.

#### N-4 · Low · Byte-Budget mit schnellen Lesern blockierbar, nur Foto-Uploads (belegt)

- **Ort:** `src/lib/security/api.ts:484` (`ANNAHME`: 16 Slots, `8 × MAX_BODY`, Verdrängung nur unter 256 KB/s) und `src/lib/security/body.ts:28-31` (Frist höchstens 55 s).
- **Reproduktion (Server B):** 8 Adressen × 1 Verbindung mit je 300 KB/s und `Content-Length` = 22 MB (`MAX_BODY`). Nach 7 s kommt eine legitime Anfrage mit 12-MP-Foto:
  - Sie erhält **503 nach 23 ms** (`Retry-After: 60`, Log `ausgelastet annahme`).
  - Eine Anfrage ohne Foto erhält weiter 502, denn sie läuft über den kleinen Pool.
  - Die Angreifer erhalten erst nach **55,1 s** 408. Sie sind nicht verdrängbar, weil sie schneller als 256 KB/s senden. Fertig werden können sie trotzdem nicht: 22 MB bei 300 KB/s dauern 75 s, die Frist beträgt aber 55 s.
- **Aufwand und Wirkung:**
  - Etwa 2,4 MB/s (rund 20 Mbit/s) Upload und 4–8 Adressen sperren Foto-Uploads für 55 s je Runde.
  - Bei 5 Versuchen je Adresse und 15 min braucht eine Dauersperre etwa 26 Adressen.
  - Textanfragen bleiben möglich, die Kontaktaufnahme ist also nie ganz blockiert. CVSS etwa 3.7 (AV:N/AC:H/PR:N/UI:N/A:L).
- **Fix-Vorschlag (backend-api, optional):**
  1. In `Annahme.belege` zusätzlich Leser als verdrängbar werten, die ihre Frist rechnerisch nicht schaffen: Restbytes / aktuelle Rate > Restfrist. Solche Leser enden ohnehin mit 408. Eine Sperre kostet dann mindestens 22 MB / 50 s ≈ 450 KB/s je Verbindung, und die Bodys werden fertig und danach sofort abgewiesen (403 CSRF).
  2. Die Reservierung je Client auf 1 × `MAX_BODY` begrenzen.
  - **Nachtest:** die obige Reproduktion → die legitime Anfrage mit Foto erhält 502.

#### M-2-Rest · behoben für HEIC (belegt)

| Szenario (Server B frisch, Basis 73–85 MB) | Ergebnis | Dauer | `/healthz` max | VmHWM | RSS danach |
|---|---|---|---|---|---|
| 1 × 5 × `rausch-24mp` (0,7 MB) | 502 | 9,4 s | 23 ms | **459 MB** (vorher 689) | 250 MB |
| 4 × 5 × `rausch-24mp` | 4 × 502 | 37,3 s | 26 ms | **550 MB** (vorher 770) | 316 MB |
| 8 × 5 × `flach-25mp` | 8 × 502 | 29,5 s | 47 ms | **525 MB** (vorher 828) | 281 MB |
| 1 × 5 × 10-Bit-RGB 24 MP | 502 | 4,0 s | 22 ms | 522 MB | 245 MB |
| 1 × 5 × 10-Bit-RGBA 16 MP | 502 | 4,2 s | 24 ms | 471 MB | 214 MB |
| 1 × 5 × 10-Bit-RGBA 24 MP | 422 „zu hohe Auflösung" (Alpha-Limit `heic.ts:23`) | 0,2 s | 24 ms | 122 MB | – |
| 1 × 1 × 30 Top-Level-Bilder à 24 MP | 502 (nur das erste Bild wird dekodiert) | 0,9 s | 17 ms | 349 MB | 138 MB |
| 2 × 5 × PNG 40 MP / 3 × 5 × PNG 40 MP | 502 | 3,2 / 4,9 s | 35 ms | 331 / 336 MB | – |
| 2 × 2 × JPEG 40 MP (9 MB) / 3 × 2 | 502 | 5,5 / 8,1 s | 65–83 ms | 457 / 527–557 MB | = HWM |

- Das Ziel **< 600 MB ist für alle HEIC-Szenarien erreicht**. Die Werte decken sich mit dem Fix-Bericht (± 25 MB).
- Der Event-Loop bleibt frei (≤ 83 ms).
- **Stabilität:** 4 Durchläufe von 3 × 2 × JPEG 40 MP hintereinander auf demselben Server ergaben 527 → 573 → 572 → 572 MB. Der Wert erreicht ein Plateau, es gibt kein Leck.

#### N-5 · Low · Gemischte Bildlast über 600 MB ohne Allokator-Einstellung (belegt)

- **Reproduktion:** gleichzeitig 2 × 5 × HEIC `rausch-24mp`, 2 × 2 × JPEG 40 MP und 2 × 5 × PNG 40 MP (6 Anfragen, je 2 je Adresse).
  - Ergebnis: 6 × 502 in 27 s, `/healthz` ≤ 104 ms.
  - **VmHWM 719, 687, 738, 720 MB** (4 Läufe), RSS danach 535–571 MB.
- **Mit `MALLOC_ARENA_MAX=2`:**
  - Dasselbe Szenario ergibt **550 und 563 MB** (RSS danach 325–362 MB).
  - 3 × 2 × JPEG 40 MP ergibt 394 statt 557 MB.
- **Ursachen:**
  - **Vermutung:** glibc-Arenen von libvips und die WASM-Heaps der Worker fragmentieren sich gegenseitig. Dazu kommen die Rohbodys (bis 3 × 18 MB, zusätzlich die FormData-Kopien), die während der seriellen Bildarbeit im Speicher bleiben.
  - **Belegt:** `BILD_SLOT` serialisiert alles (`src/lib/uploads/bild.ts:18`). Die Spitze steigt also nicht mit der Zahl der Anfragen, sondern mit dem Allokator-Verschnitt.
- **Fix:** **architect (Phase 6, jetzt Pflicht, nicht optional):**
  - `MALLOC_ARENA_MAX=2` im Container bzw. im Startskript setzen.
  - Container-Limit ≥ 1 GB und Neustart-Richtlinie vorsehen.
  - **Nachtest:** das obige Mischszenario im Container → < 600 MB.
  - Optional (backend-api): `MAX_PIXEL` für JPEG/PNG von 40 auf 25 MP senken. Ein 40-MP-Puffer belegt etwa 120 MB. Das kostet aber 48/50-MP-Handyfotos, die heute schon über 40 MP liegen und abgewiesen werden. Deshalb nur, wenn Phase 6 das Ziel nicht erreicht.

#### N-6 · Info · Kleiner Annahme-Pool (belegt)

- 32 Adressen × 2 Verbindungen mit `Content-Length` 256 KB und 1 B/s belegen alle 64 Plätze von `ANNAHME_KLEIN` (`api.ts:483`). Eine legitime Textanfrage erhält **503 nach 7 ms**. Alle 64 Angreifer erhalten 408 nach 5,1 s.
- Eine Dauersperre bräuchte rund 64 × 900 s / (5 × 5 s) ≈ 2300 IPv4-Adressen bzw. rund 575 IPv6-/48. Das ist kein praktikabler Angriff. Ich dokumentiere es nur als Grenze.

#### N-3 und I-7 · behoben (belegt)

- **N-3:**
  - `abgeschnitten.heic` (3 Bilder) und `kaputt.heic` (1 bzw. 2 Bilder) ergeben jeweils 422 „konnte nicht gelesen werden".
  - Das Server-Log enthält ausschließlich `[api] kontakt: foto abgelehnt defekt`, keine libheif-Zeilen und keine Fehlerobjekte (`src/lib/uploads/heic.ts:43-44`, `:137-141`).
- **I-7:**
  - `HEAD /api/altcha` und `HEAD /api/csrf` ergeben 200 mit `content-type: application/json`, `cache-control: no-store`, `nosniff` und ohne Body.
  - Nach erschöpftem Limit (Server A) liefert `HEAD /api/csrf` **429 mit `Retry-After: 596`**. HEAD zählt nicht mit (`kopfAntwort`, `src/lib/security/api.ts:521`).
  - `PUT /api/altcha` und `DELETE /api/csrf` ergeben 405 mit `Allow: GET, HEAD`.

#### Regressionen H-1 / M-1 (belegt, keine)

- **H-1 (B):**
  - 70 × `POST` ohne Token von einer Adresse → 5 × 403, 65 × 429. Danach erhält ein anderer Client mit gültiger Anfrage 502.
  - Slowloris 1 B/2 s (2 × 2) → die gleichzeitige gültige Anfrage erhält 502 nach 36 ms.
- **M-1 (A, `TRUST_PROXY=false`):**
  - XFF wechselnd mit Produktions-Host → 5 × 403, 3 × 429.
  - XFF, `x-raumstrom-client-ip`, `Forwarded`, `X-Real-IP` und XFF-Kette jeweils wechselnd → 8 × 429.
  - `/api/altcha` und `/api/csrf` 40 × mit wechselnden Headern → 30 × 200, 10 × 429.
- **M-1 (B, `TRUST_PROXY=true`):** Erster XFF wechselnd, `client-ip` wechselnd, zwei XFF-Header oder ungültiger letzter Eintrag → jeweils 5 × 403, 3 × 429.
- Die Server-Logs von A und B enthalten **0** Zeilen mit `error`/Stack.

#### Bewertung: Mindestrate 64 KB/s nach 5 s (Usability vs. Schutz)

- **Was gilt (Code):**
  - Die mittlere Rate muss nach 5 s mindestens 64 KB/s (0,5 Mbit/s) betragen (`body.ts:21-25`).
  - Die Frist ist min(55 s, 5 s + Länge / 64 KB/s) (`body.ts:28-31`).
  - Dazu kommen `requestTimeout` 60 s (`server/server.mjs:111`) und `AbortSignal.timeout(60_000)` im Formular (`src/components/forms/kontakt-formular.ts:178`).
  - Unter Volllast des großen Pools werden Uploads unter 256 KB/s (2 Mbit/s) verdrängt.
- **Belegt (Rechnung aus dem Code):** Die harte Grenze für Fotos ist **nicht die Mindestrate, sondern die 55-s-Frist**.
  - Bis etwa 3,2 MB Body genügen 64 KB/s.
  - Darüber braucht ein Upload Länge / 55 s:
    - 5 MB → 0,75 Mbit/s,
    - 10 MB → 1,5 Mbit/s,
    - 20 MB (Formular-Maximum) → **3 Mbit/s** dauerhaft.
  - Die 64-KB/s-Schwelle allein trifft nur Verbindungen unter 0,5 Mbit/s, also 2G/EDGE oder extreme Funklöcher.
  - Textanfragen sind nie betroffen: Sie sind klein, haben einen eigenen Pool und sind in unter 1 s übertragen.
- **Einschätzung (Vermutung, Erfahrungswerte, nicht gemessen):**
  - Typische Uploads: iPhone-HEIC 24 MP ist 1,5–3 MB groß, ein Handy-JPEG 3–6 MB. 3–5 Fotos ergeben also 8–20 MB.
  - Mobiler Upload: LTE/5G im Median meist ≥ 5 Mbit/s, in Gebäuden, im ländlichen Netz oder in Kellern (Baustellenfotos!) aber oft 0,5–2 Mbit/s.
  - Damit scheitert ein **relevanter Teil der Mehrfoto-Uploads auf schwachen Verbindungen an der 55-s-Grenze**, nicht an 64 KB/s.
  - Die Fehlermeldung (`kontakt-ablauf.ts:59`, „weniger oder kleinere Fotos") führt zum richtigen Ausweg, kostet aber einen ALTCHA-Durchlauf und einen der 5 Versuche je 15 min.
- **Schutzwirkung:**
  - Die 64 KB/s begrenzen Slowloris auf 5 s je Slot (N-2, N-6).
  - Eine Senkung auf 32 KB/s würde den Schutz nur leicht schwächen: Die Haltezeit im großen Pool ist ohnehin durch die Verdrängung begrenzt.
  - Eine längere Frist verlängert dagegen N-4 proportional.
- **Empfehlung:**
  1. **64 KB/s / 5 s beibehalten.** Das ist sicherheitlich sinnvoll und trifft praktisch nur Verbindungen, die ohnehin nicht nutzbar sind.
  2. **Clientseitig verkleinern (größter Hebel, page-builder/backend-api):**
     - JPEG/PNG/WebP vor dem Senden per Canvas auf höchstens 2560 px Kante als JPEG etwa 0,85 umrechnen. Der Server rechnet ohnehin auf 2560 px herunter (`src/lib/uploads/bild.ts:15`), es geht also keine Information verloren.
     - 5 Fotos werden dann zu rund 3–5 MB. Damit genügen etwa 0,6 Mbit/s.
     - HEIC dekodiert nur Safari im Canvas, in anderen Browsern wird es unverändert gesendet (Vermutung, vor Umsetzung prüfen).
     - Das ist ohne Abstriche bei der Sicherheit möglich, weil der Server weiter neu kodiert.
  3. **Fortschritt anzeigen** (XHR `upload.onprogress`) und bei absehbarer Überschreitung früh mit dem Hinweis „weniger Fotos" abbrechen, statt nach 55 s mit 408.
  4. **Nur falls 2. nicht umgesetzt wird:** Frist für Bodys mit `Content-Length` auf etwa 120 s anheben, gleichzeitig `requestTimeout` und den Client-Timeout anpassen. Das nur **zusammen mit** dem N-4-Fix 1 (fristlose Leser verdrängbar), sonst verdoppelt sich die N-4-Sperrdauer.
  5. **Info, Usability:**
     - Nach 3 abgewiesenen Fotos in einer Stunde (z. B. 48-MP-„HEIF Max" 3 × versucht) erhält derselbe Nutzer 429 mit dem Text „mehrere Anfragen" (`kontakt-ablauf.ts:184-188`). Ein eigener Text („Fotos konnten mehrfach nicht verarbeitet werden, bitte ohne Fotos senden …") wäre klarer.
     - Unter HEIC-Volllast dauerten legitime Foto-Anfragen bis 54 s (Repro 2), knapp unter dem 60-s-Client-Timeout.

#### Nicht geprüft / Grenzen

- Kein erfolgreicher Versand, weil Mailpit und Docker fehlen. Mail-Inhalt, Anhänge, L-4 dynamisch und E2E fehlen weiterhin (CI oder Docker).
- Kein IPv6-Socket-Test. Das /48-Limit (`schluessel.ts:598`) ist nur per Code und Unit-Test geprüft.
- Kein Produktions-Build und kein Container: Die Messungen zu N-5 mit `MALLOC_ARENA_MAX` liefen am Host-Prozess.
- Mobile Bandbreiten sind Erfahrungswerte, keine Messung.

#### Rückgabe

- **architect (Phase 6):**
  - `MALLOC_ARENA_MAX=2` als Pflicht (N-5), Container-Limit ≥ 1 GB, Mischszenario im Container nachmessen.
  - Socket nach frühem 408 schneller schließen.
  - Port nicht öffentlich bei `TRUST_PROXY=true`.
  - Alarm auf `WARNUNG globales limit erreicht`.
- **backend-api (optional, Low):**
  - N-4: fristlose Leser verdrängbar machen, Reservierung je Client begrenzen.
  - Eigener Text für die Foto-Sperre.
- **page-builder/backend-api (Usability):** clientseitige Verkleinerung und Upload-Fortschritt (Empfehlung 2 und 3).

---

## Phase 6 – Planer-Versand, Modus B, Viewer, Docker

- **Stand:** `39828b0` (main). Build: `npm run build:staging` vom Orchestrator, eigene Kopie `dist-sec` im Scratchpad. Im Checkout wurde nichts gebaut und nichts geändert.
- **Umgebung:** `node server/server.mjs` mit `RAUMSTROM_DIST=<dist-sec>`, Port 4611, `TRUST_PROXY=true` (wechselnde Client-Kennung per XFF), `MALLOC_ARENA_MAX=2` und Test-Secrets. Als SMTP diente eine eigene Senke mit implizitem TLS auf 127.0.0.1:1126 (Wegwerf-Zertifikat über `NODE_EXTRA_CA_CERTS`); sie speichert jede Mail als `.eml`. Damit liefen die Erfolgsfälle mit echtem Versand: Header und Anhänge sind direkt geprüft.
- **Werkzeuge:** eigene Node-Skripte (fetch/net, ALTCHA über `altcha-lib`, sharp, die Fixtures aus `tests/fixtures/backend-api/`), pdf.js (`pdfjs-dist`, Gegenprobe mit einem echten Reader), three `GLTFLoader` + `MeshoptDecoder`, `npm run audit`, `npm run licenses -- --check`.
- **Nicht verfügbar:** Docker-Daemon (kein Build, kein ZAP), Semgrep, echtes Mailpit. Die E2E-Suite braucht Mailpit fest auf 8025 (siehe P6-I-6).

### Gesamturteil

**Nicht bestanden. Es gibt 1 High und 2 Medium.**

- **High:** Der PDF-Prüfer lässt sich mit einfachen Mitteln umgehen, z. B. mit Objekten in Kommentarzeilen. Ein Angreifer kann so ein aktives PDF (OpenAction-JavaScript, Link, Dateianhang) über die Eingangsbestätigung von `raumstrom.de` an eine beliebige Adresse schicken (P6-H-1).
- **Medium:**
  - Viele leere Multipart-Teile blockieren den Server **vor jeder Authentifizierung** sekundenlang (P6-M-1).
  - Unter gemischter gültiger Upload-Last übersteigt der Speicher das vorgesehene Container-Limit von 1 GB (P6-M-2).
- **Was hält:** Origin, Accept, CSRF, ALTCHA mit Replay-Schutz, Rate-Limits, Feldvalidierung, Mail-Header, Neukodierung der Renders und Fotos, GLB-`uri`/Erweiterungen, Projekt-JSON, Header/CSP, Keystatic-404, Modus-B-Abschaltung, Logs und Lizenzen. Der N-4-Nachtest ist behoben (belegt).

| ID | Schwere | Kurz | Status | Zuständig |
|---|---|---|---|---|
| P6-H-1 | High | PDF-Prüfer umgehbar (Kommentar, `ID…EI`, Dateianhang ohne `/Type`), aktives PDF geht per Bestätigung an Dritte | belegt (Server + Mail + pdf.js) | backend-api, Orchestrator |
| P6-M-1 | Medium | Pre-Auth: 25 MiB aus 240 000 leeren Teilen → 1,4 s Event-Loop-Block je Anfrage, Welle aus 20 Anfragen → `/healthz` 16 s | belegt | backend-api |
| P6-M-2 | Medium | Gemischte gültige Last (4 Planer max. + 12 Kontakt) → 929 MB frisch, 1074 MB nach Vorlast, Limit 1 GB | belegt (Host-Prozess) | backend-api, architect |
| P6-L-1 | Low | Kleines PDF mit Flate-Streams blockiert den Event-Loop 1,3 s je Stream | belegt | backend-api |
| P6-L-2 | Low | Bestätigung bleibt auch ohne Umgehung ein Inhalts-Relay (Text, QR-Bilder, ungeprüfte Bild-/Font-Codecs) | belegt (Design) | Orchestrator, backend-api |
| P6-L-3 | Low | GLB-Prüfer begrenzt meshopt-Felder, `accessor.count` und Bildbytes nicht; der Viewer prüft vor dem Laden nicht | belegt (Prüfer, three in Node), Wirkung im Browser: Vermutung | backend-api, planner-export |
| P6-I-1…6 | Info | siehe unten | – | – |

### P6-H-1 · High · PDF-Prüfer umgehbar, aktives PDF per Bestätigungsmail an beliebige Adressen

- **Ort:**
  - `src/lib/uploads/pdf.ts:111-115`: Kommentare werden bis zum Zeilenende übersprungen.
  - `src/lib/uploads/pdf.ts:343-349`: `ID` wird auf jeder Ebene als Inline-Bild behandelt und alles bis ` EI ` übersprungen, auch außerhalb von Content-Streams.
  - `src/lib/uploads/pdf.ts:37-48`: Die Namensliste ist unvollständig, z. B. fehlen `/EF`, `/FileAttachment` und `/3D`.
  - Versand: `src/lib/security/planer-ablauf.ts:261-263`, `src/lib/mail/planer-mails.ts:123`.
- **Ursache:** Der Prüfer liest die Datei sequenziell als Token-Strom. PDF-Reader lesen Objekte dagegen über die Byte-Offsets der xref-Tabelle bzw. über eine Rekonstruktion, die nach `n g obj` sucht. Ein Offset darf mitten in eine Kommentarzeile oder in einen `ID…EI`-Bereich zeigen. Was der Prüfer als „kein Name“ verwirft, liest der Reader als Objekt.
- **Reproduktion (belegt):** Die Testdateien wurden mit einem Skript erzeugt (5 Objekte und eine gültige xref). Jede Datei lief als vollständige, gültige Planer-Anfrage (CSRF, gelöstes ALTCHA) an `POST /api/planner/submit`:

  | Datei | Technik | `pruefePdf` | Server | pdf.js liest |
  |---|---|---|---|---|
  | `0-offen` | Katalog mit `/OpenAction` (Kontrolle) | abgelehnt `/OpenAction` | 422 | – |
  | `A-kommentar` | Katalog und JS-Aktion je als `%1 0 obj << … /OpenAction 6 0 R >>`; die xref zeigt hinter das `%` | ok | **200** | `OpenAction: app.alert(1)` |
  | `B-ID-EI` | `ID` vor den Objekten, ` EI` dahinter | ok | **200** | `OpenAction: app.alert(1)` |
  | `D-anhang` | `/Subtype /FileAttachment /FS << /F (rechnung.exe) /EF << /F 7 0 R >> >>`, Stream ohne `/Type /EmbeddedFile` | ok | **200** | Anhang `rechnung.exe` |
  | `E-uri-kommentar` | Seite mit `/Link`-Annotation `/S /URI` in Kommentarzeile | ok | **200** | Link `https://evil.example/` |

  - Die Senke erhielt je eine Mail an den Betrieb und eine **Bestätigung an die angegebene Fremdadresse** (`opfer-…@fremd.example`). Absender: `RAUMSTROM <anfrage@raumstrom.de>`, fester Text, Anhang `raumplan-zusammenfassung.pdf`.
  - Der Anhang wurde aus der `.eml` extrahiert: Er ist byte-gleich mit der Eingabe, und pdf.js meldet `{"OpenAction":["app.alert(1)"]}`.
  - Ein String-Versteck (Objekt in `(…)`) scheitert an pdf.js. Das ist für andere Reader nicht geprüft.
- **Wirkung:**
  - Ein Angreifer verschickt über die Domain `raumstrom.de` (nach dem Launch mit SPF/DKIM/DMARC) aktive PDFs an beliebige Dritte: JavaScript beim Öffnen, Phishing-Links über die ganze Seite, ausführbare Anhänge.
  - Grenze: 2 je Adresse in 23 h, 20 je Stunde gesamt (gemeinsam mit dem Kontakt), also bis zu 480 je Tag.
  - Die Folgen sind Reputationsschaden, Sperrlisten für die Absender-Domain und Haftungsfragen.
  - Dasselbe PDF erreicht auch das Postfach des Betriebs.
  - Kosten des Angreifers: ein ALTCHA je Mail.
  - CVSS 3.1 etwa 7.4 (AV:N/AC:L/PR:N/UI:R/S:C/C:L/I:L/A:N).
- **Fix-Vorschlag:**
  1. **Bevorzugt (Orchestrator-Entscheidung, backend-api):** Das Kunden-PDF nie weiterleiten. Der Server erzeugt die Zusammenfassung selbst aus dem geprüften Projekt-JSON und den validierten Feldern.
     - `src/lib/export/pdf/zusammenfassung.ts` (`erzeugeZusammenfassung`) ist reines TS ohne DOM.
     - Schriften als Server-Asset, `deflate` über `node:zlib`.
     - Das Teil `zusammenfassung` entfällt dann im Vertrag oder wird ignoriert.
     - Alternative: Die Bestätigung kommt **ohne Anhang** und enthält nur festen Text.
  2. Falls der Prüfer bleibt (nicht empfohlen), reicht keine Namensliste. Dann sind mindestens nötig:
     - Ablehnung von `%` außerhalb der Kopfzeilen, von `ID`/`EI` außerhalb von Content-Streams und von Objekt-Offsets, die nicht auf ein vom Lexer gesehenes `n g obj` zeigen (xref/ObjStm-Offsets gegen die Token-Positionen abgleichen).
     - Zusätzlich eine Allowlist statt einer Blocklist: nur die Schlüssel und Typen, die der eigene Schreiber erzeugt (Catalog, Pages, Page, Font, FontDescriptor, FontFile2, Content, Info), keine `/Annots`, keine Bild-XObjects.
- **Nachtest:** Die vier Dateien aus der Tabelle → 422 oder keine Weitergabe an Dritte. Der Generator liegt im Prüfer-Scratchpad (`…/scratchpad/sec/pdfpoc.ts`); er ist im Abschnitt beschrieben und lässt sich nachbauen.

### P6-M-1 · Medium · Pre-Auth: Multipart mit sehr vielen Teilen blockiert den Server

- **Ort:**
  - `src/lib/security/body.ts:96-98` (`formDataAus` = undici `Response.formData()` ohne Teil-Limit). Aufgerufen wird es vor jeder CSRF-Prüfung: `planer-ablauf.ts:129` (CSRF erst `:143`), `kontakt-ablauf.ts:140`, `grundriss-ablauf.ts:86`.
  - `src/lib/security/planer-validierung.ts:98`: Leere Datei-Teile `fotos` werden still übersprungen und nicht gezählt.
- **Reproduktion (belegt):**
  - Gemessen direkt an `formDataAus`:
    - 5 MiB aus 48 099 Teilen `Content-Disposition: form-data; name="fotos"; filename=""` → 362 ms Event-Loop-Block, RSS 174 MB.
    - 25 MiB aus 240 498 Teilen → **1378 ms, RSS 483 MB**.
  - Am Server, frisch gestartet, nur Origin/Accept/Content-Type, ohne Token:
    - 4 × 24,9 MiB an `/api/planner/submit` → 4 × 403 (CSRF), RSS-Spitze 580 MB, **`/healthz` bis 3,9 s**.
    - Gleichzeitig 4 × Planer und 16 × 21,9 MiB an `/api/contact` → 13 × 403, 7 × 503, RSS 640 MB, **`/healthz` bis 16,3 s**. In dieser Zeit beantwortet der Prozess keine Seite und keine API.
- **Wirkung:**
  - Der Angreifer braucht kein ALTCHA und kein CSRF.
  - Je Adresse sind 5 Versuche in 15 min möglich, das Byte-Budget erlaubt 6–7 große Bodys pro Stunde.
  - Eine Welle aus 20 Adressen legt die ganze Website für etwa 16 s lahm.
  - Mit etwa 100 Adressen ist ein spürbarer Dauerausfall möglich (Rechnung: 100 × 6 × 1,4 s ≈ 14 min/h).
  - CVSS etwa 5.3 (AV:N/AC:L/PR:N/UI:N/A:L).
- **Fix-Vorschlag (backend-api):**
  - Vor `formDataAus` die Boundary-Vorkommen im Roh-Body zählen (`Buffer.indexOf`-Schleife, Mikrosekunden) und über einer Obergrenze mit 400 abbrechen: Planer z. B. 32 (19 Felder + 7 Pflichtdateien + 5 Fotos), Kontakt 24, Modus B 8.
  - Leere Datei-Teile mitzählen.
  - Optional ein Streaming-Parser mit Teil- und Feldlimits.
- **Nachtest:** Die Welle oben → 400 in unter 50 ms, `/healthz` unter 100 ms.

### P6-M-2 · Medium · Speicher über 1 GB bei gemischter gültiger Last

- **Ort:**
  - `src/lib/security/api.ts:101`: `ANNAHME_PLANER` mit 4 × 25 MiB, unabhängig von `ANNAHME`, die 8 × 22 MiB hält.
  - `src/lib/security/api.ts:108`: `PLANER_PARALLEL(2, 4)`. Wartende halten ihre vollständigen Bodys samt FormData-Kopien.
  - `src/lib/security/api.ts:116`: `PARALLEL(3, 6)` für den Kontakt.
  - `compose.prod.yml:19` und `docs/DEPLOYMENT.md:15`: 1 GB.
- **Reproduktion (belegt, Host-Prozess mit `MALLOC_ARENA_MAX=2`, alle Anfragen gültig mit CSRF/ALTCHA, je eigene Adresse):**

  | Szenario | Ergebnis | VmHWM | `/healthz` max |
  |---|---|---|---|
  | 4 × Planer maximal (GLB 8 MiB, PDF 4 MiB, 4 × 1,6-MiB-WebP 2048 px, 3 × 1,8-MiB-JPEG 2560 px ≈ 23,8 MiB) | 4 × 200 in 24 s | 628 MB | – |
  | 4 × Planer maximal + 6 × Kontakt (3 × 24-MP-JPEG 5,5 MiB) | 10 × 200 in 39 s | 846 MB | 852 ms |
  | dasselbe mit 12 × Kontakt, frischer Prozess | 13 × 200, 2 × 503, 1 × EPIPE | **929 MB**, RSS danach 901 MB | 721 ms |
  | dasselbe mit 12 × Kontakt, nach den Läufen oben | 14 × 200, 2 × 503 | **1074 MB** | 603 ms |

- **Wirkung:**
  - Im Container mit `--memory=1g --memory-swap=1g` beendet der OOM-Killer den Prozess. Das ist eine **Vermutung**, denn ohne Docker-Daemon fehlt die Messung im Container.
  - Laufende Anfragen gehen verloren. `restart: unless-stopped` startet den Prozess neu.
  - Beim Neustart gehen alle Rate-Limits, Budgets und der Einmal-Speicher für ALTCHA und CSRF verloren. Damit sind Replays innerhalb der Token-Gültigkeit wieder möglich (Vermutung).
  - Nötig sind etwa 16 Adressen mit gelöstem ALTCHA, das ist realistisch.
- **Fix-Vorschlag:**
  - **backend-api:**
    - Ein **globales Speicherbudget** über alle Pools: Bytes in Annahme plus Bytes in Warteschlangen, z. B. höchstens 300 MB Roh-Bodys. Darüber 503.
    - Wartende in `PLANER_PARALLEL` auf 1 senken und `ANNAHME_PLANER` auf 2 Slots.
    - Roh-Body und FormData nicht parallel halten (`body.daten` nach `formDataAus` verwerfen, Dateien sofort in einzelne Buffer überführen).
  - **architect:** Das Container-Limit in `compose.prod.yml`, Dockerfile-Kommentar und DEPLOYMENT auf 1,5 GB als Standard setzen, solange das Budget fehlt.
- **Nachtest:** Das Szenario „4 + 12“ zweimal hintereinander → VmHWM unter 750 MB, danach im Container mit 1 GB ohne Neustart.

### P6-L-1 · Low · PDF-Prüfung blockiert den Event-Loop

- **Ort:** `src/lib/uploads/pdf.ts:51-57` (`maxStreamBytes` 16 MiB, `maxGesamtBytes` 32 MiB), `:299-352` (Lexer synchron, nur `inflate` asynchron).
- **Reproduktion (belegt, `pruefePdf` direkt):**

  | Eingabe | Dauer | Block |
  |---|---|---|
  | 30-KB-PDF mit 2 Flate-Streams, entpackt je 16 MiB `"1 "` | 2,66 s | **1,28 s** je Stream |
  | 4 MiB unkomprimierte Operatoren | 342 ms | 337 ms |
  | Tiefe Arrays (60), 16 MiB | 344 ms | 299 ms |

  Das PDF wird angenommen, die Anfrage geht weiter bis zum Versand.
- **Wirkung:** Rund 2,7 s Stillstand des ganzen Servers je gültiger Planer-Anfrage. Das braucht CSRF und ALTCHA, ist pro Adresse auf 5 in 15 min begrenzt und skaliert mit der Zahl der Adressen.
- **Fix (backend-api):** Grenzen an den echten Export anpassen; das Planer-PDF hat etwa 40 KB und entpackt unter 1 MiB. Vorschlag: `maxStreamBytes` 2 MiB, `maxGesamtBytes` 4 MiB, alle etwa 50 000 Token per `setImmediate` abgeben, oder die Prüfung in einen Worker legen. Mit Fix 1 aus P6-H-1 entfällt der Prüfer ganz.

### P6-L-2 · Low · Bestätigung als Inhalts-Relay (auch ohne Umgehung)

- **Ort:** `src/lib/mail/planer-mails.ts:94-127`, `src/lib/uploads/pdf.ts:249-258`: Bild-, Font-, XMP- und XRef-Streams bleiben ungeprüft, die Filter in Bild-Streams sind frei.
- **Belegt:**
  - Passive PDFs mit beliebigem sichtbarem Text, Telefonnummern, „URLs als Text“ und Bildern (z. B. QR-Codes) gehen unverändert an die eingegebene Adresse.
  - Diese Streams nimmt `pruefePdf` an: ein Bild-Stream mit `/JBIG2Decode` (bekannter Exploit-Codec), ein TrueType-Programm (`/Length1`), `/Named /Print`, `/3D`/`/3DD`, `/SetOCGState`.
  - Groß-/Kleinschreibung der Adresse ist normalisiert (3 Sendungen → 2 Bestätigungen). Plus-Adressen (`name+1@…`) zählen getrennt; die Grenze setzt dann erst das globale Limit von 20/h.
- **Fix:** wie P6-H-1, Variante 1 (Server erzeugt das PDF oder die Bestätigung kommt ohne Anhang).

### P6-L-3 · Low · GLB: Ressourcenfelder unbegrenzt, Viewer ohne Vorprüfung

- **Ort:**
  - `src/lib/uploads/glb.ts:90-96`: Fallback-Buffer `byteLength` ist nur auf ≥ 0 geprüft, die Felder der Erweiterung `EXT_meshopt_compression` in den bufferViews gar nicht.
  - `:105-108`: `accessor.count` ohne Bezug zur Datenlänge, ohne `bufferView` unbegrenzt.
  - `:109-113`: `images` mit beliebigen Bytes.
  - `src/islands/viewer/viewer.ts:105`: `parseAsync` ohne vorherige Strukturprüfung.
- **Belegt (`pruefeGlb`):** Angenommen werden ein Fallback-Buffer mit 2^52 Byte, meshopt `count` 1e9, meshopt `buffer: 99` mit `byteOffset` 1e12, ein Accessor ohne bufferView mit `count` 2^53−1 und `image/png` aus beliebigen Bytes. three `GLTFLoader` in Node legt für „Accessor ohne bufferView, `count` 1e8, MAT4“ einen **4-GB-ArrayBuffer** an. Der meshopt-Fall mit `count` 6e8 bricht mit RangeError ab.
- **Vermutung:** Im Browser des Betreibers (Viewer `/planer/ansehen/`) oder in Desktop-Viewern stürzt der Tab bzw. das Programm ab. Weiter reicht die Wirkung nicht, die Bilddekoder laufen in der Browser-Sandbox.
- **Fix:**
  - **backend-api:**
    - `images`/`textures`/`samplers` ablehnen; der Export erzeugt keine.
    - `accessor.count × Elementgröße ≤ bufferView.byteLength`; Accessoren ohne bufferView ablehnen.
    - Für meshopt: `buffer === 0`, `byteOffset + byteLength ≤ BIN`, `count × byteStride ≤` Fallback-`byteLength ≤` 64 MiB.
  - **planner-export:** Im Viewer vor `parseAsync` `pruefeGlb` aus `src/lib/export/glb.ts` bzw. den Server-Prüfer aufrufen.

### Info

- **P6-I-1** (backend-api/architect): Dependabot ohne `docker`-Ökosystem (`.github/dependabot.yml`); das Basis-Image ist nicht per Digest gepinnt (`Dockerfile:16`, nur als Kommentar). `compose.prod.yml` hat kein `pids_limit` und keine Log-Rotation (`logging.options.max-size`).
- **P6-I-2** (backend-api): Ein chunked Body über 25 MiB ergibt 400 statt 413 (das Adapter-Limit greift zuerst, Log `body abbruch`). `Sec-Fetch-Site: cross-site` ergibt Astros 403 als `text/plain` statt JSON. Funktional unkritisch.
- **P6-I-3** (planner-export/qa-verifier): Frühe Fehlerantworten (406/413/429/503 vor Body-Ende) mit early-close ergeben bei Node-`fetch` (undici) `EPIPE` statt der Antwort (belegt). Ob XHR im Browser die 429/503-Antwort bei großen Uploads sicher liest, ist ungeprüft (Vermutung: Chrome meist ja). Das gehört in die E2E für `sendeMitFortschritt`.
- **P6-I-4:** `ANNAHME_PLANER` hat nur 4 Slots, und Leser bleiben 5 s geschützt. Rotierende frische Verbindungen sperren Planer-Uploads; rechnerisch braucht das etwa 144 IPv4-Adressen pro Stunde (analog N-6). Grenze, kein praktikabler Einzelangriff.
- **P6-I-5:** `src/lib/uploads/grundriss-ki.ts:98-102` liest eine Antwort ohne `Content-Length` vollständig, bevor die Größe geprüft wird. Die Gegenstelle ist fest (`redirect: 'error'`, 30 s Timeout), daher nur Info. Besser stream-basiert abbrechen.
- **P6-I-6** (architect): Der E2E-Mailpit ist fest auf 8025/1025 eingestellt (`tests/e2e/mailpit/umgebung.ts:9-10`). Parallele Prüfer können die Mail-E2E deshalb nicht mit eigenem Port fahren, in dieser Prüfung lief keine E2E. Vorschlag: `E2E_MAILPIT_API`/`E2E_MAILPIT_SMTP`.

### Geprüft ohne Befund (belegt am Server 4611, sofern nicht anders vermerkt)

- **Reihenfolge und Protokoll:**
  - ohne bzw. mit falschem `Accept` → 406
  - ohne Origin, mit fremdem Origin oder `null` → 403; `Sec-Fetch-Site: cross-site` → 403
  - `text/plain` oder urlencoded → 415
  - GET/PUT/OPTIONS → 405 `Allow: POST`
  - `Content-Length` 25 MiB + 1 → 413 nach 5 ms, Socket sofort zu
  - 1 B/500 ms → 408 nach 5 s mit `Connection: close`, Socket zu (early-close wirkt)
- **CSRF/ALTCHA:**
  - gefälschtes Token → 403
  - CSRF-Replay mit neuem ALTCHA → 403
  - ALTCHA-Replay mit neuem CSRF → 403 (`altcha wiederholt`)
  - leeres ALTCHA → 403
- **Rate-Limit:**
  - 7 Anfragen ohne Token von einer Adresse → 5 × 403, 2 × 429 (`Retry-After: 900`)
  - eine andere Adresse kommt danach mit 200 durch
- **Struktur:**
  - unbekanntes oder doppeltes Feld → 400
  - 3 Renders, 2 Modelle, 6 Fotos → 422
  - Honeypot → 200 ohne Mail
  - Steuerzeichen/CRLF in Name und E-Mail, Adresslisten, quoted local part, Bidi in der Nachricht, 4001 Zeichen, ungültige Objektart, `kenntnisnahme=nein` → 422
- **Dateien:**
  - Renders: SVG, JPEG, PNG mit 4000 px oder 200 px, PNG-Kopf plus HTML → 422
  - Projekt: v1, BOM, > 2 MiB → 422; `__proto__` wird normalisiert verworfen
  - GLB: externe `uri` (auch als `uri`), fremde Erweiterungen, `extensions` unter `extras` → abgelehnt
  - PDF:
    - `#xx`-Escapes, Groß-/Kleinschreibung, JS in ObjStm und in Flate-Content → abgelehnt
    - Flate-Bombe mit 1 GB → abgelehnt nach 47 ms
    - ASCIIHex → abgelehnt
- **Mail (Senke, `.eml`):**
  - From ist fest (`RAUMSTROM Website <anfrage@raumstrom.de>`).
  - Reply-To ist gefaltet, mit bereinigtem Anzeigenamen (`<`, `>`, `=?…?=` entschärft) und der geprüften Adresse.
  - Der Betreff ist fest.
  - Raumnamen mit CRLF erscheinen einzeilig im Text.
  - Die Anhangsnamen vergibt der Server.
  - Die Bestätigung hat festen Text, nur das PDF, `Auto-Submitted: auto-replied` und keine Kundeneingaben im Text.
- **N-4-Nachtest:**
  - Kontakt: 8 × 300 KB/s mit 22 MB → das legitime 6,3-MB-Foto erhält **200**, ein Angreifer wird mit 503 verdrängt.
  - Planer: 4 × 300 KB/s mit 25 MiB → das legitime Planer-Paket erhält **200**.
  - Rest (gewollt): 8 × 480 KB/s (≈ 31 Mbit/s, 8 Adressen) → legitim 503, je Runde etwa 48 s; das Byte-Budget erlaubt 6 Runden je Adresse und Stunde.
- **Modus B:**
  - `POST /api/floorplan/analyze` mit `floorplan_ai: false` → 404 JSON vor allem anderen (GET → 405).
  - Im Code: `kiAktiv` verlangt Flag und Key ≥ 16 Zeichen; fester EU-Endpunkt, `redirect: 'error'`, 30-s-Timeout, Antwort per zod (0–1, Anzahlen, Namen bereinigt), keine Fehltexte im Log; der Key steht nicht im Client-Bundle.
- **Viewer `/planer/ansehen/`:**
  - `'wasm-unsafe-eval'` nur dort und auf `/raumplaner/` (`blob:` nur `/raumplaner/`); alle 31 Einträge in `_headers.json` sind ohne `unsafe-inline`/`unsafe-eval`.
  - `noindex`, nicht in der Sitemap.
  - Im Code: nur `File.arrayBuffer()`, Ausgabe über `textContent`, JSON über `leseProjektText`/zod, Material-Refs über `normalisiereRef`.
- **Entwurf (localStorage):** nur `{art, gespeichertAm, projekt}`, keine Kontaktdaten, kein Grundrissbild (Code).
- **Header:**
  - alle geprüften Routen mit HSTS, nosniff, DENY, Referrer-Policy, Permissions-Policy, COOP/CORP und CSP
  - pdf.js-Worker mit `WASM_WORKER_CSP`
  - `/keystatic` und `/api/keystatic/*` → 404
- **Fremd-Requests:** Die Client-Bundles enthalten nur Doku- und Namespace-Strings, keine Request-Ziele; Mistral nur im Server-Bundle.
- **Abhängigkeiten:**
  - `npm run audit`: 0 Funde
  - `licenses --check`: ok (599)
  - `meshoptimizer@1.1.1`: MIT, keine Abhängigkeiten, keine Install-Skripte, einziger Maintainer ist der Autor (zeux), Release 15.04.2026, Lock mit Integrity
  - `npm audit signatures` war nicht ausführbar (Schlüssel-Download über den Proxy scheiterte)
- **Eigener PDF-Schreiber:** Text und Metadaten als Hex-Strings, also keine Injection über die Kundennachricht (Code).
- **Logs:** Nach rund 150 Anfragen enthielten sie nur Ereignisnamen, keine IPs, Adressen, Inhalte oder Stacks.
- **Temporäre Dateien:** keine (Code, alles im Speicher).
- **Launch-Check DNS:** nur `https://cloudflare-dns.com/dns-query`, Name per `encodeURIComponent`, Timeout 5 s.
- **Docker (statisch):**
  - Mehrstufig, Laufzeit als `USER node`, Dateien root-eigen, npm/corepack entfernt.
  - `ignore-scripts`, `.dockerignore` ohne `.env*`/Schlüssel; nur `dist`, `server` und Prod-`node_modules` im Image.
  - Healthcheck auf `/healthz`.
  - Compose: `read_only`, tmpfs `noexec,nosuid`, `cap_drop: ALL`, `no-new-privileges`, Port nur an `127.0.0.1`.

### Nicht geprüft / Grenzen

- Kein `docker build`/`run` (kein Daemon). Damit fehlen OOM-Verhalten, Healthcheck, Read-only-Betrieb und ZAP. Semgrep war nicht installiert.
- Keine E2E (Mailpit-Port fest auf 8025, siehe P6-I-6), kein echtes Mailpit, kein IPv6-Socket.
- Reader-Gegenprobe nur mit pdf.js, Acrobat und Mail-Vorschauen nicht geprüft. Das verbreitete Lesen über xref-Offsets bzw. eine Rekonstruktion spricht dafür, dass auch andere Reader die versteckten Objekte finden (Vermutung).
- Browser-Verhalten des Viewers bei GLB-Bomben (P6-L-3) und frühe Antworten bei XHR (P6-I-3) wurden nicht gemessen.

### Rückgabe

- **backend-api:** P6-H-1 (nach Orchestrator-Entscheidung), P6-M-1, P6-M-2 (Budget), P6-L-1, P6-L-3 (Prüfer), P6-I-2, P6-I-5.
- **Orchestrator:** Entscheidung P6-H-1/P6-L-2: Server-PDF aus geprüftem JSON oder Bestätigung ohne Anhang.
- **architect:** P6-M-2 (Limit 1,5 GB), P6-I-1, P6-I-6.
- **planner-export:** P6-L-3 (Viewer-Vorprüfung), P6-I-3 (E2E für frühe Antworten).
- Danach Nachtest durch security-auditor: die PoC-Dateien aus P6-H-1, die Wellen aus P6-M-1 und P6-M-2, außerdem P6-L-1.

### Phase 6 – Nachprüfung

Stand `74eb872` (Staging-Build des Orchestrators, Kopie `dist-sec`, Port 4611, `TRUST_PROXY=true`, `MALLOC_ARENA_MAX=2`, eigene TLS-SMTP-Senke auf 1126 mit neuem Wegwerf-Zertifikat, Mails als `.eml` ausgewertet). Projektcode und Git-Stand unverändert. Skripte: `/tmp/claude-0/-home-user-raumstrom-website/7cc67857-2ba7-51bf-9c3a-188f1a1c5e5f/scratchpad/sec/n1.ts` bis `n10.ts`, `n8.mjs` (Viewer im Browser), `pdftext.mjs`.

**Urteil: nicht bestanden.** P6-M-1 lässt sich über die Boundary-Syntax umgehen (Medium, neu P6-N-1). Alle anderen Fixes halten. Zwei Low-Reste: P6-L-2 und P6-L-3.

| ID | Ergebnis | Beleg |
|---|---|---|
| P6-H-1 | **bestanden** | Anfrage ohne PDF → 200, Mail an RAUMSTROM mit Server-PDF (3 Seiten, mit Kundennachricht). Jedes mitgesendete `zusammenfassung`-Teil, harmlos oder `D-anhang.pdf`, → 400 vor jeder Verarbeitung. Die Bestätigung hat weder im Text noch im PDF die Nachricht (pdf.js: kein „Ihre Nachricht", 0 Annotationen, 0 Anhänge, 0 JS). Projektname auf 40, Raumname auf 30 Zeichen gekürzt, U+202E und U+2028 entfernt. |
| P6-M-1 | **nicht bestanden** | Mit `boundary=zz`: Welle 4 Planer + 16 Kontakt → 20 × 400 (`body teile`), `/healthz` ≤ 443 ms. Mit `boundary="z\z"`: dieselbe Welle → 5 × 403 (CSRF, also nach dem vollständigen Parsen) + 15 × 503, `/healthz` bis 4,7 s. Schon 4 Kontakt-Bodies → 5,4 s, 2 Planer → 3,4 s. Siehe P6-N-1. |
| P6-M-2 | **bestanden** (gültige Last) | 4 Planer (GLB 8 MiB, 4 Renders 2048 px, 5 Fotos) + 12 Kontakt (3 × 5,5-MiB-JPEG mit 40 MP), frischer Prozess, zweimal: VmHWM 593 / 647 MB (vorher 929 / 1074). Antworten 200 / 503 / EPIPE (early-close), `/healthz` ≤ 215 ms. Dieselbe Mischlast plus gleichzeitige Welle nach P6-N-1: VmHWM 873 MB. |
| P6-L-1 | **bestanden** | `src/lib/uploads/pdf.ts` ist entfernt. Der Server parst und entpackt keine Client-PDFs mehr; `zlib` nutzt er nur noch zum Komprimieren der eigenen Ausgabe. |
| P6-L-2 | **teilweise** | Der Freitext ist begrenzt (Namen, keine Nachricht). Neu belegt: Unbekannte Katalog-IDs (`material`, `stilpaket`, bis 60 Zeichen aus `[a-z0-9.-]`) stehen wörtlich im Bestätigungs-PDF, etwa `ihr-konto-ist-gesperrt.bitte-anrufen-0900-123456`. `src/lib/materials/katalog.ts:456` (`m?.name ?? ref.material`). Je Raum bis zu 5 Bereiche plus Stilpaket, bei bis zu 200 Räumen. Nicht klickbar und rate-limitiert (2 je Adresse/Tag, 20/h). Low bleibt. |
| P6-L-3 | **teilweise** | Die alten Bomben (meshopt 2,4 GB, Accessor ohne bufferView, Bilder) lehnen Server und Viewer ab. 200 überlappende 64-MiB-meshopt-Views nimmt der Server an, der Viewer lehnt sie ab („dekodiert zu groß"). Neu belegt: eine GLB mit 7,6 MiB, 6000 Accessoren und Meshes auf derselben 6,8-MiB-bufferView besteht `pruefeGlb` (Server) und `pruefeDatei` (Viewer). Im Chromium-Viewer (`n8.mjs`) hängt der Tab 122 s (Main-Thread, `Box3.setFromObject`). WebGL müsste 42,8 GB Attribute hochladen (Rechnung). `src/lib/uploads/glb.ts:139`, `src/lib/export/glb.ts:162`, `src/islands/viewer/viewer.ts:129`. Low: Es trifft nur das interne Werkzeug, das ein Mitarbeiter bewusst öffnet. |
| Docker `LAUNCH_SECRETS` | **bestanden** (statisch) | `ARG/ENV LAUNCH_SECRETS=laufzeit` steht nur in der Build-Stufe (`Dockerfile:36-37`), es gibt keine Secret-ARGs. `.dockerignore` schließt `.env*`, `*.pem`, `*.key`, `tests`, `docs` und `.git` aus. Das Laufzeit-Image bekommt nur `node_modules` (prod), `dist`, `server` und `package.json`. Den Wert liest `launch-check.mjs:29` nur aus `process.env`, nicht aus `.env`. Server ohne Secrets bzw. mit kurzem `ALTCHA_HMAC_KEY` → Exit 1 „Start abgebrochen (fail-secure)" (belegt). Image-Historie nicht prüfbar (kein Docker-Daemon). |
| Mail-Emulator | **bestanden** | `tests/e2e/hilfen/mail-emulator.mjs` lauscht nur auf `HOST = '127.0.0.1'` (SMTP und HTTP) und schreibt keine Plattendateien. Außerhalb von `tests/` verweist nichts auf ihn, `.dockerignore` schließt `tests` aus, `dist` und `server/` enthalten ihn nicht (grep). |
| Regression | **bestanden** | Header auf `/`, `/kontakt/`, `/leistungen/`, `/raumplaner/`, `/planer/ansehen/`, pdf.js-Worker: HSTS, nosniff, DENY, COOP, Referrer- und Permissions-Policy vorhanden, `frame-ancestors 'none'`, kein `'unsafe-inline'`. `wasm-unsafe-eval` nur auf Raumplaner, Viewer und Worker. Keystatic → 404. Kontakt: gültig 200; CSRF-Replay 403; ALTCHA-Replay 422; fremder Origin 403; ohne JSON-Accept 303 `/kontakt/danke/`; PROPFIND 405; Planer GET 405; Modus B 404. Viewer ohne Fremd-Requests. `npm run audit`: 0. |

#### P6-N-1 · Medium · Teilegrenze per Boundary-Syntax umgehbar (Rest von P6-M-1)

- **Ort:** `src/lib/security/body.ts:39-44` (`boundaryAus`); Aufrufe in `planer-ablauf.ts:128`, `kontakt-ablauf.ts:135` und `grundriss-ablauf.ts:87`.
- **Ursache (belegt):**
  - Der Zähler sucht die Boundary, die `boundaryAus` aus dem Content-Type liest.
  - Geparst wird aber mit undici (`formDataAus`), und undici liest den Parameter nach WHATWG-MIME-Regeln.
  - Variante 1: `boundary="z\z"`. undici entfernt den Backslash und nutzt `zz`, der Zähler sucht `--z\z`.
  - Variante 2: `boundary=q"; boundary=zz`. undici nimmt den ersten Wert `q"`, der Regex überspringt ihn und liefert `zz`.
  - In beiden Fällen zählt der Zähler 0 Teile. Der Body wird vollständig geparst, und erst danach greift der CSRF-Check (403).
- **Reproduktion:** `node n4.ts '"z\z"' <pid>` → `{"403":5,"503":15}`, `/healthz` max 4740 ms; mit `zz` → 20 × 400. Ohne Token und vor jeder Authentifizierung.
- **Fix-Vorschlag (backend-api):**
  - Den Content-Type streng prüfen und alles andere mit 400 ablehnen. Erlaubt ist genau ein `boundary`-Parameter, unquoted aus RFC-2046-`bchars` ohne Leerzeichen bzw. quoted ohne `\` und `"`, und kein weiterer Parameter mit dem Namen `boundary`.
  - Besser zusätzlich: Die Boundary für `formDataAus` selbst setzen, also den geprüften Content-Type neu zusammenbauen (`multipart/form-data; boundary=<b>`) und nicht den Client-Header durchreichen. Dann parsen Zähler und Parser garantiert dieselbe Boundary.
  - Unit-Test mit beiden Varianten, außerdem `BOUNDARY=` und Tabs.

#### Bewertung 1536m

- Unter gültiger Mischlast liegt der Spitzenwert bei 593–647 MB, 1 GB reicht dafür.
- Solange P6-N-1 offen ist, addieren sich ungezählte Pre-Auth-Bodies, im Test auf 873 MB. Der Abstand zu 1 GB ist dann gering, zumal cgroup-Speicher auch Page-Cache und Stacks von sharp/libvips zählt (Vermutung, kein Container-Test).
- Empfehlung: 1536m bis nach dem Fix von P6-N-1 und einem Container-Lauf (`docker stats`, OOM-Zähler) beibehalten. Danach ist 1 GB vertretbar; 1536m schadet nicht.

#### Fix-Vorschläge Rest-Low

- **P6-L-2 (backend-api/planner-export):** In `pdfProjekt` bzw. vor dem PDF unbekannte Katalog-IDs (`materialVon(id) === undefined`, Stilpaket nicht aktiv) durch „unbekanntes Material" ersetzen. Alternativ lehnt `pruefeProjektJson` beim Versand unbekannte IDs ab.
- **P6-L-3 (backend-api + planner-export):** Eine Summe über alle Accessoren (`count × Elementgröße`) und die Zahl der Primitive begrenzen, z. B. ≤ 64 MiB bzw. ≤ 2000, und das in `glb.ts` wie in `glbSpeicherGrenzen` gleich prüfen. Außerdem die meshopt-Summe auch serverseitig prüfen, damit Server und Viewer dieselben Dateien annehmen.

#### Nicht geprüft

- `docker build`/`run`: kein Daemon. Damit fehlen Image-Historie, OOM im Container und Read-only-Betrieb.
- ZAP und Semgrep: nicht vorhanden.
- E2E-Suite: der qa-verifier lief parallel.
- Acrobat und Mail-Vorschauen.

### Phase 6 – Nachprüfung 2

Stand `f8a2c47` (Staging-Build des Orchestrators, Kopie `dist-sec`, Port 4611, `TRUST_PROXY=true`, `MALLOC_ARENA_MAX=2`, eigene TLS-SMTP-Senke auf 1126, Mails als `.eml` ausgewertet, Host-Prozess, kein Docker). Projektcode und Git-Stand unverändert. Skripte: `/tmp/claude-0/-home-user-raumstrom-website/7cc67857-2ba7-51bf-9c3a-188f1a1c5e5f/scratchpad/sec/r1.ts` bis `r7.ts`, dazu `n1.ts`, `n4.ts`, `n6.ts`, `n8.mjs`, `n10.ts`.

**Urteil: nicht bestanden.** P6-N-1 ist behoben. Das Ziel von P6-M-1 (vor der Authentifizierung kein teures Parsen) lässt sich aber mit wenigen, aufgeblähten Teilen weiter umgehen: neuer Befund **P6-N-2** (Medium). P6-L-2 und P6-L-3 sind bestanden, es gibt keine Regression.

| ID | Ergebnis | Beleg |
|---|---|---|
| P6-N-1 | **bestanden** | `boundaryAus` liefert für alle 34 Content-Type-Varianten das erwartete Ergebnis (`r1.ts`). Abgelehnt werden `"z\z"`, `q"; boundary=zz`, doppelte und `Boundary=`-Duplikate, Leerraum um `=`, Kommas aus zusammengeführten Kopfzeilen, NUL, Nicht-ASCII, `"zz "`, `""` und 71 Zeichen. Zulässig ist `boundary*=…; boundary=zz`, das ist unkritisch, weil `formDataAus` den Kopf neu setzt. Differentialtest an 315 zulässigen Boundaries mit 40 Teilen und Chunks von 1–7 Byte: kein einziges Mal weniger gezählt als geparst. Reine Bindestrich-Boundaries lehnt undici ab (400). Server-Welle 4 Planer + 16 Kontakt: `"z\z"`, `q"; boundary=zz` und `zz` je 20 × 400, `/healthz` ≤ 394 ms, RSS ≤ 105 MB. Modus B ist im Build aus (404); dafür gilt `tests/unit/backend-api-runde2.test.ts` (36/36 grün). |
| P6-N-2 | **neu, Medium** | Siehe unten: Wenige Teile mit Kopfzeilen von 20–24 MiB werden vollständig geparst, erst danach greift CSRF. `/healthz` steigt dabei auf 1,9–4,6 s. |
| P6-M-2 | **bestanden** | `n6.ts 4 12` (gültige Mischlast), jeweils frischer Prozess: VmHWM 629 / 655 MB und 619 / 627 MB. Mischlast plus N-1-Wellen: 619 MB, alle Wellen 400 bzw. 503. Mischlast plus N-2-Wellen: 617 MB, Wellen 503 (Pools voll). Nur N-2-Wellen, viermal hintereinander: bis 713 MB. `/healthz` unter gültiger Last ≤ 257 ms. |
| P6-L-2 | **bestanden** | End-to-End jeweils 422 `projekt`: unbekanntes Material, Material `constructor`, Stilpaket (Spam-ID und `constructor`), Elektro-Typ, Möbel-Typ, Türstil, Wandseiten-Material. Muster und Format bei bekanntem Material liefert `unbekannteKatalogId` als `raum-material` zurück. Die Kataloge nutzen `Map` bzw. `find`, Prototyp-Namen greifen also nicht. Kontrolle und `japandi` → 200, Bestätigungs-PDF ohne „Ihre Nachricht“, 0 Annotationen, 0 Anhänge. **Rest (Info, akzeptiert):** Projektname (≤ 40) und Raumnamen (≤ 30, Schema ≤ 60) stehen wörtlich im Bestätigungs-PDF an eine frei eingegebene Adresse, belegt mit „Ihr Konto ist gesperrt 0900-123456 jetzt“. Begrenzt auf 2 je Adresse und Tag sowie 20 je Stunde, nicht klickbar. |
| P6-L-3 | **bestanden** | Neue Varianten (`r6.ts`). 8000 Instanzen auf einer 6,8-MiB-Mesh, 30 Attribute auf demselben Accessor, 2000 Primitive mit gemeinsamem 7-MiB-Index und 8 Szenen × 1000 Instanzen: Server `umfang` in ≤ 8 ms, der Viewer lehnt ebenfalls ab. Die alte Bombe mit 6000 Accessoren: Server und Viewer lehnen ab, in Chromium nach 1 s. Was der Server höchstens annimmt (8000 × 32 KiB, gezeichnet 256 MiB), öffnet Chromium in 2 s. **Rest (Info):** Eine Knotenkette der Tiefe 8000 besteht beide Prüfungen. Im Viewer erscheint dann „Maximum call stack size exceeded“, der Tab bleibt bedienbar (fail-safe). Fix-Vorschlag planner-export/backend-api: Tiefe ≤ 64 prüfen. |
| Regression | **bestanden** | Header auf `/`, `/kontakt/`, `/leistungen/`, `/raumplaner/`, `/planer/ansehen/` und pdf.js-Worker: HSTS, nosniff, DENY, COOP, Referrer- und Permissions-Policy, `frame-ancestors 'none'`, kein `'unsafe-inline'`. `wasm-unsafe-eval` nur auf Raumplaner, Viewer und Worker. Keystatic 404. Kontakt: 200, CSRF-Replay 403, ALTCHA-Replay 422, fremder Origin 403, 303 `/kontakt/danke/`, PROPFIND 405. Planer: GET 405, Client-PDF 400, ohne PDF 200. Modus B 404. Viewer ohne Fremd-Requests. `npm run audit`: 0. |

#### P6-N-2 · Medium · Teure Teil-Kopfzeilen vor der Authentifizierung (Rest von P6-M-1)

- **Ort:** `src/lib/security/body.ts:75-100` (`TeilZaehler` zählt nur Delimiter) und `:179-181` (`formDataAus`). Aufrufe vor CSRF: `planer-ablauf.ts:144`, `kontakt-ablauf.ts:148`, `grundriss-ablauf.ts:92`.
- **Ursache (belegt):** Die Teilegrenze greift, die Größe der Kopfzeilen eines Teils ist aber unbegrenzt. undici parst sie vollständig und synchron.
- **Parser-Kosten je 24-MiB-Body mit einem Teil** (`r2.ts`):

  | Body | Parsen |
  |---|---|
  | 3 Mio. Kopfzeilen | 1075 ms |
  | `name="%22…"` | 792 ms |
  | `Content-Type` mit 4 Mio. Parametern | 643 ms |
  | 22 Teile je 1 MiB Kopf | 1083 ms |
  | Referenz: Dateiinhalt gleicher Größe | 36 ms |

- **Reproduktion** (`r3.ts <art> <pid>`): Welle 4 Planer + 16 Kontakt, ohne Token, eine Adresse je Anfrage.
  - `header`: 5 × 403 + 15 × 503, `/healthz` max 2,1–2,6 s
  - `name`: `/healthz` 1,9–4,6 s, RSS bis 699 MB
  - `ctype`: `/healthz` 3,4–3,5 s
  - Jede Welle ist wiederholbar. Je Adresse sind 5 Anfragen in 15 Minuten möglich (`api.ts:56`, `:72`); dieselbe Voraussetzung galt für M-1 und N-1.
- **Fix-Vorschlag (backend-api):**
  - Beim Lesen in `TeilZaehler`/`leseBody` je Teil den Kopfblock begrenzen, also die Bytes zwischen Delimiter-Zeile und `\r\n\r\n`, etwa auf ≤ 1 KiB. Zusätzlich die Summe der Kopfbytes begrenzen und Transport-Padding nach dem Delimiter mit 400 abbrechen.
  - Alternativ einen eigenen minimalen Multipart-Parser nutzen, der Kopfzeilen vor der Übergabe prüft, oder das Parsen in einen `worker_thread` verlegen.
  - Unit-Tests mit den vier Varianten aus `r2.ts`.

#### Bewertung 1536m

- Gemessene Spitzen im Host-Prozess:
  - gültige Mischlast: 619–692 MB
  - mit N-1-Wellen: 619 MB
  - nur N-2-Wellen: 713 MB, weil die `name`-Variante je Body rund 100 MB über das Byte-Budget hinaus belegt
- Das Budget `SPEICHER` (128 MiB) begrenzt die Bodies, aber nicht den Speicher, den der Parser zusätzlich belegt.
- Zwingend sind 1536m nach diesen Messungen nicht, der Abstand zu 1 GB beträgt rund 300 MB. Ein Container-Lauf fehlt aber weiterhin (cgroup zählt auch Page-Cache und libvips).
- **Empfehlung:** 1536m beibehalten, bis P6-N-2 behoben ist und ein Lauf mit `docker stats` und OOM-Zähler vorliegt. Danach ist 1 GB vertretbar.

#### Nicht geprüft

- `docker build`/`run`: kein Daemon
- ZAP, Semgrep
- E2E-Suite, Acrobat und Mail-Vorschauen
- Modus B nur per Unit-Test und Code-Lesen: N-2 gilt dort ebenfalls (Vermutung, gleicher `formDataAus`-Pfad, aber nur mit Flag und Key aktiv)

### Phase 6 – Nachprüfung 3

Stand `828835c` (Staging-Build des Orchestrators, Kopie `dist-sec`, Port 4611, `TRUST_PROXY=true`, `MALLOC_ARENA_MAX=2`, eigene TLS-SMTP-Senke auf 1126, Host-Prozess, kein Docker-Daemon). Projektcode und Git-Stand unverändert. Neue Skripte: `/tmp/claude-0/-home-user-raumstrom-website/7cc67857-2ba7-51bf-9c3a-188f1a1c5e5f/scratchpad/sec/q1.ts` (Differential-Fuzzer TeilZaehler gegen undici), `q2.ts`, `q3.ts` (PoC P6-N-3), `q4.mjs` (Chromium-Bodies), `r2b.ts`, `r3b.ts` (Wellen plus neue Varianten `lf`, `crende`, `crzeilen`, `pseudo`).

**Urteil: bestanden.** P6-N-2 ist behoben. Neu ist nur ein Low-Befund (P6-N-3), der das Ziel von N-2 nicht aufhebt und nicht blockiert.

| ID | Ergebnis | Beleg |
|---|---|---|
| P6-N-2 | **bestanden** | `r2b.ts`: alle 7 Angriffs-Bodies (Kopfzeilen-Flut, `filename`, `name="%22…"`, `Content-Type`-Parameter, Padding, Preamble, 22 × 1 MiB Kopf) im ersten 64-KiB-Chunk `kopf` in ≤ 0,3 ms. Inhalte mit `\r\n--z`, CR-Flut und 24-MiB-Datei werden angenommen. Server-Wellen (`r3b.ts`, 4 Planer + 16 Kontakt, ohne Token): `header`, `name`, `ctype`, `teile`, `lf` (nur LF), `crende`, `crzeilen`, `pseudo` je 20 × 400 bzw. 400 + EPIPE (früher Abbruch). RSS ≤ 111 MB, `/healthz` ≤ 408 ms (vorher 1,9–4,6 s). Differential-Fuzz (`q1.ts`, 5 × 40 000 Bodies, Grenzen 80 B/4/220 B, Boundaries mit `-`, Leerzeichen, `'(`, LF/CR-Mutationen, Delimiter im Inhalt): stückweise = am Stück bei jedem Schnitt (0 Abweichungen), kein von undici geparster Kopfwert über der Grenze. Einziger Fund siehe P6-N-3. |
| P6-N-3 | **neu, Low** | Siehe unten. Teilegrenze um höchstens rund 1 KiB Teile (gemessen 13 Zusatzteile) umgehbar. |
| P6-M-2 / n6 | **bestanden** | `n6.ts 4 12` im frischen Prozess: VmHWM 625 MB, `/healthz` ≤ 151 ms. n6 mit N-2-Wellen (`header`, `name`, `ctype`, `crende`, `crzeilen`) während der Verarbeitung, zwei Läufe: VmHWM 623 und 649 MB, Wellen 400/503, gültige Anfragen 2 × 200 Planer, 4 × 200 Kontakt (Rest 503 durch Pools, wie bisher), `/healthz` ≤ 676 ms. |
| Regression | **bestanden** | Chromium-Bodies (`q4.mjs`, 5 Fotos, Dateinamen 255 × `ä`, 60 Emoji, `"`, CRLF, `--`-Präfix, Nachricht mit `\r\n--\r\n\r\n`): an jedem Byte-Schnitt und in 1-Byte-Chunks gültig, 10 Teile, Kopfsumme ≤ 3,3 KiB. undici-Bodies (n6, n10) 200. Header/CSP auf allen Seiten, `wasm-unsafe-eval` nur Raumplaner, Viewer, Worker; Keystatic 404; Kontakt 200, CSRF-Replay 403, ALTCHA-Replay 422, fremder Origin 403, ohne JSON-Accept 303 `/kontakt/danke/`, PROPFIND 405, Planer GET 405, Modus B 404. `npm run audit`: 0. |

#### P6-N-3 · Low · Offener Kopfblock am Body-Ende wird nicht geprüft

- **Ort:** `src/lib/security/body.ts:146-148` (Modus `kopf` wartet auf CRLF CRLF und behält den Rest) und `:213` (`if (done) break;` ohne Abschlussprüfung des Zählers).
- **Ursache (belegt):**
  - undici beendet eine Kopfzeile schon am ersten CR und überspringt danach zwei Bytes (Prüfung `!== 0x0d && !== 0x0a`). Damit endet ein Kopfblock für undici auch an `\r?\r\n`, z. B. `"…name=\"fotos\"; filename=\"a\"\r\r\r\n"`.
  - TeilZaehler sucht nur CRLF CRLF. Bleibt er bis zum Body-Ende im Modus `kopf` (Rest < 1 KiB), prüft niemand diesen Rest: weder Delimiter noch `Content-Transfer-Encoding`, Zeilen oder `kopfSumme`.
- **Reproduktion:** `q3.ts`: 15 normale `fotos`-Teile plus 13 Teile mit `\r\r\r\n` am Ende, also 28 Teile bei `KONTAKT_MAX_TEILE` 16. Ergebnis 403 `csrf format`: der Body ist geparst. Kontrolle mit 18 normalen Teilen ergibt 400 `teile`. `q2.ts`: 18 Teile bzw. `Content-Transfer-Encoding: base64` im offenen Endblock werden angenommen und von undici geparst (`b=xyz`). Zeilen mit `\rX` statt LF umgehen `maxZeilen` (150 Zeilen in 811 B).
- **Auswirkung:** gering. Der Rest ist < 1 KiB, also bleibt jeder Kopfwert unter 1 KiB und die Mehrarbeit liegt im Mikrosekundenbereich. Das Ziel von N-2 hält. Lücke in der Verteidigungstiefe: Teilegrenze, `maxZeilen`, `maxSumme` und das CTE-Verbot gelten nicht lückenlos.
- **Fix-Vorschlag (backend-api):**
  - `TeilZaehler.ende()`: `'kopf'`, wenn der Modus nicht `inhalt` ist oder ein Rest offen ist. In `leseBody` bei `done` aufrufen. Nach einem Close-Delimiter ist nur noch CRLF erlaubt (undici lehnt Epilog ohnehin ab).
  - Im Kopfblock jedes CR, das nicht vor LF steht, und jedes LF, das nicht nach CR steht, mit `kopf` ablehnen. Dann stimmen Blockende und Zeilenzahl mit undici überein.
  - Unit-Tests mit `q2.ts`/`q3.ts`.
- **Info (akzeptabel):** Ein Dateiname mit `transfer-encoding` (z. B. `Content-Transfer-Encoding.jpg`) wird mit 400 abgelehnt. Inhalte mit `--<boundary>` gefolgt von einem anderen Zeichen als `--`/CRLF werden ebenfalls abgelehnt. Bei zufälligen Browser-Boundaries tritt das nicht auf.

#### Gesamturteil Phase 6 und Container-Limit

- **Phase 6: bestanden.** Alle Befunde aus Phase 6 sind geschlossen: M-1, M-2, N-1, N-2, L-2 und L-3. P6-N-3 (Low) soll vor dem Launch behoben werden, blockiert die Phase aber nicht. Nachtest dafür: `q2.ts`, `q3.ts`, `q1.ts`.
- **Speicher, Host-Prozess:**
  - gültige Mischlast: 609–649 MB, auch mit N-2-Wellen
  - N-2-Wellen allein: ≤ 111 MB (vorher bis 713 MB)
  - Abstand zu 1 GB: rund 350 MB
- **Empfehlung:** 1 GB ist nach den Host-Messungen vertretbar. Absenken (`compose.prod.yml:21-22`, `docs/DEPLOYMENT.md:15,40`) erst nach einem Container-Lauf mit `n6.ts 4 12` plus `r3b.ts`, in dem `docker stats` unter 900 MB bleibt und `memory.events` `oom_kill 0` zeigt. Der Grund: cgroup zählt Page-Cache und libvips mit, und DEPLOYMENT.md nennt noch alte Werte (929/1074 MB, vor dem M-2-Fix), die backend-api aktualisieren sollte. Bis dahin 1536m beibehalten. Das kostet wenig und ist kein Sicherheitsrisiko.

#### Nicht geprüft

- Container-Lauf: kein Docker-Daemon
- ZAP, Semgrep
- Firefox/Safari-Bodies: nur Chromium und undici
- Modus B nur per Code (gleicher `leseBody`-Pfad)

## Phase 8 – Gesamtaudit

- **Stand:** Audit gegen main `6b7c4ad` (Staging-Build des Orchestrators, Kopie `dist-audit` im Scratchpad). Während des Audits wurden die Phase-8-Fixes von backend-api und architect gemergt (`503cb2e`, `a058e22`). Die offenen Phase-6-Punkte sind deshalb zusätzlich gegen `a058e22` nachgeprüft: eigener Staging-Build in einer Scratchpad-Kopie per `git archive`, Server auf Port 4412.
- **Produktionspfad:** `node scripts/astro.mjs build` (ohne Launch-Check, Platzhalter bleiben) in einer Scratchpad-Kopie. Server auf Port 4411, Proxy-Kopfzeilen simuliert.
- **Umgebung:** `node server/server.mjs` mit Test-Secrets, `TRUST_PROXY=true`, `MALLOC_ARENA_MAX=2`. SMTP lief über den Mail-Emulator aus `tests/e2e/hilfen/mail-emulator.mjs` (STARTTLS, Wegwerf-Zertifikat), Mails wurden roh ausgewertet.
- Projektcode und Git-Stand sind unverändert. Details, Skripte und Rohwerte stehen in `docs/agent-reports/8-security-auditor.md`.

### Gesamturteil

**Bestanden. Es gibt keine High- und keine Medium-Befunde.**

- Neu sind 1 Low und 5 Info.
- Alle offenen Phase-6-Punkte sind auf `a058e22` behoben oder bewertet (siehe Tabelle unten).
- Header und CSP sind auf allen 47 (Staging) bzw. 30 (Prod) Seiten und allen statischen Dateien vollständig. Es gibt 0 Fremd-Requests, Keystatic liefert im Prod-Build 404.
- `/api/*` erfüllt die geprüften ASVS-L2-Punkte.
- npm audit, Lizenzen und Semgrep sind ohne echten Befund.
- ZAP ist nicht ausführbar (kein Docker-Daemon), dafür gibt es Ersatzprüfungen.

| ID | Schwere | Ort | Kurz | Status | Zuständig |
|---|---|---|---|---|---|
| P8-L-1 | Low | `scripts/astro.mjs:12`, `src/components/sections/seiten.ts:6`, `astro.config.mjs:39` | `RAUMSTROM_STAGING=1` aus der Umgebung macht `npm run build` zum Staging-Build: Rechtstext-Entwürfe sichtbar, `/styleguide/`, Ratgeber-/Regionsentwürfe, localhost in `allowedDomains` | belegt | architect |
| P8-I-1 | Info | `src/lib/security/herkunft.ts:25`, `docs/DEPLOYMENT.md:27` | Bei `TRUST_PROXY=true` vergleicht der Herkunfts-Check Origin mit dem ersten `X-Forwarded-Host` (Client-Wert, falls der Proxy ihn durchreicht) | belegt, im Browser nicht ausnutzbar | backend-api (Doku: architect) |
| P8-I-2 | Info | `scripts/audit-allowlist.json:3` | Ausnahme GHSA-fc5q-39xc-vjpf wird nicht mehr gemeldet (npm audit: 0), `audit.mjs` warnt nicht vor ungenutzten Einträgen | belegt | architect |
| P8-I-3 | Info | `server/env.mjs:26-28` | Gleiche Werte für `ALTCHA_HMAC_KEY` und `CSRF_SECRET` werden angenommen (`.env.example` verlangt zwei verschiedene). Keine direkte Schwäche, weil die Schlüssel zweckgebunden abgeleitet werden | belegt | backend-api |
| P8-I-4 | Info | `compose.test.yml:8` | Mailpit-Image nur per Tag gepinnt, ohne Digest (nur CI/Test) | Code | architect |
| P8-I-5 | Info | `server/static.mjs:6-27` | `.ttf` unter `/_astro/` wird als `application/octet-stream` ausgeliefert (mit `nosniff` unkritisch) | belegt | backend-api |

### P8-L-1 · Low · Staging-Verhalten über eine geerbte Umgebungsvariable

- **Ursache:**
  - `scripts/astro.mjs:12` reicht `process.env` vollständig an Astro weiter und setzt `RAUMSTROM_STAGING` nur bei `--staging`. Den Wert löscht es aber nicht, wenn er schon in der Umgebung steht.
  - `seiten.ts:6` (`STAGING`) und `astro.config.mjs:39` (`keepStagingPages`) lesen ihn direkt.
  - Der Launch-Check sieht die Variable nicht.
- **Reproduktion (belegt, Kopie von `a058e22`):** `RAUMSTROM_STAGING=1 node scripts/astro.mjs build` ergibt:
  - `/styleguide/` und alle Ratgeber- und Regionsentwürfe
  - `robots.txt` mit `Disallow: /`
  - `allowedDomains` mit `localhost` und `127.0.0.1`
  - Rechtstexte mit `entwurf: true` werden gerendert (`LegalSeite.astro:20`)
  - Mit `npm run build` gilt dasselbe, sobald der Launch-Check grün ist (eine CI- oder Host-Variable genügt).
- **Auswirkung:** Ungeprüfte Rechtstexte und Entwürfe gehen live, Suchmaschinen werden gesperrt. Das ist kein Angriff von außen, sondern eine Fehlkonfiguration beim Betreiber.
- **Fix-Vorschlag (architect):**
  - In `astro.mjs` den Wert immer explizit setzen: `RAUMSTROM_STAGING: staging ? '1' : ''`, bzw. die geerbte Variable löschen.
  - Zusätzlich sollte `check-launch.mjs` ohne `--allow-placeholders` abbrechen, wenn `RAUMSTROM_STAGING` gesetzt ist.
  - Unit-Test dafür.

### P8-I-1 · Info · `X-Forwarded-Host` im Herkunfts-Check

- **Beleg:** Server mit `TRUST_PROXY=true`, Anfrage mit `Origin: https://evil.example`, `X-Forwarded-Host: evil.example` und `Sec-Fetch-Site: same-origin` → 200, die Mail wurde versendet. Astros `checkOrigin` stützt sich in diesem Fall nur auf `Sec-Fetch-Site`.
- **Bewertung:** Kein CSRF möglich.
  - Ein Browser sendet cross-site `Sec-Fetch-Site: cross-site` (→ 403).
  - Ein eigener `X-Forwarded-Host` erzwingt einen Preflight, und `OPTIONS` liefert 405 ohne CORS.
  - Nicht-Browser-Clients umgehen Origin-Prüfungen ohnehin; dagegen stehen ALTCHA, CSRF und die Rate-Limits.
  - Restrisiko: Ein Proxy, der Client-`X-Forwarded-Host` durchreicht, schwächt die zweite Verteidigungslinie.
- **Fix-Vorschlag:**
  - Doku: `DEPLOYMENT.md:27` ergänzen. Der Proxy muss `X-Forwarded-Host` überschreiben und `X-Forwarded-For` anhängen (nginx `proxy_set_header X-Forwarded-Host $host;` bzw. `$proxy_add_x_forwarded_for`).
  - Optional (backend-api): Im Produktions-Build nur die festen Origins (`https://<domain>`, `www`) zulassen, den Host-Vergleich nur in Staging.

### Phase-6-Punkte (Stand `a058e22`, live auf Port 4412 sofern nicht anders vermerkt)

| ID | Ergebnis | Beleg |
|---|---|---|
| P6-N-3 | **behoben** | Auf `6b7c4ad` reproduziert: 15 normale Teile plus 13 Teile mit `\r\r\r\n` ergeben 403 `csrf format` (geparst, 28 statt 16 Teile). Auf `a058e22` ergibt dieselbe Anfrage 400 `body kopf`. Ebenfalls 400 `kopf`: CR-Zeilen im Kopf, Kopf nur mit LF, offener Kopf am Ende, Ende direkt nach dem Delimiter. Regression: Chromium-`fetch` mit 5 Fotos und Dateinamen aus 120 × `ä`, 60 Emoji bzw. `"`/CRLF/`--zz` sowie einer Nachricht mit `\r\n--\r\n\r\n` ergibt 3 × 200; Planer gültig 200. |
| P6-I-1 | **behoben (statisch)** | `Dockerfile`: `FROM node:22.23.4-bookworm-slim@sha256:5ec23b7c…` (Stufe `node-basis`). `compose.prod.yml`: `pids_limit: 256`, `logging` json-file 10m × 3. `dependabot.yml`: Ökosystem `docker` (Majors ignoriert). Ob der Digest stimmt, war nicht prüfbar (kein Daemon, Docker Hub nicht freigegeben). |
| P6-I-2 | **behoben** | Chunked 26 MiB ohne Content-Length: Kontakt 413, Planer 413 (vorher 400 `body abbruch`). |
| P6-I-3 | **bestanden (Chromium)** | XHR aus `/kontakt/` mit 30 MiB: Kontakt und Planer erhalten 413 mit JSON nach 39 ms. Die frühe Antwort kommt also im Browser an. Firefox/Safari ungeprüft. |
| P6-I-4 | **unverändert, akzeptiert** | By Design: Rechnung aus Phase 6, keine neue Messung. |
| P6-I-5 | **behoben** | `leseBegrenzt` (Unit-Aufruf): Stream ohne Content-Length mit angebotenen 64 MiB bricht nach 9 Chunks ab (> 512 KiB); zu große Content-Length, falsche kleine Content-Length und ungültiges UTF-8 ergeben null. |
| DEPLOYMENT.md:15 | **erledigt** | Messwerte 623–649 MB, Stand Nachprüfung 3 (architect). |

### Geprüft ohne Befund (belegt)

- **Header/CSP:**
  - Alle Dateien in `dist/client` geprüft (226 Staging, 194 Prod, plus 404-, Dotfile- und Keystatic-Pfade). Überall vorhanden: HSTS, nosniff, DENY, Referrer-Policy, Permissions-Policy, COOP, CORP und CSP.
  - Kein `Set-Cookie`, kein `Server`/`X-Powered-By`, kein CORS.
  - Seiten mit `default-src 'self'`, `object-src 'none'`, `base-uri`, `form-action`, `frame-ancestors 'none'`, ohne `unsafe-inline`. Jedes Inline-Skript und -Style hat seinen Hash in der CSP.
  - `wasm-unsafe-eval` nur auf `/raumplaner/`, `/planer/ansehen/` und dem pdf.js-Worker; `blob:` nur auf `/raumplaner/`.
  - Keine `style`- oder `on*`-Attribute.
  - `robots.txt`, `llms.txt`, `sitemap-*.xml` und `/og/*.png` haben die Fallback-CSP.
- **Fremd-Requests:**
  - Chromium auf 13 Seiten (inkl. Raumplaner, Viewer, 404, Styleguide) mit Scrollen: 0 Fremd-Requests, keine CSP-Verletzung.
  - In den Bundles keine Fremd-Hosts als Request-Ziel, nur Doku-Strings und der altcha.org-Footerlink.
  - Keine Sourcemaps, keine absoluten Pfade, keine Secrets.
- **Keystatic:** `/keystatic`, `/keystatic/`, `/api/keystatic`, `/api/keystatic/tree` liefern im Staging- und Prod-Build 404. Im Prod-Bundle gibt es keinen `keystatic`-String.
- **Prod-Unterschiede:**
  - `allowedDomains` nur `https://raumstrom.de`/`www`.
  - `robots.txt` erlaubt alles außer `/api/`.
  - Sitemap und `llms.txt` ohne Entwürfe; kein Styleguide, keine Ratgeber-/Regionsentwürfe.
  - Kontakt über simulierten Proxy (`Host: raumstrom.de`, XFP https): Origin `raumstrom.de` → 200, fremd bzw. `127.0.0.1` → 403.
- **API (ASVS L2):**
  - Methoden: GET/PUT/DELETE/PATCH/OPTIONS → 405 mit `Allow`; TRACE/PROPFIND → 405; CONNECT → Verbindung zu.
  - Herkunft: fremder Origin, `null` und `Sec-Fetch-Site: cross-site`/`same-site` → 403.
  - Content-Type `text/plain`, urlencoded oder JSON → 415. Planer ohne JSON-Accept → 406.
  - CSRF-Replay 403, ALTCHA-Replay 422, gefälschte Token 403.
  - Rate-Limits:
    - `/api/csrf` und `/api/altcha`: je 30 × 200, dann 429; ein gefälschter erster XFF-Eintrag oder `x-raumstrom-client-ip` ändern den Schlüssel nicht
    - Kontakt 5 × 403, dann 429
  - Teilegrenze (Kontakt > 16, Planer > 22) → 400 bzw. früher Abbruch; `zusammenfassung` → 400.
  - Modus B: GET 405, POST 404 (Flag aus); `kiAktiv` steht vor allem anderen.
  - Fehlertexte ohne Interna; Logs nur mit Ereignisnamen, ohne IP, E-Mail oder Stack.
- **Mail:**
  - From ist fest, Reply-To mit entschärftem Anzeigenamen (`"Evil boss raumstrom.de utf-8?b?QWRtaW4 ="`), Betreff fest bzw. aus der Anliegen-Liste.
  - CRLF, Adresslisten und Bidi in Name, E-Mail und Telefon → 422.
  - Die Nachricht steht als `text/plain` (quoted-printable) im Text, SMTP-Befehle darin wirken nicht.
  - Die Bestätigung enthält keine Kundendaten. Honeypot → 200 ohne Mail.
- **Uploads:**
  - SVG, HTML mit JPEG-Kopf, PNG-Kopf plus SVG → 422.
  - Polyglott-JPEG mit EXIF (Artist/Description) und Dateiname `..\..\x"\r\nContent-Type…` → Anhang `foto-1.jpg`, neu kodiert, ohne EXIF und ohne angehängtes HTML/ZIP.
  - PNG-Bomben 20000² und 60000² → 422 „zu hohe Auflösung“, Server-Spitze (VmHWM) 197 MB.
  - HEIC → 200. Nichts landet auf der Platte (Code, Phase 6).
- **JSON-LD:** 68 Blöcke in 47 Seiten, alle mit gültigem JSON, ohne rohes `<` und ohne `-->`. `serialisiere()` maskiert `<`, `>`, `&`, U+2028 und U+2029 (`src/lib/seo/jsonld.ts:62-70`). Ausgabe nur build-seitig. Markdown-Inline-Renderer escaped (`markdown.ts:4-12`).
- **Pfad-/Routing-Ersatztests (statt ZAP):**
  - `/../`, `%2e%2e`, `%2f`, `%5c`, `/api/..%2f_image`, `/_image`, `/_server-islands/*`, `/_headers.json`, `/package.json`, `/.env`, `/.git/config`, Verzeichnisse (`/_astro/`, `/pdfjs/`) → 404, keine Verzeichnislisten.
  - `//evil.example/` und `/\evil.example` liefern die Startseite, kein Redirect.
  - Absolute-Form-Ziel → 308 auf den relativen Pfad; Query mit `%0d%0a` bleibt kodiert im `Location`.
  - CL+TE-Smuggling → 400; URL mit 20 KB → 431.
- **Secrets/fail-secure:**
  - Start ohne Secrets oder mit kurzem `ALTCHA_HMAC_KEY` → Exit 1.
  - Keine `.env`/Schlüssel im Git; die Git-Historie ist ohne Treffer für Schlüsselmuster.
  - SMTP mit `rejectUnauthorized`, TLS ≥ 1.2, `requireTLS` bei 587.
- **ALTCHA-Last:** 400 Challenges parallel in 614 ms, `/healthz` 2 ms. Die Signatur wird vor der Ableitung geprüft (altcha-lib 2.9.0 `pow.js:342`).
- **Abhängigkeiten:**
  - `npm run audit`: 0 Funde. `licenses --check`: ok (599).
  - Alle 35 direkten Abhängigkeiten exakt gepinnt.
  - Lock v3, 600 Pakete, alle mit `integrity` und von `registry.npmjs.org`. Install-Skript nur bei `fsevents` (optional, `ignore-scripts`).
  - CI-Actions per SHA gepinnt, `permissions: contents: read`, `persist-credentials: false`.
  - `npm audit signatures` war nicht ausführbar (Download über den Proxy scheitert).
- **Semgrep 1.187.0** (pip im venv, `--metrics=off`), Regeln semgrep/semgrep-rules @ `a5ad1714f00c9f7fde980cab0ea1d6dc6d414fd2` (javascript, typescript, generic/secrets, dockerfile, yaml/github-actions, yaml/docker-compose, json), 384 Dateien:
  - 180 Treffer, 0 echte Befunde (Triage im Agentenbericht).
  - 144 davon sind `jsx-not-internationalized`.
  - ReDoS-Treffer `body.ts:38` per Messung linear: 8000-Zeichen-Kopf ≤ 1,6 ms.
- **Container (statisch, `a058e22`):**
  - 3 Stufen, Basis per Digest, `USER node`, Dateien root-eigen, npm/corepack entfernt, `ignore-scripts`.
  - `.dockerignore` schließt `.env*`, `*.pem`, `*.key`, `.git`, `tests`, `docs` und `.cache` aus.
  - Compose: `read_only`, tmpfs `noexec,nosuid`, `cap_drop: ALL`, `no-new-privileges`, `pids_limit`, Log-Rotation, Port nur auf 127.0.0.1, Healthcheck.

### Nicht ausführbar / Grenzen

- **OWASP ZAP Baseline:** nicht ausführbar. Es gibt nur die Docker-CLI ohne Daemon (`/var/run/docker.sock` fehlt), und Docker Hub ist kein freigegebener Host. Ersatz: eigene passive Prüfskripte (Header, Cookies, Info-Leaks, Fehlerseiten, Verzeichnislisten, Methoden, Pfade). **Betreiber/CI:** `docker run -t ghcr.io/zaproxy/zaproxy:stable zap-baseline.py -t https://<staging>` vor dem Launch, Ergebnis hier nachtragen.
- **Container:** Kein `docker build`/`run`, damit auch kein OOM-, Healthcheck- oder Read-only-Lauf. Der Digest ist nicht verifiziert.
- **Weitere Grenzen:**
  - Firefox und Safari nicht geprüft (Bodies, frühe Antworten).
  - Mozilla Observatory nicht geprüft (keine öffentliche URL).
  - Modus B nur per Unit-Aufruf (kein Key).

### Rückgabe

- **architect:** P8-L-1 (vor dem Launch), P8-I-2, P8-I-4, Doku-Teil von P8-I-1.
- **backend-api:** P8-I-1 (optional), P8-I-3, P8-I-5.
- **Betreiber:** ZAP-Baseline und Container-Lauf.
- Nachtest P8-L-1 durch security-auditor: `RAUMSTROM_STAGING=1 npm run build` darf keinen Staging-Build mehr erzeugen.

### Phase 8 – Nachprüfung

- **Stand:** main `6cf0a58`.
  - Staging: Build des Orchestrators (Kopie `dist-audit2` im Scratchpad), Server auf Port 4411.
  - Produktionspfad: eigene Kopie per `git archive 6cf0a58`, Server auf Port 4414.
  - Umgebung wie im Gesamtaudit: `TRUST_PROXY=true`, Test-Secrets, Mail-Emulator mit STARTTLS.
- Projektcode und Git-Stand sind unverändert. Skripte liegen unter `scratchpad/sec/re/`.

#### Urteil

**Bestanden. Es sind keine High- und keine Medium-Befunde offen.**

- P8-L-1 ist behoben.
- P8-I-2 bis P8-I-5 sind behoben.
- P8-I-1 ist für Mehrfachwerte behoben. Der Rest hängt wie bewertet an der Proxy-Konfiguration (Info).
- Neu ist nur 1 Info: ein Doku-Satz ist veraltet.

| ID | Ergebnis | Beleg |
|---|---|---|
| P8-L-1 | **behoben** | Siehe unten |
| P8-I-1 | **teilweise behoben, Rest akzeptiert (Info)** | Siehe unten |
| P8-I-2 | **behoben** | Allowlist `[]`. `npm run audit`: critical/high/moderate/low 0. `bewerteAudit` liefert für einen nicht gemeldeten Eintrag eine Warnung und `failed:false`. Eine abgelaufene Ausnahme sowie ein critical-Befund ohne Ausnahme ergeben `failed:true`. Die Warnung entfällt nur bei `--omit=dev` (`scripts/audit.mjs:33`), das ist sinnvoll |
| P8-I-3 | **behoben** | Gleiche Werte → Exit 1, Meldung `CSRF_SECRET: muss sich von ALTCHA_HMAC_KEY unterscheiden`, der Schlüsselwert kommt 0-mal im Log vor (`server/env.mjs:46-50`) |
| P8-I-4 | **behoben (statisch)** | `compose.test.yml:10` mit Tag und `@sha256:` (64 Hex-Zeichen). `dependabot.yml` hat Ökosystem `docker-compose`, `tests/unit/images-gepinnt.test.ts` ist grün. Ob der Digest stimmt, ist nicht prüfbar (kein Daemon, Docker Hub nicht freigegeben) |
| P8-I-5 | **behoben** | `/_astro/archivo-*.ttf` → `Content-Type: font/ttf` mit `nosniff` (`server/static.mjs:22-24`) |

#### P8-L-1 · Staging-Variable

Geprüft in einer Repo-Kopie, nicht im Hauptcheckout:

- `RAUMSTROM_STAGING=1 npm run build` bricht in `check-launch.mjs` ab (Exit 1, „Produktions-Build abgebrochen: RAUMSTROM_STAGING=…").
  - Der Abbruch kommt vor dem Launch-Check, also unabhängig von Platzhaltern.
  - Dasselbe gilt für die Werte `true` und `0`. Das ist streng, aber fail-secure.
- `RAUMSTROM_STAGING=1 node scripts/astro.mjs build` (Launch-Check umgangen) warnt „aus der Umgebung ignoriert" und erzeugt einen Produktions-Build:
  - kein `/styleguide/` (Log: „nicht im Produktions-Build"), keine Ratgeber und Regionen
  - `robots.txt` mit `Allow: /`
  - `allowedDomains` nur `https://raumstrom.de` und `www`, ohne `localhost` (im Bundle steht `localhost` nur in Astro-Fallbackcode)
  - Die HTML-Liste (30 Dateien) ist identisch mit dem früheren Prod-Build.
  - `impressum`, `datenschutz` und `agb` sind byte-gleich, Entwürfe also nicht gerendert.
- Live auf 4414:
  - `/keystatic`, `/keystatic/`, `/api/keystatic`, `/api/keystatic/tree`, `/styleguide/` und `/ratgeber/` → 404
  - Kein `keystatic`-String in `dist`.
- Herkunft im Prod-Build über den simulierten Proxy: `raumstrom.de` → 200, fremd → 403, `127.0.0.1` → 403.
- Unit-Tests: `staging-variable`, `audit`, `backend-api-p8i` und `images-gepinnt` ergeben 19/19 grün.
- **Restpunkt (Vermutung, kein Befund):** Ein direkter Aufruf `npx astro build` ohne `scripts/astro.mjs` liest die Variable weiterhin (`astro.config.mjs:39`, `seiten.ts:6`). Das ist kein dokumentierter Weg. `Dockerfile` und CI nutzen nur npm-Skripte.

#### P8-I-1 · X-Forwarded-Host

Neues Verhalten:

- `server/proxy.mjs:51-74` reduziert `X-Forwarded-Host` auf den letzten gültigen Eintrag.
- `herkunft.ts:27-28` lehnt verbleibende Listen ab.

Live (Origin `https://evil.example`, `Sec-Fetch-Site: same-origin`):

- **Abgelehnt (403):**
  - `evil.example, 127.0.0.1:4411` (Proxy hängt an)
  - ungültige Werte `evil.example/x`, `a@evil.example`, `evil.example:443`, leer und `" , "` (diese fallen auf `Host` zurück)
- **Angenommen (200):**
  - XFH `evil.example` als einziger Wert
  - `127.0.0.1:4411, evil.example`
  - `EVIL.EXAMPLE`
- **Doppelte Kopfzeilen (Rohsocket):** Node fügt sie zusammen, der Server nimmt den letzten Wert (`raumstrom.de`). Bei XFF ebenso der letzte Wert.
- **ReDoS:** `HOST_RE` ist linear. 255-Zeichen-Worst-Cases brauchen ≤ 0,002 ms. Die Länge wird vor der Regex geprüft.

Bewertung:

- Mit einem Proxy, der überschreibt oder anhängt, kann der Client den Host nicht mehr bestimmen.
- Reicht der Proxy den Client-Wert durch, bleibt der Stand des Gesamtaudits. Im Browser ist das nicht ausnutzbar: ein eigener XFH erzwingt einen Preflight, und `OPTIONS` liefert 405. Dahinter stehen weiter CSRF, ALTCHA und die Rate-Limits.
- Die optionale Härtung (im Prod-Build nur feste Origins) ist nicht umgesetzt. Das bleibt akzeptiert.

**P8-I-6 · Info (neu, Doku, architect):** `docs/DEPLOYMENT.md:29` sagt „Astro nimmt den ersten Wert für den Herkunfts-Check". Das stimmt seit `6cf0a58` nicht mehr: `server/proxy.mjs` reduziert auf den letzten Eintrag, Anhängen wäre damit auch für XFH korrekt. Fix: den Satz an `forwardedHost` anpassen. Die Empfehlung „überschreiben" bleibt richtig.

#### Regression (belegt)

- **Header/CSP:**
  - Alle 226 Dateien in `dist-audit2/client` plus 10 Sonderpfade: HSTS, nosniff, DENY, Referrer, Permissions, COOP, CORP und CSP überall.
  - Kein Cookie, kein `Server`-Header, kein CORS. Sonderpfade, Dotfiles und Keystatic → 404.
  - 47 Seiten: jedes Inline-Skript und jeder Inline-Style per Hash erlaubt, 0 Abweichungen.
  - `wasm-unsafe-eval` nur auf `/raumplaner/`, `/planer/ansehen/` und dem pdf.js-Worker; `blob:` nur auf `/raumplaner/`.
- **Fremd-Requests:** Chromium auf 13 Seiten: 0 Fremd-Requests, 0 CSP-Meldungen.
- **Kontakt-API:**
  - Gültig → 200; `cross-site`/`same-site` → 403; fremder Origin → 403.
  - CSRF-Replay → 403, ALTCHA-Replay → 422.
  - CRLF, Adressliste, SVG, HTML als JPEG, Nachricht mit 4001 Zeichen → 422.
  - `text/plain`, urlencoded, JSON → 415. GET/PUT/DELETE/PATCH/OPTIONS/PROPFIND → 405.
  - Rate-Limits: `/api/csrf` und `/api/altcha` je 30 × 200, dann 429 (ein gefälschter erster XFF-Eintrag ändert daran nichts); Kontakt 5 × 403, dann 429.
- **Planer-API:**
  - Gültig → 200, fremder Origin → 403.
  - 26 MiB chunked → 413. `zusammenfassung` und mehr als 22 Teile → 400.
  - 3 Renders, kaputtes GLB, Projekt v3 und CRLF im Namen → 422. Ohne JSON-Accept → 406.
  - Modus B: GET → 405, POST → 404.
- **Kontakt 23 MiB / 26 MiB chunked:** 413.
  - Bei 26 MiB meldet Node-`fetch` in 2 von 4 Läufen `EPIPE` statt 413. Das ist ein Client-Rennen mit dem gewollten frühen Schließen (`server/early-close.mjs`); im Browser war P6-I-3 bestanden.
- **Logs:** nur Ereignisnamen, ohne IP, E-Mail oder Stack.
- **Abhängigkeiten:** `npm run audit` 0, `licenses --check` ok (599).

#### Rückgabe

- **architect:** P8-I-6 (Satz in `DEPLOYMENT.md:29`). Kein Blocker.
- **Betreiber:** wie im Gesamtaudit (ZAP-Baseline, Container-Lauf, Proxy-Prüfung nach `DEPLOYMENT.md`).
