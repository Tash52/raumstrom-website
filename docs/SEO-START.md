# Suchmaschinen-Start (SEO)

Stand: 02.12.2026. Diese Anleitung zeigt, was Sie nach der Einrichtung der Website für gute Auffindbarkeit tun. Die Website ist technisch vorbereitet: Titel, Beschreibungen, strukturierte Daten, Sitemap, Vorschaubilder und Querverweise sind eingebaut.

**Ehrlich vorweg:** Einen Platz auf Google kann niemand garantieren. Die Auffindbarkeit wächst über Monate. Sie kommt aus echten Inhalten, einem gepflegten Unternehmensprofil und echten Bewertungen.

## Grundregeln

- **Keine Fake-Bewertungen.** Bewertungen nur von echten Kundinnen und Kunden. Keine Bewertungen selbst schreiben, nicht kaufen, nicht vorauswählen.
- **Keine Seiten ohne eigenen Inhalt.** Eine Regionalseite braucht echte Angaben zum Ort. Austauschbare Seiten für viele Orte schaden mehr als sie nützen.
- **Angaben überall gleich.** Name, Adresse und Telefonnummer (NAP) müssen auf der Website, im Impressum und in allen Verzeichnissen identisch sein.
- **Keine Versprechen.** Keine Aussagen wie „Platz 1“ oder „Festpreis“ in Texten und Verzeichnissen.

## 1. Vor dem Live-Gang: Firmendaten vollständig

Die Firmendaten stehen zentral in `src/content/settings/firma.yaml`. Die Website liest Impressum, Fußzeile, Kontakt und die Angaben für Suchmaschinen (strukturierte Daten) ausschließlich daraus.

- Ergänzen: Name des Unternehmens (Impressum), Adresse, Telefonnummer im Format `+49…`, E-Mail-Adresse, Erreichbarkeit.
- Nach dem Ausfüllen den Launch-Check ausführen:

  ```bash
  npm run check:launch
  ```

- Damit Suchmaschinen die Öffnungszeiten lesen können, bitte im Format `8:00–17:00 Uhr` eintragen.
- Solange ein Feld noch Platzhalter enthält, lässt die Website es in den strukturierten Daten weg. Nach dem Ausfüllen und einem neuen Build erscheinen die Angaben dort automatisch. Die Technik kann das bei Bedarf prüfen.

## 2. Orte für Regionalseiten

- Nur Orte, die Sie tatsächlich bedienen, in `firma.yaml` unter `einzugsgebiet` auf `bestaetigt: true` setzen.
- Erst danach die Seite der Region veröffentlichen. Die Datei liegt in `src/content/regionen/<ort>.md`. Dort steht `entwurf: true`. Auf `entwurf: false` setzen, wenn die Seite fertig ist.
- **Achtung:** Ist eine Regionalseite veröffentlicht, deren Ort nicht bestätigt ist, bricht der Produktions-Build ab. Das ist gewollt.
- Jede Regionalseite braucht eigenen Inhalt. Die Platzhalter darin (Anfahrt, Erfahrungswerte, Referenzen vor Ort, Netzbetreiber) vorher mit echten Angaben füllen.
- Stand heute: Werneck, Gochsheim und Bad Kissingen sind noch dünn. Hier zuerst Inhalte ergänzen.

## 3. Ratgeber

- Die Ratgeber-Artikel liegen als Entwürfe in `src/content/ratgeber/`.
- Vor einer Veröffentlichung:
  - Fachinhalt gegen die Quellen prüfen, die im Kommentar jedes Artikels stehen.
  - Autorin oder Autor bestätigen: Die Website nennt `christian-maul` und `jernar-kassimov`. Beide Angaben brauchen Ihre Bestätigung.
  - Vorgehen bei Asbestverdacht und die Prüfbefugnis für den Prüfservice (DGUV V3) bestätigen lassen.
- Erst dann: Das Flag `ratgeber_anzeigen` in `src/content/settings/features.yaml` auf `true` setzen und pro Artikel `entwurf: false` und das Datum `veroeffentlicht` setzen.
- Hinweis: Auf der Website gibt es noch keinen Link zur Ratgeber-Übersicht in der Navigation. Den braucht die Technik, sobald die Ratgeber live gehen.

## 4. Google: Unternehmensprofil und Search Console

- **Google-Unternehmensprofil** anlegen und bestätigen lassen (Postkarte oder Anruf, je nach Angebot von Google).
  - Kategorie wählen, die zur Hauptleistung passt. Die Kategorie muss zu Ihrer tatsächlichen Tätigkeit passen.
  - Ist keine Kundschaft vor Ort, als **Dienstleistungsgebiet** eintragen, nicht die Firmenadresse als Besuchsadresse.
  - Fotos hochladen: echte Projekte, eigene Fotos.
- **Google Search Console** einrichten. Die Bestätigung erfolgt über einen DNS-Eintrag bei Ihrem Domain-Anbieter. Es wird kein Tracking-Code in die Website eingebaut.
- **Sitemap einreichen.** In der Search Console unter „Sitemaps“ diese Adresse eintragen:

  ```text
  https://raumstrom.de/sitemap-index.xml
  ```

- Nach dem Launch die Indexierung in der Search Console einige Wochen lang beobachten.

## 5. Bing

- **Bing Webmaster Tools** analog zur Search Console einrichten und dieselbe Sitemap einreichen.
- **Bing Places** anlegen, mit denselben Angaben wie beim Google-Profil.

## 6. Weitere Verzeichnisse

Nach dem Launch die Firmendaten in diesen Verzeichnissen eintragen. Immer mit identischem NAP:

- Apple Business
- Gelbe Seiten
- Das Örtliche
- 11880
- Verzeichnis der Handwerkskammer für Unterfranken

Die Links zu Ihren Social-Media-Profilen tragen Sie in `firma.yaml` unter `social` ein. Die Website verknüpft sie für Suchmaschinen.

## 7. Bewertungen

- Nach jedem abgeschlossenen Projekt um eine Bewertung bitten. Alle Anfragen gleich behandeln, niemanden gezielt ausschließen.
- Bewertungen dürfen nur angezeigt werden, wenn sie echt sind.
- Auf der Website werden derzeit keine Bewertungen angezeigt. Das Flag `bewertungen_anzeigen` in `features.yaml` hat noch keine Wirkung, die Anzeige ist nicht gebaut.
- Bei angezeigten Bewertungen ist ein Hinweis nach § 5b UWG nötig. Wording und Form lässt der Rechtstexte-Service prüfen.
- Die Website zeigt keine Gesamtnote (`aggregateRating`) aus Bewertungen. Das bleibt so.

## 8. robots.txt und KI-Crawler

- Im **Staging** (Testfassung) sperrt `robots.txt` alle Suchmaschinen. Das ist gewollt.
- Im **Produktivbetrieb** erlaubt `robots.txt` alle Suchmaschinen. Gesperrt bleibt nur der Bereich `/api/`.
- **Offene Entscheidung:** KI-Dienste wie GPTBot, ClaudeBot oder Google-Extended. Derzeit gibt es keine Regeln für sie. Entscheiden Sie, ob diese Dienste Ihre Seiten lesen dürfen, und sagen Sie es der Technik Bescheid.

## 9. Prüfung nach dem Launch

- Die Startseite im „Rich Results Test“ von Google und im „Schema Markup Validator“ (validator.schema.org) prüfen. Beide Werkzeuge finden Sie über eine Suchmaschine. Die Adresse der Startseite eingeben.
- Eine Ihrer Seiten in Messengern teilen. Das Vorschaubild erscheint dann. Die Vorschaubilder entstehen automatisch im Build.
- Die Logo-Datei ist derzeit ein Entwurf. Vor dem Live-Gang durch das endgültige Logo ersetzen (siehe `docs/LAUNCH-CHECKLISTE.md`). Die Vorschaubilder ändern sich dann mit.
