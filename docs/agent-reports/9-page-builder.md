# Phase 9 · page-builder (Kleinauftrag)

1. Footer-Link `/ratgeber/`: `ratgeberLink(artikel, flag, staging)` in `src/components/layout/navigation.ts` nutzt `ratgeberErzeugt` aus `src/lib/seo/seiten.ts` (keine Duplikation). Der Link erscheint nur, wenn mindestens ein Artikel die Seite im Build erzeugt (Produktion: Flag an und kein Entwurf; Staging: jeder Artikel). `Footer.astro` liest dafür Collection, `features.ratgeber_anzeigen` und `STAGING`. Header unverändert (sechs Einträge, Ratgeber ist Zusatzinhalt). `nurVorhandene` reicht hier nicht, da die Route aus `[...seite].astro` stammt.
2. `WandSchnitt.astro`: grep über src, tests und docs ergab keine Verwendung (nur Erwähnungen in Berichten/Übergabe). Entfernt.
3. Test: `tests/unit/footer-ratgeber-link.test.ts` (4 Fälle, Produktion/Staging).
4. Prüfung: build:staging ok (Footer der Startseite enthält den Link im Staging); E2E seiten/seo/design-system (E2E_PORT 4640, Emulator) 153 passed, 3 skipped; npm test und vitest 731 passed; npm run check 0 Fehler. Prod-Build nicht ausführbar (check:launch offen), Bedingung durch Unit-Test abgedeckt.
