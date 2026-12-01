# Phase 7: content-writer

Branch: `worktree-agent-ab85cdb7f8045a11b` (nicht gepusht). Nur `src/content/` (ohne settings/legal) plus `PLATZHALTER.md` und dieser Bericht.

## Geändert
- 6 Ratgeber-Entwürfe (`entwurf: true`, `veroeffentlicht` leer) mit den Vertrags-IDs: `hinter-der-wand-altbau`, `installationszonen-din-18015-3`, `renovierungsreihenfolge-wohnungskauf`, `wallbox-anmelden-netzbetreiber`, `dguv-v3-ladepunkte-pruefen`, `vinyl-laminat-parkett`. Antwort am Abschnittsanfang, `quellen[]` (https) und Quellen-Kommentar, `leistungen[]` wie im Vertrag. Autor: `jernar-kassimov` (Elektro-Themen) bzw. `christian-maul`; Zuschreibung vor Veröffentlichung von den Personen bestätigen lassen.
- 9 Regionentexte überarbeitet (alle `entwurf: true`, meta_title ≤ 60, meta_description ≤ 155): je Ort eigene, belegte Fakten, Betreiberwissen und Anfahrt als Platzhalter. Neu belegt: Bergrheinfeld (Umspannwerk Bergrheinfeld/West, SuedLink-Konverter, vorher leer), Schweinfurt (Stadtwerke als Netzbetreiber im Stadtgebiet), Gerolzhofen (Altstadt als Ensemble in der Denkmalliste). Swap-Test: Orts-Fakten sind nicht austauschbar. Werneck bleibt dünn (wenig belegbares Material), siehe offen.
- `pages/raumplaner.md`, `pages/start.md`: Planer-Stand (Gestaltung, Stilpakete, Elektro mit Zonenhinweis und Stückliste, Versand mit PDF-Zusammenfassung und Eingangsbestätigung). IDs unverändert, Hinweistexte nennen Visualisierung/unverbindlich wie `HINWEIS_PLANUNG`.
- FAQ `elektro-bohren` (Leistung elektro-modernisierung, dort eingetragen).

## Geprüft
`npm run scan:wording` ohne Funde; `npm run platzhalter` (PLATZHALTER.md aktualisiert, 139 offene Punkte); `npm run check` 0 Fehler; `npm test` 656/656; `npm run build:staging` erfolgreich. Hinweis: Im Worktree unter `.claude/` schlägt `astro sync` mit „Tsconfig not found astro/tsconfigs/strict“ fehl (Vite-Auflösung, unabhängig vom Inhalt); Prüfläufe daher in einer Kopie außerhalb von `.claude/`.

## CTA „Raumplaner öffnen“ (gegengelesen, kein Markup geändert)
`index.astro` (Hero und Abschluss) und `CtaBand.astro` verlinken `/raumplaner/` einheitlich. Der Standardtext in `CtaBand.astro` („Skizzieren Sie Ihren Raum vorab im Raumplaner …“) passt noch. Vorschlag (offen, page-builder): Label unverändert lassen; optional Standardtext um „gestalten und an uns senden“ ergänzen.

## Offen / Risiken
- Recherche: `gesetze-im-internet.de` war per Fetch/curl nicht erreichbar (Proxy), baunetzwissen u. a. nicht erlaubt. Alle Fachaussagen stammen aus Suchtreffern (Sekundärquellen), jeweils im Quellen-Kommentar vermerkt. Vor Veröffentlichung gegen Primärquellen prüfen: DIN 18015-3 Zonenmaße (Außenwandzonen bewusst weggelassen), NAV § 19 / § 14a EnWG (4,2-kW-Grenze nicht genannt), DGUV V3 Fristen (Artikel-URLs 787/829 auf publikationen.dguv.de nicht geöffnet, Zuordnung unbestätigt), Parkett/Vinyl-Aussagen (Händlerratgeber).
- Betreiberfragen: Parkett (kein Gewerk in `gewerke.yaml`), Vorgehen bei Asbestverdacht, Sanitär/Heizung in der Koordination, Prüfbefugnis für DGUV-Prüfservice (`pruefservice-dguv-v3` ist `eigen`), Netzbetreiber je Ort, Anfahrt/Referenzen je Region.
- FAQ `elektro-bohren` enthält einen sichtbaren Platzhalter auf einer veröffentlichten Leistungsseite (wie schon `pruef-frist`); Launch-Check zählt ihn.
- Regionen werden erst mit `bestaetigt: true`/`entwurf: false` sichtbar; Werneck braucht vorher Betreiber-Input.
- Gebäudeenergiegesetz-Pflichten beim Eigentümerwechsel bewusst nicht aufgenommen (Rechtslage in den Quellen uneinheitlich, GEG/GModG).
