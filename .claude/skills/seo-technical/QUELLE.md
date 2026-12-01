# Quelle

- Repo: https://github.com/AgriciDaniel/claude-seo
- Pfad: skills/seo-technical (SKILL.md); references/cwv-thresholds.md aus skills/seo/references
- Commit: 468ed5b0d9e3249394783710e54abb02837e326b
- Lizenz: MIT (LICENSE.txt = Root-LICENSE, Copyright (c) 2026 agricidaniel)
- Geprüft: docs/agent-reports/0-skill-auditor-c-security-seo.md (Phase 0, freigegeben 18.11.2026) und docs/agent-reports/7-skill-auditor.md (Volllesen, Phase 7)
- Änderungen:
  - Frontmatter neu (name, description auf Deutsch); user-invocable, argument-hint, metadata entfernt
  - Projektabschnitt ergänzt (lokaler Build und lokaler Server statt Live-URL, Header-Quellen, keine Fremd-Hosts, Sitemap/noindex/Entwürfe, getFirma(), Platzhalter, Wording, CWV-Messung durch a11y-perf-tester)
  - Gestrichen: alle Skriptaufrufe (sitemap_discovery.py, transport_check.py, page_checks.py, render_page.py, agentic_check.py, agent_ux_check.py, pagespeed_check.py, crux_history.py, gsc_inspect.py, fetch_page.py), Abschnitte „Agent-Friendly Pages & Agentic Browsing", „DataForSEO Integration", „Google API Integration", „Auditing a Local or Private Host" (CLAUDE_SEO_LOCAL_TARGETS), „Behind a Sandbox Proxy" (CLAUDE_SEO_TRUSTED_PROXIES), Chromium-Sandbox-Hinweis
  - Gestrichen: CVE-Abschnitt (PHP CVE-2026-109618/-109619) und references/stack-cve-exposure.md (nicht verifizierbar, kein PHP im Projekt)
  - Verweise auf seo-geo/seo-agentic entfernt; AMP-, Google-Crawling-Doku-Umzug- und Web-Bot-Auth-Details gekürzt
  - Prüfpunkte auf Astro-SSG, dist/, server/headers.mjs, Trailing Slash, Inseln (client:only) und Projektseiten umgeschrieben; IndexNow nur als Option mit Freigabe
  - references/cwv-thresholds.md: Skript-, curl-mit-API-Key- und npx-lighthouse-Aufrufe sowie seo-agentic-Pfad gestrichen; „edge CDN" ersetzt durch Projekt-Kompression; CrUX-Monatszahl und Search-Console-/Lighthouse-Versionsdetails gekürzt
