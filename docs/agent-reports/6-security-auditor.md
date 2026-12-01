# Phase 6 · security-auditor · Abnahme Sicherheit

Stand `39828b0`. Geprüft wurde der Staging-Build als Kopie (`dist-sec`) auf Port 4611 mit `TRUST_PROXY=true` und `MALLOC_ARENA_MAX=2`. Als Mailserver diente eine eigene SMTP-Senke mit TLS auf Port 1126; sie speichert jede Mail als `.eml`, damit ließ sich echter Versand prüfen. Projektcode und Git-Stand sind unverändert. Details, Reproduktionen und die Liste „geprüft ohne Befund“ stehen in `docs/SECURITY-REPORT.md`, Abschnitt „Phase 6“.

## Urteil

**Nicht bestanden.** Es gibt 1 High und 2 Medium, dazu 3 Low und 6 Info. Was hält:

- Origin, Accept-406, CSRF, ALTCHA mit Replay-Schutz und Rate-Limits
- Feldvalidierung und Mail-Header
- Neukodierung von Renders und Fotos
- Prüfung von GLB-`uri` und GLB-Erweiterungen sowie Projekt-JSON v2
- Header und CSP (`wasm-unsafe-eval` nur auf `/planer/ansehen/` und `/raumplaner/`), Keystatic-404
- Modus B gibt 404, solange er aus ist
- Logs ohne personenbezogene Daten, Lizenzen, `npm audit` (0)

Der Nachtest von N-4 ist bestanden (belegt).

## Befunde

| ID | Schwere | Ort | Kurz | Status | Zuständig |
|---|---|---|---|---|---|
| P6-H-1 | High | `src/lib/uploads/pdf.ts:111-115`, `:343-349`, `:37-48`; `src/lib/security/planer-ablauf.ts:261-263` | PDF-Prüfer umgehbar (Objekte in Kommentarzeilen, `ID…EI`, `/FileAttachment` ohne `/Type`). Aktives PDF (OpenAction-JS, Link, `.exe`-Anhang) erhält 200 und geht per Bestätigung von `anfrage@raumstrom.de` an eine beliebige Adresse. | belegt (Server, `.eml`, pdf.js) | Orchestrator (Entscheidung), backend-api |
| P6-M-1 | Medium | `src/lib/security/body.ts:96-98`; Aufrufe vor CSRF: `planer-ablauf.ts:129`, `kontakt-ablauf.ts:140`, `grundriss-ablauf.ts:86`; `planer-validierung.ts:98` | Vor jeder Authentifizierung: 25 MiB aus 240 000 leeren Teilen blockieren den Event-Loop 1,4 s. 4 Planer- plus 16 Kontakt-Anfragen ohne Token → `/healthz` bis 16,3 s. | belegt | backend-api |
| P6-M-2 | Medium | `src/lib/security/api.ts:101`, `:108`, `:116`; `compose.prod.yml:19` | Gemischte gültige Last (4 Planer im Maximum plus 12 Kontakt-Anfragen): VmHWM 929 MB im frischen Prozess, 1074 MB nach Vorlast. Das Limit ist 1 GB, also droht OOM-Kill. Ein Neustart löscht Limits und Einmal-Speicher (Vermutung). | belegt (Host-Prozess) | backend-api, architect |
| P6-L-1 | Low | `src/lib/uploads/pdf.ts:51-57`, `:299-352` | Ein 30-KB-PDF mit zwei Flate-Streams blockiert den Event-Loop 1,3 s je Stream. | belegt | backend-api |
| P6-L-2 | Low | `src/lib/mail/planer-mails.ts:94-127`, `pdf.ts:249-258` | Die Bestätigung bleibt ein Relay für Inhalte: beliebiger Text und QR-Bilder, JBIG2 und Font-Programme werden nicht geprüft, Plus-Adressen zählen getrennt. | belegt (Design) | Orchestrator, backend-api |
| P6-L-3 | Low | `src/lib/uploads/glb.ts:90-96`, `:105-113`; `src/islands/viewer/viewer.ts:105` | meshopt-Felder, `accessor.count` und Bildbytes sind unbegrenzt. three legt einen 4-GB-ArrayBuffer an. Der Viewer prüft die Datei vor dem Laden nicht. | belegt (Prüfer, Node); Browser: Vermutung | backend-api, planner-export |
| P6-I-1 | Info | `.github/dependabot.yml`, `Dockerfile:16`, `compose.prod.yml` | Dependabot ohne Docker, kein Digest-Pin, kein `pids_limit`, keine Log-Rotation | – | backend-api, architect |
| P6-I-2 | Info | Adapter-Limit, `herkunft`/Astro | Chunked-Body über 25 MiB → 400 statt 413; Cross-Site → 403 als `text/plain` | belegt | backend-api |
| P6-I-3 | Info | `server/early-close.mjs` | Frühe 4xx/5xx-Antwort → bei Node-fetch EPIPE. Wie XHR im Browser reagiert, ist ungeprüft. | belegt / Vermutung | planner-export, qa-verifier |
| P6-I-4 | Info | `api.ts:101` | 4 Planer-Slots mit 5 s Schonfrist. Eine Rotation über etwa 144 IPv4-Adressen pro Stunde könnte sie dauerhaft belegen. | Rechnung | – |
| P6-I-5 | Info | `src/lib/uploads/grundriss-ki.ts:98-102` | Eine Antwort ohne Content-Length wird vor der Größenprüfung vollständig gelesen. | Code | backend-api |
| P6-I-6 | Info | `tests/e2e/mailpit/umgebung.ts:9-10` | Mailpit-Port fest auf 8025: parallele Prüfer können keine Mail-E2E fahren | belegt | architect |

## Fix-Vorschläge (Kurzform)

- **P6-H-1, P6-L-2:**
  - Das Kunden-PDF nicht weiterleiten. Der Server erzeugt die Zusammenfassung mit `erzeugeZusammenfassung` (`src/lib/export/pdf/zusammenfassung.ts`, reines TS) aus dem geprüften JSON und den Feldern, oder die Bestätigung geht ohne Anhang raus.
  - Eine Namens-Blocklist reicht nicht. Wird der Prüfer behalten, braucht er eine Allowlist der eigenen Objekttypen und muss die Offsets aus xref und ObjStm gegen die Lexer-Positionen abgleichen.
- **P6-M-1:** Vor `formDataAus` die Boundary-Vorkommen im Roh-Body zählen und über einer Grenze mit 400 abbrechen (Planer 32, Kontakt 24, Modus B 8). Leere Datei-Teile mitzählen.
- **P6-M-2:**
  - Ein globales Speicherbudget über alle Annahme-Pools und Warteschlangen, etwa 300 MB.
  - `ANNAHME_PLANER` auf 2 Slots, `PLANER_PARALLEL` mit höchstens 1 wartenden Anfrage.
  - Bis das umgesetzt ist, das Container-Limit auf 1,5 GB als Standard setzen.
- **P6-L-1:** PDF-Grenzen auf 2/4 MiB senken, alle 50 000 Token per `setImmediate` abgeben oder in einen Worker auslagern. Entfällt, wenn P6-H-1 nach Variante 1 umgesetzt wird.
- **P6-L-3:** `images`/`textures` ablehnen, Accessor-Größe gegen die bufferView prüfen, meshopt-Felder gegen BIN und Fallback-Buffer (≤ 64 MiB) prüfen. Der Viewer ruft vor `parseAsync` `pruefeGlb` auf.

## Nicht geprüft

- `docker build`/`run` (kein Daemon), damit auch kein OOM-Test im Container
- ZAP und Semgrep (nicht verfügbar)
- E2E (wegen P6-I-6), echtes Mailpit, IPv6
- Acrobat und Mail-Vorschauen (gegengeprüft nur mit pdf.js)
- `npm audit signatures` (Download über den Proxy gescheitert)

## Nachtest nach den Fixes

Ich wiederhole folgende Prüfungen:

- die vier PoC-PDFs: Kommentar, `ID…EI`, Anhang, Link
- die Pre-Auth-Welle aus vielen leeren Teilen (4 Planer + 16 Kontakt)
- die Mischlast „4 Planer + 12 Kontakt“, zweimal hintereinander
- das PDF mit zwei Flate-Streams aus Token
- die GLB-Bomben, im Viewer und im Prüfer

Prüfskripte: `/tmp/claude-0/-home-user-raumstrom-website/7cc67857-2ba7-51bf-9c3a-188f1a1c5e5f/scratchpad/sec/` (`pdfpoc.ts`, `t2.ts`–`t14.ts`, `smtp-sink.mjs`).

## Anhang: Nachprüfung der Fixes (Stand `74eb872`)

**Urteil: nicht bestanden.** Grund ist der neue Befund P6-N-1 (Medium). Details stehen in `docs/SECURITY-REPORT.md` im Abschnitt „Phase 6 – Nachprüfung".

| ID | Ergebnis | Kurz |
|---|---|---|
| P6-H-1 | bestanden | Server-PDF; Client-PDF → 400; Bestätigung ohne Nachricht, ohne Annotationen/JS/Anhänge; Namen gekürzt (40/30) |
| P6-M-1 | nicht bestanden | Teilegrenze wirkt bei `boundary=zz` (20 × 400, healthz ≤ 443 ms). Mit `boundary="z\z"` oder `boundary=q"; boundary=zz` gilt sie nicht, healthz steigt auf 4,7 s → **P6-N-1** |
| P6-N-1 | neu, Medium | `src/lib/security/body.ts:39` liest die Boundary anders als undici. Fix: Content-Type streng prüfen und neu setzen. Zuständig: backend-api |
| P6-M-2 | bestanden | VmHWM 593/647 MB bei gültiger Mischlast; mit der P6-N-1-Welle 873 MB. 1536m bis nach dem Fix und einem Container-Lauf beibehalten |
| P6-L-1 | bestanden | `pdf.ts` entfernt |
| P6-L-2 | teilweise (Low) | Unbekannte Katalog-IDs (60 Zeichen) stehen wörtlich im Bestätigungs-PDF (`katalog.ts:456`) |
| P6-L-3 | teilweise (Low) | Alte Bomben werden abgelehnt. Neu: eine 7,6-MiB-GLB mit 6000 Accessoren auf einer View besteht Server- und Viewer-Prüfung; der Chromium-Tab hängt 122 s |
| Docker `LAUNCH_SECRETS` | bestanden (statisch) | Keine Secrets im Kontext oder Image; Server ohne Secrets → Exit 1 |
| Mail-Emulator | bestanden | Lauscht nur auf 127.0.0.1, liegt nur unter `tests/` (per `.dockerignore` ausgeschlossen), nicht in `dist`/`server` |
| Regression | bestanden | Header, CSP, Keystatic-404, Kontakt-API (200/403/422/303/405), `npm run audit` 0 |

**Nachtest nach dem Fix von P6-N-1:** `n4.ts` mit `"z\z"`, `q"; boundary=zz` und `zz`, danach `n6.ts` (Mischlast) zusammen mit `n4.ts`.

## Anhang: Nachprüfung 2 (Stand `f8a2c47`)

**Urteil Phase 6: nicht bestanden.** Grund ist der neue Befund P6-N-2 (Medium), alle anderen Fixes halten. Details stehen in `docs/SECURITY-REPORT.md` im Abschnitt „Phase 6 – Nachprüfung 2“.

| ID | Ergebnis | Kurz |
|---|---|---|
| P6-N-1 | bestanden | Strenger Parser: 34 Varianten korrekt. Differentialtest mit 315 Boundaries ohne Unterzählung. Wellen `"z\z"`, `q"; boundary=zz` und `zz` je 20 × 400, healthz ≤ 394 ms |
| P6-N-2 | neu, Medium | Wenige Teile mit 20–24 MiB Kopfzeilen (`name="%22…"`, Header-Flut, `Content-Type`-Parameter) werden vor CSRF geparst, healthz 1,9–4,6 s. Fix: Kopfblock je Teil beim Lesen begrenzen (≤ 1 KiB). Zuständig: backend-api |
| P6-M-2 | bestanden | n6 gültig: VmHWM 619–692 MB, mit N-1-Wellen 619, nur N-2-Wellen 713 |
| P6-L-2 | bestanden | Alle unbekannten Katalog-IDs → 422. Rest Info: Projekt- und Raumnamen (40/30) im Bestätigungs-PDF |
| P6-L-3 | bestanden | 7 neue Bomben-Varianten von Server und Viewer abgelehnt, das Server-Maximum öffnet in 2 s. Rest Info: Knotentiefe 8000 → Stack-Fehler im Viewer, fail-safe |
| Regression | bestanden | Header, CSP, Keystatic 404, Kontakt- und Planer-Statuscodes, `npm run audit` 0 |

1536m: nach den Messungen nicht zwingend, aber beibehalten bis zum Fix von P6-N-2 und einem Container-Lauf. **Nachtest nach dem Fix:** `r2.ts` und `r3.ts` (`header`, `name`, `ctype`), danach `n6.ts` zusammen mit `r3.ts`.

## Anhang: Nachprüfung 3 (Stand `828835c`)

**Urteil Phase 6: bestanden.** Details stehen in `docs/SECURITY-REPORT.md` im Abschnitt „Phase 6 – Nachprüfung 3“.

| ID | Ergebnis | Kurz |
|---|---|---|
| P6-N-2 | bestanden | Alle r2-Varianten im ersten Chunk `kopf` (≤ 0,3 ms). r3-Wellen plus `lf`, `crende`, `crzeilen`, `pseudo` je 20 × 400, `/healthz` ≤ 408 ms, RSS ≤ 111 MB. Fuzz 200 000 Bodies: stückweise = am Stück |
| P6-N-3 | neu, Low | undici beendet Kopfblöcke an `\r?\r\n`, TeilZaehler prüft einen offenen Kopfblock am Body-Ende nicht (`body.ts:146-148`, `:213`): 28 statt 16 Teile erreichen CSRF, Rest < 1 KiB. Fix: `ende()` in `leseBody`, einzelnes CR/LF im Kopf ablehnen. Zuständig: backend-api |
| n6 + r3 | bestanden | VmHWM 623–649 MB, gültige Anfragen 200 |
| Regression | bestanden | Chromium-Bodies an jedem Schnitt gültig, Kontakt 200/403/422/303, PROPFIND 405, Keystatic 404, Header/CSP, audit 0 |

Container-Limit: 1 GB ist nach den Host-Messungen vertretbar. 1536m bleibt, bis ein Container-Lauf (`docker stats` < 900 MB, `oom_kill 0`) vorliegt. Die Werte in DEPLOYMENT.md sind veraltet.
