// Project JSON round trip, draft on this device, request body and checks, render cameras (planner-export).
import { describe, expect, it } from 'vitest';
import { FELD, LIMITS, RENDER_ANSICHTEN } from '../../../src/components/forms/planer-schnittstelle.ts';
import { PROJEKT_VERSION, punktImPolygon, raumPolygon, serialisiere } from '../../../src/lib/geometry/index.ts';
import { type PlanerAngaben, baueFormData, leereAngaben, pruefeAngaben, pruefeDateien, uebertragungsListe, werteAntwortAus } from '../../../src/lib/export/anfrage.ts';
import { renderBlicke } from '../../../src/lib/export/ansichten.ts';
import { ENTWURF_SCHLUESSEL, type Speicher, ladeEntwurf, loescheEntwurf, speichereEntwurf } from '../../../src/lib/export/entwurf.ts';
import { leseProjektText, projektBytes, projektDateiName } from '../../../src/lib/export/projekt-datei.ts';
import { beispielProjekt } from './hilfen.ts';

const p = beispielProjekt();

class TestSpeicher implements Speicher {
  daten = new Map<string, string>();
  voll = false;
  getItem(k: string) {
    return this.daten.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    if (this.voll) throw new DOMException('quota', 'QuotaExceededError');
    this.daten.set(k, v);
  }
  removeItem(k: string) {
    this.daten.delete(k);
  }
}

describe('Projekt-JSON', () => {
  it('Rundlauf: serialisieren und wieder einlesen ergibt dasselbe Projekt (v2)', () => {
    const text = new TextDecoder().decode(projektBytes(p));
    expect(text.startsWith('{')).toBe(true);
    const r = leseProjektText(`﻿${text}`);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.projekt.version).toBe(PROJEKT_VERSION);
      expect(r.projekt.version).toBe(LIMITS.projekt.version);
      expect(r.projekt).toEqual(JSON.parse(text)); // same content (zod may reorder keys)
    }
  });
  it('lehnt fremde und kaputte Dateien verständlich ab', () => {
    expect(leseProjektText('nicht json').ok).toBe(false);
    expect(leseProjektText('{"a":').ok).toBe(false);
    expect(leseProjektText('{"version":3}').ok).toBe(false);
    expect(leseProjektText(' '.repeat(LIMITS.projekt.maxBytes + 1)).ok).toBe(false);
  });
  it('vergibt einen sicheren Dateinamen', () => {
    expect(projektDateiName({ ...p, name: 'Küche & Bad/Ost' }, new Date('2026-11-29T10:00:00Z'))).toBe('raumplan-kuche-bad-ost-2026-11-29.json');
    expect(projektDateiName({ ...p, name: '' }, new Date('2026-11-29T10:00:00Z'))).toBe('raumplan-projekt-2026-11-29.json');
  });
});

describe('Entwurf auf diesem Gerät', () => {
  it('speichert, lädt und löscht', () => {
    const s = new TestSpeicher();
    expect(ladeEntwurf(s)).toBeNull();
    const r = speichereEntwurf(p, s, new Date('2026-11-29T10:00:00Z'));
    expect(r).toEqual({ ok: true, gespeichertAm: '2026-11-29T10:00:00.000Z' });
    expect([...s.daten.keys()]).toEqual([ENTWURF_SCHLUESSEL]);
    const l = ladeEntwurf(s);
    expect(l && l.ok && l.projekt).toEqual(JSON.parse(serialisiere(p)));
    expect(loescheEntwurf(s)).toBe(true);
    expect(ladeEntwurf(s)).toBeNull();
  });
  it('fängt gesperrten oder vollen Speicher ab', () => {
    const s = new TestSpeicher();
    s.voll = true;
    expect(speichereEntwurf(p, s).ok).toBe(false);
    expect(speichereEntwurf(p, null).ok).toBe(false);
    expect(ladeEntwurf(null)).toBeNull();
    expect(loescheEntwurf(null)).toBe(false);
    const kaputt = new TestSpeicher();
    kaputt.daten.set(ENTWURF_SCHLUESSEL, '{kaputt');
    expect(ladeEntwurf(kaputt)).toEqual({ ok: false, fehler: expect.any(String) });
    const wirft: Speicher = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('SecurityError');
      },
      removeItem: () => {
        throw new Error('SecurityError');
      },
    };
    expect(ladeEntwurf(wirft)).toBeNull();
    expect(speichereEntwurf(p, wirft).ok).toBe(false);
    expect(loescheEntwurf(wirft)).toBe(false);
  });
});

const angaben: PlanerAngaben = { ...leereAngaben(), name: 'Erika Muster', email: 'erika@example.org', ort: '12345 Musterstadt', objektart: 'wohnung', kenntnisnahme: true, nachricht: ' Hallo ' };
const datei = (n: number, name: string, typ: string) => new File([new Uint8Array(n)], name, { type: typ });
const dateien = () => ({
  modell: datei(1000, 'm.glb', 'model/gltf-binary'),
  projekt: datei(500, 'p.json', 'application/json'),
  zusammenfassung: datei(800, 'z.pdf', 'application/pdf'),
  renders: RENDER_ANSICHTEN.map((a) => datei(300, `${a.id}.webp`, 'image/webp')),
  fotos: [datei(200, 'foto.jpg', 'image/jpeg')],
});

describe('Anfrage an /api/planner/submit', () => {
  it('prüft Pflichtfelder und Kenntnisnahme', () => {
    expect(pruefeAngaben(angaben)).toEqual({});
    const f = pruefeAngaben(leereAngaben());
    expect(Object.keys(f).sort()).toEqual(['email', 'kenntnisnahme', 'name', 'objektart', 'ort']);
    expect(pruefeAngaben({ ...angaben, email: 'kein-at' }).email).toBeDefined();
    expect(pruefeAngaben({ ...angaben, nachricht: 'x'.repeat(LIMITS.text.nachricht.max + 1) }).nachricht).toBeDefined();
  });
  it('baut den Body in Vertragsreihenfolge (Renders in RENDER_ANSICHTEN-Reihenfolge)', () => {
    const fd = baueFormData(angaben, dateien(), { altcha: 'payload', csrf: 'token' });
    const namen = [...fd.keys()];
    expect(namen.slice(0, 11)).toEqual(['name', 'email', 'telefon', 'ort', 'objektart', 'zeitraum', 'nachricht', 'kenntnisnahme', 'altcha', 'csrf', 'website']);
    expect(fd.get(FELD.kenntnisnahme)).toBe('ja');
    expect(fd.get(FELD.nachricht)).toBe('Hallo');
    expect(fd.get(FELD.website)).toBe('');
    expect(fd.getAll(FELD.renders).map((r) => (r as File).name)).toEqual(RENDER_ANSICHTEN.map((a) => `${a.id}.webp`));
    expect(fd.getAll(FELD.modell)).toHaveLength(1);
    expect(fd.getAll(FELD.fotos)).toHaveLength(1);
    // the PDF summary stays local (the server generates its own)
    expect(namen).not.toContain('zusammenfassung');
    expect(namen.slice(11)).toEqual(['modell', 'projekt', 'renders', 'renders', 'renders', 'renders', 'fotos']);
  });
  it('prüft Dateigrößen und die Gesamtgrenze', () => {
    expect(pruefeDateien(dateien())).toEqual({});
    expect(pruefeDateien({ ...dateien(), renders: dateien().renders.slice(0, 3) }).renders).toBeDefined();
    expect(pruefeDateien({ ...dateien(), modell: datei(LIMITS.modell.maxBytes + 1, 'm.glb', 'model/gltf-binary') }).modell).toBeDefined();
    const fotos = Array.from({ length: 6 }, (_, i) => datei(10, `f${i}.jpg`, 'image/jpeg'));
    expect(pruefeDateien({ ...dateien(), fotos }).fotos).toContain('höchstens 5');
    expect(uebertragungsListe(dateien()).map((z) => z.feld)).toEqual(['modell', 'projekt', 'renders', 'renders', 'renders', 'renders', 'fotos']);
  });
  it('wertet Server-Antworten feldgenau aus', () => {
    expect(werteAntwortAus(200, { ok: true })).toEqual({ ok: true });
    const r = werteAntwortAus(422, { ok: false, fehler: { email: 'Ungültig', renders: 'Zu groß', unbekannt: 'x' } });
    expect(r).toEqual({ ok: false, fehler: { email: 'Ungültig', renders: 'Zu groß' }, nachricht: 'Bitte prüfen Sie die markierten Angaben.' });
    const s = werteAntwortAus(429, null);
    expect(!s.ok && s.nachricht).toMatch(/Zu viele/);
    const n = werteAntwortAus(403, { ok: false, nachricht: 'Abgelaufen.' });
    expect(!n.ok && n.nachricht).toBe('Abgelaufen.');
  });
});

describe('Render-Blicke', () => {
  it('liefert vier Ansichten in Vertragsreihenfolge, Raumblicke innerhalb der Räume', () => {
    const k = renderBlicke(p, 4 / 3);
    expect(k.map((x) => x.id)).toEqual(RENDER_ANSICHTEN.map((a) => a.id));
    expect(k[1]!.art).toBe('ortho');
    const polys = p.raeume.map((r) => raumPolygon(p, r.knoten));
    for (const x of k.slice(2)) {
      expect(x.art).toBe('perspektive');
      if (x.art !== 'perspektive') continue;
      expect(x.position[1]).toBeCloseTo(1.6);
      expect(polys.some((poly) => punktImPolygon({ x: x.position[0], y: x.position[2] }, poly))).toBe(true);
    }
  });
  it('funktioniert ohne Räume', () => {
    const k = renderBlicke({ ...p, raeume: [], knoten: [], waende: [], oeffnungen: [], elektro: [], einrichtung: [], wandSeiten: [] });
    expect(k).toHaveLength(4);
    expect(k.every((x) => x.decken === false)).toBe(true);
  });
});
