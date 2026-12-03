# Phase 10 · page-builder

## Geändert
- Team: `/ueber-uns/` zeigt Team-Karten nur bei `features.team_anzeigen`; bei false keine Karten, Illustrationen oder leere Überschrift (Abschnitt `antwort` bleibt mit Text). Sonst zeigt nur `src/lib/seo/daten.ts` (`autorName`) Team-Einträge, und das nur für Ratgeber-Autoren (leer, daher keine Person im JSON-LD).
- Referenzen: `src/pages/referenzen/index.astro` wurde zu `[...seite].astro` mit `getStaticPaths`. Produktion: Seite nur bei `referenzen_anzeigen: true`, sonst nicht erzeugt. Staging: immer, mit noindex und Banner. Navigation: `hauptnavigation(flag, staging)` in `navigation.ts` (Header und Footer); der Referenzen-Link entfällt, wo die Seite fehlt. Der Platzhalter im Leerzustand war schon durch content-writer entfernt.
- Ratgeber ohne Autor: Zeile „Von Redaktion RAUMSTROM“ (Name aus `firma.name`), im Build geprüft.
- Kontaktformular: eigener sichtbarer Absatz `#kontakt-weitergabe` vor dem Häkchen, mit Link `/datenschutz/`. Text zentral in `src/components/forms/weitergabe-hinweis.ts` (`WEITERGABE_HINWEIS`, vorläufig; für das Planer-Formular wiederverwendbar). Im Häkchen-Label entfiel „nur“ („…zur Bearbeitung dieser Anfrage“), weil es der Weitergabe widersprach. legal-compliance bitte gegenlesen.

## Geprüft
`scan:wording` sauber, `npm run check` 0 Fehler, Vitest 749/749, Hook-Test 7/7, `build:staging` grün. Build gelesen: /ueber-uns/ (kein Team, 1 H1), /kontakt/ (Hinweis), /referenzen/ (noindex), Ratgeber. E2E in `scratchpad/e2e-page-builder-10` (eigene Ports): `seiten.spec` 98/98, `seo.spec` 24/24.

## Offen
- Produktions-Build nicht ausgeführt (`check:launch` offen); Wegfall von /referenzen/ dort nur durch Code belegt.
- Endtext des Hinweises von legal-compliance; Planer-Formular (planner-export) soll `WEITERGABE_HINWEIS` nutzen.
