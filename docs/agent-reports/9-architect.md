# Phase 9 · architect (Kleinauftrag)

## 1. Worktree: Vite 403 auf symlinked node_modules
- Ursache (reproduziert, Port 4610): Im Worktree ist `node_modules` ein Symlink auf den Hauptcheckout. Vite löst Modulpfade auf den realpath auf (`/@fs/home/user/raumstrom-website/node_modules/...`), der liegt außerhalb der Workspace-Wurzel (Worktree) → `server.fs.allow` verweigert mit 403. Betroffen u. a. `@keystatic/astro/internal/keystatic-page.js` und `@astrojs/react/dist/client.js`, `/keystatic` blieb leer.
- Fix: `scripts/lib/dev-fs-allow.mjs` (`worktreeFsAllow(root)`) gibt nur dann eine Liste zurück, wenn der realpath von `node_modules` außerhalb der Projektwurzel liegt: `[realpath(root), realpath(node_modules)]`. Sonst `null` (Hauptcheckout unverändert). Da ein gesetztes `fs.allow` Vites Standard ersetzt, wird die Wurzel explizit mitgegeben (entspricht `searchForWorkspaceRoot`, das Projekt hat keine Workspaces; Vite fügt sein Client-Verzeichnis weiter selbst hinzu). `fs.strict` und `fs.deny` (`.env`, Zertifikate) bleiben unberührt.
- Einbindung: Integration `worktreeNodeModulesDev()` in `astro.config.mjs`, wirkt nur bei `command === 'dev'`; Produktions- und Staging-Build unverändert (Vite-`server.*` gilt ohnehin nicht im Build).
- Nachweis (Worktree, `npm run dev -- --port 4610`, danach `astro dev stop`):
  - curl vorher 403, nachher 200 auf beide oben genannten Module.
  - Weiter gesperrt: `/@fs/etc/passwd` 403, `/@fs/home/user/raumstrom-website/package.json` 403, `.../node_modules/../src/content/settings/firma.yaml` 403 (nur das eine Verzeichnis ist freigegeben).
  - Playwright (Chromium): `/keystatic` lädt das Dashboard (Collections sichtbar), 6 Antworten aus node_modules, 0 Fehler/0 pageerror; `/raumplaner/` 0 Fehlerantworten, 0 pageerror.
- Test: `tests/unit/dev-fs-allow.test.ts` (Hauptcheckout → null, ohne node_modules → null, Symlink nach außen → genau Wurzel + realpath, Integration nur bei dev).

## 2. Kommentar Trend-Schema
- `src/lib/schemas/trend.ts` `gueltig_ab`: „Trends <saison>" ersetzt durch den Planer-Text „Ideenlos? Stilpakete <Saison>".

## 3. CLAUDE.md
- Worktree-Zeile ergänzt: `npm run dev` (Keystatic) läuft im Worktree, Verweis auf `scripts/lib/dev-fs-allow.mjs`. 79 Zeilen.

## Geprüft
- `npm test`: 57 Dateien, 727 Tests grün, Hook-Test 7/7. `npm run check`: 0 Fehler, 0 Warnungen.

## Offen / Risiken
- Keine. Liegt `node_modules` als Symlink irgendwo anders (nicht Hauptcheckout), wird ebenfalls genau dessen realpath freigegeben; das ist beabsichtigt.
