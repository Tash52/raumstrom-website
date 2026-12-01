// backend-api, Phase 6 Fix-Runde 2: scene bounds of the GLB check (P6-L-3). Real exports pass, the audit's
// shape (thousands of accessors and meshes on one shared view) and graph tricks are rejected.
import { MeshoptEncoder } from 'meshoptimizer';
import { beforeAll, describe, expect, it } from 'vitest';
import { exportiereGlb } from '../../src/islands/planner/export/modell.ts';
import { ELEKTRO_TYPEN } from '../../src/lib/electro/index.ts';
import { fuegeEinrichtungHinzu, fuegeElektroHinzu, ladeVorlage, mitRaeumen, raumPolygon, schwerpunkt, VORLAGEN } from '../../src/lib/geometry/index.ts';
import { MOEBEL } from '../../src/lib/materials/index.ts';
import { GLB_GRENZEN, pruefeGlb } from '../../src/lib/uploads/glb.ts';
import { glbAus } from '../fixtures/backend-api/planer-dateien.ts';

beforeAll(async () => {
  await MeshoptEncoder.ready;
  if (!('FileReader' in globalThis)) {
    class FR {
      result: ArrayBuffer | null = null;
      onloadend: null | (() => void) = null;
      readAsArrayBuffer(b: Blob) {
        void b.arrayBuffer().then((x) => {
          this.result = x;
          this.onloadend?.();
        });
      }
    }
    (globalThis as unknown as { FileReader: unknown }).FileReader = FR;
  }
});

const grund = (b: Buffer | Uint8Array) => {
  const r = pruefeGlb(b);
  return r.ok ? 'ok' : r.grund;
};

/** `n` accessors (and meshes/nodes) of `count` VEC3 floats each on one shared view. */
function geteilt(n: number, count: number, extra: (j: Record<string, unknown>) => void = () => {}) {
  const bytes = count * 12;
  const json: Record<string, unknown> = {
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: Array.from({ length: n }, (_, i) => i) }],
    nodes: Array.from({ length: n }, (_, i) => ({ mesh: i })),
    meshes: Array.from({ length: n }, (_, i) => ({ primitives: [{ attributes: { POSITION: i } }] })),
    buffers: [{ byteLength: bytes }],
    bufferViews: [{ buffer: 0, byteLength: bytes }],
    accessors: Array.from({ length: n }, () => ({ bufferView: 0, componentType: 5126, count, type: 'VEC3' })),
  };
  extra(json);
  return glbAus(json, Buffer.alloc(bytes));
}

describe('GLB scene bounds (P6-L-3)', () => {
  it('fully furnished exports of every template pass', async () => {
    for (const v of VORLAGEN) {
      let p = ladeVorlage(v.id)!;
      for (const r of p.raeume) {
        const m = schwerpunkt(raumPolygon(p, r.knoten));
        for (let i = 0; i < 12; i++) {
          const e = fuegeElektroHinzu(p, { typ: ELEKTRO_TYPEN[i % ELEKTRO_TYPEN.length]!.id, ort: 'decke', x: m.x + (i % 4) * 0.1, y: m.y });
          if (e) p = e.projekt;
        }
        for (let i = 0; i < 8; i++) p = fuegeEinrichtungHinzu(p, { typ: MOEBEL[i % MOEBEL.length]!.id, x: m.x, y: m.y, drehungGrad: 0 }).projekt;
      }
      expect(grund(await exportiereGlb(mitRaeumen(p), MeshoptEncoder)), v.id).toBe('ok');
    }
  }, 60_000);

  it('rejects many accessors on one shared view (audit: 6000 x 6.8 MiB)', () => {
    expect(grund(geteilt(10, 1000))).toBe('ok');
    // decoded sum: 600 accessors x 120 KiB = 70 MiB > 64 MiB, although the view is only 120 KiB
    expect(grund(geteilt(600, 10_240))).toBe('umfang');
    expect(grund(geteilt(GLB_GRENZEN.meshes + 1, 1))).toBe('umfang');
  });

  it('rejects one accessor referenced by many primitives or drawn by many nodes', () => {
    const count = 1024 * 1024; // 12 MiB accessor
    const viele = (prims: number, nodes: number) =>
      geteilt(1, count, (j) => {
        j.meshes = [{ primitives: Array.from({ length: prims }, () => ({ attributes: { POSITION: 0 } })) }];
        j.nodes = Array.from({ length: nodes }, () => ({ mesh: 0 }));
        j.scenes = [{ nodes: Array.from({ length: nodes }, (_, i) => i) }];
      });
    expect(grund(viele(1, 1))).toBe('ok');
    expect(grund(viele(6, 1))).toBe('umfang'); // 72 MiB referenced
    expect(grund(viele(1, 30))).toBe('umfang'); // 360 MiB drawn
  });

  it('rejects broken scene graphs', () => {
    const mit = (f: (j: Record<string, unknown>) => void) => grund(geteilt(3, 3, f));
    expect(mit((j) => (j.nodes = [{ mesh: 0, children: [1] }, { mesh: 1, children: [0] }, { mesh: 2 }]))).toBe('verweis'); // cycle
    expect(mit((j) => (j.nodes = [{ mesh: 0, children: [2] }, { mesh: 1, children: [2] }, { mesh: 2 }]))).toBe('verweis'); // two parents
    expect(mit((j) => (j.nodes = [{ mesh: 0, children: [0] }, { mesh: 1 }, { mesh: 2 }]))).toBe('verweis'); // self
    expect(mit((j) => (j.scenes = [{ nodes: [0, 0] }]))).toBe('verweis'); // root used twice
    expect(mit((j) => (j.scenes = [{ nodes: [0] }, { nodes: [0] }]))).toBe('verweis');
    expect(mit((j) => (j.nodes = [{ mesh: 9 }]))).toBe('verweis');
    expect(mit((j) => (j.meshes = [{ primitives: [{ attributes: { POSITION: 7 } }] }]))).toBe('verweis');
    expect(mit((j) => (j.meshes = [{ primitives: [] }]))).toBe('verweis');
    expect(mit((j) => (j.meshes = [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }] }]))).toBe('verweis'); // no materials
    expect(mit((j) => (j.scene = 3))).toBe('verweis');
  });
});
