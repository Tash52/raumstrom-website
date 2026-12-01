// PDF summary (planner-export, Phase 6): valid PDF readable by pdf.js, contains rooms, materials,
// bill of materials, plan legend, message and the furniture notice; no active content.
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { SIGNATUR } from '../../../src/components/forms/planer-schnittstelle.ts';
import { elektroGesamt, elektroStueckliste } from '../../../src/lib/electro/index.ts';
import { formatFlaeche } from '../../../src/lib/geometry/index.ts';
import { NUR_VISUALISIERUNG } from '../../../src/lib/materials/index.ts';
import { HINWEIS_PLANUNG, erzeugeZusammenfassung } from '../../../src/lib/export/pdf/zusammenfassung.ts';
import { textBreite, umbrechen, winAnsi } from '../../../src/lib/export/pdf/schrift.ts';
import { eingebetteteSchriften } from '../../../src/lib/export/pdf/schriften-eingebettet.ts';
import { beispielProjekt, pdfKlartext, schriften } from './hilfen.ts';

// Active or external PDF names that must never appear (the former contract list plus the server's extras);
// kept locally because the PDF is no longer part of the upload contract.
const VERBOTEN = ['/JavaScript', '/JS', '/OpenAction', '/AA', '/Launch', '/EmbeddedFile', '/EmbeddedFiles', '/RichMedia', '/XFA', '/URI', '/SubmitForm', '/GoToR', '/GoToE', '/AcroForm', '/ImportData', '/ResetForm', '/Rendition', '/Movie', '/Sound', '/Encrypt'];
const MAX_BYTES = 4 * 1024 * 1024;

async function seitenText(pdf: Uint8Array): Promise<string[]> {
  const task = getDocument({ data: pdf.slice(), useSystemFonts: false });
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
    expect(pdf.length).toBeLessThan(MAX_BYTES);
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
    for (const name of VERBOTEN) {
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

  it('lässt die Kundennachricht mit mitNachricht: false ganz weg (Bestätigung)', async () => {
    const text = (await seitenText(await erzeugeZusammenfassung({ projekt: p, nachricht: 'Geheimer Freitext 4711', mitNachricht: false, schriften }))).join('\n');
    expect(text).not.toContain('Geheimer Freitext');
    expect(text).not.toContain('Ihre Nachricht');
    expect(text).not.toContain('Keine Nachricht angegeben.');
    expect(text).toContain('Elektro-Stückliste');
  });

  it('läuft wie im Node-Server: eingebettete Schriften, injizierter Deflate, ohne DOM', async () => {
    expect(typeof (globalThis as { document?: unknown }).document).toBe('undefined');
    const s = eingebetteteSchriften();
    expect(s.regular).toEqual(schriften.regular);
    expect(s.bold).toEqual(schriften.bold);
    let aufrufe = 0;
    const deflate = async (d: Uint8Array) => {
      aufrufe++;
      return new Uint8Array(deflateSync(d));
    };
    const pdf = await erzeugeZusammenfassung({ projekt: p, nachricht: 'Hallo', schriften: s, deflate });
    expect(aufrufe).toBeGreaterThan(0);
    expect((await seitenText(pdf)).join('\n')).toContain('Hallo');
    const roh = await erzeugeZusammenfassung({ projekt: p, schriften: s, deflate: null });
    expect(Buffer.from(roh).toString('latin1')).not.toContain('/FlateDecode');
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
