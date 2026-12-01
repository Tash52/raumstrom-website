# Phase 7 · Zusammenfassung

Stand 01.12.2026, `main` @ 58691d9 (plus dieser Abschluss-Commit). Ergebnis: **bestanden**. Abnahme und Nachprüfung in `7-qa-verifier.md`.

## Gebaut
- **Schritt 0, SEO-Skills** (`7-skill-auditor.md`, `docs/SKILL-AUDIT.md` „Phase 7"):
  - `seo-local`, `seo-schema` und `seo-technical` aus `AgriciDaniel/claude-seo` @ `468ed5b` vollständig gelesen und als gekürzte Kopien nach `.claude/skills/` übernommen, mit `QUELLE.md` und MIT-Lizenz.
  - Gestrichen: Skripte, Launcher, Chromium, DataForSEO/FLOW, Werbung und der CVE-Abschnitt. US-Teile durch deutsche Gegenstücke ersetzt (Verzeichnisse, § 5b UWG).
  - `validate-schema.py` ist ein manuelles Skript, kein Hook. Ein Test mit 3 eingebauten Fehlern ergab 3 kritische Befunde und Exit 2.
  - Die Skills sind in `seo-specialist.md` eingetragen, dazu die Quality Gates.
- **Vertrag** `7-vertrag.md`: Zuständigkeiten, feste Ratgeber-IDs, Regionen- und JSON-LD-Regeln.
  - Regionen und Ratgeber erscheinen im Staging als Entwurf mit Banner und `noindex`.
  - In der Produktion erscheinen sie nur mit `entwurf: false`. Regionen brauchen zusätzlich eigenen Inhalt, Ratgeber das Flag `ratgeber_anzeigen`.
- **content-writer** (`7-content-writer.md`):
  - 6 Ratgeber-Entwürfe mit Quellen.
  - 9 Regionentexte, alle `entwurf: true`, Swap-Test bestanden.
  - Planer- und Starttexte auf dem Stand von Phase 6.
  - Neue FAQ `elektro-bohren`.
- **seo-specialist** (`7-seo-specialist.md`):
  - Meta, OG und Twitter im `BaseLayout`, neue Props `ogBild`, `ogBildAlt` und `ohneCanonical`.
  - JSON-LD über `src/lib/seo/jsonld.ts` und `src/components/seo/JsonLd.astro`: HomeAndConstructionBusiness/Organization, Service, FAQPage, BreadcrumbList, Article und WebPage. Platzhalter fehlen darin.
  - `robots.txt` (sperrt im Staging alles) und `llms.txt` als Endpunkte.
  - OG-Bilder im Build unter `/og/…`, mit `fontkitten` (MIT) und einer statischen Archivo-Instanz (OFL).
  - Querverweise über `Querverweise.astro`, nur auf Seiten, die tatsächlich erzeugt werden.

## Prüfungen
- `npm test`: 682 Tests grün, dazu 7 Hook-Tests.
- `check` ohne Fehler; `scan:wording`, `licenses -- --check` (599 Pakete) und `trend-schema -- --check` ok.
- `build:staging` ok. `npm run build` bricht wie vorgesehen am Launch-Check ab (141 offene Punkte).
- **E2E komplett mit `E2E_MAILPIT=emulator`:** 273 bestanden, 5 übersprungen, 0 rot.
- **Abnahme:** 6 von 6 Punkten bestanden.
  - JSON-LD: 68 Blöcke, 0 kritisch.
  - Alle 47 Seiten: Title/Description in der Länge, Canonical, genau eine H1.
  - Sitemap mit 20 indexierbaren Seiten, 1796 interne Links ohne 404.
  - 0 Fremd-Requests, 0 CSP-Meldungen.
- **B2** (404-Seite mit Canonical auf `/404/`) ist behoben und nachgeprüft.
- **B1** (sichtbare Platzhalter in FAQ und Leistungstexten, 13 auf 9 Leistungsseiten): bewusst akzeptiert. Es sind Prüfvermerke zu Normen und Fristen, und der Launch-Check blockiert bis zur Klärung.

## Offen (in die Übergabe übernommen)
- **Fachfakten aus Sekundärquellen** vor einer Veröffentlichung gegen Primärquellen prüfen: DIN 18015-3, NAV § 19 / § 14a EnWG, DGUV-V3-Fristen, Vinyl/Parkett. `gesetze-im-internet.de` war von hier nicht erreichbar.
- Werneck, Gochsheim und Bad Kissingen bestehen im Renovierungsteil überwiegend aus Platzhaltern (Betreiberwissen).
- Ein Link auf `/ratgeber/` in Navigation oder Footer fehlt (page-builder/design-system), sobald das Flag aktiv ist.
- Ohne echte `firma.yaml` fehlen im JSON-LD address, telephone, email und legalName.
- `astro sync` scheitert in Worktrees unter `.claude/worktrees/` („Tsconfig not found"). Die Agenten haben in Kopien im Scratchpad geprüft. Für architect: Ursache klären, z. B. den Worktree-Ort oder die tsconfig-Auflösung.
- Neue Betreiberfragen siehe `docs/UEBERGABE.md`.
