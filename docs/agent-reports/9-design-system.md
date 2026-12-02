# Phase 9 · design-system · Kleinfix Reduced Motion (Footer-Kontrast)

Bezug: `docs/agent-reports/9-a11y-perf.md`, Befund zu Reduced Motion (`color-contrast` für „© 2026 RAUMSTROM", #000 auf #15191e direkt nach dem Laden).

## Ursache
`src/styles/base.css` setzte unter `prefers-reduced-motion: reduce` für alle Elemente `transition-duration: 0.01ms`. Da `transition-property` als Anfangswert `all` hat, lief damit auf jedem Element eine (sehr kurze) Transition aller Eigenschaften. Rendert der Footer (`content-visibility: auto`) seinen ersten Frame, startete die Farbe vom Anfangswert Schwarz aus. axe sah diesen Zwischenstand.

## Änderung
- `src/styles/base.css`: Reduced-Motion-Regel setzt jetzt `transition-duration: 0s !important; transition-delay: 0s !important`. Bei einer Gesamtdauer von 0 s startet laut Spezifikation gar keine Transition, die Endfarbe steht ab dem ersten Frame. Animationen bleiben unverändert bei 0.01ms (`animationend` feuert weiter), `scroll-behavior: auto` bleibt. Bewegungs-Tokens (`--motion: 0`, `--dur-*`) unverändert. Kein JS hängt an `transitionend` (geprüft per grep).
- `tests/e2e/design-system.spec.ts`: neuer Test je Seite `/`, `/leistungen/`, `/impressum/` mit emulierter Reduced Motion: berechnete `transition-duration` des Footers ist 0 s, axe (WCAG 2.2 AA) direkt nach `networkidle` meldet 0 Verstöße.

## Geprüft
- Gegenprobe mit dem alten Stand (`0.01ms`): neuer Test schlägt fehl (Dauerprüfung auf allen 6 Läufen; axe allein meldet `color-contrast: .mono` auf `/leistungen/` und `/impressum/`, auf `/` zeitabhängig). Die Dauerprüfung macht den Test deterministisch.
- Mit Fix: `npm run build:staging` ok; `design-system.spec.ts` + `motion-3d.spec.ts` mit `--repeat-each=3`: 177 bestanden, 15 übersprungen (mobil/desktop-spezifisch), 0 Fehler; `seiten.spec.ts` zusätzlich grün (E2E_PORT 4620, E2E_MAILPIT=emulator, 1145/8145).
- `npm test`: 727 Unit-Tests + 7 Hook-Tests grün. `npm run check`: 0 Fehler.

## Offen / Risiken
- Keine. Hover-/Fokus-Farbwechsel sind unter Reduced Motion jetzt sofort statt nach 0.01ms, also praktisch identisch.
