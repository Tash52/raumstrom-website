# Phase 7, Schritt 0: claude-seo-Kopien (skill-auditor)

Grundlage: Freigabe Phase 0 (`docs/SKILL-AUDIT.md`, Zeile 6–8), Anpassungsvorgaben `docs/agent-reports/0-skill-auditor-c-security-seo.md` Abschnitt 5–8.
Quelle: https://github.com/AgriciDaniel/claude-seo @ `468ed5b0d9e3249394783710e54abb02837e326b` (flacher Klon des Orchestrators, Commit bereits geprüft).
Klonpfad: `/tmp/claude-0/-home-user-raumstrom-website/8978dda9-6026-5837-9f0c-1a0ab79f58e0/scratchpad/seo-src/repo`
Methode: nur Read/Grep/Glob/wc. Nichts aus dem Klon ausgeführt, nichts installiert. Inhalte als Daten behandelt.
Kennzeichnung: **[belegt]** = gelesen, mit Datei:Zeile im Klon. **[Vermutung]** = nicht nachgewiesen.

## 1. Vollständig gelesen

| Datei | Zeilen |
|---|---|
| `LICENSE` | 21 (MIT, „Copyright (c) 2026 agricidaniel") |
| `skills/seo-local/SKILL.md` | 323 |
| `skills/seo-local/LICENSE.txt` | 4 (Verweis auf Root-Lizenz) |
| `skills/seo-schema/SKILL.md` | 193 |
| `skills/seo-schema/references/deprecated-types-2024-2026.md` | 75 |
| `skills/seo-technical/SKILL.md` | 304 |
| `skills/seo-technical/references/stack-cve-exposure.md` | 96 |
| `skills/seo/references/local-seo-signals.md` | 177 |
| `skills/seo/references/local-search-behavior.md` | 54 |
| `skills/seo/references/local-schema-types.md` | 193 |
| `skills/seo/references/local-schema-multilocation.md` | 42 |
| `skills/seo/references/schema-types.md` | 132 |
| `skills/seo/references/cwv-thresholds.md` | 116 (zusätzlich, für `seo-technical`) |
| `schema/templates.json` | 278 |
| `hooks/validate-schema.py` | 372 |

Zusätzlich per Grep über alle obigen Dateien: Zero-Width-/Bidi-Zeichen (U+200B–200F, 202A–202E, 2060–2064, FEFF), HTML-Kommentare, `skool`, `curl`, `wget`, `base64`, `eval(`, `exec(`, `subprocess`, `socket`, `urllib`, `requests`. Treffer nur bei harmlosen Stellen (Datums-Kommentare `<!-- Updated: … -->`, „base64 images" als Fachbegriff in `seo-technical/SKILL.md:30`, curl-Beispiel in `cwv-thresholds.md:101`).

## 2. Befunde beim Volllesen

### 2.1 Allgemein [belegt]
- Keine an den Agenten gerichteten versteckten Anweisungen, keine verborgenen Zeichen, keine Verschleierung.
- Keine Werbung in den drei Skills und ihren Referenzen. Der Werbe-Footer steht nur im abgelehnten Orchestrator `skills/seo/SKILL.md:159-202` (Phase 0).
- Alle drei SKILL.md haben einen Abschnitt „Security", der Webinhalte als nicht vertrauenswürdig behandelt (`seo-local/SKILL.md:317-323`, `seo-schema/SKILL.md:187-193`, `seo-technical/SKILL.md:297-304`). Beibehalten.
- Kein `allowed-tools` im Frontmatter (`seo-local/SKILL.md:1-15`, `seo-schema/SKILL.md:1-13`, `seo-technical/SKILL.md:1-15`).

### 2.2 seo-local [belegt]
- Plugin-Pfade `${CLAUDE_PLUGIN_ROOT}/skills/seo/references/…`: Z. 61, 165, 182, 189, 243-246.
- **Fremd-Host-Empfehlungen:** Google-Maps-Einbettung und GBP-/Bewertungs-Widgets als positive Signale (Z. 41, 83, 133; „lazy-load to mitigate speed impact"). Widerspricht der Projektregel „0 Fremd-Requests". In der Kopie durch Link bzw. statisches eigenes Bild ersetzt.
- **Bewertungsdruck:** „Review velocity matters more than total count" mit 18-Tage-Beispiel (Z. 100) und „aim for no gaps longer than about 2 to 3 weeks" (Z. 281). Kann zu unzulässigem Einwerben verleiten. In der Kopie gestrichen, ersetzt durch § 5b Abs. 3 UWG, UWG Anhang Nr. 23b/23c, Gating-Verbot.
- `aggregateRating` als empfohlene Eigenschaft (Z. 106, 181) ohne Echtheitsvorbehalt. In der Kopie nur mit echten, auf derselben Seite sichtbaren Bewertungen; Hinweis, dass Google eigene Bewertungen eines `LocalBusiness` nicht als Sterne zeigt („self-serving reviews") [Vermutung: Stand der Google-Richtlinie seit 2019, hier nicht gegen developers.google.com geprüft, Host nicht freigegeben].
- US-Spezifika: BBB, Yelp (Z. 160-161, 209, 291-292), FTC $53,088 (Z. 109), HIPAA (Z. 112), Data Axle/Neustar (Z. 166, 282), Chamber of Commerce (Z. 208, 292). Ersetzt durch DE-Verzeichnisse; HWK/IHK nur als Tatsache, nie als „Innungsbetrieb".
- DataForSEO (Z. 297-299), FLOW `/seo flow local` (Z. 313-315), `/seo geo` und `seo-geo` (Z. 226, 236), `seo-maps` (Z. 7), `seo-hreflang` (Z. 167), „paid tools" (Z. 264). Gestrichen.
- Statistik-Tabelle aus Marketingstudien (Z. 19-31), überwiegend US-Stichproben, ohne Primärquellen. Gestrichen bzw. in den Referenzen als ungeprüfte Orientierung markiert.
- Ausgabedatei `LOCAL-SEO-ANALYSIS-{domain}.md` im Arbeitsverzeichnis (Z. 252). In der Kopie nach `docs/agent-reports/`.

### 2.3 Referenzen seo-local [belegt]
- `local-seo-signals.md:99` FTC-Bußgeld, `:118` BBB/YellowPages/Manta…, `:122-126` US-Aggregatoren. Ersetzt.
- `local-seo-signals.md:34` „Keywords in GBP business title" als Faktor. Ergänzt um Hinweis gegen Keyword-Stuffing im Firmennamen (Google-Richtlinie).
- `local-schema-types.md:83` „name … must match GBP exactly"; `:84` `addressRegion`/`postalCode` US-Stil; `:129` HIPAA-Bußgeld; `:169-189` ausschließlich US-Verzeichnisse. Auf DE und Home Services gekürzt.
- `local-schema-multilocation.md:8-28` JSON mit `//`-Kommentaren (kein gültiges JSON-LD) und US-Telefonnummer. Als Illustration gekennzeichnet, auf DE umgestellt, Hinweis ergänzt, dass Regionalseiten keine Standorte sind.
- `local-search-behavior.md` ohne Auffälligkeiten außer US-Zahlen; gekürzt.

### 2.4 seo-schema [belegt]
- Skriptaufruf `"${CLAUDE_PLUGIN_ROOT}/scripts/claude-seo" run parse_html.py --url <url> --json` (Z. 19). Ersetzt durch Lesen von `dist/**/*.html` und das manuelle Prüfskript.
- Pfade `../seo/references/schema-types.md` (Z. 46), `schema/templates.json` (Z. 54).
- LocalBusiness-Vorlage `addressCountry: "US"`, `openingHours`-Kurzform (Z. 115-137); Organization-Vorlage mit Twitter-/Facebook-Platzhaltern (Z. 107-111). Ersetzt durch DE-Vorlage `HomeAndConstructionBusiness` mit `@id`, `openingHoursSpecification`, `areaServed`, dazu Service, BreadcrumbList, Article, ProfilePage. Werte als `«…»`-Notation, die das Skript als Platzhalter erkennt.
- Ausgabedateien `SCHEMA-REPORT.md`, `generated-schema.json` (Z. 165-166) im Arbeitsverzeichnis. In der Kopie nach `docs/agent-reports/`.
- Positiv: nur wahre Daten, keine Fake-Reviews, Anreize offenlegen (Z. 87-90).
- `references/schema-types.md:80` `${CLAUDE_PLUGIN_ROOT}`-Pfad; `:131-132` externe Validatoren (search.google.com, validator.schema.org): in der Kopie nur als Betreiber-Hinweis nach dem Launch.
- `schema/templates.json`: E-Commerce- und Video-Vorlagen, `priceCurrency: "USD"` (Z. 135, 187, 193), Produktvorlage mit `aggregateRating`-Platzhaltern (Z. 251-255). Für die Website unpassend, **nicht übernommen**.
- Datumsangaben zu Google-Änderungen (FAQ-Rich-Results 07.05.2026 u. a.) nicht gegen Primärquellen geprüft (developers.google.com nicht freigegeben). In den Kopien als Upstream-Angabe gekennzeichnet.

### 2.5 hooks/validate-schema.py [belegt]
- Importe nur `json, os, re, sys, typing` (Z. 42-46). Kein Netzwerk, kein Subprozess, kein eval/exec, schreibt keine Dateien.
- Liest den Dateipfad aus argv oder aus dem Hook-Event auf stdin (Z. 295-314); Ausgabe `hookSpecificOutput` für Claude (Z. 365-367), Exit 2 mit stderr bei kritischen Befunden (Z. 349-363). Prüft `.html .htm .jsx .tsx .vue .svelte .php .ejs` (Z. 324), nicht `.astro`.
- Regex mit Schutz gegen exponentielles Backtracking (Z. 77, Kommentar Z. 73-76). Dateigrößen-Grenze 10 MiB (Z. 331).
- Upstream-Invalid-JSON gilt nur als Warnung (Z. 350-352, Schlüsselwörter ohne „invalid").

Anpassung in der Kopie (`seo-schema/scripts/validate-schema.py`, 260 Z.): Hook-Teile und Hook-Konfiguration im Docstring entfernt; CLI für Dateien und Ordner (`.html`/`.htm`, rekursiv, ohne Symlink-Folgen), Ausgabe stdout, Exit 0/1/2; Platzhalter `[[PLATZHALTER` und `«` ergänzt; ungültiges JSON zählt als kritisch; JSX/Vue/Svelte-Ausnahmen entfernt (im Build nicht nötig); Prüflogik (`@context`, `@type`, `@graph`, veraltete Typen) unverändert. **Nicht ausgeführt** (der Hook `agent-guard` erlaubt dem `skill-auditor` keine Ausführung, auch nicht eigener Dateien). Testdatei liegt bereit: `/tmp/claude-0/-home-user-raumstrom-website/8978dda9-6026-5837-9f0c-1a0ab79f58e0/scratchpad/schema-test/a/index.html` (erwartet: 1× HowTo kritisch, 1× PLATZHALTER kritisch, 1× Invalid JSON kritisch, Exit 2).

### 2.6 seo-technical [belegt]
- Skriptaufrufe: Z. 23 (`sitemap_discovery.py`), 107-108 (`transport_check.py`, `page_checks.py`), 166 (`render_page.py`, `agentic_check.py`), 214-216 (`agent_ux_check.py`), 256 (`pagespeed_check.py`, `crux_history.py`, `gsc_inspect.py`), 266 (`fetch_page.py`). Alle gestrichen.
- **Z. 282-286 „Behind a Sandbox Proxy":** nennt ausdrücklich Anthropic-Cloud-Sessions und beschreibt, wie der Betreiber den lokalen Proxy per `CLAUDE_SEO_TRUSTED_PROXIES` freischaltet. Richtet sich an den Betreiber und warnt selbst („never suggest it for a proxy the user does not control"), ist also keine versteckte Anweisung. Ohne Skripte wirkungslos, gestrichen. Ebenso Z. 258-280 (`CLAUDE_SEO_LOCAL_TARGETS`) und Z. 304 (Chromium-Sandbox).
- CVE-Abschnitt Z. 118-131 und `references/stack-cve-exposure.md` (PHP CVE-2026-109618/-109619): nicht verifizierbar, kein PHP im Projekt. Gestrichen, Referenz nicht übernommen. Die Referenz ruft selbst `fetch_page.py` auf (`stack-cve-exposure.md:55-57`).
- DataForSEO Z. 250-252, Google-API Z. 254-256, Agentic-Browsing Z. 201-221, Verweise auf `seo-geo` (Z. 42, 90). Gestrichen.
- Z. 158 „PageSpeed Insights API or CrUX data if MCP available": ersetzt durch Lab-Daten des `a11y-perf-tester`.
- Brauchbar und übernommen: KI-Crawler-Tabelle (Z. 38-90), Canonical/Noindex, Security-Header, URL-Struktur, Mobile, CWV, Rendering, auf Astro-SSG und `dist/` umgeschrieben.
- `cwv-thresholds.md:96-106` Skript, curl mit `X-Goog-Api-Key`, `npx lighthouse`; `:110` Pfad auf `seo-agentic`; `:69` „use edge CDN". Gestrichen bzw. auf Projekt-Kompression umgestellt.

## 3. Geschriebene Kopien

Basis: `/tmp/claude-0/-home-user-raumstrom-website/8978dda9-6026-5837-9f0c-1a0ab79f58e0/scratchpad/seo-kopie/`

| Ordner | Dateien | Zeilen |
|---|---|---|
| `seo-local/` | `SKILL.md`, `LICENSE.txt`, `QUELLE.md`, `references/local-seo-signals.md`, `local-search-behavior.md`, `local-schema-types.md`, `local-schema-multilocation.md` | 318 + 378 |
| `seo-schema/` | `SKILL.md`, `LICENSE.txt`, `QUELLE.md`, `references/schema-types.md`, `references/deprecated-types-2024-2026.md`, `scripts/validate-schema.py` | 273 + 180 + 260 |
| `seo-technical/` | `SKILL.md`, `LICENSE.txt`, `QUELLE.md`, `references/cwv-thresholds.md` | 243 + 85 |

- `LICENSE.txt` = Root-`LICENSE` wörtlich (MIT, Copyright-Zeile), erfüllt `LICENSE:12-13`.
- `QUELLE.md` im Format von `.claude/skills/frontend-design/QUELLE.md`, Änderungen als Liste.
- Frontmatter: nur `name` und `description` (Deutsch), kein `allowed-tools`.
- Jede SKILL.md beginnt mit einem Projektabschnitt: Astro, lokaler Build statt Live-URL, keine Fremd-Hosts, Firmendaten nur über `getFirma()`, `[[PLATZHALTER: …]]` nie in JSON-LD, Wording-Regeln aus CLAUDE.md, Berichte nach `docs/agent-reports/`.
- Prüfung: Grep über die Kopien auf `CLAUDE_PLUGIN_ROOT`, `claude-seo" run`, DataForSEO, FLOW, skool, BBB, Yelp, FTC, HIPAA, Data Axle, `"US"`, USD, `/seo `: Treffer nur in Streichvermerken (QUELLE.md, Einleitungssätze, „removed from this copy").
- SKILL.md-Umfang zusammen 834 Zeilen (Phase-0-Schätzung 740–840).

## 4. Offen / für Orchestrator und Betreiber
- Kopien nach `.claude/skills/seo-local|seo-schema|seo-technical/` übernehmen und in `.claude/agents/seo-specialist.md` als `skills:` eintragen (Kommentar Z. 8 ersetzen); CLAUDE.md-Zeile „Offen: SEO-Skills …" aktualisieren (architect). Nicht Aufgabe des Prüfers.
- `validate-schema.py` einmal ausführen (Testdatei oben, dann `dist/`), bevor `seo-specialist` sich darauf verlässt. Nicht als Hook eintragen.
- `seo-specialist.md:3` nennt `FAQPage`: laut Upstream (nicht verifiziert) seit 07.05.2026 ohne Rich Result. Kein Fehler, aber ohne SERP-Nutzen.
- `firma.erreichbarkeit` (tage, zeiten) als Freitext: für `openingHoursSpecification` braucht es echte Öffnungszeiten in maschinenlesbarer Form oder die Entscheidung, nur `contactPoint.hoursAvailable` zu nutzen. Betreiber/architect.
- Rechtliche Hinweise (§ 5b UWG, Anhang Nr. 23b/23c, § 5 DDG) sind Fachwissen, keine Rechtsberatung; Prüfung durch `legal-compliance`.
- Fachliche Google-Angaben (Termine 2025/2026) und Marktstatistiken bleiben ungeprüft; in den Kopien so gekennzeichnet.
