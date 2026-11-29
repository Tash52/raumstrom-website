// Phase-5 follow-ups done by planner-export: the pipette on floor tiles must not name "halbhoch".
import { describe, expect, it } from 'vitest';
import { gestalteRaeume } from '../../../src/lib/geometry/index.ts';
import { nimmPipette } from '../../../src/islands/planner/gestalten/aktionen.ts';
import { gestaltStore } from '../../../src/islands/planner/gestalten/store.ts';
import { planerStore } from '../../../src/islands/planner/store.ts';
import { AUSSEN, mitWaenden, rechteck } from '../geometry/hilfen.ts';

describe('Pipette auf Bodenfliesen', () => {
  it('meldet keine Fliesenhöhe, die Wandfliesen-Auswahl behält sie', () => {
    const roh = mitWaenden(rechteck(0, 0, 3, 2.5), AUSSEN);
    const raumId = roh.raeume[0]!.id;
    planerStore.setState({ projekt: gestalteRaeume(roh, [raumId], { boden: { material: 'fliese.beton', format: '60x60', muster: 'kreuzfuge', farbe: '#a8a59f' } }) });
    gestaltStore.setState({ modus: 'fliesen', fliesenZiel: 'boden', wahl: { wand: null, boden: null, fliesen: null, decke: null, sockelleiste: null } });
    expect(nimmPipette({ art: 'boden', raumId })).toBe(true);
    const text = planerStore.getState().meldung?.text ?? '';
    expect(text).toContain('Pipette');
    expect(text).not.toContain('halbhoch');
  });
});
