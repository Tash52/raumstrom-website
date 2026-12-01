// seo-specialist (phase 7): JSON-LD builders. Placeholders never reach the output, no ratings/credentials,
// phone availability only as contactPoint.hoursAvailable.
import { describe, expect, it } from 'vitest';
import type { Firma } from '../../src/lib/schemas/index.ts';
import {
  areaServed,
  article as articleRoh,
  breadcrumb,
  dokument,
  echt,
  faqPage,
  graph,
  markdownZuText,
  organisation as organisationRoh,
  parseTage,
  parseZeiten,
  pruefeOhnePlatzhalter,
  regionSeite,
  serialisiere,
  service as serviceRoh,
  website,
} from '../../src/lib/seo/jsonld.ts';

const SITE = 'https://raumstrom.de';
// Builders may carry undefined properties; the page output drops them (JSON.stringify), so test the result.
const j = <T,>(x: T): T => (x === null ? x : JSON.parse(JSON.stringify(x)));
const organisation: typeof organisationRoh = (...a) => j(organisationRoh(...a));
const service: typeof serviceRoh = (...a) => j(serviceRoh(...a));
const article: typeof articleRoh = (...a) => j(articleRoh(...a));
const P = (t: string) => `[[PLATZHALTER: ${t}]]`;

const platzhalterFirma = {
  name: 'RAUMSTROM',
  rechtsform: 'GbR',
  firmierung: P('Name'),
  claim: 'Renoviert bis in die Leitung.',
  adresse: { strasse: P('Straße'), plz: P('PLZ'), ort: P('Ort'), land: 'Deutschland' },
  kontakt: { telefon: P('Tel'), telefon_anzeige: P('Tel'), email: P('Mail'), anfragen_empfaenger: P('Empf') },
  einzugsgebiet: { beschreibung: P('x'), orte: [] },
  erreichbarkeit: [{ tage: 'Montag bis Freitag', zeiten: P('Zeiten') }],
  social: [],
  domain: 'raumstrom.de',
} as unknown as Firma;

const echteFirma = {
  ...platzhalterFirma,
  firmierung: 'RAUMSTROM GbR',
  adresse: { strasse: 'Musterweg 1', plz: '97421', ort: 'Schweinfurt', land: 'Deutschland' },
  kontakt: { telefon: '+49 9721 123456', telefon_anzeige: '09721 123456', email: 'info@raumstrom.de', anfragen_empfaenger: 'a@raumstrom.de' },
  erreichbarkeit: [{ tage: 'Montag bis Freitag', zeiten: '8:00–17:00 Uhr' }],
  social: [{ plattform: 'Instagram', url: 'https://www.instagram.com/raumstrom/' }],
} as unknown as Firma;

const orte = [
  { name: 'Schweinfurt', bestaetigt: true },
  { name: 'Werneck', bestaetigt: false },
];
const basis = { site: SITE, logoUrl: `${SITE}/og/logo.png`, bildUrl: `${SITE}/og/standard.png`, orte, staging: false };

describe('Platzhalter', () => {
  it('echt() lässt Platzhalter und leere Werte weg', () => {
    expect(echt(P('x'))).toBeUndefined();
    expect(echt('Text mit [[PLATZHALTER: x]] drin')).toBeUndefined();
    expect(echt('  ')).toBeUndefined();
    expect(echt(' Wert ')).toBe('Wert');
  });

  it('Organisation mit lauter Platzhaltern: nur Name, Logo, URL, areaServed', () => {
    const o = organisation(platzhalterFirma, basis);
    expect(o).not.toHaveProperty('address');
    expect(o).not.toHaveProperty('telephone');
    expect(o).not.toHaveProperty('email');
    expect(o).not.toHaveProperty('legalName');
    expect(o).not.toHaveProperty('contactPoint');
    expect(o.name).toBe('RAUMSTROM');
    expect(() => serialisiere(graph([o]))).not.toThrow();
  });

  it('der letzte Schutz bricht bei einem Platzhalter ab', () => {
    expect(() => pruefeOhnePlatzhalter({ a: [{ b: P('x') }] })).toThrow(/Platzhalter/);
    expect(() => serialisiere({ a: P('x') })).toThrow();
  });

  it('Service, Artikel, FAQ lassen Platzhalter-Texte weg', () => {
    const s = service({ ...basis, firma: echteFirma, titel: 'Wallbox', beschreibung: P('Text'), url: `${SITE}/leistungen/wallbox/` })!;
    expect(s).not.toHaveProperty('description');
    expect(service({ ...basis, firma: echteFirma, titel: P('Titel'), beschreibung: 'x', url: SITE })).toBeNull();
    expect(faqPage([{ frage: 'Frage?', antwort: P('A') }])).toBeNull();
  });
});

describe('Organisation (HomeAndConstructionBusiness)', () => {
  it('echte Daten: Adresse, Telefon E.164, Logo, @id, sameAs', () => {
    const o = organisation(echteFirma, basis);
    expect(o['@type']).toBe('HomeAndConstructionBusiness');
    expect(o['@id']).toBe(`${SITE}/#organisation`);
    expect(o.telephone).toBe('+499721123456');
    expect(o.address).toMatchObject({ addressCountry: 'DE', postalCode: '97421' });
    expect(o.logo).toMatchObject({ url: `${SITE}/og/logo.png` });
    expect(o.sameAs).toEqual(['https://www.instagram.com/raumstrom/']);
  });

  it('Erreichbarkeit nur als contactPoint.hoursAvailable, nie als openingHours', () => {
    const o = organisation(echteFirma, basis);
    expect(o).not.toHaveProperty('openingHours');
    expect(o).not.toHaveProperty('openingHoursSpecification');
    expect(JSON.stringify(o.contactPoint)).toContain('"hoursAvailable"');
    expect((o.contactPoint as { hoursAvailable: unknown[] }).hoursAvailable[0]).toMatchObject({
      dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
      opens: '08:00',
      closes: '17:00',
    });
  });

  it('keine Bewertungen, keine Qualifikationen', () => {
    const text = JSON.stringify([organisation(echteFirma, basis), website(echteFirma, SITE)]);
    for (const verboten of ['aggregateRating', 'review', 'hasCredential', 'Meister', 'Innung', 'Fachbetrieb']) expect(text).not.toContain(verboten);
  });

  it('areaServed: Produktion nur bestätigte Orte, Staging alle', () => {
    expect(areaServed({ orte, staging: false })).toEqual([{ '@type': 'City', name: 'Schweinfurt' }]);
    expect(areaServed({ orte, staging: true })).toHaveLength(2);
    expect(areaServed({ orte: [{ name: 'X', bestaetigt: false }], staging: false })).toBeUndefined();
  });
});

describe('Zeiten', () => {
  it('Tage und Uhrzeiten', () => {
    expect(parseTage('Montag bis Mittwoch')).toEqual(['Monday', 'Tuesday', 'Wednesday']);
    expect(parseTage('Montag, Freitag')).toEqual(['Monday', 'Friday']);
    expect(parseTage('nach Absprache')).toBeNull();
    expect(parseTage('Freitag bis Montag')).toBeNull();
    expect(parseZeiten('8:00–17:00 Uhr')).toEqual({ opens: '08:00', closes: '17:00' });
    expect(parseZeiten('08.30 bis 12.00')).toEqual({ opens: '08:30', closes: '12:00' });
    expect(parseZeiten('nach Vereinbarung')).toBeNull();
  });
});

describe('Weitere Typen', () => {
  it('BreadcrumbList: Positionen ab 1, absolute URLs', () => {
    const b = breadcrumb([
      { name: 'Start', url: `${SITE}/` },
      { name: 'Leistungen', url: `${SITE}/leistungen/` },
    ])!;
    expect(b.itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, name: 'Start', item: `${SITE}/` },
      { '@type': 'ListItem', position: 2, name: 'Leistungen', item: `${SITE}/leistungen/` },
    ]);
    expect(breadcrumb([])).toBeNull();
  });

  it('Service verweist per @id auf den Betrieb', () => {
    const s = service({ ...basis, firma: echteFirma, titel: 'Wallbox-Installation', beschreibung: 'Text', url: `${SITE}/leistungen/wallbox/` })!;
    expect(s.provider).toMatchObject({ '@id': `${SITE}/#organisation` });
    expect(s['@type']).toBe('Service');
  });

  it('FAQPage: Markdown wird zu Text', () => {
    expect(markdownZuText('**Ja.** Siehe [Seite](/x/).\n\n- Punkt eins\n- Punkt zwei')).toBe('Ja. Siehe Seite. Punkt eins Punkt zwei');
    const f = faqPage([{ frage: 'Geht das?', antwort: '**Ja**, [hier](/x/).' }])!;
    expect(JSON.stringify(f)).toContain('"text":"Ja, hier."');
  });

  it('Article: Datum nur wenn vorhanden, Autor Person oder Betrieb', () => {
    const roh = { site: SITE, firma: echteFirma, titel: 'Titel', beschreibung: 'Text', url: `${SITE}/ratgeber/a/`, bildUrl: `${SITE}/og/ratgeber/a.png` };
    const ohne = article(roh)!;
    expect(ohne).not.toHaveProperty('datePublished');
    expect(ohne.author).toMatchObject({ '@id': `${SITE}/#organisation` });
    const mit = article({ ...roh, veroeffentlicht: new Date('2026-12-01'), autorName: 'Erika Beispiel' })!;
    expect(mit.datePublished).toBe('2026-12-01');
    expect(mit.dateModified).toBe('2026-12-01');
    expect(mit.author).toEqual({ '@type': 'Person', name: 'Erika Beispiel' });
    expect(article({ ...roh, autorName: P('Autor') })!.author).toMatchObject({ '@type': 'HomeAndConstructionBusiness' });
  });

  it('Regionalseite: WebPage, kein Service/LocalBusiness je Ort', () => {
    const r = regionSeite({ site: SITE, ort: 'Werneck', titel: 'Renovierung in Werneck', beschreibung: 'x', url: `${SITE}/region/werneck/` })!;
    expect(r['@type']).toBe('WebPage');
    expect(JSON.stringify(r)).not.toContain('LocalBusiness');
  });
});

describe('Ausgabe', () => {
  it('escaped "<" und U+2028, @graph trägt @context einmal', () => {
    const s = serialisiere(dokument({ '@type': 'Thing', name: '</script><b>& ' }));
    expect(s).not.toContain('<');
    expect(s).not.toContain(' ');
    expect(JSON.parse(s).name).toBe('</script><b>& ');
    const g = graph([{ '@type': 'A' }, null, { '@type': 'B', leer: [], x: undefined }]);
    expect(g['@context']).toBe('https://schema.org');
    expect(g['@graph']).toEqual([{ '@type': 'A' }, { '@type': 'B' }]);
  });
});
