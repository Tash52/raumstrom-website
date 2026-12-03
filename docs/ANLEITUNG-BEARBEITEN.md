# Anleitung: Website von RAUMSTROM bearbeiten

Diese Anleitung ist für Sie als Betreiber. Sie brauchen keine Programmierkenntnisse. Jeder Befehl steht in einem eigenen Kasten. Sie kopieren ihn und fügen ihn in das Terminal ein, dann drücken Sie Enter.

Pflege: `docs-writer`. Stand: Dezember 2026.

**Wichtig vorab:** Diese Anleitung beschreibt nur die Bedienung. Rechtliche Texte (Impressum, Datenschutz, AGB, Widerruf, Barrierefreiheit) müssen vor der Veröffentlichung von einem Rechtstexte-Service mit Abmahnschutz oder von einem Anwalt geprüft werden. Die Werbeformulierungen zu den Gewerken prüft die Handwerkskammer für Unterfranken.

---

## Inhalt

1. Was Sie brauchen
2. Projekt holen und starten
3. Keystatic öffnen
4. Firmendaten und Feature-Flags
5. Seitentexte, Leistungen und FAQ
6. Team
7. Referenzen
8. Regionen und Ratgeber
9. Gewerke-Matrix
10. Stilpakete (Trends)
11. Rechtstexte (nicht über Keystatic)
12. Platzhalter
13. Prüfen mit `npm run check:launch`
14. Speichern und veröffentlichen
15. Wenn etwas nicht klappt

---

## 1. Was Sie brauchen

- Einen Computer mit Windows, macOS oder Linux.
- **Node.js**, Version 22.23.4 oder neuer (so steht es in `package.json` unter `engines`).
- **Git** zum Speichern und Hochladen der Änderungen.
- Einen Texteditor für die Rechtstexte, zum Beispiel Visual Studio Code oder den Editor Ihres Systems.
- Zugang zum Git-Repository. Das Repository ist privat. Sie brauchen ein GitHub-Konto mit Zugriff. Die Adresse lautet `https://github.com/Tash52/raumstrom-website` (siehe Abschnitt 2.1).

**Node.js prüfen.** Öffnen Sie ein Terminal. Unter Windows heißt es „PowerShell“ oder „Eingabeaufforderung“. Unter macOS heißt es „Terminal“. Geben Sie diesen Befehl ein:

```bash
node -v
```

Es erscheint eine Zahl wie `v22.23.5`. Ist die Zahl kleiner als 22.23.4, installieren Sie Node.js neu von der offiziellen Seite nodejs.org.

**Git prüfen:**

```bash
git --version
```

---

## 2. Projekt holen und starten

### 2.1 Projekt herunterladen

Das Repository ist privat. Sie melden sich dafür mit dem GitHub-Konto des Betreibers an.

Wechseln Sie in den Ordner, in dem das Projekt liegen soll. Dann laden Sie es herunter:

```bash
git clone https://github.com/Tash52/raumstrom-website
```

Beim ersten Mal fragt Git nach Ihrer Anmeldung bei GitHub. Geben Sie Ihren Benutzernamen ein. Ihr GitHub-Passwort wird dafür nicht mehr angenommen. Verwenden Sie stattdessen ein persönliches Zugangstoken (Token) von GitHub. Alternativ melden Sie sich über die Anmeldefunktion von **GitHub Desktop** an und klonen das Repository dort über **File > Clone repository**. Das Programm kümmert sich dann um die Anmeldung.

Danach wechseln Sie in den neuen Ordner `raumstrom-website`:

```bash
cd raumstrom-website
```

### 2.2 Abhängigkeiten installieren

Dieser Befehl lädt die benötigten Bausteine herunter. Er braucht etwas Zeit und nur einmal pro Computer, bzw. nach einer Aktualisierung des Projekts:

```bash
npm ci
```

### 2.3 Entwicklungsserver starten

```bash
npm run dev
```

Lassen Sie dieses Terminalfenster offen, solange Sie arbeiten. Im Terminal erscheint die Adresse der Website. Öffnen Sie in Ihrem Browser:

- Website: http://localhost:4321
- Bearbeitungsoberfläche: http://localhost:4321/keystatic

Die Adresse `localhost` bedeutet: Die Seite läuft nur auf Ihrem eigenen Computer. Niemand sonst sieht sie. Die Bearbeitungsoberfläche gibt es nur in diesem Modus, im veröffentlichten Internetauftritt ist sie nicht erreichbar.

Den Entwicklungsserver beenden Sie so: Klicken Sie in das Terminalfenster, in dem er läuft, und drücken Sie **Strg + C** (auf dem Mac **Control + C**). Danach ist der Server aus.

---

## 3. Keystatic öffnen

Keystatic ist die Oberfläche, in der Sie Texte und Bilder ändern. Sie öffnen sie unter http://localhost:4321/keystatic. Es gibt keinen Login, weil sie nur auf Ihrem Computer läuft.

![Startseite von Keystatic mit allen Bereichen links](img/anleitung/ks-dashboard.webp)

Links stehen zwei Gruppen:

- **Collections** (Sammlungen): viele Einträge, zum Beispiel Team, FAQ, Leistungen. Sie legen neue Einträge an oder bearbeiten bestehende.
- **Singletons** (Einzelseiten): je eine Datei, zum Beispiel Firmendaten, Feature-Flags, Gewerke-Matrix.

Jede Änderung wird erst gespeichert, wenn Sie oben rechts auf **Save** klicken. Keystatic schreibt die Änderung dann direkt in eine Datei im Projektordner.

---

## 4. Firmendaten und Feature-Flags

### 4.1 Firmendaten

Klicken Sie links auf **Firmendaten**.

![Formular Firmendaten mit Platzhaltern](img/anleitung/ks-firma.webp)

Hier stehen alle Angaben, die Impressum, Fußzeile, Kontaktseite und E-Mails verwenden. Die Angaben stehen nur an dieser einen Stelle. Die Datei dafür heißt `src/content/settings/firma.yaml`.

So gehen Sie vor:

1. Suchen Sie das Feld.
2. Löschen Sie den ganzen Text `[[PLATZHALTER: …]]`.
3. Tragen Sie den echten Wert ein.
4. Klicken Sie auf **Save**.

Wichtige Regeln:

- **Register:** Ist die Gesellschaft nicht im Register eingetragen, lassen Sie die drei Felder Registerart, Gericht und Nummer leer.
- **Rechtsform, Name des Unternehmens (Impressum), Steuer:** Diese Angaben tragen Sie nach der Gewerbeanmeldung ein. Die Rechtsform steht bisher als Annahme „GbR“. Bestätigen oder ändern Sie sie. Die Schritte stehen in `docs/LAUNCH-CHECKLISTE.md`, Abschnitt A.
- **Handwerk, Installateurverzeichnis:** Setzen Sie das Kästchen „Eintrag ins Installateurverzeichnis … bestätigt“ erst, wenn der Eintrag beim Netzbetreiber vorliegt.
- **Versicherung (optional):** Der Betreiber hat entschieden, im Impressum keine Versicherungsangabe zu machen. Lassen Sie dann alle vier Felder leer. Füllen Sie sie nur aus, dann alle vier.
- **Verantwortlich nach § 18 Abs. 2 MStV:** Name und Anschrift der Person, die für die redaktionellen Inhalte verantwortlich ist.
- **USt-IdNr. und W-IdNr.:** Haben Sie keine, lassen Sie das Feld leer.
- **Einzugsgebiet:** Jeder Ort in der Liste hat das Kästchen **„Ort wird tatsächlich bedient“**. Solange das Kästchen nicht gesetzt ist, zeigt der Launch-Check den Ort als offenen Punkt. Der Produktions-Build bricht dann ab. Für jeden Ort gibt es deshalb zwei Wege:
  - **Sie bedienen den Ort wirklich:** Setzen Sie das Kästchen. Bestätigte Orte erscheinen im Footer, in den Angaben für Suchmaschinen und als Regionsseite (siehe Abschnitt 8).
  - **Sie bedienen den Ort nicht:** Löschen Sie den Ort aus der Liste. Das Kästchen einfach offen zu lassen, reicht dafür nicht. Bestätigen Sie auch keinen Ort nur, damit der Launch-Check durchläuft. Die Angaben auf der Website müssen stimmen.
  - Ein gelöschter Ort braucht eine Entscheidung zur Regionsseite (Abschnitt 8.1).
- **Domain:** Tragen Sie die Domain ohne „https://“ ein.

### 4.2 Feature-Flags

Klicken Sie links auf **Funktionen (Feature-Flags)**.

![Feature-Flags als Kästchen](img/anleitung/ks-features.webp)

Ein Kästchen mit Häkchen bedeutet: Die Funktion ist aktiv. Die Felder heißen:

| Kästchen | Bedeutung |
|---|---|
| KI-Grundrissanalyse (Modus B) | Aktiviert die KI-Grundrisserkennung. Sie braucht zusätzlich einen Schlüssel auf dem Server. Ohne Schlüssel bleibt sie aus, auch wenn das Kästchen gesetzt ist. Die Schritte zum Einschalten stehen in `docs/DEPLOYMENT.md`, Abschnitt 7. |
| Bewertungen anzeigen | Zeigt Bewertungen an. |
| Referenzen anzeigen | Zeigt die Referenzen an. Zum Launch bleibt das Kästchen aus, weil es noch keine echten Referenzen gibt. |
| Ratgeber anzeigen | Zeigt die Ratgeber an (siehe Abschnitt 8). Zum Launch bleibt das Kästchen aus. |
| Team auf „Über uns“ anzeigen | Zeigt das Team auf der Seite „Über uns“. Ist das Kästchen aus, erscheint dort kein Team. Zum Launch bleibt es aus, weil es noch keine Fotos gibt. |
| Consent-Manager aktiv | Schaltet die Einwilligungsverwaltung ein. |

Setzen Sie ein Kästchen nur, wenn der Inhalt dazu geprüft ist.

Ausgeblendete Inhalte blockieren den Launch-Check nicht. Ihre offenen Punkte stehen in `PLATZHALTER.md` unter „Bei Aktivierung offen“.

---

## 5. Seitentexte, Leistungen und FAQ

### 5.1 Seitentexte

Klicken Sie links auf **Seitentexte**. Hier finden Sie die Texte der einzelnen Seiten, zum Beispiel Startseite oder „Für Zuhause“.

![Liste der Seitentexte](img/anleitung/ks-seitentexte.webp)

Wichtige Felder:

- **SEO-Titel:** höchstens 60 Zeichen.
- **SEO-Beschreibung:** höchstens 155 Zeichen. Keystatic zeigt die Grenze als Hinweis an.
- **Abschnitte:** jeder Abschnitt hat eine Überschrift und einen Text. Die Reihenfolge ist die Reihenfolge auf der Seite.
- **Entwurf:** Ist das Kästchen gesetzt, geht die Seite nicht online. Entfernen Sie den Haken erst, wenn der Text fertig und geprüft ist.

### 5.2 Leistungen

Unter **Leistungen** stehen die einzelnen Leistungen. Wichtige Felder:

- **Kurzbeschreibung** und **Ablauf** (Schritte mit Titel und Text).
- **Gewerke:** Hier wählen Sie nur IDs aus der Gewerke-Matrix (Abschnitt 9). Eine unbekannte ID bricht den Build ab.
- **FAQ:** Hier verknüpfen Sie Fragen aus der FAQ-Liste.

Ist ein Gewerk als Partnerbetrieb eingetragen, erscheint der passende Hinweis auf der Leistungsseite automatisch. Den Hinweistext müssen Sie nicht schreiben.

### 5.3 FAQ

Unter **FAQ** pflegen Sie die häufigen Fragen. Die Antwort beginnt mit der Kernaussage. FAQ-Einträge haben kein Entwurf-Kästchen. Prüfen Sie den Text deshalb vor dem Speichern.

---

## 6. Team

Klicken Sie links auf **Team**.

Zum Launch gibt es keine Fotos, und das Team entfällt auf der Seite „Über uns“. Der Schalter „Team auf „Über uns“ anzeigen“ (Abschnitt 4.2) bleibt dafür aus. Die Einträge bleiben erhalten. Wenn Sie das Team später zeigen, setzen Sie das Kästchen. Ohne Foto zeigt die Seite eine Illustration.

![Liste des Teams](img/anleitung/ks-team.webp)

Öffnen Sie einen Eintrag. Die Felder:

![Eintrag eines Teammitglieds](img/anleitung/ks-team-item.webp)

- **Name**, **Rolle**, **Kurztext**: Pflichtangaben für die Teamseite.
- **Reihenfolge**: kleine Zahl steht weiter vorn.
- **Foto (optional)**: Wählen Sie ein Bild. Keystatic legt es im Ordner `src/assets/team/` ab.
- **Alternativtext zum Foto**: Beschreiben Sie das Bild kurz, zum Beispiel „Portrait von Christian Maul, lächelnd, helles Hemd“. Ohne Foto steht an dieser Stelle die Illustration im Markendesign.

Ohne Foto sieht die Teamseite trotzdem vollständig aus. Sie können Fotos also später nachreichen.

Hinweis: Solange kein Foto da ist, darf der Alternativtext **leer bleiben**. Löschen Sie dann den Platzhalter-Text und lassen Sie das Feld leer. Ein leerer Alternativtext ist in Ordnung, weil es kein Bild gibt, das beschrieben werden müsste. Sobald Sie ein Foto hochladen, tragen Sie den Alternativtext ein.

Hinweis zum Kurztext: Nennen Sie keine früheren oder aktuellen Arbeitgeber der Gründer.

---

## 7. Referenzen

Klicken Sie links auf **Referenzen**.

![Liste der Referenzen](img/anleitung/ks-referenzen.webp)

Wichtige Regeln:

- **Bilder:** Laden Sie nur eigene Fotos echter Projekte hoch. Jedes Bild braucht einen Alternativtext.
- **Illustrativ:** Das Kästchen **„Illustrativer Platzhalter“** steht standardmäßig auf Ja. Die Website kennzeichnet solche Beispiele dann sichtbar als Beispiel. Setzen Sie es nur auf Nein, wenn der Eintrag ein echtes Projekt mit Einverständnis des Auftraggebers zeigt.
- **Entwurf:** Ist das Kästchen gesetzt, geht der Eintrag nicht online.

Die Beispiele im Projekt sind keine realen Projekte. Ersetzen Sie sie erst, wenn Sie eine echte Referenz mit Einverständnis haben.

---

## 8. Regionen und Ratgeber

### 8.1 Regionen

Klicken Sie links auf **Regionen**.

![Liste der Regionen](img/anleitung/ks-regionen.webp)

Eine Regionsseite beschreibt einen Ort aus dem Einzugsgebiet, zum Beispiel Schweinfurt. Schalten Sie sie nur frei, wenn alle folgenden Punkte stimmen:

1. Der Ort steht in den Firmendaten mit dem Kästchen **„Ort wird tatsächlich bedient“**.
2. Der Eintrag hat eigenen Inhalt, keine Platzhalter bei Besonderheiten und Anfahrt.
3. Das Kästchen **Entwurf** ist entfernt.

Ein Ort, der nicht bestätigt ist, hält den Launch-Check und damit den Produktions-Build an. Das ist gewollt. Prüfen Sie dann die Liste im Abschnitt 4.1: Bedienen Sie den Ort, bestätigen Sie ihn. Bedienen Sie ihn nicht, löschen Sie ihn aus der Liste.

Gehört zu einem gelöschten Ort eine Regionsseite, muss diese Seite auf **Entwurf** bleiben. Sie können den Eintrag auch löschen. Steht die Seite auf „veröffentlicht“, ohne dass der Ort in der Liste bestätigt ist, bricht der Build ab.

### 8.2 Ratgeber

Klicken Sie links auf **Ratgeber**.

![Liste der Ratgeber](img/anleitung/ks-ratgeber.webp)

Ein Ratgeber erscheint nur, wenn beides stimmt:

- Das Feature-Flag **Ratgeber anzeigen** ist gesetzt (Abschnitt 4.2).
- Das Kästchen **Entwurf** ist entfernt.

Die Angabe **Autor** ist optional. Lassen Sie das Feld leer, steht dort „Redaktion RAUMSTROM“. Nennen Sie Quellen mit Links (https). Die Fachangaben in den Ratgebern sind vor einer Veröffentlichung gegen Primärquellen zu prüfen, zum Beispiel gegen die DIN-Norm, gesetze-im-internet.de und die Angaben des Netzbetreibers. Prüfen Sie das bitte, bevor Sie den Entwurf entfernen. Zum Launch sind die Ratgeber ausgeblendet.

---

## 9. Gewerke-Matrix

Klicken Sie links auf **Gewerke-Matrix**.

![Gewerke-Matrix](img/anleitung/ks-gewerke.webp)

Jedes Gewerk hat vier Angaben:

- **ID:** nicht ändern. Leistungen verweisen darauf.
- **Name:** der Anzeigename.
- **Ausführung:**
  - **eigen**: RAUMSTROM führt das Gewerk selbst aus.
  - **partner**: Ein Meister-Partnerbetrieb führt es aus. Die Website zeigt dann an der Leistung den Hinweis „Ausführung durch unseren Meister-Partnerbetrieb“ bzw. im Plural „Ausführung durch unsere Meister-Partnerbetriebe“. Den Text ändern Sie nicht.
- **Formulierung von der HWK geprüft:** Setzen Sie das Kästchen erst, wenn die Handwerkskammer für Unterfranken die Formulierung geprüft hat.

Unter der Liste steht das Kästchen **„Auf die HWK-Prüfung der Formulierungen bewusst verzichtet (Risiko trägt der Betreiber)“**. Es ist gesetzt. Dadurch blockiert die fehlende Prüfung den Launch nicht mehr. `npm run check:launch` zeigt sie nur noch als Hinweis. „Von der HWK geprüft“ wird dadurch nicht angekreuzt.

Die Elektro-Gewerke (Elektroinstallation, Wallbox-Installation, Zählerschrank) stehen auf **eigen**. Ändern Sie diese Angaben nur nach Absprache mit der Rechtsprüfung.

---

## 10. Stilpakete (Trends)

Unter **Stilpakete (Trends)** pflegen Sie die Stilpakete für den Raumplaner. Die Felder und der Ablauf der monatlichen Aktualisierung stehen in `docs/TREND-UPDATE.md`. Dort steht auch, welche Begriffe Sie verwenden dürfen.

![Liste der Stilpakete](img/anleitung/ks-trends.webp)

Wichtig: Ein Paket wird nur verwendet, wenn **aktiv** gesetzt ist und das Datum **Gültig ab** nicht in der Zukunft liegt.

---

## 11. Rechtstexte (nicht über Keystatic)

Die Rechtstexte liegen in `src/content/legal/`. Es gibt sechs Dateien: `impressum.md`, `datenschutz.md`, `agb.md`, `widerruf.md`, `cookie-einstellungen.md`, `barrierefreiheit.md`.

![Rechtstexte in Keystatic, nur zur Ansicht](img/anleitung/ks-rechtstexte.webp)

In Keystatic sehen Sie diese Texte nur zur Ansicht. Ändern Sie sie nicht dort. Der Grund: Keystatic schreibt Tabellen beim Speichern in eine Form um, die die Website nicht richtig darstellt, und entfernt Schutzzeichen. Die Rechtstexte würden dadurch beschädigt.

So bearbeiten Sie einen Rechtstext:

1. Öffnen Sie die Datei mit Ihrem Texteditor, zum Beispiel `src/content/legal/impressum.md`.
2. Ändern Sie nur den Text. Lassen Sie die Zeilen oben (zwischen den Strichen `---`) und die Zeile mit `ENTWURF` unverändert, bis der Text geprüft ist.
3. Die Stellen `{{firma.…}}` holen die Angaben aus den Firmendaten. Lassen Sie sie stehen. Ändern Sie Firmenangaben in Keystatic, nicht in diesem Text.
4. Die Stellen `<!-- wenn … -->` und `<!-- /wenn -->` blenden Abschnitte abhängig von den Firmendaten ein oder aus. Entfernen Sie sie nicht.
5. Speichern Sie die Datei.

Danach gilt:

- Der Text muss vor der Veröffentlichung von einem **Rechtstexte-Service mit Abmahnschutz** oder einem **Anwalt** geprüft werden. Das ist keine Formalität. Erst die Prüfung macht den Text verwendbar.
- Erst nach der Prüfung entfernen Sie die Zeile `ENTWURF` und setzen `entwurf: false` im Kopf der Datei.
- Mitglieder der Handwerkskammer erhalten bei manchen Anbietern Muster-AGB. Die Prüfung ersetzt das nicht.

---

## 12. Platzhalter

Ein Platzhalter ist eine Stelle, an der noch ein Wert fehlt. Er sieht so aus:

```
[[PLATZHALTER: Beschreibung]]
```

Die Beschreibung sagt Ihnen, was dort hingehört. Ersetzen Sie den **ganzen** Ausdruck einschließlich der doppelten eckigen Klammern durch den echten Wert.

### 12.1 Liste erzeugen

Nach jeder größeren Änderung erzeugen Sie die Liste neu:

```bash
npm run platzhalter
```

Der Befehl schreibt die Datei `PLATZHALTER.md` im Projektordner. Ändern Sie diese Datei nie von Hand. Ihre Änderungen würden beim nächsten Lauf überschrieben.

### 12.2 Liste lesen

Öffnen Sie `PLATZHALTER.md`. Sie ist in Gruppen gegliedert:

- **Zu bestätigende Annahmen**: Dinge, die Sie bestätigen oder ändern müssen, zum Beispiel die Rechtsform.
- **Rechtliches**: Angaben und Prüfungen für Impressum, Datenschutz, AGB und andere Rechtstexte.
- **Kontaktdaten**: Adressen, Telefon, E-Mail, Einzugsgebiet.
- **Fotos**: fehlende Bilder. Diese Gruppe erscheint nur, wenn Bilder fehlen.
- **Texte**: fehlende oder zu prüfende Texte.
- **Bei Aktivierung offen**: Inhalte, die ausgeblendet sind (Ratgeber, Referenzen, Team). Sie blockieren den Launch nicht. Vor dem Einschalten des Schalters erledigen Sie sie.

Jede Zeile hat ein Kästchen `[ ]`. Hinter der Zeile stehen in Klammern die Datei und die Zeilennummer, zum Beispiel `src/content/settings/firma.yaml:6`. Dort ersetzen Sie den Platzhalter.

Häkchen setzen Sie in dieser Datei nicht. Sie wird beim nächsten Lauf von `npm run platzhalter` neu erzeugt, dabei gehen Häkchen verloren. Ein erledigter Punkt verschwindet von selbst aus der Liste, sobald der Platzhalter ersetzt ist und Sie den Befehl ausgeführt haben.

Die Liste enthält nur die offenen Inhalte. Die Zeile „Server-Secrets auf dem Server in `.env` gesetzt“ unter „Zu bestätigende Annahmen“ ist der einzige Eintrag zum Server. Die Server-Einstellungen in `.env` und die DNS-Einträge für die E-Mail prüft nur `npm run check:launch` (Abschnitt 13).

---

## 13. Prüfen mit `npm run check:launch`

```bash
npm run check:launch
```

Der Befehl liest den Stand des Projekts und listet alle offenen Punkte auf. Die Gruppen heißen Rechtliches, Kontaktdaten, Fotos, Texte und Technik. Die Gruppe „Zu bestätigende Annahmen“ steht nur in `PLATZHALTER.md`. Ausgeblendete Inhalte zählen nicht mit. Der Befehl nennt nur ihre Anzahl. Zusätzlich prüft der Befehl:

- die Server-Einstellungen in der Datei `.env` (Vorlage: `.env.example`). Sie erscheinen in der Gruppe Technik,
- die E-Mail-Einträge SPF, DKIM und DMARC im DNS. Ein fehlender Eintrag ist ein offener Punkt in der Gruppe Technik und blockiert den Build. Nur wenn der Befehl die Einträge nicht prüfen kann (zum Beispiel ohne Internet oder ohne `DKIM_SELECTOR`), erscheint am Ende ein Hinweis, der nicht blockiert. Die Schritte für die Einträge stehen im Anhang „Mail-DNS Schritt für Schritt“ in `docs/LAUNCH-CHECKLISTE.md`.

Der Befehl ändert nichts. Am Ende steht die Zeile „Launch-Check: N offene(r) Punkt(e)“. Solange Punkte offen sind, meldet der Befehl einen Fehler. Das ist gewollt: Die Website geht nicht mit offenen Punkten online.

Für eine Vorschau mit offenen Punkten nutzen Sie stattdessen:

```bash
npm run build:staging
```

Diese Vorschau erlaubt Platzhalter. Sie ist nicht für die Veröffentlichung gedacht.

Prüfen Sie außerdem, dass keine verbotenen Begriffe im Text stehen:

```bash
npm run scan:wording
```

Der Befehl meldet `keine verbotenen Begriffe gefunden`, wenn alles in Ordnung ist.

---

## 14. Speichern und veröffentlichen

### 14.1 Änderungen speichern

In Keystatic speichern Sie mit **Save**. Im Terminal sehen Sie die geänderten Dateien:

```bash
git status
```

Prüfen Sie die Liste. Enthält sie die Datei `.env` oder andere Dateien mit Passwörtern, nehmen Sie die Datei nicht auf. `.env` gehört nie ins Git.

### 14.2 In Git festhalten

Nehmen Sie alle Änderungen auf und benennen Sie den Stand:

```bash
git add -A
```

```bash
git commit -m "Texte und Firmendaten aktualisiert"
```

Danach laden Sie den Stand hoch:

```bash
git push
```

Alternativ können Sie die Änderungen über die Weboberfläche Ihres Git-Anbieters hochladen. Dafür brauchen Sie Zugriff auf das Repository.

### 14.3 Veröffentlichen

Die Veröffentlichung auf dem Server beschreibt `docs/DEPLOYMENT.md`. Dort stehen die Schritte für den Server: Abhängigkeiten installieren, den Produktions-Build erstellen und den Server starten. Der Produktions-Build bricht ab, solange `check:launch` offene Punkte meldet. Das ist die Sicherung gegen eine Veröffentlichung mit Platzhaltern.

Ihre Änderungen gehen erst online, wenn die technische Person den neuen Stand auf dem Server übernimmt. Ein Push auf `main` ändert die Website nicht von allein. Die Schritte dafür stehen in `docs/DEPLOYMENT.md` im Abschnitt **„Neuen Stand ausrollen“**.

Nach dem Start prüfen Sie die Website im Browser über die echte Domain. Achten Sie auf HTTPS. So sieht die Kontaktseite im lokalen Entwicklungsmodus aus:

![Kontaktseite der Website](img/anleitung/site-kontakt.webp)

---

## 15. Wenn etwas nicht klappt

| Problem | Was Sie tun können |
|---|---|
| `npm: command not found` | Node.js ist nicht installiert oder nicht im Pfad. Installieren Sie Node.js neu und öffnen Sie das Terminal neu. |
| Keystatic zeigt eine leere Seite | Prüfen Sie, dass `npm run dev` läuft und die Adresse `http://localhost:4321/keystatic` lautet. |
| Port 4321 ist belegt | Beenden Sie den alten Entwicklungsserver im Terminal, in dem er läuft, mit Strg + C, und starten Sie `npm run dev` neu. |
| Der Build bricht ab | Lesen Sie die Meldung. Sie nennt die Datei und den offenen Punkt. Lösen Sie den Punkt oder nutzen Sie den Staging-Build für eine Vorschau. |
| Eine Seite fehlt | Prüfen Sie, ob der Eintrag noch auf Entwurf steht oder das zugehörige Feature-Flag aus ist. |
| Team, Ratgeber oder Referenzen sollen erscheinen | Den Schalter dafür in den Funktionen (Abschnitt 4.2) setzen. Vorher die offenen Punkte in `PLATZHALTER.md` unter „Bei Aktivierung offen“ erledigen. |

Bei anderen Problemen wenden Sie sich an den Entwickler, mit der Fehlermeldung aus dem Terminal.
