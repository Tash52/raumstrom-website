# RAUMSTROM-Website

Die Website von RAUMSTROM: Leistungen, Kontaktformular, Raumplaner. Gebaut mit Astro (fertige Seiten), React und three.js (Raumplaner) sowie einem kleinen Server nur für die Formulare unter `/api/…`.

## Wo finden Sie was

- **Betreiber (ohne Programmierkenntnisse):** Die Anleitungen liegen in `docs/`. Einstieg ist [docs/README.md](docs/README.md). Für Texte und Firmendaten: [docs/ANLEITUNG-BEARBEITEN.md](docs/ANLEITUNG-BEARBEITEN.md). Für den Start live: [docs/LAUNCH-CHECKLISTE.md](docs/LAUNCH-CHECKLISTE.md).
- **Technische Person (Server und Betrieb):** [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).
- **Offene Angaben:** [PLATZHALTER.md](PLATZHALTER.md).

## Befehle

Alle Befehle werden im Projektordner in einem Terminal ausgeführt. Voraussetzung ist Node.js in der Version 22 (mindestens 22.23.4).

Abhängigkeiten installieren (einmal, und nach jedem Update des Projekts):

```bash
npm ci
```

Entwicklungsserver mit Verwaltungsoberfläche starten (http://localhost:4321, Verwaltung unter `/keystatic`):

```bash
npm run dev
```

Liste der offenen Angaben erzeugen:

```bash
npm run platzhalter
```

Launch-Check (zeigt alle offenen Punkte vor dem Live-Gang):

```bash
npm run check:launch
```

Produktions-Build (bricht ab, solange der Launch-Check offene Punkte meldet):

```bash
npm run build
```

Vorschau mit Platzhaltern (nicht für die Veröffentlichung):

```bash
npm run build:staging
```

Server starten (benötigt eine ausgefüllte Datei `.env`, Vorlage `.env.example`):

```bash
npm start
```

Tests ausführen:

```bash
npm test
```

## Lizenzen

Die Fremdbausteine dieses Projekts und ihre Lizenzen stehen in [THIRD-PARTY-LICENSES.md](THIRD-PARTY-LICENSES.md). Die Datei wird mit `npm run licenses` erzeugt und nicht von Hand geändert. Für das Projekt selbst gibt es keine Open-Source-Lizenz. In `package.json` steht `UNLICENSED`.
