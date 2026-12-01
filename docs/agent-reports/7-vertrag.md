# Phase 7: Vorab-Vertrag (Orchestrator, 01.12.2026)

Gilt für `seo-specialist` und `content-writer`, die parallel in eigenen Worktrees arbeiten. Wer eine Datei des anderen braucht, meldet das als „offen".

## Zuständigkeiten (Dateien)
- **content-writer:** nur `src/content/` (ohne `settings/`, ohne `legal/`): `ratgeber/*.md` (neu), `regionen/*.md`, `pages/*.md` (Start, Raumplaner), `faq/*.yaml`, ggf. Ergänzungen in `leistungen/*.md` (Texte, keine neuen Felder). Danach `npm run platzhalter`.
- **seo-specialist:** `src/lib/seo/`, `src/components/seo/`, `src/pages/robots.txt.ts`, `src/pages/llms.txt.ts`, OG-Bild-Erzeugung, Sitemap-Konfiguration in `astro.config.mjs`. In dieser Phase zusätzlich freigegeben (sonst page-builder/design-system): der `<head>` von `src/layouts/BaseLayout.astro` (OG-/Twitter-Meta, JSON-LD-Slot, neue optionale Props), `src/pages/region/[ort].astro`, `src/pages/ratgeber/[...seite].astro` und das Einhängen von JSON-LD bzw. Querverweis-Komponenten in bestehende Seiten unter `src/pages/`. Keine Text-Inhalte in `src/content/` schreiben.
- Neue Schema-Felder sind nicht vorgesehen. Falls doch nötig: als „offen" melden (architect).

## Regionalseiten
- Alle 9 Orte aus `firma.einzugsgebiet.orte` haben eine Datei `regionen/<slug>.md` (gleicher Slug). Sie bleiben in Phase 7 **`entwurf: true`**, weil kein Ort vom Betreiber bestätigt ist (`bestaetigt: false`).
- content-writer überarbeitet die 9 Texte: je Ort eigener, nachprüfbarer Inhalt (Bausubstanz, Ortsbild, typische Baujahre, ggf. Netzbetreiber für Wallbox-Anmeldung), Quellen als HTML-Kommentar. **Swap-Test:** Ortsname tauschen darf keinen stimmigen Text ergeben. Was nur der Betreiber wissen kann (Anfahrt, Erfahrungswerte, Referenzen), bleibt `[[PLATZHALTER: …]]`. Kein Ort ohne eigenen Inhalt wird „aufgefüllt".
- **Produktion:** Seite `/region/<slug>/` nur bei `entwurf: false` UND eigenem Inhalt (Body nicht leer, `besonderheiten` kein Platzhalter). **Staging** (`STAGING` aus `seiten.ts`): Entwürfe mit `Entwurfsbanner` und `noindex` erzeugen, damit die Abnahme sie sehen kann (wie Rechtstexte). Umsetzung seo-specialist.
- Verlinkung: Eine Regionalseite wird nur verlinkt, wenn sie erzeugt wird. Übersicht der Orte (z. B. Abschnitt Einzugsgebiet auf Start oder `/region/`) nach Wahl des seo-specialist; im Staging dürfen Entwürfe verlinkt sein.

## Ratgeber
- Feste IDs (Dateinamen), damit beide parallel verlinken können:
  1. `hinter-der-wand-altbau` („Was hinter der Wand im Altbau steckt"), leistungen: elektro-modernisierung, trockenbau, komplettrenovierung
  2. `installationszonen-din-18015-3`, leistungen: elektro-modernisierung, wohnung-bezugsfertig
  3. `renovierungsreihenfolge-wohnungskauf`, leistungen: komplettrenovierung, wohnung-bezugsfertig, renovierung-mieterwechsel
  4. `wallbox-anmelden-netzbetreiber`, leistungen: wallbox, ladepunkte-unternehmen
  5. `dguv-v3-ladepunkte-pruefen`, leistungen: pruefservice-ladesaeulen, ladepunkte-unternehmen
  6. `vinyl-laminat-parkett`, leistungen: boden
- Alle `entwurf: true`, `autor` aus `team/` (oder leer), `veroeffentlicht` leer, `quellen[]` mit https-URLs plus Quellen-Kommentar im Markdown. Präzise Antwort am Abschnittsanfang (GEO). Fakten recherchiert, Wording-Regeln beachten, Parkett ist kein eigenes Gewerk (offene Betreiberfrage).
- `features.ratgeber_anzeigen` bleibt `false`. **Staging** erzeugt die Ratgeber-Entwürfe trotzdem (Banner, `noindex`, nicht in der Hauptnavigation), Produktion nur bei Flag `true` und `entwurf: false`. Umsetzung seo-specialist in `src/pages/ratgeber/[...seite].astro`.

## Querverweise (seo-specialist)
- Leistung → passende Ratgeber (über `ratgeber.leistungen[]`) und Regionen; Ratgeber → Leistungen; Region → Leistungen. Nur auf tatsächlich erzeugte Seiten verlinken (kein 404).

## JSON-LD und Meta (seo-specialist)
- Daten nur über `getFirma()`, `getGewerke()`, Collections. Felder mit Platzhalter (`isPlaceholder`) **weglassen**, nie ausgeben. Kein `aggregateRating`/`review`.
- `areaServed`: Orte mit `bestaetigt: true`; im Staging alle Orte (damit prüfbar). Keine Qualifikations-Behauptungen (kein `hasCredential`, keine Innung/Meister).
- `FAQPage` nur dort, wo die FAQ sichtbar auf der Seite steht.
- OG-Bilder: im Build selbst erzeugt (Markenfarben, lokale Schriften), als Datei unter `/og/…` (keine Daten-URIs, keine Fremd-Hosts). Neue Abhängigkeiten nur MIT/Apache/BSD/ISC, exakt gepinnt, sonst offen melden.
- `robots.txt` und `llms.txt` aus `firma.domain` bzw. `site`, Sitemap-URL absolut.

## Planer-/Starttexte (content-writer)
- `pages/raumplaner.md` und `pages/start.md` an den heutigen Stand anpassen (Gestaltung, Elektro, Versand an RAUMSTROM sind fertig). CTA „Raumplaner öffnen" (`src/pages/index.astro`, `CtaBand.astro`) gegenlesen; Änderungen am Markup als „offen" melden, nicht selbst ändern.
