# Schrift für die OG-Bilder (OFL-1.1)

`Archivo-ExtraBold-Latin.woff2`: statische Instanz (`wght` 800, `wdth` 100) der Archivo-Variable-Font
`src/assets/fonts/archivo/archivo-var-latin.woff2` (Omnibus-Type/Archivo, OFL, Lizenztext
`src/assets/fonts/archivo/OFL.txt`; Archivo hat keinen reservierten Schriftnamen). Erzeugt mit
`fontTools.varLib.instancer.instantiateVariableFont(font, {'wght': 800, 'wdth': 100})` (fontTools 4.60.1, brotli).
Grund: fontkitten kann Varianten aus WOFF2 nicht instanziieren. Nur Build-Zeit (`src/lib/seo/og.ts`, Text wird zu
Pfaden), die Datei wird nicht ausgeliefert. Plex Mono (Kicker) wird unverändert aus `src/assets/fonts/` gelesen.
