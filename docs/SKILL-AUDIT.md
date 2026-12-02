# Skill- und Plugin-Audit

Stand: 02.12.2026 · Verfahren: Briefing Abschnitt 3 · Status: **vom Betreiber freigegeben am 18.11.2026** (Empfehlungen der Tabelle). Erledigt: Zeile 1 und 5 in Phase 0 kopiert und in den Agenten eingetragen. Zeile 6–8 (SEO) in Phase 7 erledigt: die drei angepassten Kopien `seo-local`, `seo-schema` und `seo-technical` liegen unter `.claude/skills/`, Einzelheiten im Abschnitt „Phase 7“ unten. Zeile 9–13 sind bewusst nicht übernommen (siehe Tabelle). Damit ist jede Zeile der Tabelle entschieden.

Geprüft durch drei `skill-auditor`-Läufe (nur lesen, nichts ausgeführt, nichts installiert). Der Orchestrator hat jeweils Stichproben gegen die Klone gemacht (Commit-Hashes, zitierte Zeilen, Lizenzen) und alle bestätigt. Details:
- `docs/agent-reports/0-skill-auditor-a-offiziell.md`
- `docs/agent-reports/0-skill-auditor-b-threejs.md`
- `docs/agent-reports/0-skill-auditor-c-security-seo.md`

**Wichtig für die Form der Übernahme:** Eine Cloud-Session installiert keine Plugins, die ein Repo in `.claude/settings.json` einträgt (laut Claude-Code-Doku). Der `/plugin`-Befehl fehlt dort ebenfalls. Übernommen wird deshalb nur als **geprüfte Kopie** unter `.claude/skills/<name>/`, mit Quelle, Commit-Hash und Lizenzdatei. Das wirkt lokal und in der Cloud gleich und hat keinen Update-Kanal.

## Entscheidungstabelle

| # | Skill / Plugin | Quelle · Commit | Lizenz | Befund | Empfehlung |
|---|---|---|---|---|---|
| 1 | `frontend-design` | anthropics/claude-plugins-official · `f59aa2e` | Apache-2.0 | reiner Text, keine Werkzeugrechte, keine Skripte | **übernehmen** (SKILL.md + LICENSE.txt) |
| 2 | `security-guidance` | ebd. · `f59aa2e` | Apache-2.0 | kein Schadcode; installiert beim Start `claude-agent-sdk` per pip ohne feste Version, sendet Diffs an ein Modell (kostet Kontingent); lädt als Plugin in der Cloud ohnehin nicht | **nicht verwenden**. Ersatz: eigener Skill `security-and-hardening` (bei `backend-api`, `security-auditor`) und Semgrep |
| 3 | `playwright` | ebd. · `f59aa2e` | keine Lizenzdatei | startet bei jedem Start `@playwright/mcp@latest` (ungepinnt) | **nicht nötig**, `@playwright/test` und Chromium sind vorhanden |
| 4 | `context7` | ebd. · `f59aa2e` | keine Lizenzdatei | Fernserver `mcp.context7.com`, Anfragen gehen an Drittanbieter | **nicht nötig**, Doku-Hosts sind in der Cloud-Umgebung freigegeben |
| 5 | `threejs-skills`, 12 von 13 Skills | CloudAI-X/threejs-skills · `0e18186` | MIT | nur Markdown, 0 schädliche Befunde. Vier Skills empfehlen fremde Hosts (jsDelivr-Import-Maps, Draco-Decoder von gstatic, CDN-Assets) | **übernehmen**, dazu feste Projektregel in `CLAUDE.md`: Decoder, Schriften, HDRs lokal. Skill `animation` weglassen |
| 6 | `seo-local` | AgriciDaniel/claude-seo · `468ed5b` | MIT | reines Markdown, US-zentriert, verweist auf kostenpflichtiges DataForSEO | **übernehmen, angepasst**: DataForSEO raus, deutsche Verzeichnisse und § 5b UWG ergänzen |
| 7 | `seo-schema` | ebd. · `468ed5b` | MIT | reines Markdown; optionales Prüfskript nur mit Standardbibliothek, ohne Netzwerk | **übernehmen** (Skript erst nach vollständiger Lektüre) |
| 8 | `seo-technical` | ebd. · `468ed5b` | MIT | enthält Skriptaufrufe, Proxy-Konfiguration, einen nicht prüfbaren CVE-Abschnitt | **übernehmen, gekürzt** (diese Teile streichen) |
| 9 | `seo` (Orchestrator) | ebd. · `468ed5b` | MIT | braucht Python-venv, Chromium, bis zu 15 Subagenten; hängt Werbe-Footer mit skool.com-Links an Berichte (`skills/seo/SKILL.md:159-202`). Plugin-Installation brächte immer alle 29 Skills, 20 Agenten und einen Hook mit | **ablehnen** |
| 10 | `insecure-defaults` | trailofbits/skills · `149d7b2` | CC BY-SA 4.0 | harmlos, aber kein Skill, sondern ein Workflow mit 8+ Opus-Subagenten | **nicht kopieren** (siehe Lizenzhinweis) |
| 11 | `static-analysis` / semgrep | ebd. · `149d7b2` | CC BY-SA 4.0 | sauber, Telemetrie aus; Regel-Registry semgrep.dev hier gesperrt | **nicht kopieren**. Stattdessen Semgrep (Open-Source-CLI, gepinnt) direkt durch `security-auditor` |
| 12 | `static-analysis` / codeql | ebd. · `149d7b2` | CC BY-SA 4.0 | Programm fehlt, Download gesperrt, Build-Fixes führen `npm install` im Projekt aus | **ablehnen** |
| 13 | `supply-chain-risk-auditor` | ebd. · `149d7b2` | CC BY-SA 4.0 | Code unbedenklich; sendet Paketnamen an osv.dev, deps.dev, scorecard.dev, npmjs.org (hier gesperrt), liest `gh auth token` | **vorerst nicht**. Ersatz: `npm audit`, Lizenzprüfung, Dependabot |
| – | `threejs-sims-house-builder` | ch-bas · `0db3a93` | MIT | Ideenquelle, aber nicht klein: 681 Dateien, ca. 83.000 Zeilen | **nur Referenz**, keine Abhängigkeit, Lizenzhinweis bei Übernahme von Code |

**Lizenzhinweis Trail of Bits:** CC BY-SA 4.0 verlangt bei Weitergabe angepasster Fassungen dieselbe Lizenz. Ob eine Kopie in ein privates Repo schon „Weitergabe" ist, beantwortet der Lizenztext nicht. Mit dem Ersatz in Zeile 11 und 13 stellt sich die Frage nicht.

**Auffälligkeit (nicht übernommen):** Das Trail-of-Bits-Plugin `devcontainer-setup` setzt `bypassPermissions` (`post_install.py:94-109`). Es gehört nicht zur Auswahl und wird nicht verwendet.

## Bereits vorhanden (Account des Betreibers, keine Prüfung nötig)
`design-taste-frontend`, `ui-ux-pro-max`, `modern-web-design`, `gsap-scrolltrigger`, `animate`, `lightweight-3d-effects`, `emil-design-eng`, `apple-design`, `security-and-hardening`, `verification-before-completion`. Sind bereits in den Agenten-Dateien eingetragen.

## Nach Freigabe
1. Freigegebene Dateien unverändert bzw. mit dokumentierten Anpassungen nach `.claude/skills/<name>/`, je eine `QUELLE.md` (Repo, Commit, Lizenz, Änderungen).
2. Vor der Kopie werden die nur per Grep geprüften Dateien der übernommenen Skills vollständig gelesen (u. a. SEO-Referenzen).
3. `skills:` in den Agenten-Dateien ergänzen (`design-system`, `page-builder`, `motion-3d`, `planner-*`, `seo-specialist`).
4. Projektregeln aus Zeile 5 in `CLAUDE.md` (Phase 1, `architect`).
5. Klone in `/tmp` löschen.

## Phase 7: claude-seo-Kopien

Stand: 01.12.2026 · Prüfer: `skill-auditor` (Phase 7, Schritt 0; Freigabe aus Phase 0, Zeile 6–8). Quelle: AgriciDaniel/claude-seo @ `468ed5b0d9e3249394783710e54abb02837e326b`, MIT (Copyright (c) 2026 agricidaniel). Alle Dateien der Kopierliste vollständig gelesen, nichts aus dem Klon ausgeführt. Angepasste Kopien liegen im Scratchpad unter `seo-kopie/<skill>/` (voller Pfad im Bericht); Einspielen nach `.claude/skills/` und Eintrag in `seo-specialist.md` übernimmt der Orchestrator. Details: `docs/agent-reports/7-skill-auditor.md`.

| Skill | Commit | Lizenz | Änderungen | Befunde beim Volllesen |
|---|---|---|---|---|
| `seo-local` (SKILL.md 318 Z., 4 Referenzen 378 Z.) | `468ed5b` | MIT | Projektabschnitt; Skript-, DataForSEO-, FLOW- und Paid-Tool-Teile sowie Statistik-Tabelle raus; BBB/Yelp/FTC/HIPAA/Data Axle → Gelbe Seiten, Das Örtliche, 11880, Betriebsverzeichnis der Handwerkskammer, Bing Places, Apple; § 5b Abs. 3 UWG und Anhang Nr. 23b/23c; kein `aggregateRating` ohne echte, sichtbare Bewertungen; Google-Maps-Einbettung → Link; Branchen auf Home Services reduziert; Pfade auf `references/` | keine Skriptaufrufe, keine versteckten Anweisungen; empfiehlt Google-Maps-iframe und GBP-Widgets (Fremd-Host, `skills/seo-local/SKILL.md:41,83,133`); Review-Velocity-Ziel kann zu Bewertungsdruck verleiten (`:100,281`); Kennzahlen aus US-Marketingstudien ungeprüft (`:19-31`) |
| `seo-schema` (SKILL.md 273 Z., 2 Referenzen 180 Z., Skript 260 Z.) | `468ed5b` | MIT | Projektabschnitt; `parse_html.py --url` → `dist/**/*.html`; LocalBusiness-Vorlage DE (`HomeAndConstructionBusiness`, `addressCountry: "DE"`, `openingHoursSpecification`, `areaServed`, `@id`), neu Service/BreadcrumbList/ProfilePage; `schema/templates.json` nicht übernommen; `hooks/validate-schema.py` als manuelles Skript unter `scripts/` (kein Hook) | Skript: nur Standardbibliothek, kein Netzwerk, kein Subprozess; Hook-Fassung liest stdin-Event und schreibt `hookSpecificOutput` (entfernt); `schema/templates.json:251-255` Produktvorlage mit `aggregateRating`-Platzhaltern, USD-Vorgaben (`:135`, `:187`, `:193`); `skills/seo/references/schema-types.md:80` `${CLAUDE_PLUGIN_ROOT}`-Pfad |
| `seo-technical` (SKILL.md 243 Z., 1 Referenz 85 Z.) | `468ed5b` | MIT | Projektabschnitt; alle Skriptaufrufe, Local-Host-/Proxy-Konfiguration, Chromium-Sandbox, DataForSEO, Google-API, Agentic-Browsing und CVE-Abschnitt raus; Prüfpunkte auf Astro-SSG, `dist/`, `server/headers.mjs`; `cwv-thresholds.md` ohne curl/API-Key/npx | Proxy-Abschnitt nennt Anthropic-Cloud-Sessions und rät, den lokalen Proxy per `CLAUDE_SEO_TRUSTED_PROXIES` als vertrauenswürdig einzutragen (`skills/seo-technical/SKILL.md:282-286`, gestrichen; richtet sich an den Betreiber, keine versteckte Anweisung); `skills/seo/references/cwv-thresholds.md:101-102` curl mit `X-Goog-Api-Key`; CVE-Nummern nicht verifizierbar (`references/stack-cve-exposure.md`, nicht übernommen) |

Ergebnis [belegt]: keine Prompt-Injection, keine Zero-Width-/Bidi-Zeichen (Suche ohne Treffer), keine Werbung in den drei Skills (der skool.com-Footer steht nur im abgelehnten Orchestrator). **Empfehlung: Kopien übernehmen.** Das angepasste Prüfskript wurde nicht ausgeführt (der Hook erlaubt dem Prüfer keine Ausführung); vor der ersten Nutzung einmal gegen `dist/` laufen lassen. Entscheidung trifft der Betreiber.
