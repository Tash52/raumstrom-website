# 9 content-writer: Gewerke Sanitär/Heizung und Parkett (02.12.2026)

Geändert:
- settings/gewerke.yaml (Ausnahme, sonst architect): `parkett`, `sanitaer-heizung`, je partner, hinweis_hwk_geprueft false. `bodenbelag` (Vinyl, Laminat, Teppich) bleibt unverändert eigen, da Parkett jetzt eigenes Gewerk ist.
- leistungen: bad-fliesen (+sanitaer-heizung, Platzhalter ersetzt, Abschnitt "Sanitär und Heizung", Meta), boden (+parkett, Abschnitt Parkett, Meta/Kurztext), komplettrenovierung (+parkett, +sanitaer-heizung), wohnung-bezugsfertig (+beide).
- ratgeber: vinyl-laminat-parkett und renovierungsreihenfolge-wohnungskauf (zwei Platzhalter ersetzt).
- pages fuer-zuhause, fuer-unternehmen, ueber-uns, partner; faq wer-fuehrt-aus; neu faq/bad-sanitaer.yaml.
- Partner-Hinweis nur über partnerHinweis(); kein fester Text.

Prüfung: platzhalter, scan:wording, npm test, npm run check, build:staging grün. dist/client: bad-fliesen und komplettrenovierung nennen Plural-Hinweis und beide Gewerke; boden hat nur ein Partner-Gewerk (parkett), daher korrekt Singular "unseren Meister-Partnerbetrieb". Platzhalter-Datei enthält keine neuen offenen Punkte.

Offen für legal-compliance (nicht geändert):
- legal/agb.md:45 listet zulassungspflichtige Gewerke fest (ohne Sanitär/Heizung, Parkett); legal/impressum.md:75 nennt Beispiele (Elektro, Fliesen, P…). Ergänzen oder auf gewerke.yaml umstellen.
- Parkettleger ist laut 2-legal-compliance Anlage A (Nr. 46); Sanitär/Heizung ebenfalls zulassungspflichtig: Partner-Eintragung klären, HWK-Prüfung steht aus.
- pages/leistungen.md/partner.md: Partnerbedarf (Sanitär/Heizung, Parkett) ergänzt, Betreiber bestätigt.
- Fliesen-Ratgeber/Regionen mit Gewerke-Aufzählung: nicht gefunden.
