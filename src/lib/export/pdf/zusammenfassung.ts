// PDF summary of a planner project (Briefing 7.4): room list with areas, materials per room
// (raumMaterialien/beschreibeRef), electrical bill of materials per room plus totals (elektroStueckliste,
// elektroGesamt), floor plan with electrical symbols (short codes), customer message, furniture marked
// "nur Visualisierung". Pure TS without DOM, runs in the browser (local download) and in the Node server
// (the server builds the PDF for the mail itself from the checked project JSON; the client no longer
// uploads one). Fonts are passed in as bytes (browser: fetched from /_astro/, server:
// eingebetteteSchriften() from ./schriften-eingebettet.ts, tests: fs); deflate is injectable
// (default CompressionStream, available in browsers and Node >= 18; null = uncompressed).
import { type Projekt, formatFlaeche, raumHoehe } from '../../geometry/index.ts';
import { elektroGesamt, elektroStueckliste } from '../../electro/index.ts';
import { NUR_VISUALISIERUNG, raumMaterialien } from '../../materials/index.ts';
import { type Primitiv, zeichneGrundriss } from '../grundriss.ts';
import { type Deflate, type PdfSeite, schreibePdf, zahl } from './schreiber.ts';
import { type SchriftSchnitt, textBreite, umbrechen, winAnsi } from './schrift.ts';

/** Same wording as the notice in the planner (Planer.tsx HINWEIS). */
export const HINWEIS_PLANUNG = 'Visualisierung, unverbindlich, Maße ohne Gewähr, kein Angebot.';

export interface ZusammenfassungEingabe {
  projekt: Projekt;
  /** Customer message (optional free text). */
  nachricht?: string;
  /**
   * false: leave out the section "Ihre Nachricht" completely (confirmation mail to the customer, so the
   * mail does not relay free text). Default true (section shown, "Keine Nachricht angegeben." if empty).
   */
  mitNachricht?: boolean;
  datum?: Date;
  schriften: Record<SchriftSchnitt, Uint8Array>;
  deflate?: Deflate | null;
}

const A4 = { breite: 595.28, hoehe: 841.89 };
const RAND = 50;
const INNEN = A4.breite - 2 * RAND;
const FARBE = { text: '#1f1f1d', grau: '#5c5a55', linie: '#d6cfc0', akzent: '#3d6300', flaeche: '#f4f1eb' };

function rgb(hex: string): string {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => zahl(c / 255)).join(' ');
}

function hex(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += b.toString(16).padStart(2, '0');
  return `<${s}>`;
}

/** Page content builder with a flowing cursor (y measured from the top). */
class Leinwand {
  seiten: string[][] = [];
  y = RAND;
  constructor() {
    this.neueSeite();
  }
  private get ops(): string[] {
    return this.seiten[this.seiten.length - 1]!;
  }
  neueSeite(): void {
    this.seiten.push([]);
    this.y = RAND;
  }
  /** Ensure `hoehe` points of space, otherwise start a new page. */
  platz(hoehe: number): void {
    if (this.y + hoehe > A4.hoehe - RAND - 20) this.neueSeite();
  }
  text(t: string, x: number, yOben: number, groesse: number, opt: { fett?: boolean; farbe?: string; ausrichtung?: 'links' | 'mitte' | 'rechts' } = {}): void {
    const schnitt: SchriftSchnitt = opt.fett ? 'bold' : 'regular';
    const b = textBreite(t, groesse, schnitt);
    const x0 = opt.ausrichtung === 'mitte' ? x - b / 2 : opt.ausrichtung === 'rechts' ? x - b : x;
    this.ops.push(`BT /${opt.fett ? 'F2' : 'F1'} ${zahl(groesse)} Tf ${rgb(opt.farbe ?? FARBE.text)} rg ${zahl(x0)} ${zahl(A4.hoehe - yOben)} Td ${hex(winAnsi(t, schnitt))} Tj ET`);
  }
  linie(x1: number, y1: number, x2: number, y2: number, farbe = FARBE.linie, breite = 0.5): void {
    this.ops.push(`${rgb(farbe)} RG ${zahl(breite)} w ${zahl(x1)} ${zahl(A4.hoehe - y1)} m ${zahl(x2)} ${zahl(A4.hoehe - y2)} l S`);
  }
  rechteck(x: number, y: number, b: number, h: number, fuellung: string): void {
    this.ops.push(`${rgb(fuellung)} rg ${zahl(x)} ${zahl(A4.hoehe - y - h)} ${zahl(b)} ${zahl(h)} re f`);
  }
  primitiv(p: Primitiv): void {
    const Y = (y: number) => zahl(A4.hoehe - y);
    if (p.art === 'text') {
      this.text(p.text, p.x, p.y, p.groesse, { fett: p.fett, farbe: p.farbe, ausrichtung: p.ausrichtung });
      return;
    }
    if (p.art === 'kreis') {
      const k = 0.5523 * p.r;
      const { x, y } = p.mitte;
      const yy = A4.hoehe - y;
      const r = p.r;
      this.ops.push(
        `${rgb(p.fuellung)} rg ${rgb(p.linie)} RG ${zahl(p.breite)} w ${zahl(x + r)} ${zahl(yy)} m ` +
          `${zahl(x + r)} ${zahl(yy + k)} ${zahl(x + k)} ${zahl(yy + r)} ${zahl(x)} ${zahl(yy + r)} c ` +
          `${zahl(x - k)} ${zahl(yy + r)} ${zahl(x - r)} ${zahl(yy + k)} ${zahl(x - r)} ${zahl(yy)} c ` +
          `${zahl(x - r)} ${zahl(yy - k)} ${zahl(x - k)} ${zahl(yy - r)} ${zahl(x)} ${zahl(yy - r)} c ` +
          `${zahl(x + k)} ${zahl(yy - r)} ${zahl(x + r)} ${zahl(yy - k)} ${zahl(x + r)} ${zahl(yy)} c B`,
      );
      return;
    }
    if (p.punkte.length < 2) return;
    const pfad = p.punkte.map((q, i) => `${zahl(q.x)} ${Y(q.y)} ${i ? 'l' : 'm'}`).join(' ');
    if (p.art === 'linie') {
      this.ops.push(`${rgb(p.linie)} RG ${zahl(p.breite)} w 1 J 1 j ${pfad} S`);
      return;
    }
    const f = p.fuellung ? `${rgb(p.fuellung)} rg ` : '';
    const s = p.linie ? `${rgb(p.linie)} RG ${zahl(p.breite ?? 0.5)} w ` : '';
    const op = p.fuellung && p.linie ? 'b' : p.fuellung ? 'f' : 's';
    this.ops.push(`${f}${s}${pfad} h ${op}`);
  }
  /** Wrapped paragraph at the cursor. */
  absatz(t: string, groesse = 9.5, opt: { fett?: boolean; farbe?: string; einzug?: number; abstand?: number } = {}): void {
    const einzug = opt.einzug ?? 0;
    const zeilen = umbrechen(t, groesse, INNEN - einzug, opt.fett ? 'bold' : 'regular');
    for (const z of zeilen) {
      this.platz(groesse * 1.4);
      this.y += groesse * 1.4;
      this.text(z, RAND + einzug, this.y, groesse, opt);
    }
    this.y += opt.abstand ?? 4;
  }
  ueberschrift(t: string): void {
    this.platz(60);
    this.y += 14;
    this.y += 13;
    this.text(t, RAND, this.y, 13, { fett: true });
    this.y += 5;
    this.linie(RAND, this.y, RAND + INNEN, this.y, FARBE.akzent, 1);
    this.y += 6;
  }
  /** Table row with columns [x offset, text, alignment]. */
  zeile(spalten: Array<{ x: number; text: string; rechts?: boolean; fett?: boolean; breite?: number }>, groesse = 9.5, trenner = true): void {
    const umbrochen = spalten.map((s) => (s.breite ? umbrechen(s.text, groesse, s.breite, s.fett ? 'bold' : 'regular') : [s.text]));
    const n = Math.max(...umbrochen.map((u) => u.length));
    this.platz(n * groesse * 1.35 + 6);
    const y0 = this.y;
    spalten.forEach((s, i) => {
      umbrochen[i]!.forEach((z, k) => {
        this.text(z, RAND + s.x, y0 + groesse * 1.25 + k * groesse * 1.35, groesse, { fett: s.fett, ausrichtung: s.rechts ? 'rechts' : 'links' });
      });
    });
    this.y = y0 + n * groesse * 1.35 + 4;
    if (trenner) this.linie(RAND, this.y, RAND + INNEN, this.y);
  }
}

function datumText(d: Date): string {
  return d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Berlin' });
}

/** Builds the page contents (exported for tests without fonts). */
export function zusammenfassungSeiten(e: Omit<ZusammenfassungEingabe, 'schriften' | 'deflate'>): PdfSeite[] {
  const p = e.projekt;
  const datum = e.datum ?? new Date();
  const l = new Leinwand();

  // ---------- header ----------
  l.y += 10;
  l.text('RAUMSTROM', RAND, l.y, 11, { fett: true, farbe: FARBE.akzent });
  l.text(`Raumplaner · ${datumText(datum)}`, RAND + INNEN, l.y, 9, { farbe: FARBE.grau, ausrichtung: 'rechts' });
  l.y += 28;
  l.text('Zusammenfassung Ihrer Planung', RAND, l.y, 20, { fett: true });
  l.y += 8;
  if (p.name.trim()) l.absatz(`Projekt: ${p.name.trim()}`, 10, { farbe: FARBE.grau });
  const flaecheGesamt = p.raeume.reduce((s, r) => s + r.flaeche, 0);
  l.absatz(`${p.raeume.length} ${p.raeume.length === 1 ? 'Raum' : 'Räume'}, zusammen ${formatFlaeche(flaecheGesamt)} · ${p.elektro.length} Elektro-Punkte`, 10, { farbe: FARBE.grau });
  l.y += 4;
  l.rechteck(RAND, l.y, INNEN, 24, FARBE.flaeche);
  l.text(HINWEIS_PLANUNG, RAND + 10, l.y + 15.5, 9.5, { fett: true });
  l.y += 30;

  // ---------- message ----------
  if (e.mitNachricht !== false) {
    l.ueberschrift('Ihre Nachricht');
    const nachricht = (e.nachricht ?? '').trim();
    l.absatz(nachricht || 'Keine Nachricht angegeben.', 10, { farbe: nachricht ? FARBE.text : FARBE.grau });
  }

  // ---------- rooms ----------
  l.ueberschrift('Räume');
  if (!p.raeume.length) l.absatz('Noch keine geschlossenen Räume gezeichnet.', 10, { farbe: FARBE.grau });
  else {
    l.zeile([{ x: 0, text: 'Raum', fett: true }, { x: 330, text: 'Fläche', fett: true, rechts: true }, { x: INNEN, text: 'Raumhöhe', fett: true, rechts: true }]);
    for (const r of p.raeume) {
      l.zeile([{ x: 0, text: r.name, breite: 280 }, { x: 330, text: formatFlaeche(r.flaeche), rechts: true }, { x: INNEN, text: `${zahlDe(raumHoehe(p, r))} m`, rechts: true }]);
    }
    l.zeile([{ x: 0, text: 'Gesamt', fett: true }, { x: 330, text: formatFlaeche(flaecheGesamt), rechts: true, fett: true }], 9.5, false);
    l.absatz('Flächen: lichte Fläche aus dem gezeichneten Grundriss (Wandmitte abzüglich halber Wanddicke), gerundet.', 8, { farbe: FARBE.grau });
  }

  // ---------- floor plan ----------
  l.neueSeite();
  l.ueberschrift('Grundriss mit Elektro-Symbolen');
  const planHoehe = 470;
  const plan = zeichneGrundriss(p, { x: RAND, y: l.y + 4, breite: INNEN, hoehe: planHoehe }, { symbol: 6.5, schrift: 7.5 });
  if (!plan.primitive.length) l.absatz('Noch kein Grundriss gezeichnet.', 10, { farbe: FARBE.grau });
  for (const pr of plan.primitive) l.primitiv(pr);
  l.y += planHoehe + 14;
  if (plan.legende.length) {
    l.absatz('Legende', 10, { fett: true, abstand: 2 });
    const spalte = INNEN / 2;
    plan.legende.forEach((s, i) => {
      if (i % 2 === 0) {
        l.platz(14);
        l.y += 13;
      }
      const x = RAND + (i % 2) * spalte;
      l.primitiv({ art: 'kreis', mitte: { x: x + 7, y: l.y - 3.5 }, r: 6.5, fuellung: '#ffffff', linie: '#3a3a38', breite: 0.8 });
      l.text(s.kurz, x + 7, l.y - 1.2, s.kurz.length > 3 ? 4.2 : 5.5, { fett: true, ausrichtung: 'mitte' });
      l.text(s.name, x + 19, l.y, 8.5);
    });
    l.y += 6;
    l.absatz('Dünner Ring: Wandpunkt. Dicker Ring: Decken- oder Bodenpunkt.', 8, { farbe: FARBE.grau });
  }

  // ---------- materials ----------
  l.neueSeite();
  l.ueberschrift('Materialien je Raum');
  const mats = raumMaterialien(p);
  let moebel = p.einrichtung.length > 0;
  if (!mats.length) l.absatz('Keine Räume vorhanden.', 10, { farbe: FARBE.grau });
  for (const r of mats) {
    l.platz(40);
    l.absatz(r.raum, 10.5, { fett: true, abstand: 1 });
    if (!r.zeilen.length) l.absatz('Noch keine Materialien gewählt.', 9.5, { farbe: FARBE.grau, einzug: 10 });
    for (const z of r.zeilen) l.zeile([{ x: 10, text: z.bereich, breite: 120, fett: true }, { x: 140, text: z.text, breite: INNEN - 140 }], 9, false);
    if (r.abweichendeWandseiten) l.absatz(`${r.abweichendeWandseiten} ${r.abweichendeWandseiten === 1 ? 'Wandseite' : 'Wandseiten'} mit eigener Gestaltung (z. B. Akzentwand).`, 8.5, { farbe: FARBE.grau, einzug: 10 });
    if (r.stilpaket) l.absatz(`Stilpaket: ${r.stilpaket}`, 8.5, { farbe: FARBE.grau, einzug: 10 });
    l.y += 6;
    if (r.zeilen.some((z) => z.bereich.startsWith('Einrichtung'))) moebel = true;
  }
  if (moebel) l.absatz(NUR_VISUALISIERUNG, 9, { fett: true });

  // ---------- electrical bill of materials ----------
  l.ueberschrift('Elektro-Stückliste');
  const liste = elektroStueckliste(p);
  if (!liste.length) l.absatz('Keine Elektro-Punkte gesetzt.', 10, { farbe: FARBE.grau });
  const postenZeile = (x: { anzahl: number; name: string; funktion: string; ausserhalbZone: number }) =>
    l.zeile(
      [
        { x: 10, text: `${x.anzahl} ×`, fett: true },
        { x: 45, text: x.name, breite: 160 },
        { x: 215, text: x.funktion + (x.ausserhalbZone ? ` (${x.ausserhalbZone} außerhalb der Installationszonen)` : ''), breite: INNEN - 215 },
      ],
      9,
    );
  for (const r of liste) {
    l.platz(40);
    l.absatz(`${r.raum} (${r.summe})`, 10.5, { fett: true, abstand: 1 });
    for (const x of r.posten) postenZeile(x);
    l.y += 6;
  }
  if (liste.length) {
    const gesamt = elektroGesamt(liste);
    l.absatz(`Gesamt (${gesamt.reduce((s, x) => s + x.anzahl, 0)})`, 10.5, { fett: true, abstand: 1 });
    for (const x of gesamt) postenZeile(x);
    l.y += 4;
    l.absatz('Installationszonen nach DIN 18015-3 als Planungshilfe, gemessen ab fertiger Oberfläche. Die genaue Leitungsführung klären wir vor Ort.', 8, { farbe: FARBE.grau });
  }

  // ---------- footer on every page ----------
  const n = l.seiten.length;
  return l.seiten.map((ops, i) => {
    const fuss = new Leinwand();
    fuss.seiten = [[]];
    fuss.linie(RAND, A4.hoehe - 38, RAND + INNEN, A4.hoehe - 38);
    fuss.text(HINWEIS_PLANUNG, RAND, A4.hoehe - 26, 7.5, { farbe: FARBE.grau });
    fuss.text(`Seite ${i + 1} von ${n}`, RAND + INNEN, A4.hoehe - 26, 7.5, { farbe: FARBE.grau, ausrichtung: 'rechts' });
    return { breite: A4.breite, hoehe: A4.hoehe, inhalt: [...ops, ...fuss.seiten[0]!].join('\n') };
  });
}

const zahlDe = (n: number) => n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export async function erzeugeZusammenfassung(e: ZusammenfassungEingabe): Promise<Uint8Array> {
  return schreibePdf({ seiten: zusammenfassungSeiten(e), schriften: e.schriften, titel: 'Raumplaner – Zusammenfassung', datum: e.datum, deflate: e.deflate });
}
