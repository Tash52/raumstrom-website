# Phase 9 · Messung Barrierefreiheit und Leistung (a11y-perf-tester)

Stand: main @ c6d46df, Staging-Build (Kopie), `node server/server.mjs` auf Port 4700 mit Test-Secrets. Nichts im Repo gebaut oder geändert.
Werkzeuge: Lighthouse 13.6.0 (Mobile-Standardprofil, simuliertes Throttling, Chromium 1243 headless, `--no-sandbox`), `@axe-core/playwright` 4.14.0 (Tags wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa; je 390 px und 1280 px Breite), Playwright 1.63.0. Hilfsskripte im Scratchpad (`lh/run.mjs`, `ax/axe.mjs`, `ax/nogl.mjs`, `ax/cc*.mjs`).
Messgrenzen: Container ohne GPU (WebGL-Leistung nicht messbar), Lighthouse-Werte auf einer geteilten CPU, Einzelläufe (Streuung bei Total Blocking Time sichtbar, siehe Startseite).

## Gesamtergebnis

- Lighthouse: alle 45 gemessenen Seiten erfüllen die Schwellen (Inhaltsseiten Perf ≥ 90 / A11y 100 / BP 100; Raumplaner Perf 98 / A11y 99). Ein Erstlauf der Startseite lag bei Perf 83 (siehe Befund 1).
- SEO 66 bzw. 69 auf jeder Seite stammt allein aus `is-crawlable` (Staging: `robots.txt` mit `Disallow: /`). Alle anderen SEO-Audits bestanden. Produktion: siehe Abschnitt SEO.
- axe-core (WCAG 2.2 AA): 0 Verstöße auf allen 45 Seiten (Standardlauf).
- Fremd-Requests: 0 auf allen Seiten und in den No-WebGL/Reduced-Motion-Läufen.
- JS: Inhaltsseiten höchstens 46,7 kB (Brotli, gemessen über `content-length` aller Skript-Antworten bis networkidle), also deutlich unter 150 kB gz. Raumplaner Erstladung 145,9 kB (br), Viewer 260,2 kB (br, beide ausgenommen, 3D-Seiten).
- Ohne WebGL und mit Reduced Motion bedienbar (Startseite, Raumplaner, Viewer), Tastatur-Stichprobe bestanden. Zwei Befunde (kleine Mängel), kein Blocker.

## Tabelle je Seite

Perf/A11y/BP/SEO = Lighthouse Mobile. LCP / TBT aus Lighthouse. axe = Verstöße, Fremd = Fremd-Requests, JS in kB (br).

| Seite | Perf | A11y | BP | SEO | LCP / TBT | axe | Fremd | JS kB | Ergebnis |
|---|---|---|---|---|---|---|---|---|---|
| / | 99 (Erstlauf 83, 2 Wiederholungen 99) | 100 | 100 | 69 (ohne is-crawlable 100) | 2.0 s / 640 ms | 0 | 0 | 46.7 | bestanden |
| /agb/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 0 ms | 0 | 0 | 5.8 | bestanden |
| /barrierefreiheit/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 0 ms | 0 | 0 | 5.8 | bestanden |
| /cookie-einstellungen/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 0 ms | 0 | 0 | 5.8 | bestanden |
| /datenschutz/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 0 ms | 0 | 0 | 5.8 | bestanden |
| /fuer-unternehmen/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 0 ms | 0 | 0 | 45.1 | bestanden |
| /fuer-zuhause/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 0 ms | 0 | 0 | 45.1 | bestanden |
| /impressum/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 0 ms | 0 | 0 | 5.8 | bestanden |
| /kontakt/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 0 ms | 0 | 0 | 9.5 | bestanden |
| /kontakt/danke/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 20 ms | 0 | 0 | 5.8 | bestanden |
| /kontakt/fehler/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 0 ms | 0 | 0 | 5.8 | bestanden |
| /leistungen/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 0 ms | 0 | 0 | 45.1 | bestanden |
| /leistungen/bad-fliesen/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 0 ms | 0 | 0 | 5.8 | bestanden |
| /leistungen/boden/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 0 ms | 0 | 0 | 45.1 | bestanden |
| /leistungen/elektro-modernisierung/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 0 ms | 0 | 0 | 45.1 | bestanden |
| /leistungen/komplettrenovierung/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 0 ms | 0 | 0 | 5.8 | bestanden |
| /leistungen/ladepunkte-unternehmen/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 0 ms | 0 | 0 | 5.8 | bestanden |
| /leistungen/pruefservice-ladesaeulen/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 0 ms | 0 | 0 | 45.1 | bestanden |
| /leistungen/renovierung-mieterwechsel/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 0 ms | 0 | 0 | 5.8 | bestanden |
| /leistungen/trockenbau/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 20 ms | 0 | 0 | 45.1 | bestanden |
| /leistungen/waende-decken/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 0 ms | 0 | 0 | 45.1 | bestanden |
| /leistungen/wallbox/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 0 ms | 0 | 0 | 5.8 | bestanden |
| /leistungen/wohnung-bezugsfertig/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 0 ms | 0 | 0 | 5.8 | bestanden |
| /partner/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 20 ms | 0 | 0 | 45.1 | bestanden |
| /planer/ansehen/ | 95 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 250 ms | 0 | 0 | 260.2 | bestanden |
| /ratgeber/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 0 ms | 0 | 0 | 45.1 | bestanden |
| /ratgeber/dguv-v3-ladepunkte-pruefen/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 0 ms | 0 | 0 | 5.8 | bestanden |
| /ratgeber/hinter-der-wand-altbau/ | 98 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 180 ms | 0 | 0 | 5.8 | bestanden |
| /ratgeber/installationszonen-din-18015-3/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 60 ms | 0 | 0 | 5.8 | bestanden |
| /ratgeber/renovierungsreihenfolge-wohnungskauf/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 0 ms | 0 | 0 | 5.8 | bestanden |
| /ratgeber/vinyl-laminat-parkett/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 0 ms | 0 | 0 | 5.8 | bestanden |
| /ratgeber/wallbox-anmelden-netzbetreiber/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 0 ms | 0 | 0 | 5.8 | bestanden |
| /raumplaner/ | 98 | 99 | 100 | 66 (ohne is-crawlable 100) | 1.1 s / 160 ms | 0 | 0 | 145.9 | bestanden |
| /referenzen/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 80 ms | 0 | 0 | 45.1 | bestanden |
| /region/bad-kissingen/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 10 ms | 0 | 0 | 45.1 | bestanden |
| /region/bergrheinfeld/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 10 ms | 0 | 0 | 45.1 | bestanden |
| /region/gerolzhofen/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 1.7 s / 10 ms | 0 | 0 | 45.1 | bestanden |
| /region/gochsheim/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 10 ms | 0 | 0 | 45.1 | bestanden |
| /region/grafenrheinfeld/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 10 ms | 0 | 0 | 45.1 | bestanden |
| /region/hassfurt/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 0 ms | 0 | 0 | 45.1 | bestanden |
| /region/niederwerrn/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 0 ms | 0 | 0 | 45.1 | bestanden |
| /region/schweinfurt/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 0 ms | 0 | 0 | 45.1 | bestanden |
| /region/werneck/ | 98 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 160 ms | 0 | 0 | 45.1 | bestanden |
| /ueber-uns/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 80 ms | 0 | 0 | 45.1 | bestanden |
| /widerruf/ | 100 | 100 | 100 | 66 (ohne is-crawlable 100) | 0.8 s / 0 ms | 0 | 0 | 5.8 | bestanden |
Nicht gemessen: `/styleguide/` (nur Staging, wird im Produktions-Build entfernt), `/404.html`.
Die Seiten `/leistungen/*`, `/ratgeber/*` und `/region/*` sind im Staging-Build als Entwürfe sichtbar (noindex je Eintrag), in Produktion nur freigegebene.

## SEO-Abzug nur durch Staging (getrennt ausgewiesen)

- Einziger fehlgeschlagener SEO-Audit auf allen Seiten: `is-crawlable`. Ursache: `src/lib/seo/robots.ts:13` liefert im Staging `Disallow: /`. Die Startseite zeigt 69 statt 66 (Ursache der Differenz nicht untersucht, in der Fehlerliste steht nur `is-crawlable`).
- Produktion (belegt per Code): `src/lib/seo/robots.ts:14` liefert `Allow: /`, `Disallow: /api/` und Sitemap. `BaseLayout.astro:54` setzt `noindex` nur bei der Prop `noindex` (nur `src/pages/404.astro:12` und Hilfsseiten). Daher erwartet: SEO 100. Vermutung, nicht gemessen: ein Lauf gegen den Produktions-Build ist ohne abgeschlossenen `check:launch` nicht möglich.
- Hinweis: `/kontakt/danke/`, `/kontakt/fehler/`, `/planer/ansehen/` sind laut Konzept noindex und würden in Produktion `is-crawlable` verfehlen (SEO 66). Sie zählen nicht zu den Inhaltsseiten für SEO 100. Ob das gewollt ist, ist belegt durch `tests/e2e/seo.spec.ts:176-179` (Viewer noindex), Danke/Fehler nicht geprüft.

## Ohne WebGL, Reduced Motion, Tastatur

Playwright mit `reducedMotion: reduce`, `getContext('webgl*')` liefert null.
- Startseite (`/?3d=erzwingen`): `data-hero-zustand=poster`, Grund `reduzierte-bewegung`, 0 Canvas, H1 und 3 Journey-Panels vorhanden, keine laufenden Endlos-Animationen, 0 Skriptfehler. bestanden.
- Raumplaner: Startbildschirm erscheint, Start ohne Grundriss per Tastatur (Fokus + Enter), 2D-Editor bedienbar (23 Zeichenelemente), Tab 3D zeigt Meldung „Die 3D-Ansicht ist in diesem Browser nicht verfügbar … Den 2D-Plan können Sie trotzdem zeichnen.", Rückwechsel auf 2D funktioniert. 0 Skriptfehler, 0 Fremd-Requests. bestanden.
- Viewer `/planer/ansehen/`: Seite lädt, Dateiauswahl vorhanden, klare Meldung „Dieser Browser unterstützt kein WebGL. Die 3D-Ansicht ist nicht verfügbar." (kein Absturz). bestanden.
- Tastatur Startseite: erster Tab-Stopp ist „Zum Inhalt springen" (`src/components/layout/SkipLink.astro:4`), Enter setzt `#inhalt` und verschiebt den Fokus. 14 Tab-Stopps in Folge sichtbar, mit sichtbarem Fokusring (`:focus-visible`), Reihenfolge logisch (Logo, Navigation, Anfrage, Hero-CTA, Formularfeld, Inhalt). bestanden.

## Befunde

1. Startseite, Perf-Streuung (Vermutung, nicht dauerhaft). Erstlauf Perf 83 (TBT 640 ms), zwei Wiederholungen 99 (TBT 10 und 30 ms), im Serienlauf der übrigen Seiten stabil. Bootup-Zeit im Detaillauf: `scroll.C_V-jUN0.js` (GSAP/ScrollTrigger-Bündel, 41,6 kB) 330 ms Gesamtzeit, davon 165 ms Skriptlaufzeit. Der Erstlauf lief mit kalter Cache-Situation des Servers (Brotli-Antworten) und geteilter CPU. Zuständigkeit motion-3d, nur beobachten; bei erneutem Erstlauf-Wert < 90 auf echtem Gerät das Scroll-Bündel nach dem Laden (idle) starten.
2. Raumplaner Accessibility 99 (Lighthouse `heading-order`, nur Best-Practice-Hinweis, axe-Tags AA melden nichts). Auf dem Startbildschirm steht `<h3>Weiterplanen</h3>` (`src/islands/planner/absenden/EntwurfStart.tsx:28`) vor der ersten `<h2>` „Wie möchten Sie beginnen?" (`src/islands/planner/Startbildschirm.tsx:106`), gerendert in dieser Reihenfolge von `src/islands/planner/Planer.tsx:360-361`. Fix: Überschrift als `<h2>` oder visuell versteckt/anders strukturieren. Zuständigkeit planner-* (planner-export). Schwelle ≥ 95 erfüllt, kein Blocker.
3. Reduced Motion: `color-contrast` (axe) für `© 2026 RAUMSTROM` (`<span class="mono mono-wert mono-muted">`, Footer), gemessen Vordergrund #000000 auf #15191e (Kontrast 1,18), reproduzierbar im Lauf mit `prefers-reduced-motion: reduce` direkt nach `networkidle` auf allen getesteten Seiten (/, /raumplaner/, /leistungen/, /impressum/). Ohne Reduced Motion und nach etwa 1,5 s ist die Farbe korrekt (#a3a9af, ausreichend). Ursache (belegt per Computed-Style-Messung): `src/styles/base.css:284-291` setzt für alle Elemente `transition-duration: 0.01ms` bei `transition-property: all`; der Footer-Fuß hat `content-visibility: auto` (`src/components/layout/Footer.astro:139-142`). Beim ersten Rendern wechselt die Farbe dadurch kurzzeitig von der Anfangsfarbe Schwarz auf `--text-muted` (`src/components/base/MonoLabel.astro:27-29`) mit sichtbarem Zwischenzustand. Wirkung für Nutzer: höchstens ein Frame, aber Prüfwerkzeuge (axe unter Reduced Motion) melden einen Verstoß. Fix: `.fuss-unten` bzw. Footer vom `transition: all` ausnehmen oder die Reduced-Motion-Regel auf `transition-duration: 0s` setzen. Zuständigkeit design-system. Kein Schwellenverstoß im Standardlauf, aber der Bericht „0 Verstöße" gilt nur ohne Reduced Motion.
4. Hinweis (kein Befund): Raumplaner-Erstladung 145,9 kB br ist nahe der 150-kB-Grenze, die für Inhaltsseiten gilt; der Raumplaner ist davon ausgenommen. Weitere Planer-Chunks laden bei Bedarf.

## Nicht geprüft

Echte WebGL-Leistung (keine GPU), Lighthouse auf dem Produktions-Build, Screenreader, Touch-Bedienung, Tastaturbedienung im 2D-Editor über das Auswählen/Zeichnen hinaus (deckt `tests/e2e/raumplaner.spec.ts`).
