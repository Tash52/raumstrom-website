# Trend-Update: Stilpakete pflegen

Stand: 02.12.2026. Ein Stilpaket ist eine Farb- und Materialidee für einen Raum oder die ganze Wohnung. Im Raumplaner klickt man es an, dann setzt der Planer Wandfarbe, Boden, Fliesen, Decke und einen Elektro-Vorschlag. Alles bleibt danach einzeln änderbar.

## Was Sie wissen müssen

- **Jedes Paket ist eine Datei** unter `src/content/trends/<name>.json`. Der Dateiname dient als interne Kennung. Bitte ohne Umlaute und Leerzeichen wählen (z. B. `japandi.json`).
- **Pflegen Sie die Pakete in Keystatic.** Dort heißt die Sammlung „Stilpakete (Trends)“. Keystatic öffnen Sie lokal mit `npm run dev`, Adresse `http://localhost:4321/keystatic`.
- **Änderungen nur als Pull Request.** Neue oder geänderte Pakete kommen nie direkt auf den Hauptstand (`main`). Sie werden geprüft und dann freigegeben. Dasselbe gilt für die regelmäßige Aktualisierung, z. B. monatlich.
- **Veraltete Pakete nicht löschen,** sondern auf `aktiv: false` setzen. So bleibt die Historie erhalten.

## Wann ein Paket im Raumplaner erscheint

Ein Paket erscheint nur, wenn beide Bedingungen zutreffen:

- `aktiv` ist `true`, und
- `gueltig_ab` liegt nicht in der Zukunft (Datum im Format JJJJ-MM-TT, bezogen auf den Tag des letzten Builds).

Die Überschrift im Raumplaner lautet „Ideenlos? Stilpakete <Saison>“. Die Saison übernimmt der Planer aus dem Feld `saison` des ersten angezeigten Pakets. Achten Sie deshalb darauf, dass alle sichtbaren Pakete dieselbe Saison tragen.

Die Änderungen wirken erst nach einem neuen Build und Start des Servers.

## Felder

- `name`: Titel des Pakets, z. B. „Japandi“.
- `beschreibung`: ein bis zwei Sätze Stilbeschreibung, sachlich und auf Deutsch.
- `gueltig_ab`: Datum, ab dem das Paket erscheint, z. B. `2026-11-01`.
- `saison`: z. B. `2026/27`. Es sind nur die Formen `JJJJ` oder `JJJJ/JJ` erlaubt.
- `trend_quelle_notiz`: interne Notiz mit Quellen und Abrufdatum. Sie erscheint nicht auf der Website.
- `aktiv`: `true` oder `false`.
- `wandfarben`: Liste mit Namen und Farbcode. Es muss mindestens eine Farbe geben. Üblich sind zwei bis vier. Jede Farbe braucht einen **eigenen, neutralen Namen** (z. B. „Haferweiß“) und einen Hex-Wert im Format `#RRGGBB` (z. B. `#EDE7DC`). Keine Marken-, RAL-, NCS- oder Pantone-Namen und keine Herstellernamen.
- `putz_tapete`:
  - `art`: genau eines von `putz`, `tapete`, `farbe`.
  - `beschreibung`: beginnt mit einem der festen Begriffe unten.
- `boden`:
  - `material`: genau eines von `vinyl`, `laminat`, `parkett`, `fliese`, `teppich`.
  - `farbton`: Name und Hex-Wert.
  - `verlegemuster` (optional): fester Begriff unten.
- `fliesen` (optional, nur wenn das Paket Fliesen hat):
  - `format`: fester Begriff unten.
  - `farbe`: Name und Hex-Wert.
  - `verlegemuster` (optional): fester Begriff unten.
  - `fuge` (optional): Hex-Wert der Fugenfarbe.
- `deckenlicht`:
  - `art`: frei formuliert, z. B. „Spots dimmbar“.
  - `farbtemperatur_k`: ganze Zahl von 1800 bis 6500. Beispiele: 2700 warmweiß, 3000 neutralwarm.
- `elektro_vorschlag`:
  - `paket`: Name des Elektro-Pakets. Üblich sind „Basis“, „Komfort“, „Smart“ und „Komfort Plus“.
  - `punkte`: Liste kurzer Sätze, mindestens einer.

## Feste Begriffe

Der Planer erkennt nur diese Begriffe. Alles andere wird nicht übernommen oder fällt auf einen Standard zurück.

- `fliesen.format`: „30×60“, „60×60“, „60×120“, „120×120“, „7,5×15 Metro“, „Hexagon“, „Mosaik“, „Zellige-Optik“.
- `verlegemuster` (Boden und Fliesen): Halbverband, Drittelverband, Kreuzfuge, Diagonal, Fischgrät, Chevron, vertikal gestapelt. Nur beim Boden zusätzlich Landhausdiele.
- `putz_tapete.beschreibung` beginnt mit einem dieser Begriffe: Glattputz Q3, Glattputz Q4, Rauputz, Kalkputz, Lehmputz, Betonoptik, Mikrozement, Raufaser, Vlies glatt, Strukturvlies, Glasfaser, Mustertapete, Wandfarbe.

Der Elektro-Vorschlag nutzt Freitext. Der Code prüft die Namen des Elektro-Pakets nicht. Bitte nur die oben genannten Namen verwenden, damit alle Pakete gleich klingen.

Verboten sind außerdem: Kameras, Alarm- oder „Sicherheitstechnik“-Begriffe, Superlative („beste“, „Nr. 1“, „Top“) und Festpreise. Die Klingel nur als Audio nennen.

## Ablauf eines Updates

1. Bestehendes Paket in Keystatic öffnen oder ein neues anlegen.
2. Felder nach der Liste oben ausfüllen. Farben nur mit eigenen, neutralen Namen.
3. Prüfen. Diese Befehle im Projektordner ausführen:

   ```bash
   npm run scan:wording
   ```

   ```bash
   npm test
   ```

   Der Wortlaut-Scan meldet verbotene Begriffe. Die Tests lesen alle Pakete aus dem Ordner und prüfen, ob der Planer ihre Begriffe zuordnen kann.

4. Ein Build prüft jedes Paket zusätzlich gegen das Schema. Ein fehlerhaftes Paket bricht den Build mit einer Fehlermeldung ab.
5. Änderung als Pull Request einreichen (die Technik oder der Dienstleister legt ihn an). Erst nach der Freigabe wird sie veröffentlicht.

## Hinweis zum Schema

Die Datei `src/content/trends/_schema.json` wird aus dem Schema im Code erzeugt. Sie ist nicht Teil der Pflege und wird nur geändert, wenn sich das Schema im Code ändert. Ob sie noch stimmt, prüft dieser Befehl:

```bash
npm run trend-schema -- --check
```

Eine Ausgabe „Trend-Schema aktuell.“ bedeutet: alles in Ordnung.
