# Phase 7 · qa-verifier (Abnahme SEO-Grundlage ∥ Ratgeber-Entwürfe)

Stand: main `a01eaeb` (01.12.2026 21:44). Geprüft gegen den fertigen Staging-Build in der Kopie
`/tmp/claude-0/-home-user-raumstrom-website/8978dda9-6026-5837-9f0c-1a0ab79f58e0/scratchpad/dist-qa` (erzeugt 21:45, nach dem Commit), weil im Hauptcheckout die E2E-Suite lief (Auftrag: nicht bauen). Server wie `npm start` gegen die Kopie (`RAUMSTROM_DIST=…/dist-qa`, `PORT=4710`, Dummy-Secrets), danach beendet.
Grundlage: `docs/AGENTEN-REGELN.md`, `CLAUDE.md`, Briefing Abschnitt 10/12, `7-vertrag.md`, `7-seo-specialist.md`, `7-content-writer.md`, Skills `seo-schema` und `seo-technical`.

## Ausgeführte Befehle (wörtlich)
- `python3 -I .claude/skills/seo-schema/scripts/validate-schema.py <dist-qa>/client` → `47 file(s), 68 JSON-LD block(s), 0 critical, 0 warning(s)`, EXIT=0
- `npx vitest run` → `Test Files  51 passed (51)` / `Tests  682 passed (682)`; Hook-Test (`npm test`, zweiter Teil) → `# pass 7  # fail 0`
- `npx vitest run tests/unit/seo-seiten.test.ts tests/unit/seo-jsonld.test.ts` → `Test Files 2 passed (2)`, `Tests 26 passed (26)`
- `npm run scan:wording` → `Wording-Scan: keine verbotenen Begriffe gefunden.`
- Eigene Prüfskripte (Scratchpad `qa7/meta.py`, `qa7/ld.py`, `qa7-browser.mjs`): Meta/H1/Canonical über alle 47 HTML-Dateien, JSON-LD gegen sichtbaren Text, alle internen Links/Ressourcen, Playwright (Chromium) 1440 px und 390 px.
- Nicht ausgeführt: `npm ci`, Build (Auftrag), E2E-Specs (`seo.spec.ts`): Playwright leert beim Start das gemeinsame `test-results/` im Checkout und hätte die laufende Suite gestört. Ersatz: eigene Playwright-Prüfung gegen die Kopie (Punkt 5).

## Prüfpunkte

### 1. JSON-LD: bestanden
- Validator: 0 kritisch, 0 Warnungen (s. o.).
- Typen je Seite (alle 47 Dateien ausgewertet): Start `HomeAndConstructionBusiness` (@id `/#organisation`, Logo `/og/logo.png` 512², areaServed 9 Orte = Staging laut Vertrag) + `WebSite`; jede Leistung `Service` (provider per @id) + `FAQPage` + `BreadcrumbList`; Ratgeber `Article` (Autor Person aus `team`, publisher @id, Bild absolut, ohne datePublished, da `veroeffentlicht` leer; Unit-Test `seo-jsonld.test.ts:164`) + `BreadcrumbList`; Region `WebPage` (about City, kein Service/LocalBusiness je Ort) + `BreadcrumbList`; noindex-Hilfsseiten (danke/fehler, /planer/ansehen/, Styleguide, 404) ohne JSON-LD.
- Stichprobe Partner-Gewerk: `/leistungen/elektro-modernisierung/` (elektroinstallation + zaehlerschrank = partner) zeigt sichtbar „Ausführung durch unsere Meister-Partnerbetriebe" (Plural korrekt); JSON-LD nennt keine Gewerke/Qualifikationen, FAQ-Antworten nur „Meister-Partnerbetrieb". Eigen-Leistung `/leistungen/boden/` ohne eigenen Partnerhinweis (nur bei verlinkten anderen Leistungen), korrekt.
- Suche über alle Blöcke nach `aggregateRating`, `"review"`, `hasCredential`, Innung, Fachbetrieb, `[[`/PLATZHALTER, Sicherheitstechnik, Festpreis, Preisgarantie, „Meister" ohne „-Partnerbetrieb": 0 Treffer.
- FAQPage nur bei sichtbarer FAQ: alle Fragen und Antwortanfänge aller 11 FAQPage-Blöcke stehen im sichtbaren Text der Seite; FAQ-Einträge mit Platzhalter (`elektro-bohren`, `pruef-frist`) fehlen im JSON-LD (Teilmenge, gewollt).
- Breadcrumbs: auf allen Seiten mit BreadcrumbList stimmen Namen und hrefs exakt mit `<nav aria-label="Brotkrumen">` überein (0 Abweichungen).
- NAP: Name „RAUMSTROM" in JSON-LD, Footer, llms.txt gleich; address/telephone/email/legalName fehlen im JSON-LD, weil in `firma.yaml` Platzhalter (Vertrag: weglassen). Konsistent, aber lokal erst nach Befüllen wirksam (Bericht seo-specialist, offen).

### 2. Title/Description/Canonical/H1: bestanden
Alle 47 HTML-Dateien: Title ≤ 60 (max. 54), Description vorhanden und ≤ 155 (max. 153), keine doppelten Titles/Descriptions, genau ein H1, Canonical absolut und gleich dem Seitenpfad, og:image absolut. (Erster Lauf meldete auf `/` 73 Zeichen: Fehler meines Parsers, der SVG-`<title>` mitzählte; korrigiert, echter Title 50 Zeichen.)
Ausnahme ohne Gewicht: `404.html` hat Canonical `https://raumstrom.de/404/`, die URL liefert 404 (B2).

### 3. Sitemap, robots.txt, llms.txt, OG-Bilder: bestanden
- `sitemap-0.xml` enthält genau die 20 Seiten ohne robots-noindex; keine Ratgeber, Regionen, /planer/ansehen/, Styleguide, Rechtstext-Entwürfe, danke/fehler. `sitemap-index.xml` absolut.
- robots.txt (Staging): `Disallow: /`, ohne Sitemap-Zeile. Abweichung vom Vertrag („Sitemap-URL absolut") ist im Bericht begründet und für Staging richtig; Produktionsvariante `src/lib/seo/robots.ts:14` (`Allow: /`, `Disallow: /api/`, `Sitemap: <site>/sitemap-index.xml`) per Unit-Test `seo-seiten.test.ts:66` belegt. Im Produktionsbuild selbst nicht gesehen (nicht gebaut).
- llms.txt: nur indexierbare Seiten (11 Leistungen, Kontakt, Raumplaner), keine Platzhalter, keine Entwürfe; Wording sauber.
- OG: 1200×630 für Standard, 11 Leistungen, 6 Ratgeber, 9 Regionen, Logo 512². Angesehen: `og/standard.png`, `og/ratgeber/renovierungsreihenfolge-wohnungskauf.png` (3 Zeilen), `og/region/grafenrheinfeld.png`, `og/logo.png`: Graphit, Negativ-Logo, Kicker Strom-Grün in Mono auf dunklem Grund, Kabel mit Punkt, Domain. Logo auf hellem Grund mit Kabelgrün. Markendesign eingehalten.

### 4. Regionen/Ratgeber im Staging: bestanden
- Alle 9 Regionen und 6 Ratgeber + `/ratgeber/` erzeugt, jeweils `robots=noindex` und Entwurfsbanner (Browser: Banner sichtbar, Screenshots).
- Interne Links: 1796 interne `href`/`src` in allen HTML-Dateien geprüft, 0 ohne Ziel im dist. Querverweise vorhanden: Leistung → Ratgeber (elektro-modernisierung → 2 Artikel) und 9 Regionen; Ratgeber → „Passende Leistungen"; Region → Leistungsraster; Start → „Orte im Einzugsgebiet".
- Swap-Test (Schweinfurt, Bad Kissingen, Werneck): Kernaussagen sind ortsgebunden (Schweinfurt: Luftangriffe 1943–45, Conn Barracks/Ledward, Stadtwerke als Netzbetreiber; Bad Kissingen: UNESCO „Great Spa Towns" seit 24.07.2021, Kern-/Pufferzone; Werneck: Schloss von Balthasar Neumann 1733–1745). Tausch des Ortsnamens ergibt keinen stimmigen Text: bestanden. Einschränkung B3.
- Ratgeber mit Quellen: alle 6 zeigen eine sichtbare Quellenliste (3 bis 5 Links, Anzahl = `quellen[]`) und haben den Quellen-Kommentar im Markdown.
- Produktionslogik belegt per Code und Unit-Test: `src/lib/seo/seiten.ts:31-44` (Region nur `entwurf:false` + eigener Inhalt, unbestätigter Ort bricht ab; Ratgeber nur Flag + kein Entwurf), genutzt in `src/lib/seo/daten.ts:20,33` mit `STAGING` aus `src/components/sections/seiten.ts:6`; `ratgeber/[...seite].astro:21` liefert ohne Artikel keine Pfade (auch kein `/ratgeber/`). Tests `seo-seiten.test.ts:22-61` grün. Ein Produktionsbuild wurde von mir nicht ausgeführt.

### 5. Fremd-Requests, CSP, Wording: bestanden
Playwright gegen den Server auf Port 4710, Start, `/leistungen/elektro-modernisierung/`, `/ratgeber/hinter-der-wand-altbau/`, `/ratgeber/`, `/region/schweinfurt/`, `/region/bad-kissingen/`, je 1440 und 390 px, ganz durchgescrollt: 0 Fremd-Requests, 0 `securitypolicyviolation`, 0 Konsolenfehler/-warnungen, 0 Antworten ≥ 400, kein horizontales Scrollen. Response-Header (curl, Region): CSP ohne `'unsafe-inline'`, HSTS, XFO DENY, nosniff, Referrer-, Permissions-, COOP/CORP vorhanden. Wording-Scan ohne Funde; Stichprobe im dist (Ratgeber, Regionen, Start, llms.txt): nur „meisterpflichtig" (erlaubt) und „am besten" (Ratgeber Reihenfolge, Z. 22, keine Werbeaussage).

### 6. Screenshots: bestanden
`docs/agent-reports/screenshots/7/`: `start-`, `leistung-`, `ratgeber-`, `ratgeberIndex-`, `region-`, `region2-` je `desktop`/`mobil`. Angesehen: Ratgeber und Region (Desktop und Mobil), Start (Desktop). Banner oben, Brotkrumen, eine H1, Autorzeile, Quellen, Querverweise, CTA. Keine Überlappungen oder abgeschnittenen Texte erkennbar. Sichtbare `[[PLATZHALTER …]]` in Ratgeber-/Regionentexten (Entwürfe, gewollt).

## Befunde
| Nr. | Schwere | Befund | Datei:Zeile | Zuständig |
|---|---|---|---|---|
| B1 | niedrig (Launch) | Sichtbare Platzhalter in FAQ-Antworten auf veröffentlichten Leistungsseiten (Produktion und Staging). JSON-LD lässt sie korrekt weg. Bekannt, Launch-Check zählt sie. | `src/content/faq/elektro-bohren.yaml:2`, `src/content/faq/pruef-frist.yaml:2` | content-writer |
| B2 | niedrig | 404-Seite setzt Canonical auf `/404/`, das selbst 404 liefert. Vorschlag: bei 404 bzw. noindex kein Canonical ausgeben. Vorbestehend seit `a266fdb`, Head liegt diese Phase bei seo-specialist. | `src/layouts/BaseLayout.astro:34`, `:51` | seo-specialist |
| B3 | Hinweis | Swap-Test bestanden, der renovierungsbezogene Teil von Werneck, Gochsheim und Bad Kissingen besteht aber überwiegend aus Platzhaltern bzw. Allgemeinplätzen; vor `entwurf:false` Betreiberinhalt nötig (Doorway-Risiko). | `src/content/regionen/werneck.md:14`, `:17`; `gochsheim.md:17`; `bad-kissingen.md:14`, `:17` | content-writer (Betreiber) |
| B4 | Hinweis | Ratgeber Vinyl/Laminat/Parkett stützt sich nur auf Händler- und Presseseiten (E-E-A-T). Vor Veröffentlichung Hersteller-/Verbandsquellen ergänzen. | `src/content/ratgeber/vinyl-laminat-parkett.md:10`, `:12`, `:14` | content-writer |

Keine Befunde der Schwere hoch/mittel. Vermutung, nicht belegt: Produktions-robots.txt und Produktions-Seitenmenge stimmen im echten Build (nur Unit-Test und Code gesehen).

## Ergebnis
Phase 7 abnahmefähig: Prüfpunkte 1 bis 6 bestanden, 2 niedrige Befunde, 2 Hinweise. Nicht geprüft: Build/`npm ci`, E2E `seo.spec.ts` (laufende Suite im Checkout), Produktionsbuild, Lighthouse/axe (a11y-perf-tester).

## Nachprüfung (Fix B2, Commit `58691d9` „Phase 7 Fix B2", 2026-12-01)

Grundlage: vorhandener `build:staging` in `dist/` (nicht neu gebaut), Diff `git show HEAD`.

- **404 ohne Canonical/og:url, mit noindex: bestanden.** `dist/client/404.html` enthält kein `rel="canonical"` und kein `og:url`, aber `<meta name="robots" content="noindex">`. Umsetzung über neues Prop `ohneCanonical` (`src/layouts/BaseLayout.astro:21`, `:53`, `:60`), gesetzt nur in `src/pages/404.astro:12`.
- **404 nicht in der Sitemap: bestanden.** `dist/client/sitemap-0.xml`: 20 `<loc>`, keiner enthält `404`.
- **Übrige Seiten: bestanden.** Skript über alle 47 HTML-Dateien in `dist/client`: 46 Nicht-404-Seiten mit genau einem absoluten `https://`-Self-Canonical (Pfad = Dateipfad) und `og:url` = Canonical, 0 Abweichungen.
- **Schema: bestanden.** `python3 -I .claude/skills/seo-schema/scripts/validate-schema.py dist/client` → `47 file(s), 68 JSON-LD block(s), 0 critical, 0 warning(s)`, EXIT=0.
- **`tests/e2e/seo.spec.ts`: sinnvoll** (gelesen, nicht ausgeführt). Zeilen 44–54: für `/404` Canonical, `og:url` undefiniert und noindex erwartet; sonst Canonical-Pfad = Seitenpfad, absolut, `og:url` = Canonical (vorher galt die Pfadprüfung für 404 nicht, war aber Canonical Pflicht). Zeilen 170–173: 404 ausdrücklich nicht in der Sitemap. Hilfen `meta` (`:24`) und `istNoindex` (`:28`) vorhanden. Kein Regressionsverlust für andere Seiten.
- **B2: behoben.**

**B1 (Platzhalter in FAQ), Einstufung „akzeptiert, Launch-Check blockiert":** vertretbar. Die Platzhalter stehen in `PLATZHALTER.md:95–99`, `npm run build` bricht bei offenem `check:launch` ab; JSON-LD lässt sie weg. Ergänzung: Betroffen sind nicht nur die zwei genannten FAQ, sondern fünf (`einzugsgebiet`, `elektro-bohren`, `komplett-angebot`, `pruef-frist`, `wallbox-foerderung`) und auf 9 Leistungsseiten weitere Platzhalter aus Leistungstexten (13 sichtbar im Staging). Für Staging unkritisch; vor Launch content-writer/legal-compliance (`komplett-angebot`, AGB-Bezug).
