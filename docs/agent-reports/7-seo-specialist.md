# Phase 7 · seo-specialist

Branch: `worktree-agent-a713000eaa26f612b` (nicht gepusht). Basis: main inkl. content-writer (f8c7998), Tests mit den echten 6 Ratgebern und 9 Regionen.

## Umgesetzt
- **Meta** (`src/layouts/BaseLayout.astro`, neue optionale Props `ogBild`, `ogBildAlt`, `ogTyp`, `jsonld`): og:type/site_name/locale/title/description/url/image(+Größe, alt), twitter:card summary_large_image. Standardbild `/og/standard.png`. E2E prüft für jede gebaute Seite: Title ≤ 60, Description ≤ 155, genau eine H1, Canonical absolut und gleich Seitenpfad, OG = Title/URL.
- **JSON-LD** (`src/lib/seo/jsonld.ts` rein, `src/components/seo/JsonLd.astro`): ein `@graph` je Seite über `BaseLayout jsonld`, Breadcrumbs aus derselben Liste wie die sichtbaren Brotkrumen (`Breadcrumbs.astro` erzeugt beides). Typen: HomeAndConstructionBusiness (@id `/#organisation`, Logo `/og/logo.png`, areaServed nach Vertrag: Produktion nur `bestaetigt`, Staging alle) + WebSite (Start), Service je Leistung (provider-Referenz mit @id, keine Gewerke/Qualifikationen), FAQPage nur bei sichtbarer FAQ (Einträge mit Platzhalter entfallen), Article (Ratgeber; Autor aus `team`, Datum nur wenn gesetzt), WebPage (Region, bewusst kein Service/LocalBusiness je Ort), BreadcrumbList. Platzhalter-Felder fehlen (aktuell: address, telephone, email, legalName, contactPoint); `serialisiere()` bricht bei einem Platzhalter ab und maskiert `<`, `>`, `&`, U+2028/9. `erreichbarkeit` nur als `contactPoint.hoursAvailable` (sobald Telefon/E-Mail echt und Zeiten parsebar), nie als openingHours. Kein aggregateRating/review/hasCredential.
- **CSP**: `<script type="application/ld+json">` ist ein Datenblock, kein Hash nötig. E2E (`securitypolicyviolation`-Listener plus Konsole, Start, Leistungen, Region, Ratgeber): 0 Meldungen, 0 Fremd-Requests.
- **robots.txt / llms.txt** als Endpunkte (`src/pages/robots.txt.ts`, `llms.txt.ts`, Text in `src/lib/seo/robots.ts`). Produktion: `Allow: /`, `Disallow: /api/`, `Sitemap: <site>/sitemap-index.xml`. **Staging-Build: `Disallow: /`**, keine Sitemap-Zeile (Abweichung vom Auftrag, bewusst; Produktionsvariante per Unit-Test und Produktionsbuild geprüft). `/planer/ansehen/` und Hilfsseiten sind noindex, bewusst nicht in robots gesperrt (sonst sieht der Crawler das noindex nicht). llms.txt listet nur indexierbare Seiten. Keine KI-Crawler-Regeln (Entscheidung des Betreibers). Sitemap: bestehender noindex-Filter unverändert, E2E prüft Gleichheit mit dem noindex-Meta jeder Seite.
- **OG-Bilder** (`src/lib/seo/og.ts`, Endpunkt `src/pages/og/[...bild].png.ts`): `/og/standard.png`, `/og/logo.png` (512², JSON-LD), `/og/leistungen|ratgeber|region/<id>.png`, 1200x630, nur für erzeugte Seiten. Graphit, Negativ-Logo, Kicker Plex Mono, Titel Archivo ExtraBold als Pfade (fontkitten liest die lokalen woff2, sharp rastert; keine Systemschrift, kein Netz, keine Daten-URIs). Abhängigkeit `fontkitten` 1.0.3 (MIT) exakt gepinnt: war schon transitiv (Astro) im Lock, nur Eintrag in `package.json`; `licenses --check` ok, `THIRD-PARTY-LICENSES.md` unverändert. fontkitten kann Variablen-woff2 nicht instanziieren, daher statische Instanz `src/lib/seo/fonts/Archivo-ExtraBold-Latin.woff2` (fontTools instancer, OFL, README dort; wird nicht ausgeliefert).
- **Regionalseiten** (`src/pages/region/[ort].astro`, Regeln `src/lib/seo/seiten.ts`): Produktion nur `entwurf: false` + eigener Inhalt (Body und `besonderheiten` nicht leer/Platzhalter). **Zusatz:** veröffentlichte Region, deren Ort in `firma.yaml` nicht `bestaetigt` ist, bricht den Produktionsbuild ab (statt still zu fehlen oder areaServed zu widersprechen). Staging: Entwürfe mit Banner und noindex. Aktuell Produktion: 0 Regionalseiten, Staging: 9.
- **Ratgeber** (`src/pages/ratgeber/[...seite].astro`): Produktion nur bei Flag + `entwurf: false`; Staging alle mit Banner und noindex (auch veröffentlichte, solange Flag aus). Übersicht `/ratgeber/` nur, wenn mindestens ein Artikel erzeugt wird. Autorzeile sichtbar, wenn `autor` gesetzt (passt zu author im JSON-LD). Nicht in Hauptnavigation.
- **Querverweise** (`src/components/seo/Querverweise.astro`, Daten `src/lib/seo/daten.ts`): Leistung zu Ratgeber und Regionen, Ratgeber zu Leistungen, Start zu Regionen (Region zu Leistungen besteht über das LeistungsRaster). Nur erzeugte Seiten; E2E prüft jeden Querverweis gegen die gebauten Seiten.

## Geändert außerhalb meiner Ordner (Sonderfreigabe bzw. Folgeänderung)
`BaseLayout.astro` (Head), `Breadcrumbs.astro` (JSON-LD aus derselben Liste), `pages/index.astro`, `pages/leistungen/[slug].astro` (JSON-LD, Querverweise, ogBild), `tests/e2e/seiten.spec.ts` (alter Test erwartete 404 für `/ratgeber/` und `/region/schweinfurt/`, jetzt im Staging vorhanden; ersetzt durch 404-Test für unbekannte Pfade, die Inhalte prüft `seo.spec.ts`), `package.json`/`package-lock.json` (fontkitten).

## Geprüft (in einer Kopie außerhalb von `.claude/`, dort scheitert `astro sync` mit „Tsconfig not found astro/tsconfigs/strict“)
- `npm test`: 51 Dateien / 682 Tests + 7 Hook-Tests grün (neu: `tests/unit/seo-jsonld.test.ts`, `seo-seiten.test.ts`).
- `npm run check`: 0 Fehler, 0 Warnungen. `scan:wording` ok. `licenses -- --check` ok.
- `build:staging` ok; `npm run build` bricht weiter am Launch-Check ab (141 offene Punkte), nicht an SEO-Code. Direkter Produktionsbuild ohne Launch-Check: keine Region-/Ratgeberseiten, kein areaServed, echtes robots.txt, OG nur für Leistungen.
- `python3 -I .claude/skills/seo-schema/scripts/validate-schema.py dist/client`: 47 Dateien, 68 Blöcke, 0 kritisch, 0 Warnungen.
- E2E `seo.spec.ts` (+ `seiten.spec.ts`, `E2E_MAILPIT=emulator`, eigener `E2E_PORT`): chromium und mobile grün (zuletzt seo.spec 24/24). Inklusive axe auf Region/Ratgeber-Entwurf.
- OG-Karten im Bild angesehen (2 Zeilen, 3 Zeilen, Logo).

## Offen / Risiken
- Platzhalter in `firma.yaml` (Adresse, Telefon, E-Mail, Firmierung, Erreichbarkeit): LocalBusiness-JSON-LD ist bis dahin ohne address/telephone, Google wertet es erst mit Adresse als lokale Entität. Nach Befüllen prüfen, dass `telephone` E.164 ist und `erreichbarkeit.zeiten` parsebar (`8:00–17:00 Uhr`).
- Kein Link auf `/ratgeber/` aus Navigation/Footer (Vertrag); im Produktionsbetrieb nach Flag-Umstellung braucht die Übersicht einen internen Link (page-builder/design-system).
- Region-Breadcrumb ist „Start / Ort“, es gibt keine `/region/`-Übersichtsseite (Orte verlinkt von der Startseite). Bei vielen bestätigten Orten ggf. Übersicht planen.
- Breadcrumb-JSON-LD steht auch auf noindex-Entwurfsseiten (harmlos).
- Region-/Ratgeber-Meta-Titel stammen von content-writer; Länge wird vom Schema und E2E geprüft.
- Optional: Staging-Bildgrößen: PNG je 10 bis 30 KB, kein Performance-Thema.

## Stichpunkte für docs/SEO-START.md (docs-writer, Phase 9)
- Vor dem Launch: `firma.yaml` vollständig (Name, Adresse, Telefon +49…, E-Mail, Erreichbarkeit), danach `npm run build` und `/` auf `address`/`telephone` im JSON-LD prüfen. NAP überall identisch (Footer, Impressum, JSON-LD, Verzeichnisse).
- Orte in `firma.yaml` auf `bestaetigt: true` setzen, erst dann `regionen/<ort>.md` auf `entwurf: false` (sonst bricht der Produktionsbuild ab). Regionalseite nur mit eigenem, nachprüfbarem Inhalt, Platzhalter (Anfahrt, Erfahrungswerte, Referenzen) vorher füllen.
- Ratgeber: Flag `ratgeber_anzeigen` und je Artikel `entwurf: false`, `veroeffentlicht` setzen; internen Link auf `/ratgeber/` ergänzen. Artikel nach Fachprüfung (Quellen im Kommentar gegenprüfen).
- Google Search Console per DNS-TXT verifizieren (kein Tracking-Code), Sitemap `https://<domain>/sitemap-index.xml` einreichen; Bing Webmaster Tools analog. Seitenindexierung nach Launch beobachten.
- Google-Unternehmensprofil und Bing Places anlegen (Kategorie passend zur Hauptleistung, Dienstleistungsgebiet statt Besuchsadresse, falls keine Kunden empfangen werden), Apple Business, Gelbe Seiten, Das Örtliche, 11880, Verzeichnis der Handwerkskammer; `firma.social` füllen (`sameAs`).
- Bewertungen nur echt, nach jedem Projekt anfragen, ohne Vorauswahl (Gating verboten), Hinweis nach § 5b UWG neben angezeigten Bewertungen; `aggregateRating` bleibt aus.
- Staging-Builds sind per robots.txt gesperrt; im Produktions-Build ist robots offen (nur `/api/`). KI-Crawler (GPTBot, ClaudeBot, Google-Extended …): Entscheidung des Betreibers, aktuell keine Regeln.
- Rich-Results-Test (Google) und validator.schema.org nach dem Launch im Browser mit der Live-URL; FAQ-Rich-Results gibt es laut Skill-Stand nicht mehr, FAQPage dient nur der Maschinenlesbarkeit.
- OG-Bilder werden im Build erzeugt (`/og/…`); Logo/Titel ändern sich mit `src/assets/brand/` und den Seitentiteln. Vorschau in Messengern nach dem Launch einmal prüfen.

## Nachtrag: Fix B2 (404 ohne Canonical)
- `BaseLayout.astro`: neue Prop `ohneCanonical` unterdrückt `<link rel="canonical">` und `og:url`; `pages/404.astro` setzt sie (weiterhin `noindex`, nicht in der Sitemap).
- `tests/e2e/seo.spec.ts`: 404 hat weder Canonical noch og:url, ist noindex und fehlt in der Sitemap; alle anderen Seiten behalten Self-Canonical und og:url = Canonical.
- Geprüft: `npm test` 682 grün, `npm run check` 0 Fehler, `build:staging` ok, validate-schema 0 kritisch, seo.spec 24/24 (chromium + mobile).
