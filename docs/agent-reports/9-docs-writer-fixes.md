# Phase 9 · docs-writer · Fix-Auftrag (Befunde aus 9-qa-dod.md)

Stand: 02.12.2026 · Worktree-Branch, siehe Commit unten. Geändert nur: `docs/DEPLOYMENT.md`, `docs/ANLEITUNG-BEARBEITEN.md`, `docs/LAUNCH-CHECKLISTE.md`, `docs/SKILL-AUDIT.md`, `README.md` (neu), `docs/agent-reports/9-docs-writer-fixes.md` (dieser Bericht).

Hinweis zur Nummerierung: Der Auftrag nennt die Befunde teils anders nummeriert als `9-qa-dod.md`. Unten steht bei jedem Punkt, welcher Befund aus dem QA-Bericht gemeint ist.

## Befunde

| Auftrag | QA | Was geändert | Prüfung |
|---|---|---|---|
| N-1 Docker-HOST | N-1 | `docs/DEPLOYMENT.md`, Abschnitt 6: `docker run` bekommt `-e HOST=0.0.0.0` (nach `--env-file .env`). Hinweis, warum (HOST=127.0.0.1 aus `.env`), Satz zu `compose.prod.yml`, neue Zeile in „Probleme und erste Hilfe“ | belegt per Konfiguration: `.env.example:10`, `Dockerfile` (ENV HOST=0.0.0.0, wird von `--env-file` überschrieben), `compose.prod.yml:11` setzt HOST per `environment`. Nicht mit Docker ausgeführt, kein Daemon in dieser Umgebung |
| N-2 Einzugsgebiet | N-2 | `docs/ANLEITUNG-BEARBEITEN.md` Abschnitte 4.1 und 8.1; `docs/LAUNCH-CHECKLISTE.md` Punkt „Einzugsgebiet bestätigen oder bereinigen“ | belegt: `scripts/lib/launch-check.mjs:119-123` (Meldung „bestätigen…“), `src/lib/seo/seiten.ts:35-36` (veröffentlichte Region ohne bestätigten Ort wirft Fehler), `src/components/layout/Footer.astro:17` (nur bestätigte Orte im Footer). Launch-Check lokal ausgeführt: 8 unbestätigte Orte gemeldet |
| N-3 Reihenfolge | N-3 | `docs/DEPLOYMENT.md`, „1. Vor dem ersten Start“: neu `npm ci`, `.env` anlegen (`cp .env.example .env`), `check:launch`, `build`, `npm start` | belegt: Launch-Check liest `.env` (lokaler Lauf zeigt „Technik … fehlt (.env)“) |
| N-4 Containername | N-6 | `docs/DEPLOYMENT.md`: `docker run --name raumstrom-website`, Problemtabelle unterscheidet `docker logs raumstrom-website` (docker run) und `docker compose -f compose.prod.yml logs --tail 100` (Compose) | belegt: `compose.prod.yml` (Dienst `web`, Projekt `raumstrom`, Container-Name `raumstrom-web-1` nach Compose-Konvention) |
| N-5 nginx/Caddy | N-7 | `docs/DEPLOYMENT.md`, Abschnitt 3: nginx mit `client_max_body_size 26m`, `proxy_request_buffering off`, `proxy_read_timeout 65s`, `proxy_send_timeout 65s` plus Erklärung; Caddy mit `request_body { max_size 26MB }` | belegt: Planer `LIMITS.maxBodyBytes` 25 MiB (`src/components/forms/planer-schnittstelle.ts`), Kontakt `maxGesamtBytes` 20 MiB, Server `requestTimeout 60_000` (`server/server.mjs:128`), Upload-Dauer 55 s (`src/lib/security/body.ts:22`). Nicht mit nginx/Caddy ausgeführt (beide nicht installiert) |
| N-6 foto_alt | N-4 | `docs/ANLEITUNG-BEARBEITEN.md`, Abschnitt 6 (Team): Alternativtext darf ohne Foto leer bleiben, Platzhalter-Text löschen | belegt: `src/lib/schemas/team.ts:11` (`foto_alt: z.string().nullish()`). QA hat den leeren Wert bereits getestet |
| N-7 Widerspruch 12/13 | N-5 | `docs/ANLEITUNG-BEARBEITEN.md` 12.2: „Befehl“ → Dateiangabe, `[x]`-Satz entfernt (Liste wird neu erzeugt, erledigte Punkte verschwinden). Hinweis zu `.env` korrigiert. 13: Gruppen genau benannt (Rechtliches, Kontaktdaten, Fotos, Texte, Technik; „Zu bestätigende Annahmen“ nur in PLATZHALTER.md; Hinweise SPF/DKIM/DMARC) | belegt: `scripts/check-launch.mjs` (Ausgabe „Launch-Check: N offene(r) Punkt(e)“), `scripts/lib/launch-check.mjs:17` (KATEGORIEN), `PLATZHALTER.md:12` |
| Info I-1 SKILL-AUDIT | I-1 | `docs/SKILL-AUDIT.md` Kopfzeile: Stand 02.12.2026, Zeilen 6–8 als Phase 7 erledigt, Zeilen 9–13 nicht übernommen | belegt: `.claude/skills/seo-local`, `seo-schema`, `seo-technical` vorhanden, Tabelle Zeile 9 „ablehnen“ |
| Info I-2 README | I-2 | Neu: `README.md` im Projektstamm (Projekt, Verweise auf `docs/README.md`, Start-Befehle aus `package.json`, Lizenzhinweis auf `THIRD-PARTY-LICENSES.md`) | Befehle gegen `package.json` `scripts` abgeglichen |

## Gelaufen

- `npm run scan:wording`: „keine verbotenen Begriffe gefunden“.
- `npm test` (Hook-Test 7/7 grün; Vitest 57 Dateien, 727 Tests grün).
- `LAUNCH_DNS=aus npm run check:launch` (nur lesend): 139 offene Punkte, 0 Fehler. Die Zahl hat sich nicht durch diesen Fix verändert, die Doku-Änderungen betreffen keine Inhalte.

## Nicht geprüft

- Docker-Befehl, nginx- und Caddy-Beispiele wurden nicht ausgeführt (kein Docker-Daemon, kein nginx/Caddy installiert). Die Werte stammen aus dem Code, siehe Tabelle.
- Die Keystatic-Oberfläche für „Eintrag löschen“ (Einzugsgebiet, Regionen) und das Leeren von `foto_alt` wurden nicht im Browser nachgeklickt. Die Schritte sind aus der Schema- und Seitenlogik abgeleitet.

## Offen für andere Agenten (nicht geändert)

- `.env.example:10` (backend-api): Kommentar bei `HOST=127.0.0.1`, dass Docker `-e HOST=0.0.0.0` braucht. Die Anleitung deckt es ab. Der Kommentar wäre eine Ergänzung.
- `src/content/team/christian-maul.yaml:4` und `jernar-kassimov.yaml:4` (content-writer): Der Platzhalter in `foto_alt` steht noch drin. Der Betreiber kann ihn leeren (Anleitung Abschnitt 6). Die Entscheidung liegt bei content-writer oder architect (QA-Vorschlag: Launch-Check zählt `foto_alt` nur bei gesetztem `foto`).
- `PLATZHALTER.md` (docs-writer, Auftrag): nicht geändert. Der Inhalt ist unverändert gültig, `npm run platzhalter` würde ihn gleich neu erzeugen.
