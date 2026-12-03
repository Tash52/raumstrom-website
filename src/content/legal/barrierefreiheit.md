---
titel: Erklärung zur Barrierefreiheit
seite: barrierefreiheit
stand: 2026-12-03
entwurf: true
---
<!-- ENTWURF – vor Veröffentlichung durch Rechtstexte-Service mit Abmahnschutz oder Anwalt prüfen lassen -->

<!-- Rechtliche Einordnung (BFSG, gesetze-im-internet.de/bfsg/ §§ 1, 2, 3, 14, abgerufen 18.11.2026):
- Das BFSG gilt für „Dienstleistungen im elektronischen Geschäftsverkehr“ (§ 1 Abs. 3 Nr. 5), die für Verbraucher nach dem 28.06.2025 erbracht werden. Definition § 2 Nr. 26: digitale Dienste, die über Webseiten angeboten und „elektronisch und auf individuelle Anfrage eines Verbrauchers im Hinblick auf den Abschluss eines Verbrauchervertrags erbracht werden“. Ob Kontaktformular und Raumplaner (Anfrage, aber kein Online-Vertragsschluss) darunter fallen, ist nicht abschließend geklärt (ungeprüft, Einschätzung offen).
- § 3 Abs. 3 BFSG: Die Barrierefreiheitsanforderungen gelten nicht für Kleinstunternehmen, die Dienstleistungen erbringen (§ 2 Nr. 17: weniger als zehn Beschäftigte und Jahresumsatz oder Jahresbilanzsumme höchstens 2 Mio. Euro). RAUMSTROM ist nach den bekannten Angaben ein Kleinstunternehmen; der Betreiber bestätigt das jährlich.
- Betreiber 02.12.2026: nur die zwei Gründer, also Kleinstunternehmen; die freiwillige Erklärung bleibt bestehen. BFSG §§ 2 Nr. 17 und 3 Abs. 3 erneut abgerufen am 02.12.2026, unverändert.
- Ergebnis: Diese Erklärung ist nach aktuellem Stand freiwillig. Sie ist so aufgebaut, dass sie bei Wegfall der Ausnahme zu den Informationen nach § 14 Abs. 1 Nr. 2 BFSG i. V. m. Anlage 3 erweitert werden kann (dann auch Angabe der Marktüberwachungsbehörde, ungeprüft). -->

Wir möchten, dass alle Menschen unsere Website nutzen können, unabhängig von Einschränkungen und eingesetzter Technik. Deshalb gestalten wir sie nach den Anforderungen der Web Content Accessibility Guidelines (WCAG) 2.2 auf Stufe AA.

## Rechtlicher Hintergrund

Als Kleinstunternehmen sind wir nach § 3 Abs. 3 Barrierefreiheitsstärkungsgesetz (BFSG) von den Barrierefreiheitsanforderungen an Dienstleistungen ausgenommen. Wir setzen die Barrierefreiheit trotzdem freiwillig um und geben hier Auskunft darüber.

## Stand der Vereinbarkeit

<!-- Quelle: docs/agent-reports/9-a11y-perf.md und 9-qa-dod.md (Messung 02.12.2026): axe-core WCAG 2.2 AA 0 Verstöße auf allen 45 Seiten, auch mit Reduced Motion (nach den Kleinfixes aus 9-design-system.md und 9-planner-export.md); Lighthouse Barrierefreiheit 100 auf allen Inhaltsseiten und auf dem Raumplaner (nachgemessen); ohne WebGL und mit reduzierter Bewegung bedienbar; Tastatur-Stichprobe bestanden. Nicht geprüft: Screenreader, Touch-Bedienung, Firefox/Safari. Seit der Messung geänderte oder neue Seiten (Phase 10, u. a. Regionen Würzburg und Kitzingen) sind nicht nachgemessen: vor Launch erneut prüfen und Datum anpassen. -->

Die Website ist nach unserer Prüfung weitgehend mit WCAG 2.2 Stufe AA vereinbar. Ausgenommen ist der 3D-Raumplaner, der nur teilweise barrierefrei ist (siehe „Bekannte Einschränkungen“).

Geprüft haben wir am 2. Dezember 2026 alle Seiten mit automatischen Tests (axe-core nach WCAG 2.2 AA und Lighthouse), die Bedienung per Tastatur in Stichproben sowie die Nutzung ohne 3D-Darstellung und mit reduzierter Bewegung. Die automatischen Tests fanden keine Verstöße. Mit Screenreadern und auf Touch-Geräten haben wir die Website noch nicht systematisch geprüft.

## So haben wir die Website gestaltet

- Alle Funktionen sind mit der Tastatur bedienbar, der Fokus ist jederzeit sichtbar.
- Texte und Bedienelemente haben ausreichende Kontraste.
- Bewegungen und Animationen werden reduziert, wenn Sie dies in Ihrem Betriebssystem eingestellt haben („Bewegung reduzieren“).
- Bilder haben Textalternativen, Formulare haben beschriftete Felder und verständliche Fehlermeldungen.
- Die Website funktioniert auch ohne 3D-Darstellung (WebGL).

## Bekannte Einschränkungen

<!-- Abgleich mit docs/agent-reports/4-planner-geometry.md, 5-planner-design.md, 5-a11y-perf-tester.md und 9-a11y-perf.md: 2D-Editor mit Tastenkürzeln, Pfeiltasten und Längeneingabe bedienbar, Türen und Fenster auch über das Panel; 3D-Canvas ist aria-hidden, nur per axe geprüft, nicht mit Screenreader gehört. -->

Der 3D-Raumplaner ist eine grafische Anwendung und nur teilweise barrierefrei:

- Den Grundriss können Sie per Tastatur zeichnen (Tastenkürzel, Pfeiltasten und Eingabe von Längen); Türen und Fenster lassen sich auch über Bedienfelder einsetzen. Das Zeichnen setzt aber voraus, dass Sie den Plan sehen.
- Die 3D-Ansicht und der Rundgang sind rein visuell. Ihre Inhalte stehen Screenreadern nicht zur Verfügung.
- Ein hochgeladenes Grundrissbild dient nur als visuelle Vorlage.

Wenn Sie den Raumplaner nicht nutzen können oder möchten, schicken Sie uns Ihr Vorhaben über das Kontaktformular: Eine kurze Beschreibung, ungefähre Maße der Räume und Fotos (bis zu 5) genügen. Sie erreichen uns auch per E-Mail oder Telefon. Wir beraten Sie gleichwertig und erstellen Ihr Angebot nach einem Termin vor Ort.

## Barrieren melden

Ist Ihnen eine Barriere aufgefallen oder benötigen Sie Inhalte in einer anderen Form? Schreiben Sie uns an {{firma.kontakt.email}} oder rufen Sie uns an unter {{firma.kontakt.telefon_anzeige}}. Wir antworten in der Regel innerhalb von zwei Wochen.
