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
