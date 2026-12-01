# Quelle

- Repo: https://github.com/AgriciDaniel/claude-seo
- Pfad: skills/seo-local (SKILL.md); references/ aus skills/seo/references (local-seo-signals.md, local-search-behavior.md, local-schema-types.md, local-schema-multilocation.md)
- Commit: 468ed5b0d9e3249394783710e54abb02837e326b
- Lizenz: MIT (LICENSE.txt = Root-LICENSE, Copyright (c) 2026 agricidaniel)
- Geprüft: docs/agent-reports/0-skill-auditor-c-security-seo.md (Phase 0, freigegeben 18.11.2026) und docs/agent-reports/7-skill-auditor.md (Volllesen, Phase 7)
- Änderungen:
  - Frontmatter neu (name, description auf Deutsch); user-invocable, argument-hint, metadata entfernt
  - Projektabschnitt ergänzt (lokaler Build statt Live-URL, keine Fremd-Hosts, getFirma(), Platzhalter nie in JSON-LD, Wording-Regeln, Berichte nach docs/agent-reports/)
  - Statistik-Tabelle „Key Statistics" gestrichen, Kennzahlen als ungeprüfte Orientierung markiert
  - Google-Maps-Einbettung und GBP-Widgets als Prüfpunkt gestrichen (Fremd-Host), stattdessen Link
  - Branchen-Erkennung (Restaurant, Healthcare, Legal, Real Estate, Automotive) auf Home Services reduziert; Subtyp-Regel für eigene vs. Partner-Gewerke ergänzt
  - US-Spezifika ersetzt: BBB, Yelp, FTC, HIPAA, Data Axle/Neustar/Foursquare, Chamber of Commerce → Gelbe Seiten, Das Örtliche, 11880, Betriebsverzeichnis der Handwerkskammer, Bing Places, Apple Business; § 5 DDG (Impressum-Adresse)
  - Bewertungen: § 5b Abs. 3 UWG und UWG Anhang Nr. 23b/23c ergänzt; aggregateRating nur mit echten, sichtbaren Bewertungen; Hinweis „self-serving reviews"; Review-Velocity-Ziel („keine Lücke über 2–3 Wochen") gestrichen
  - DataForSEO-Abschnitt, FLOW-Abschnitt, Verweise auf /seo geo, seo-geo, seo-maps, seo-hreflang und „paid tools" gestrichen
  - ${CLAUDE_PLUGIN_ROOT}-Pfade auf references/ umgeschrieben; Ausgabedatei LOCAL-SEO-ANALYSIS-{domain}.md → docs/agent-reports/
  - Referenzen: US-Zitierquellen, Branchenmuster außer Home Services, FTC-Bußgeld, HIPAA gestrichen; DE-Verzeichnisse ergänzt; Multi-Location-Beispiel auf DE und Hinweis „Regionalseiten sind keine Standorte"
  - Security-Abschnitt beibehalten, auf Repo-Dateien und Build-Ausgabe erweitert
