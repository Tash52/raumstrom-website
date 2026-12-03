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

## Nachtrag 10b: finaler Formular-Hinweis
- `src/components/forms/weitergabe-hinweis.ts` (reines TS, ohne Astro): Endtext von legal-compliance. Exporte: `WEITERGABE_HINWEIS` + `WEITERGABE_LINKTEXT` (Kontakt), `WEITERGABE_HINWEIS_PLANER` + `WEITERGABE_HINWEIS_PLANER_LINKTEXT` (Raumplaner, Link in neuem Tab), `WEITERGABE_LINK` (`/datenschutz/#weitergabe-an-meister-partnerbetriebe`). Der Satz endet jeweils vor dem Link („Mehr dazu in der"), der Link folgt im Markup.
- `KontaktFormular.astro`: Link auf den Anker, Label des Häkchens nur noch „Ich habe die Datenschutzerklärung zur Kenntnis genommen." (Pflichtfeld-Zusatz bleibt), `aria-describedby="kontakt-weitergabe"` am Häkchen (kontakt-formular.ts ergänzt Fehler-IDs per Merge).
- Geprüft: scan:wording, check, npm test (775), build:staging, /kontakt/ im Build gelesen, E2E kontakt-api (16 grün, Scratchpad `e2e-page-builder-10b`, eigene Ports). Nicht committet.

## Nachbesserung nach Abnahme (P10-Q-06)

- `hyphens: manual` ergänzt an `.weitergabe` (`KontaktFormular.astro`), `.anfrage-weitergabe` (`src/islands/planner/absenden/absenden.css`, vom Orchestrator für diese eine Eigenschaft freigegeben), außerdem `.gewerk-art` (`GewerkeListe.astro`) und `.ablauf-text` (`AblaufListe.astro`), beide enthalten den Pflichtbegriff.
- Geprüft auf Pixel 7 (Playwright, Build `build:staging`, `npm start`): Hinweis in /kontakt/ und im Planer-Versanddialog hat `hyphens: manual`, Screenshots in `docs/agent-reports/screenshots/10-page-builder/`. `npm run check` 0 Fehler, `kontakt-api.spec.ts` mit `E2E_MAILPIT=emulator` 20/20 grün.
- Footer, `GewerkeHinweis`, `t-lead`, Karten-Texte waren bereits `manual`.
- Offen (nicht mein Bereich): Fließtext aus dem Markdown-Body der Leistungen (und Ratgeber, Regionen, Rechtstexte) erbt `hyphens: auto` aus `src/styles/base.css` (`p, li, dd`); dort kann „Meister-Partnerbetriebe“ weiterhin getrennt werden. Lösung durch design-system (z. B. `hyphens: manual` für `.prose`) oder content-writer (Wortverbinder im Text).
