# Phase 10 · design-system

## Nachbesserung Phase 10

Folgebefund zu P10-Q-06 (`10-qa-verifier.md`, Abschnitt „Nachbesserung nach Abnahme“ in `10-page-builder.md`). `src/styles/base.css` setzte `hyphens: auto` für `p, li, dd` und für Überschriften. Dadurch hat Chrome den Pflichtbegriff „Meister-Partnerbetrieb(e)“ im Markdown-Fließtext mitten im Wort getrennt.

### Ergebnis in Kürze

- **Fließtext (`.prose`) und `strong`/`b`:** jetzt `hyphens: manual`. Das ist eine reine CSS-Lösung und behebt den Befund vollständig. Gemessen auf allen 43 Seiten mit `.prose`, 320–1440 px: kein Überlauf, kein Wort breiter als seine Zeile.
- **Überschriften:** `hyphens: manual` erst ab 48em. Global geht das nicht, weil lange Komposita in Archivo Expanded unter etwa 640 px ohne Trennstrich mitten im Wort brechen würden. Unter 48em bleibt ein Rest. Dafür mache ich unten einen Vorschlag an architect.
- Inhaltsdateien habe ich nicht geändert.

### Änderungen

- `src/styles/base.css`
  - `:111-124`: `@media (min-width: 48em) { h1, h2, h3, h4 { hyphens: manual } }`. Darunter bleibt `hyphens: auto` (`:108`).
  - `:174-178`: `strong, b` bekommen `hyphens: manual`.
  - `:211-219`: `.prose, .prose :is(p, li, dd, figcaption) { hyphens: manual }`. Die Grundregel `p, li, dd, figcaption { hyphens: auto }` (`:88-95`) gilt weiter für Text außerhalb von `.prose`.
- `tests/e2e/design-system.spec.ts:169-208`: neuer Regressionstest „Pflichtbegriff wird nicht mitten im Wort getrennt, kein Überlauf (P10-Q-06)“.
  - Seiten: `/leistungen/bad-fliesen/`, `/leistungen/komplettrenovierung/`, `/agb/`.
  - Breiten: 320, 412 und 1280 px.
  - Geprüft wird `.prose` sowie `strong`/`b`, ab 768 px auch `h1`–`h4`, außerdem `scrollWidth`.
  - Gegen den alten Build schlägt der Test fehl („Meister-Partnerbe|triebe“), gegen den neuen ist er grün.
- `.prose` deckt jeden Markdown-Fließtext ab: `Markdown.astro` (Seitenabschnitte, FAQ-Antworten), `LegalSeite.astro`, `leistungen/[slug].astro`, `region/[ort].astro`, `ratgeber/[...seite].astro`.
- Die Komponenten mit eigenem `hyphens: manual` bleiben unverändert: GewerkeHinweis, Footer, Weitergabe-Hinweis, GewerkeListe, AblaufListe, `.t-lead`.

### Messmethode

- Playwright mit Chromium 1243 gegen zwei Server aus `build:staging`, vorher und nachher. Gestartet mit `node server/server.mjs` und Mess-Secrets, also mit CSP.
- Profile:
  - Pixel 7 per Gerätename (412 px);
  - 320 × 720 px, mobil, DPR 2;
  - zusätzlich Desktop Chrome (1280 px).
- Erfasst habe ich alle 48 erzeugten HTML-Seiten. Alle FAQ-`<details>` waren geöffnet: `name` entfernt, damit nicht nur eine Antwort je Gruppe offen ist.
- **Bruchstelle:** Ich habe je Zeichen das letzte Client-Rect genommen. Bei einer Silbentrennung liefert Chrome für das Zeichen nach dem Bruch zuerst ein Rect am Ende der alten Zeile, dort steht der Trennstrich. Mit dem ersten Rect lag die Stelle um ein Zeichen daneben.
- **Ein Umbruch zählt als „mitten“,** wenn er nicht direkt hinter dem Bindestrich von „Meister-“ liegt.
- **Notbruch:** ein Bruch innerhalb einer Buchstabenfolge in einem Element ohne `hyphens: auto`. Das ist ein Umbruch durch `overflow-wrap`, ohne Trennstrich.
- **Überlauf:** `document.documentElement.scrollWidth` gegen `innerWidth` und zusätzlich gegen `screen.width`. Im mobilen Modus wächst `innerWidth` sonst mit, wenn Inhalt übersteht.
- **Flatterrand:** Füllgrad jeder Zeile in `.prose` (Zeilenende geteilt durch Inhaltsbreite), ohne die letzte Zeile eines Absatzes.
- **Breiten-Sweeps:** 320–480 px in 4-px-Schritten und 484–1440 px in 16-px-Schritten für `.prose`, `strong` und `b`; 320–1440 px in 4- bzw. 8-px-Schritten für Überschriften.

### Ergebnisse (echter Build, keine CSS-Injektion)

Vorkommen des Begriffs im `main` aller 48 Seiten: 296 je Profil.

| Profil | Mitten im Wort, vorher | Mitten im Wort, nachher | Am eigenen Bindestrich, nachher | Überlauf |
|---|---|---|---|---|
| Pixel 7 | 12 (auf 8 Seiten) | 0 | 46 | 0 |
| 320 px | 12 (auf 11 Seiten) | 0 | 222 | 0, außer Nebenbefund `/planer/ansehen/` (vorher genauso) |
| Desktop 1280 px | 4 (auf 4 Seiten) | 0 | 12 | 0 |

Vorher kamen diese Trennformen vor:
- „Meister-Partnerbe-triebe“ bzw. „-trieb“;
- „Meister-Part-nerbetrieb(e)“;
- „Meis-ter-Partnerbetrieb(e)“;
- „Meister-Partner-betrieb(e)“;
- auf Desktop zusätzlich die H2 „Was Meister-Partnerbe-triebe übernehmen“.

Die sechs Seiten aus dem Auftrag:

| Seite | Pixel 7 vorher → nachher | 320 px vorher → nachher | `scrollWidth` nachher (412 / 320) |
|---|---|---|---|
| `/leistungen/boden/` | 0 → 0 | 1 → 0 | 412 / 320 |
| `/leistungen/bad-fliesen/` | 3 → 0 | 0 → 0 | 412 / 320 |
| `/leistungen/komplettrenovierung/` | 1 → 0 | 1 → 0 | 412 / 320 |
| `/leistungen/waende-decken/` | 2 → 0 | 0 → 0 | 412 / 320 |
| `/region/wuerzburg/` | 0 → 0 (der Begriff steht dort nicht in `.prose`) | 0 → 0 | 412 / 320 |
| `/agb/` | 1 → 0 | 2 → 0 | 412 / 320 |

Dass einzelne Seiten vorher in einem Profil 0 zeigen, ist Zufall der Zeilenlage. In anderen Breiten trennt dieselbe Stelle.

### Abwägung Flatterrand

Werte über alle 43 Seiten mit `.prose`:

| Profil | Ø Zeilenfüllung vorher → nachher | Zeilen < 70 % | Zeilen gesamt | Seitenhöhe gesamt |
|---|---|---|---|---|
| 320 px | 0,925 → 0,857 | 2,1 % → 8,7 % | +5 % | +1,2 % |
| Pixel 7 | 0,936 → 0,893 | 1,4 % → 3,8 % | +3 % | +0,6 % |
| Desktop 1280 px | 0,960 → 0,936 | 0,5 % → 0,5 % | +1 % | +0,3 % |

- **Ohne automatische Trennung** ist der rechte Rand bei 320 px spürbar unruhiger. Im Schnitt bleiben etwa 14 % der Zeile frei, vorher 7–8 %.
- **Mit automatischer Trennung** endete dafür bei 320 px fast jede zweite Zeile mit einem Trennstrich, oft mit nur zwei Buchstaben dahinter: „Per-son“, „ab-schließt“, „Kundin-nen“, „Unterneh-mens“. Das stört das Lesen ebenso. Im Vergleich der Ausschnitte (siehe Screenshots) lese ich die neue Fassung mindestens gleich gut.
- **Kein Wort ist zu lang:** Die längsten Wörter im Fließtext passen bei 320 px noch in die Zeile, so wie der Text heute ist: „Niederspannungsanschlussverordnung“ (34 Buchstaben, Ratgeber Wallbox, Impressum, AGB) und „Barrierefreiheitsstärkungsgesetz“ (33). Die Sweeps fanden 0 Notbrüche und 0 Überlauf zwischen 320 und 1440 px. Ein noch längeres Wort würde bei 320 px ohne Trennstrich umbrechen, `overflow-wrap: break-word` verhindert aber jeden Überlauf.
- Ich halte den Flatterrand deshalb für vertretbar.

Geprüfte und verworfene Alternative: Fließtext mit `hyphens: auto` und `hyphenate-limit-chars: 17 5 5`. Dann trennt Chrome nur Wörter ab 17 Buchstaben. Chrome misst dabei den Wortteil nach dem Bindestrich, und „Partnerbetrieben“ hat 16 Buchstaben.
- Gemessen: 0 Trennungen im Begriff, Ø Füllung bei 320 px 0,868 statt 0,857, Zeilen < 70 % 6,6 % statt 8,7 %.
- Verworfen, weil der Gewinn klein ist. Dazu kommt:
  - Die Regel hängt an der Länge des Begriffs.
  - Safari kennt die Eigenschaft nicht.
  - Wie Firefox die Wortlänge zählt, konnte ich hier nicht prüfen, es gibt nur Chromium.

### Überschriften

- **Geprüft:** `hyphens: manual` für alle `h1`–`h4`. Das passt nicht. Im Sweep über 47 Seiten gibt es Notbrüche ohne Trennstrich bis 624 px Breite, zum Beispiel:
  - H1 „Komplettrenovie|rung“, „Geschäftsbedingun|gen“, „Datenschutzerklä|rung“, „Widerrufsbelehrun|g“ (34–40 px);
  - H2 „Verbraucherstreitbeilegun|g“, „Kostenvoranschläg|e“, „Mietwohnunge|n“, „Rahmenvereinbarun|g“, „Verbrauchseinrichtunge|n“, „Handwerksbetrieb|e“.
  - Zusätzlich vergrößert ein untrennbares langes Wort die min-content-Breite von Flex- und Grid-Elementen. Das kann horizontales Scrollen auslösen, `overflow-wrap: break-word` hilft dagegen nicht.
- **Umgesetzt:** `manual` ab 48em (768 px). Von 632 bis 1440 px findet der Sweep 0 Notbrüche und 0 Überlauf.
- **Vorher** stand der Begriff in Überschriften an 269 Breitenpositionen getrennt (Sweep in 4-px-Schritten):
  - H2 „Was Meister-Partnerbetriebe übernehmen“ (`/leistungen/komplettrenovierung/`) bei 420–1440 px;
  - H2 „Weitergabe an Meister-Partnerbetriebe“ (`/datenschutz/`) bei 328–376 px.
- **Nachher bleiben 100 Positionen:**
  - Komplettrenovierung bei 420–764 px: „Meister-Partner-betriebe“, bei 480–600 px auch „Meister-Partnerbe-triebe“;
  - Datenschutz bei 328–376 px: „Meis-ter-“.
  - Bei 320 und 412 px (Pixel 7) bricht keine Überschrift im Begriff.
  - Betroffen sind aber zum Beispiel 360, 375 und 430 px breite Telefone.
- **Desktop:** Die H2 auf Komplettrenovierung steht jetzt dreizeilig, „Was Meister- / Partnerbetriebe / übernehmen“ (Screenshot). Vorher war sie zweizeilig mit Trennung im Begriff.
- **`strong`/`b`:** `manual` passt. Es gibt 0 Notbrüche in allen Breiten, und kein `strong` steht in einer Überschrift (geprüft im Build).

### Vorschlag an architect (Entscheidung Orchestrator)

Den Rest in Überschriften unter 48em kann reines CSS nicht lösen. CSS kann nicht festlegen: „nur trennen, wenn das Wort sonst nicht passt“. Mein Vorschlag:
- **Markup:** Ein Rehype-Schritt (bzw. ein Nachschritt in den Render-Helfern) packt `Meister-Partnerbetrieb\w*` in `<span class="begriff">`. Nur in Textknoten, nicht in Attributen.
- **Stellen**, an denen der Schritt greifen muss:
  - Astro-`markdown.rehypePlugins` für Collection-`render()` (Leistungen, Regionen, Ratgeber);
  - `markdownZuHtml` (`src/components/sections/markdown.ts`, page-builder);
  - `renderMitFirma` (`src/lib/content/rechtstext.ts`).
- **CSS:** design-system ergänzt `.begriff { hyphens: manual; }`. „Partnerbetriebe“ passt auch in H2 bei 320 px in eine Zeile, gemessen ohne Notbruch.
- **Danach** könnten `.prose` und Überschriften wieder `hyphens: auto` bekommen, mit dem dichteren Rand von vorher. Die Regeln aus dieser Nachbesserung würden dann zurückgenommen.

### Prüfungen

- `npm run build:staging`: grün, vorher und nachher. `BaseLayout.*.css` wuchs von 25 803 auf 25 920 B. Die Datei war schon vorher als Datei verlinkt (über 20 KB), am Einbetten ändert sich nichts.
- `npm run check`: 0 Fehler, 0 Warnungen (2 Hinweise wie zuvor).
- `npx vitest run tests/unit/contrast.test.ts`: 40/40.
- E2E mit `E2E_MAILPIT=emulator`:
  - `seiten.spec.ts`, `design-system.spec.ts` und `seo.spec.ts` laufen zusammen: 153 bestanden, 3 übersprungen (nur-mobil- bzw. nur-Desktop-Tests).
  - Darin enthalten: axe WCAG 2.2 AA auf allen Routen inklusive der Leistungs- und Rechtsseiten sowie aller Regional- und Ratgeberseiten, beide Profile.
  - `design-system.spec.ts` nach dem neuen Test erneut: 32 bestanden, 4 übersprungen.
- Beide Mess-Server habe ich über ihre PID beendet. Die dist-Kopien unter `.cache/` habe ich gelöscht.

### Screenshots

`docs/agent-reports/screenshots/10-design-system/`:
- **Ausschnitte vorher/nachher**, je Pixel 7 und 320 px, jeweils der Absatz mit der ersten Trennung im Begriff vor der Änderung:
  - `leistungen-{boden,bad-fliesen,komplettrenovierung,waende-decken}-{pixel7,320px}-{vorher,nachher}.png`;
  - `agb-…` ebenso;
  - `region-wuerzburg-…` zeigt den ersten Fließtext-Absatz, dort steht der Begriff nicht in `.prose`.
- **Überschrift:** `komplettrenovierung-h2-1280px-{vorher,nachher}.png` und `komplettrenovierung-h2-430px-nachher-rest.png` (der verbleibende Rest unter 48em).

### Nebenbefund (nicht mein Bereich)

- `/planer/ansehen/` (noindex, internes Werkzeug) läuft bei 320–384 px horizontal über (`scrollWidth` 384). Das galt schon vor der Änderung.
- Betroffen sind `h1`, `.viewer-lead`, `.viewer-info` und das `canvas` (364 px breit).
- Im mobilen Profil fällt das nur auf, wenn man gegen `screen.width` prüft. `innerWidth` wächst dort auf 384 px mit.
- Zuständig: planner-export (Viewer).

### Offen

- Unter 48em kann der Begriff in Überschriften weiter getrennt werden: zwei Überschriften auf `/leistungen/komplettrenovierung/` und `/datenschutz/`. Den Markup-Vorschlag oben entscheidet der Orchestrator, umsetzen müsste ihn architect.
- Nicht geprüft: Firefox und Safari (hier nur Chromium). `hyphens: manual` verhält sich dort gleich, die Silbentrennung weicht ohnehin je Browser ab.
