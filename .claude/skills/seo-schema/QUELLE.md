# Quelle

- Repo: https://github.com/AgriciDaniel/claude-seo
- Pfad: skills/seo-schema (SKILL.md, references/deprecated-types-2024-2026.md); references/schema-types.md aus skills/seo/references; scripts/validate-schema.py aus hooks/validate-schema.py
- Commit: 468ed5b0d9e3249394783710e54abb02837e326b
- Lizenz: MIT (LICENSE.txt = Root-LICENSE, Copyright (c) 2026 agricidaniel)
- Geprüft: docs/agent-reports/0-skill-auditor-c-security-seo.md (Phase 0, freigegeben 18.11.2026) und docs/agent-reports/7-skill-auditor.md (Volllesen, Phase 7)
- Änderungen:
  - Frontmatter neu (name, description auf Deutsch); user-invocable, argument-hint, metadata entfernt
  - Projektabschnitt ergänzt (lokaler Build dist/**/*.html, keine Fremd-Hosts, getFirma(), Platzhalter nie in JSON-LD, Wording-Regeln, Bewertungen nur echt mit § 5b UWG, Berichte nach docs/agent-reports/)
  - Skriptaufruf `claude-seo run parse_html.py --url` gestrichen, ersetzt durch Lesen von dist/ und das manuelle Skript
  - Pfade `../seo/references/schema-types.md` → references/schema-types.md; Verweis auf schema/templates.json gestrichen (Datei nicht übernommen: E-Commerce/Video, USD)
  - Vorlagen ersetzt: LocalBusiness → HomeAndConstructionBusiness mit addressCountry DE, openingHoursSpecification, areaServed, @id; Organization-Vorlage darin aufgegangen; neu Service, BreadcrumbList, ProfilePage; Article mit publisher-@id und inLanguage de-DE
  - Liste aktiver Typen auf für die Seite relevante gekürzt; Ausgabedateien SCHEMA-REPORT.md/generated-schema.json → docs/agent-reports/
  - references/schema-types.md: ${CLAUDE_PLUGIN_ROOT}-Pfad entfernt, E-Commerce-/Software-Zeilen gekürzt, Abschnitt Bewertungsregeln (Google + UWG) ergänzt, externe Testwerkzeuge nur als Betreiber-Hinweis
  - references/deprecated-types-2024-2026.md: unverändert bis auf Schlussvermerk (nicht erneut verifiziert)
  - scripts/validate-schema.py: Hook-Anbindung (stdin-Event, hookSpecificOutput, Hook-Konfiguration im Docstring) entfernt; Kommandozeile für Dateien/Ordner (.html/.htm), Ausgabe stdout, Exit 0/1/2; Platzhalter `[[PLATZHALTER` und `«` ergänzt; ungültiges JSON zählt als kritisch; JSX/Vue/Svelte-Ausnahmen entfernt; Prüflogik sonst unverändert. Nicht als Hook eintragen.
