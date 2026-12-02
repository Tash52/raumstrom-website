import { describe, expect, it } from 'vitest';
import { ratgeberLink } from '../../src/components/layout/navigation.ts';

const frei = { id: 'a', data: { entwurf: false } };
const entwurf = { id: 'b', data: { entwurf: true } };

describe('Footer-Link /ratgeber/ (nur wenn die Seite im Build existiert)', () => {
  it('Produktion: Flag aus -> kein Link', () => {
    expect(ratgeberLink([frei], false, false)).toBeNull();
  });
  it('Produktion: Flag an, nur Entwürfe oder leer -> kein Link', () => {
    expect(ratgeberLink([entwurf], true, false)).toBeNull();
    expect(ratgeberLink([], true, false)).toBeNull();
  });
  it('Produktion: Flag an und freigegebener Artikel -> Link', () => {
    expect(ratgeberLink([entwurf, frei], true, false)?.href).toBe('/ratgeber/');
  });
  it('Staging: Link, sobald ein Artikel (auch Entwurf) die Seite erzeugt', () => {
    expect(ratgeberLink([entwurf], false, true)?.href).toBe('/ratgeber/');
    expect(ratgeberLink([], false, true)).toBeNull();
  });
});
