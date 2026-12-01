// Viewer /planer/ansehen/ (planner-export, Phase 6 Fix P6-L-3): files are checked before three.js parses
// them: size limit per type, the server's GLB/JSON checkers, GLB memory bounds (accessor.count, meshopt
// sizes, images), so a crafted GLB cannot make three allocate gigabytes.
import { MeshoptEncoder } from 'meshoptimizer';
import { beforeAll, describe, expect, it } from 'vitest';
import { LIMITS } from '../../../src/components/forms/planer-schnittstelle.ts';
import { GLB_DEKODIERT_MAX, GLB_GRENZEN, glbSpeicherGrenzen, leseGlb, schreibeGlb } from '../../../src/lib/export/glb.ts';
import { exportiereGlb } from '../../../src/islands/planner/export/modell.ts';
import { pruefeDatei } from '../../../src/islands/viewer/pruefen.ts';
import { projektBytes } from '../../../src/lib/export/projekt-datei.ts';
import { beispielProjekt } from './hilfen.ts';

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

// rejected either by the server's pruefeGlb or by the viewer's own memory bounds (whichever is first)
const ABGELEHNT = /entspricht nicht dem Raumplaner-Export|überschreitet die Grenzen/;
const blob = (d: Uint8Array) => new Blob([d as BlobPart]);
const fehler = async (b: Blob) => pruefeDatei(b).then(() => 'ok', (e: Error) => e.message);

describe('Viewer prüft Dateien vor dem Laden', () => {
  const p = beispielProjekt();
  let glb: Uint8Array;
  beforeAll(async () => {
    glb = await exportiereGlb(p, MeshoptEncoder);
  });
  const veraendert = (fn: (json: ReturnType<typeof leseGlb>['json']) => void) => {
    const { json, bin } = leseGlb(glb);
    fn(json);
    return schreibeGlb(json, bin);
  };

  it('nimmt den eigenen Export (GLB und JSON v2) an', async () => {
    const { json, bin } = leseGlb(glb);
    expect(glbSpeicherGrenzen(json, bin!.length)).toEqual([]);
    expect((await pruefeDatei(blob(glb))).art).toBe('glb');
    const j = await pruefeDatei(blob(projektBytes(p)));
    expect(j.art === 'json' && j.projekt.raeume.length).toBe(p.raeume.length);
  });

  it('lehnt übergroße Dateien ab, ohne sie zu lesen', async () => {
    const gross = new Uint8Array(LIMITS.modell.maxBytes + 4);
    gross.set(glb.subarray(0, 12));
    expect(await fehler(blob(gross))).toMatch(/zu groß.*GLB/);
    const json = new Uint8Array(LIMITS.projekt.maxBytes + 1).fill(0x20);
    json[0] = 0x7b;
    expect(await fehler(blob(json))).toMatch(/zu groß.*Projekt-JSON/);
  });

  it('lehnt GLB-Speicherbomben ab (accessor.count, meshopt, Bilder)', async () => {
    // the viewer's own bounds alone already catch each case
    const grenzen = (fn: Parameters<typeof veraendert>[0]) => {
      const { json, bin } = leseGlb(veraendert(fn));
      return glbSpeicherGrenzen(json, bin!.length);
    };
    expect(grenzen((j) => void (j.accessors[0].count = 2 ** 28))).toContain('accessor 0 außerhalb');
    expect(grenzen((j) => void delete j.accessors[0].bufferView)).toContain('accessor 0');
    expect(grenzen((j) => void (j.images = [{ bufferView: 0, mimeType: 'image/png' }]))).toContain('Bilder/Texturen');
    expect(grenzen((j) => void (j.buffers[1].byteLength = GLB_DEKODIERT_MAX + 4))).toContain('dekodiert zu groß');
    const acc = veraendert((j) => {
      j.accessors[0].count = 2 ** 28;
    });
    expect(await fehler(blob(acc))).toMatch(ABGELEHNT);
    const ohneView = veraendert((j) => {
      delete j.accessors[0].bufferView;
    });
    expect(await fehler(blob(ohneView))).toMatch(ABGELEHNT);
    const mo = veraendert((j) => {
      const bv = j.bufferViews.find((v: { extensions?: unknown }) => v.extensions);
      bv.extensions.EXT_meshopt_compression.count = 2 ** 26;
    });
    expect(await fehler(blob(mo))).toMatch(ABGELEHNT);
    const fb = veraendert((j) => {
      j.buffers[1].byteLength = GLB_DEKODIERT_MAX + 4;
    });
    expect(await fehler(blob(fb))).toMatch(ABGELEHNT);
    const bild = veraendert((j) => {
      j.images = [{ bufferView: 0, mimeType: 'image/png' }];
    });
    expect(await fehler(blob(bild))).toMatch(ABGELEHNT);
  });

  it('lehnt viele Accessoren auf einer bufferView ab (P6-L-3, Fix-Runde 2)', async () => {
    // auditor pattern: 6000 accessors of a 6.8 MiB view, each its own mesh and node (~40 GB for WebGL)
    const bombe = (n: number, binLen: number, knoten = n) => {
      const count = Math.floor(binLen / 12);
      const json = {
        asset: { version: '2.0' },
        buffers: [{ byteLength: count * 12 }],
        bufferViews: [{ buffer: 0, byteLength: count * 12 }],
        accessors: Array.from({ length: n }, () => ({ bufferView: 0, componentType: 5126, count, type: 'VEC3' })),
        meshes: Array.from({ length: n }, (_, i) => ({ primitives: [{ attributes: { POSITION: i } }] })),
        nodes: Array.from({ length: knoten }, (_, i) => ({ mesh: i % n })),
        scenes: [{ nodes: Array.from({ length: knoten }, (_, i) => i) }],
        scene: 0,
      };
      return { json, glb: schreibeGlb(json, new Uint8Array(count * 12)) };
    };
    const gross = bombe(6000, Math.floor(6.8 * 1024 * 1024));
    expect(gross.glb.byteLength).toBeLessThan(LIMITS.modell.maxBytes);
    expect(glbSpeicherGrenzen(gross.json, gross.json.buffers[0]!.byteLength)).toEqual(expect.arrayContaining(['6000 Accessoren', '6000 Meshes', '6000 Primitives', 'Accessor-Daten zu groß']));
    const t = Date.now();
    expect(await fehler(blob(gross.glb))).toMatch(ABGELEHNT);
    expect(Date.now() - t).toBeLessThan(2000);
    // below the count bounds, the summed accessor bytes (shared view counted per accessor) still reject it
    const summe = bombe(100, 1024 * 1024);
    expect(glbSpeicherGrenzen(summe.json, summe.json.buffers[0]!.byteLength)).toEqual(['Accessor-Daten zu groß']);
    // many nodes on few small meshes: draw calls and nodes
    const knoten = bombe(4, 1200, GLB_GRENZEN.knoten + 1);
    expect(glbSpeicherGrenzen(knoten.json, 1200)).toEqual([`${GLB_GRENZEN.knoten + 1} Knoten`, `${GLB_GRENZEN.knoten + 1} Zeichnungen`]);
    // right at the bounds it passes
    const grenze = bombe(GLB_GRENZEN.accessoren, Math.floor(GLB_GRENZEN.accessorBytes / GLB_GRENZEN.accessoren), 0);
    grenze.json.meshes = grenze.json.meshes.slice(0, GLB_GRENZEN.meshes);
    expect(glbSpeicherGrenzen(grenze.json, grenze.json.buffers[0]!.byteLength)).toEqual([]);
    const { json, bin } = leseGlb(glb);
    expect(json.accessors.length * 8).toBeLessThan(GLB_GRENZEN.accessoren);
    expect(glbSpeicherGrenzen({ ...json, animations: [{}] }, bin!.length)).toEqual(['Animationen']);
  });

  it('lehnt fremde Dateien und ungültige Projekte ab', async () => {
    expect(await fehler(blob(new TextEncoder().encode('hallo')))).toMatch(/weder ein GLB/);
    expect(await fehler(blob(new TextEncoder().encode('{"version":2,"name":1}')))).toMatch(/ungültig/);
    const fremd = veraendert((j) => {
      j.extensionsUsed = [...(j.extensionsUsed ?? []), 'KHR_draco_mesh_compression'];
    });
    expect(await fehler(blob(fremd))).toMatch(/entspricht nicht.*erweiterung/);
  });
});
