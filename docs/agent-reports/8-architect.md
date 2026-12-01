# Phase 8 · architect (Kleinauftrag)

Stand: 01.12.2026. Branch `worktree-agent-a717bc4ca5ad99a07`, Basis `6b7c4ad`.

## 1. `astro sync` in Worktrees („Tsconfig not found astro/tsconfigs/strict")

**Ergebnis: im aktuellen Stand nicht reproduzierbar.** Geprüft im Worktree `.claude/worktrees/agent-a717bc4ca5ad99a07`:

- `node_modules` als absoluter Symlink auf den Hauptcheckout: `npx astro sync`, `npm run check` (0 Fehler), `npm run build:staging`, `npm test` (51 Dateien / 682 Tests + 7 Hook-Tests) grün.
- Relativer Symlink (`../../../node_modules`): `astro sync` grün.
- Ohne `node_modules` im Worktree (Auflösung über den Elternordner): `astro sync` mit dem Binary des Hauptcheckouts grün; `npm run check` scheitert dann erwartungsgemäß mit `MODULE_NOT_FOUND` (`scripts/astro.mjs` startet `./node_modules/astro/bin/astro.mjs`), nicht mit „Tsconfig not found".
- Leeres `node_modules/` (nur `.astro/`): `astro sync` grün.
- `tsconfig.json` (`include: **/*`) nimmt im Hauptcheckout keine Worktree-Dateien auf (TypeScript überspringt Punkt-Ordner; `tsc --listFilesOnly`: 0 Treffer).

Herkunft der Meldung (belegt): `Tsconfig not found` stammt aus dem oxc-Resolver in `@rolldown/binding-linux-x64-gnu` (Vite-Auflösung von `extends`). Welche Bedingung in Phase 7 dazu führte, ließ sich nicht mehr herstellen (Vermutung: Worktree ohne bzw. mit unvollständigem `node_modules` zu dem Zeitpunkt).

**Gefunden und behoben (belegt):** Mit Symlink schrieben Astro und Vite ihre Caches in den `node_modules` des **Hauptcheckouts** (`node_modules/.astro/data-store.json` = Content-Store, `node_modules/.vite`). Worktree-Läufe überschrieben so den Content-Store des Hauptcheckouts („Re-optimizing dependencies because vite config has changed", Zeitstempel der Datei bestätigt). Fix:

- `astro.config.mjs`: `cacheDir: './.cache/astro/'`, `vite.cacheDir` → `.cache/vite/`
- `vitest.config.ts`: `cacheDir: '.cache/vite'`
- `.gitignore` und `.dockerignore`: `.cache` (`.dockerignore` gehört zum Docker-Bereich von backend-api, nur diese eine Zeile ergänzt)
- `.gitignore`: `node_modules` ohne Schrägstrich, damit auch der Symlink im Worktree ignoriert wird

Nachweis: nach dem Fix `astro sync`, `npm run check`, `build:staging` im Worktree, `data-store.json` des Hauptcheckouts unverändert (mtime gleich), Caches unter `.cache/astro`, `.cache/vite`.

**Vorgehen in Worktrees (in CLAUDE.md):** vor dem ersten Astro-Lauf `ln -s /home/user/raumstrom-website/node_modules node_modules`. Fallstrick: Läuft Astro vorher ohne Symlink, legt es (vor diesem Fix) `node_modules/.astro/` als echten Ordner an, und `ln -s` legt den Link dann **in** diesen Ordner (`node_modules/node_modules`) → `MODULE_NOT_FOUND`. Dann `rm -r node_modules` und neu verlinken.

Restpunkte:
- Der Hauptcheckout hat in `node_modules/.astro/` noch den Store aus meinen Läufen vor dem Fix (Inhalt = Stand `6b7c4ad`). Astro prüft Einträge per Digest; zur Sicherheit im Hauptcheckout einmal `rm -rf node_modules/.astro node_modules/.vite` (Orchestrator).
- Das Mailpit-Testzertifikat liegt weiter unter `node_modules/.cache/raumstrom-mailpit` und wird mit Symlink geteilt (Wegwerf-Zertifikat, harmlos).
- Ohne Symlink und ohne `npm ci` läuft im Worktree nichts (`scripts/astro.mjs`), das ist gewollt.

## 2. `docs/DEPLOYMENT.md`, Speicher

Absatz „Container-Speicherlimit" neu: gemeinsames Budget `SPEICHER` 128 MiB (`src/lib/security/api.ts:97`, Pools `ANNAHME`/`ANNAHME_PLANER`, Überschuss → 503), Messwerte Nachprüfung 3 (`828835c`): VmHWM 623–649 MB mit Angriffswellen, 625 MB ohne (Quelle `6-security-auditor.md` Anhang Nachprüfung 3, `SECURITY-REPORT.md` „Phase 6 – Nachprüfung 3"). Einschränkung Host- statt Container-Messung. Empfehlung 1,5 GB beibehalten; Absenken auf 1 GB erst, wenn ein Container-Lauf unter Mischlast `docker stats` < 900 MB und `memory.events` `oom_kill 0` zeigt. Alte Werte 929/1074 MB als überholt gekennzeichnet.

## 3. P6-I-6, Mailpit-Ports

Bereits erledigt, keine Änderung nötig: `tests/e2e/mailpit/umgebung.ts` liest `E2E_MAILPIT_SMTP`/`E2E_MAILPIT_API` (Standard 1025/8025, Prüfung 1–65535, Emulator freie Ports), `compose.test.yml` und `global-setup.ts` reichen sie durch, `playwright.config.ts` setzt `SMTP_PORT` daraus.

## Tests

`npm run check` 0 Fehler/0 Warnungen; `npm test` 682/682 + 7/7; `npm run build:staging` grün (alles im Worktree mit Symlink).

## Fixes P8

Befunde aus `docs/SECURITY-REPORT.md`, Abschnitt „Phase 8 – Gesamtaudit".

- **P8-L-1 (Low), behoben.**
  - `scripts/astro.mjs` setzt `RAUMSTROM_STAGING` immer explizit: `--staging` → `1`, sonst `0`. Ein geerbter Wert wird überschrieben, mit Hinweis im Log. Die Logik liegt in `scripts/lib/staging.mjs` (`astroAufruf`).
  - `scripts/check-launch.mjs` bricht ohne `--allow-placeholders` sofort ab, wenn `RAUMSTROM_STAGING` nicht leer ist (`stagingVariableFehler`). Damit scheitert `npm run build` vor dem Astro-Lauf; `build:staging` ist nicht betroffen.
  - Belegt: `RAUMSTROM_STAGING=1 node scripts/astro.mjs build` ergibt kein `/styleguide/`, und `robots.txt` erlaubt alles außer `/api/`.
  - Test: `tests/unit/staging-variable.test.ts` (Funktionen, package.json-Skripte, CLI Exit 1/0).
- **P8-I-1 (Doku), erledigt.** `docs/DEPLOYMENT.md` → „Netz und Proxy": Der Proxy setzt `X-Forwarded-Host/-Proto/-For` selbst und überschreibt Client-Werte; `Forwarded` wird geleert. Mit Beispielen für nginx und Caddy (bei Caddy `trusted_proxies` nicht setzen). Der optionale Code-Fix (feste Origins im Produktions-Build) bleibt bei backend-api.
- **P8-I-2, behoben.**
  - `scripts/audit.mjs` wertet über `scripts/lib/audit.mjs` (`bewerteAudit`) aus. Es warnt bei Ausnahmen, die npm audit nicht mehr meldet (nicht bei `--omit=dev`).
  - Den picomatch-Eintrag (GHSA-fc5q-39xc-vjpf) habe ich entfernt; die Allowlist ist jetzt `[]`. `npm run audit` meldet 0/0/0/0.
  - Test: `tests/unit/audit.test.ts`.
  - Offen für den Orchestrator: `docs/UEBERGABE.md` Zeile 45/92 nennt noch die picomatch-Ausnahme (Datei wird nach Phase 8 neu geschrieben).
- **P8-I-4, behoben.**
  - `compose.test.yml`: `axllent/mailpit:v1.34.0@sha256:23a2ef85…591a4e` (Index-Digest per `docker buildx imagetools inspect` am 01.12.2026; amd64/arm64/386).
  - `.github/dependabot.yml`: neues Ökosystem `docker-compose`, weil `docker` nur Dockerfiles liest.
  - Test: `tests/unit/images-gepinnt.test.ts`.
  - Nebenbei geprüft: Der Node-Digest im `Dockerfile` (`5ec23b7c…`) stimmt mit `node:22.23.4-bookworm-slim` überein.
  - Ein `docker pull` war nicht möglich, weil hier kein Daemon läuft.
- **CLAUDE.md** (79 Zeilen): Build-Abbruch bei `RAUMSTROM_STAGING`, Audit-Warnung, Images per Tag+Digest.

Tests: `npm test` 715/715 + 7/7, `npm run check` 0 Fehler/0 Warnungen, `npm run audit` grün ohne Ausnahmen.
