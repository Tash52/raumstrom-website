# Besucherstatistik und Analyse (Hinweise)

Stand: 02.12.2026. Diese Seite beschreibt den heutigen Stand und die Möglichkeiten für später. Hier wird nichts eingebaut. Für jede Entscheidung gilt: Vorher prüft der Rechtstexte-Service mit Abmahnschutz oder ein Anwalt die Lage.

## Der heutige Stand

- Die Website nutzt **kein** Analyse-Werkzeug, kein Tracking und keine Werbe-Dienste (Briefing Abschnitt 9).
- Die Website lädt nichts von fremden Servern. Schriften, Bilder, Skripte und Daten kommen alle vom eigenen Server. Eine automatische Prüfung in der Testsuite (E2E-Tests, laufen in der CI) kontrolliert das: 0 Anfragen an fremde Domains.
- Die Sicherheitsrichtlinie (Content-Security-Policy, CSP) erlaubt Verbindungen nur zur eigenen Domain (`connect-src 'self'`). Bilder kommen nur von der eigenen Domain (`img-src 'self'`). Skripte nur von der eigenen Domain oder mit Prüfsumme (`script-src`). Fremde Skripte werden deshalb vom Browser blockiert.
- Die Seite „Cookie-Einstellungen“ beschreibt diesen Stand. Der Planer-Entwurf im Browser wird nur auf Klick gespeichert.

## Der Consent-Manager ist nur ein Flag

- In `src/content/settings/features.yaml` steht `consent_manager: false`. Die Einstellung ist vorbereitet, aber **ohne Wirkung**: Die Komponente für Einwilligungen (Schalter, Speicherung, Widerruf) ist noch nicht gebaut.
- Setzen Sie das Flag nicht auf `true`, solange keine Einwilligungs-Komponente existiert. Erst dann die Anforderungen klären (siehe unten).

## Warum jeder zusätzliche Dienst zählt

Jeder Dienst, der Besucherdaten erhebt oder Inhalte von Dritten einbindet, berührt zwei Regelwerke:

- **Speicherung auf dem Gerät** (Cookies, Browser-Speicher, Abruf von Pixeln): § 25 TDDDG. Ohne Einwilligung ist das nur erlaubt, wenn die Speicherung für einen ausdrücklich gewünschten Dienst unbedingt nötig ist.
- **Verarbeitung personenbezogener Daten** (z. B. IP-Adressen, Nutzungsdaten): DSGVO. Dafür braucht es eine Rechtsgrundlage, die Datenschutzerklärung muss es nennen, und die Speicherdauer muss festgelegt sein.

Die Datenschutzerklärung und die Cookie-Seite müssen dann zu jeder neuen Funktion passen. Sonst ist die Website nicht mehr richtig beschrieben.

## Was Sie nicht tun sollten

- Kein Analyse-Skript über den Baukasten oder das Hosting-Konto einfügen. Manche Hoster und Baukästen schalten Statistik-Skripte automatisch ein. Im Hosting-Konto prüfen und abschalten.
- Keine Einbettungen von Drittanbietern: keine Karten, Videos, Chat-Fenster, Buchungsknöpfe und keine Schriften von fremden Servern. Jede davon lädt Daten von einem fremden Server. Das verbietet die Projektregel, und die Sicherheitsrichtlinie blockiert sie.
- Keine Tracking-Pixel und keine „Like“-Knöpfe von Netzwerken.

## Mögliche Wege für später

### Weg 1: Auswertung der Server-Protokolle

- Ihr Hoster oder der Reverse-Proxy führt Zugriffsprotokolle. Daraus lassen sich Seitenaufrufe zählen, ohne die Website zu verändern.
- Rechtlich: Die Protokolle enthalten IP-Adressen. Das sind personenbezogene Daten. Die Auswertung braucht eine Rechtsgrundlage (in der Regel Art. 6 Abs. 1 lit. f DSGVO mit Interessenabwägung), eine feste Speicherdauer und einen Eintrag in der Datenschutzerklärung. Auftragsverarbeitung mit dem Hoster klären.
- Die Speicherdauer der Protokolle steht bereits als Platzhalter im Datenschutz-Entwurf. Sie muss vor dem Launch festgelegt sein.

### Weg 2: Selbst gehostetes Werkzeug auf eigener Infrastruktur

- Ein Analyse-Werkzeug, das auf eigenen Servern läuft und keine Daten an Dritte gibt. Die Seite braucht dafür ein eigenes Skript.
- Technisch: Das Skript kommt von der eigenen Domain. Die Sicherheitsrichtlinie ist dafür ausreichend. Der Einbau erfordert eine Änderung am Code. Dafür beauftragen Sie die Technik.
- Rechtlich: Auch hier entscheidet die Rechtsprüfung, ob eine Einwilligung nötig ist. Wenn ja, muss der Consent-Manager vorher gebaut sein.

### Weg 3: Externe Analyse-Dienste

- Dienste wie Google Analytics oder andere Anbieter mit Servern außerhalb der Website sind **nicht vorgesehen**. Sie verlangen eine Einwilligung, einen Eintrag in den Rechtstexten und eine Prüfung der Datenübermittlung. Außerdem verletzen sie die Projektregel zu fremden Servern.

## Wenn Sie sich später für einen Weg entscheiden

1. Entscheidung treffen und den Weg schriftlich festhalten.
2. Rechtsprüfung beauftragen (Rechtstexte-Service oder Anwalt). Ergebnis für Datenschutzerklärung und Cookie-Seite einholen.
3. Technik beauftragen:
   - den Consent-Manager bauen, wenn eine Einwilligung nötig ist. Anforderungen aus dem Briefing: „Alle ablehnen“ genauso leicht wie „Alle akzeptieren“, granular wählbar, vor der Einwilligung wird nichts geladen, Widerruf jederzeit über einen Link im Fuß der Seite, Einwilligung wird protokolliert.
   - die Liste der Dienste auf der Seite „Cookie-Einstellungen“ ergänzen,
   - Sicherheitsrichtlinie und Tests prüfen lassen (keine Anfragen an fremde Domains ohne Einwilligung).
4. Erst danach das Flag `consent_manager` setzen und die Änderung live schalten.
