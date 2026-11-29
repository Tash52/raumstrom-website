// PDF summary (planner-export, Phase 6): valid PDF readable by pdf.js, contains rooms, materials,
// bill of materials, plan legend, message and the furniture notice; no active content.
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { LIMITS, SIGNATUR } from '../../../src/components/forms/planer-schnittstelle.ts';
import { elektroGesamt, elektroStueckliste } from '../../../src/lib/electro/index.ts';
import { formatFlaeche } from '../../../src/lib/geometry/index.ts';
import { NUR_VISUALISIERUNG } from '../../../src/lib/materials/index.ts';
import { HINWEIS_PLANUNG, erzeugeZusammenfassung } from '../../../src/lib/export/pdf/zusammenfassung.ts';
import { textBreite, umbrechen, winAnsi } from '../../../src/lib/export/pdf/schrift.ts';
import { beispielProjekt, pdfKlartext, schriften } from './hilfen.ts';

async function seitenText(pdf: Uint8Array): Promise<string[]> {
  const task = getDocument({ data: pdf.slice(), useSystemFonts: false, isEvalSupported: false });
  const doc = await task.promise;
  const seiten: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const tc = await (await doc.getPage(i)).getTextContent();
    seiten.push(tc.items.map((x) => ('str' in x ? x.str : '')).join(' '));
  }
  await task.destroy();
  return seiten;
}

describe('PDF-Zusammenfassung', () => {
  const p = beispielProjekt();
  const nachricht = 'Bad bitte mit „bodengleicher" Dusche, Zeitraum ab März – Küche später.';

  it('ist ein gültiges PDF mit allen Abschnitten', async () => {
    const pdf = await erzeugeZusammenfassung({ projekt: p, nachricht, schriften, datum: new Date('2026-11-29T10:00:00Z') });
    expect([...pdf.slice(0, 5)]).toEqual(SIGNATUR.pdf.magic);
    expect(Buffer.from(pdf.slice(-SIGNATUR.pdf.endeSuchBytes)).toString('latin1')).toContain('%%EOF');
    expect(pdf.length).toBeLessThan(LIMITS.zusammenfassung.maxBytes);
    if (process.env.PDF_AUSGABE) writeFileSync(process.env.PDF_AUSGABE, pdf);
    const text = (await seitenText(pdf)).join('\n');
    expect(text).toContain('Zusammenfassung Ihrer Planung');
    expect(text).toContain(HINWEIS_PLANUNG);
    expect(text).toContain('bodengleicher');
    expect(text).toContain('März');
    for (const r of p.raeume) {
      expect(text).toContain(r.name);
      expect(text).toContain(formatFlaeche(r.flaeche));
    }
    expect(text).toContain('Kalkputz');
    expect(text).toContain('halbhoch');
    expect(text).toContain(NUR_VISUALISIERUNG);
    expect(text).toContain('Elektro-Stückliste');
    const gesamt = elektroGesamt(elektroStueckliste(p));
    for (const x of gesamt) expect(text).toContain(x.name);
    expect(text).toMatch(/2 ×\s*Steckdose 2-fach/);
    // legend with the catalogue short codes
    expect(text).toContain('SD2');
  });

  it('enthält keine aktiven oder externen Inhalte (Namen wie die Server-Prüfung)', async () => {
    const pdf = await erzeugeZusammenfassung({ projekt: p, nachricht: '/JavaScript /URI (http://x)', schriften });
    const klar = pdfKlartext(pdf);
    for (const name of LIMITS.zusammenfassung.verboten) {
      expect(new RegExp(`${name.replace('/', '\\/')}(?![A-Za-z0-9])`).test(klar), name).toBe(false);
    }
    expect(klar).not.toMatch(/\/Annots|\/AcroForm|\/Link/);
    // fonts are embedded (FontFile2), no reference to a host
    expect(klar).toContain('/FontFile2');
    expect(klar).not.toMatch(/https?:\/\//);
  });

  it('funktioniert ohne Räume und ohne Nachricht', async () => {
    const leer = { ...p, knoten: [], waende: [], oeffnungen: [], raeume: [], elektro: [], einrichtung: [], wandSeiten: [] };
    const text = (await seitenText(await erzeugeZusammenfassung({ projekt: leer, schriften }))).join('\n');
    expect(text).toContain('Keine Nachricht angegeben.');
    expect(text).toContain('Keine Elektro-Punkte gesetzt.');
  });
});

describe('PDF-Schrift', () => {
  it('kodiert WinAnsi und ersetzt Unbekanntes', () => {
    expect([...winAnsi('Ä€„“–²')]).toEqual([0xc4, 0x80, 0x84, 0x93, 0x96, 0xb2]);
    expect(Buffer.from(winAnsi('≤ 2 → Š')).toString('latin1')).toBe('<= 2 -> S');
    expect([...winAnsi('a\u0007b')]).toEqual([0x61, 0x62]);
  });
  it('bricht Zeilen nach Breite um', () => {
    const z = umbrechen('eins zwei drei vier fünf sechs', 10, textBreite('eins zwei', 10) + 1);
    expect(z[0]).toBe('eins zwei');
    expect(z.every((x) => textBreite(x, 10) <= textBreite('eins zwei', 10) + 1)).toBe(true);
    expect(umbrechen('a\n\nb', 10, 100)).toEqual(['a', '', 'b']);
  });
});
