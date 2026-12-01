// Viewer /planer/ansehen/ (planner-export, Phase 6 Fix P6-L-3): files are checked before three.js parses
// them: size limit per type, the server's GLB/JSON checkers, GLB memory bounds (accessor.count, meshopt
// sizes, images), so a crafted GLB cannot make three allocate gigabytes.
import { MeshoptEncoder } from 'meshoptimizer';
import { beforeAll, describe, expect, it } from 'vitest';
import { LIMITS } from '../../../src/components/forms/planer-schnittstelle.ts';
import { GLB_DEKODIERT_MAX, glbSpeicherGrenzen, leseGlb, schreibeGlb } from '../../../src/lib/export/glb.ts';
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
    const acc = veraendert((j) => {
      j.accessors[0].count = 2 ** 28;
    });
    expect(await fehler(blob(acc))).toMatch(/Grenzen.*accessor 0/);
    const ohneView = veraendert((j) => {
      delete j.accessors[0].bufferView;
    });
    expect(await fehler(blob(ohneView))).toMatch(/accessor 0/);
    const mo = veraendert((j) => {
      const bv = j.bufferViews.find((v: { extensions?: unknown }) => v.extensions);
      bv.extensions.EXT_meshopt_compression.count = 2 ** 26;
    });
    expect(await fehler(blob(mo))).toMatch(/meshopt/);
    const fb = veraendert((j) => {
      j.buffers[1].byteLength = GLB_DEKODIERT_MAX + 4;
    });
    expect(await fehler(blob(fb))).toMatch(/dekodiert zu groß|GLB/);
    const bild = veraendert((j) => {
      j.images = [{ bufferView: 0, mimeType: 'image/png' }];
    });
    expect(await fehler(blob(bild))).toMatch(/GLB/);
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
