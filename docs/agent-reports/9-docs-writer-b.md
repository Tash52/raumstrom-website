# Phase 9 · docs-writer B

Branch: `worktree-agent-aaafea0e90aca0861` (lokal, nicht gepusht). Auftrag: Briefing 11 bis 13, Übergabe „Phase 9: Schritte“. Stand: 02.12.2026.

## Geändert und neu

- `docs/LAUNCH-CHECKLISTE.md` (neu): Abhak-Liste nach Briefing 13 mit Zuständigkeiten (Betreiber, Technik, Rechtsprüfung). Enthält alle geforderten Punkte: Mail-DNS (SPF/DKIM/DMARC, `DKIM_SELECTOR`), getrennte Secrets, `TRUST_PROXY` und Proxy-Header, erster `docker build` und Lauf unter Last (Speicher, `oom_kill`), Digest-Gegenprüfung Node und Mailpit, ZAP-Baseline mit Docker-Befehl, `check:launch`, HSTS-Preload als Entscheidung, Rechtstexte, HWK-Prüfung, Mistral (Flag, Key, AVV, Datenschutz), `security.txt`, Logo, Google/Search Console/Bing, Sicherungs-Branches, Dependabot.
- `docs/SEO-START.md` (neu): aus den Stichpunkten in `7-seo-specialist.md`, gegen Dateien geprüft.
- `docs/DEPLOYMENT.md` (umgeschrieben): verständlich gegliedert, Fakten erhalten (Speicher, Proxy, Digest-Pflege, Secrets, Launch-Check). Korrigiert: Launch-Check-Ausgabe, `LAUNCH_SECRETS` erlaubt `laufzeit` oder leer.
- `docs/TREND-UPDATE.md` (überarbeitet): Korrekturen siehe unten.
- `docs/ANALYTICS.md` (neu): heutiger Stand, Warum-Hinweise, drei Wege (Server-Logs, selbst gehostet, extern nicht vorgesehen), Vorgehen später. Nichts eingebaut.
- `docs/README.md` (neu): Übersicht aller Betreiber-Dokus aus der DoD-Liste, Reihenfolge bis zum Launch, Befehle.
- Keine Screenshots: Die Aufträge 1 bis 6 brauchen keine. `docs/img/` nicht angelegt, `docs/img/anleitung/` nicht angefasst.

## Geprüft

- `npm run scan:wording`: grün. `npm test`: 56 Dateien, 723 Tests grün, Hook-Tests 7/7.
- `npm run check:launch` (offline, `LAUNCH_DNS=aus`): 139 offene Punkte, 0 Fehler. Mit Netz (Live-DNS für raumstrom.de): **SPF und DMARC fehlen**, DKIM nicht geprüft (kein `DKIM_SELECTOR`).
- `npm run trend-schema -- --check`: aktuell.
- Fakten gegen Code: Secrets und Env-Regeln (`server/env.mjs`), Proxy-Header (`server/proxy.mjs`), Timeouts (`server/server.mjs`), Dockerfile, `compose.prod.yml`, `.dockerignore`, CSP (`server/csp.mjs`), HSTS (`server/headers.mjs`), Keystatic nur in dev (`astro.config.mjs`), Trend-Schema und Planer-Begriffe (`src/lib/materials/stilpakete.ts`, `muster.ts`).

## Korrekturen in TREND-UPDATE (gegen Code)

- Planer-Überschrift lautet „Ideenlos? Stilpakete <Saison>“, nicht „Trends <Saison>“.
- Paket erscheint nur mit `aktiv: true` und `gueltig_ab` ≤ Build-Datum.
- `wandfarben`: Schema verlangt mindestens eine Farbe; „2 bis 4“ ist nur Empfehlung.
- Elektro-Paketnamen (Basis, Komfort, Smart, Komfort Plus) prüft der Code nicht.
- Keystatic-Sammlung „Stilpakete (Trends)“ ergänzt.

## Offen, nicht in meinem Ordner (an Eigentümer melden)

- `src/lib/schemas/trend.ts` (architect): Kommentar „the site shows Trends <saison>“ stimmt nicht. Die Anzeige ist „Ideenlos? Stilpakete <saison>“ in `src/islands/planner/gestalten/Panel.tsx:151`.
- Flags ohne Wirkung: `consent_manager` (keine Komponente), `bewertungen_anzeigen` (nirgends ausgewertet). Die Dokus sagen das jetzt ausdrücklich.
- Grundriss-KI: keine Bedienoberfläche (bekannt), daher Flag vorerst aus lassen. Dokumentiert.
- Remote-Branches auf origin: alle sieben `wip/phase…`-Branches aus der Übergabe existieren noch, dazu `phase-3-motion` und `dependabot/docker/node-22.23.5-bookworm-slim` (Node-Update, offen). Löschen nur über GitHub bzw. durch den Betreiber.
- Node-Digest (`docker buildx imagetools inspect`) und Mailpit-Digest konnten hier nicht gegengeprüft werden (Docker Hub nicht freigegeben). Als Betreiber-Punkt in Checkliste und Deployment.
- `docs/README.md` verlinkt `ANLEITUNG-BEARBEITEN.md`, das der parallele docs-writer anlegt. Beim Merge prüfen, dass die Datei vorhanden ist.
- `PLATZHALTER.md` nicht verändert (nicht in diesem Auftrag).

## Offen beim Betreiber (aus Übergabe übernommen)

Vertragsmodell und HWK-Abgrenzung, Sanitär/Heizung und Parkett, Rechtsform/Register, Kleinunternehmer, Beschäftigtenzahl, Hoster/SMTP/Mistral-AVV, Logo, `security.txt`-Kontakt, Angebotsfrist, Einzugsgebiet bestätigen, Regionen und Ratgeber-Autoren, KI-Crawler in `robots.txt`.
