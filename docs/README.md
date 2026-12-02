# Dokumentation RAUMSTROM-Website

Stand: 02.12.2026. Hier finden Sie alle Anleitungen für den Betrieb der Website. Die Dateien sind auf Deutsch geschrieben. Sie brauchen keine Programmierkenntnisse, außer für die Bereiche, die ausdrücklich eine technische Person nennen.

## Für Sie als Betreiber

| Datei | Wofür | Wer |
|---|---|---|
| [ANLEITUNG-BEARBEITEN.md](ANLEITUNG-BEARBEITEN.md) | Texte, Bilder, Team, Referenzen und Leistungen ändern, mit Bildern aus der Verwaltungsoberfläche | Betreiber |
| [../PLATZHALTER.md](../PLATZHALTER.md) | Liste aller Angaben, die noch fehlen. Jeder Eintrag nennt die Stelle | Betreiber |
| [LAUNCH-CHECKLISTE.md](LAUNCH-CHECKLISTE.md) | Alles, was vor dem Live-Gang erledigt sein muss, als Abhak-Liste. Am Ende: Mail-DNS Schritt für Schritt mit Einträgen zum Kopieren | Betreiber, Technik |
| [SEO-START.md](SEO-START.md) | Google, Bing, Verzeichnisse, Bewertungen und Regionalseiten | Betreiber |
| [TREND-UPDATE.md](TREND-UPDATE.md) | Stilpakete im Raumplaner pflegen | Betreiber |
| [ANALYTICS.md](ANALYTICS.md) | Warum die Website keine Besucherstatistik hat und welche Wege es später gibt | Betreiber, Rechtsprüfung |

## Für die technische Person

| Datei | Wofür |
|---|---|
| [DEPLOYMENT.md](DEPLOYMENT.md) | Server, Speicher, Reverse-Proxy, Mail-DNS, Geheimnisse, Docker-Image und „Neuen Stand ausrollen“ |
| [SECURITY-REPORT.md](SECURITY-REPORT.md) | Bericht der Sicherheitsprüfungen, Befunde und offene Punkte |
| [SKILL-AUDIT.md](SKILL-AUDIT.md) | Prüfung der externen Vorlagen für die Entwicklungs-Agenten (vom Betreiber freigegeben) |
| [../THIRD-PARTY-LICENSES.md](../THIRD-PARTY-LICENSES.md) | Lizenzen der Fremdbausteine (wird automatisch erzeugt, nicht von Hand ändern) |

## Für die Entwicklung (nur zur Information)

| Datei | Wofür |
|---|---|
| [../CLAUDE.md](../CLAUDE.md) | Projektwissen für die Entwicklungs-Agenten: Befehle, Ordner, Regeln |
| [BRIEFING.md](BRIEFING.md) | Gesamtkonzept und Anforderungen |
| [UMSETZUNGSPLAN.md](UMSETZUNGSPLAN.md) | Phasen der Umsetzung und Entscheidungen |
| [AGENTEN-REGELN.md](AGENTEN-REGELN.md) | Regeln für die Agenten |
| [UEBERGABE.md](UEBERGABE.md) | Stand der letzten Arbeitssitzung und offene Punkte |

## Empfohlene Reihenfolge bis zum Launch

1. **Firmendaten und Inhalte** ergänzen: `PLATZHALTER.md` abarbeiten. Dabei hilft [ANLEITUNG-BEARBEITEN.md](ANLEITUNG-BEARBEITEN.md).
2. **Rechtstexte** durch den Rechtstexte-Service mit Abmahnschutz oder einen Anwalt prüfen lassen. Die Texte tragen bis dahin den Vermerk „ENTWURF“.
3. **Domain, Gewerbe, Mail-Anbieter und Hoster** nach [LAUNCH-CHECKLISTE.md](LAUNCH-CHECKLISTE.md), Abschnitt A. Dabei die Mail-DNS setzen (SPF, DKIM, DMARC), Anleitung im Anhang der Liste.
   Danach den **Server einrichten** nach [DEPLOYMENT.md](DEPLOYMENT.md).
4. **Launch-Check** ausführen (`npm run check:launch`) und alle Punkte in [LAUNCH-CHECKLISTE.md](LAUNCH-CHECKLISTE.md) abhaken.
5. **Nach dem Live-Gang** die Schritte aus [SEO-START.md](SEO-START.md) gehen.

## Befehle, die Sie kennen sollten

Alle Befehle werden im Projektordner ausgeführt.

Launch-Check, zeigt alle offenen Punkte:

```bash
npm run check:launch
```

Liste der fehlenden Angaben in `PLATZHALTER.md` neu erzeugen:

```bash
npm run platzhalter
```

Die Website lokal ansehen und Verwaltungsoberfläche öffnen (nur auf dem eigenen Rechner):

```bash
npm run dev
```

Danach im Browser `http://localhost:4321` für die Seite und `http://localhost:4321/keystatic` für die Verwaltung öffnen.

## Wichtige Grundsätze

- **Rechtliches nicht selbst umformulieren.** Die Texte in `src/content/legal/` müssen durch den Rechtstexte-Service oder einen Anwalt geprüft werden. Der Vermerk „ENTWURF“ bleibt, bis das geschehen ist.
- **Keine erfundenen Angaben.** Fehlt etwas, bleibt ein Platzhalter stehen. Der Launch-Check verhindert dann den Live-Gang.
- **Kein Kopieren von Fremdinhalten.** Fotos, Schriften und Texte nur verwenden, wenn Sie das Recht dazu haben.
