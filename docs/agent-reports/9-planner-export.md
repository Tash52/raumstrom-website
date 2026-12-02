# Phase 9 · planner-export · Kleinfix Überschriften Raumplaner

Auftrag: Befund 2 („Raumplaner Accessibility 99", Lighthouse `heading-order`) aus `docs/agent-reports/9-a11y-perf.md`, Abschnitt Befunde. Der Auftrag nannte ihn „Befund 1".

## Ursache
Auf dem Startbildschirm rendert `Planer.tsx` zuerst `<EntwurfStart />` und dann `<Startbildschirm />`. Damit stand `<h3>Weiterplanen</h3>` direkt unter der Seiten-h1 aus `Seitenkopf` und vor der ersten h2 „Wie möchten Sie beginnen?". Die Folge war h1 → h3 → h2 → h3.

## Änderung (nur eigene Dateien)
- `src/islands/planner/absenden/EntwurfStart.tsx`: „Weiterplanen" ist jetzt `<h2 class="planer-entwurf-start-titel">`. Damit ergibt sich h1 → h2 (Weiterplanen) → h2 (Wie möchten Sie beginnen?) → h3 (Karten). `aria-labelledby` bleibt unverändert.
- `src/islands/planner/absenden/absenden.css`: Der Selektor `.planer-entwurf-start h3` heißt jetzt `.planer-entwurf-start-titel` und übernimmt die h3-Werte aus `base.css` (Schriftgröße `--step-1`, Gewicht `--weight-strong`, Laufweite −0,01em).
- `Startbildschirm.tsx` und `Planer.tsx` (planner-geometry/planner-design) habe ich **nicht** geändert. Im Editor-Modus gibt es keinen Sprung: Dort folgen auf das versteckte h2 „Grundriss bearbeiten" nur h3 und h4.
- `tests/e2e/planer-export.spec.ts`: neuer Test „Startbildschirm: Überschriften ohne Sprung". Er prüft h2 „Weiterplanen" per Rolle und Level, die Ebenenfolge in `main` (Start bei h1, nie mehr als +1) und axe `withRules(['heading-order'])` mit 0 Befunden.

## Prüfung
- `npm run build:staging` im Worktree: ok.
- Optik: Ich habe die berechneten Stile des neuen h2 mit einem h3 an derselben Stelle verglichen (temporärer Playwright-Test, danach gelöscht). Schriftgröße 22,72 px, Gewicht 680, Laufweite −0,2272 px, Zeilenhöhe, `font-stretch` 125 %, Schrift und Abstände sind identisch.
- E2E (`E2E_PORT=4630 E2E_MAILPIT=emulator`, Ports 1155/8155): `planer-export`, `raumplaner` und `planer-gestalten`, 46/46 grün in den Projekten chromium und mobile. Der Lauf enthält den neuen axe-Test `heading-order`.
- `npm test`: 57 Dateien, 727 Tests grün, Hook-Test 0 Fehler.
- Lighthouse habe ich nicht erneut laufen lassen: Es ist im Worktree nicht installiert. Ersatzweise prüft axe `heading-order` dieselbe Regel, die Lighthouse meldet. Ergebnis: ok.

## Offen
Keine.
