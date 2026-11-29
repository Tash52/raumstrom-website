// GLB export (planner-export, Phase 6): structure as the server checks it, only allowed extensions,
// meshopt compression that three's GLTFLoader decodes, materials as catalogue ids in extras, no textures.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { MeshoptEncoder } from 'meshoptimizer';
import { beforeAll, describe, expect, it } from 'vitest';
import { LIMITS } from '../../../src/components/forms/planer-schnittstelle.ts';
import { komprimiereMeshopt, leseGlb, pruefeGlb, schreibeGlb } from '../../../src/lib/export/glb.ts';
import { exportiereGlb, exportiereRohGlb } from '../../../src/islands/planner/export/modell.ts';
import { beispielProjekt } from './hilfen.ts';

// GLTFExporter (binary) reads its Blob through FileReader, which Node does not have.
beforeAll(async () => {
  await MeshoptEncoder.ready;
  if (!('FileReader' in globalThis)) {
    class FR {
      result: ArrayBuffer | string | null = null;
      onloadend: null | (() => void) = null;
      readAsArrayBuffer(b: Blob) {
        void b.arrayBuffer().then((x) => {
          this.result = x;
          this.onloadend?.();
        });
      }
      readAsDataURL(b: Blob) {
        void b.arrayBuffer().then((x) => {
          this.result = `data:${b.type};base64,${Buffer.from(x).toString('base64')}`;
          this.onloadend?.();
        });
      }
    }
    (globalThis as unknown as { FileReader: unknown }).FileReader = FR;
  }
});

async function lade(glb: Uint8Array) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  return loader.parseAsync(glb.slice().buffer, '');
}

describe('GLB-Export', () => {
  const p = beispielProjekt();

  it('erfüllt die Strukturprüfung des Servers und ist kleiner als das Rohmodell', async () => {
    const roh = await exportiereRohGlb(p);
    const glb = await exportiereGlb(p, MeshoptEncoder);
    expect(pruefeGlb(glb)).toEqual([]);
    expect(glb.length).toBeLessThan(roh.length);
    expect(glb.length).toBeLessThan(LIMITS.modell.maxBytes);
    const { json } = leseGlb(glb);
    expect(json.extensionsRequired).toContain('EXT_meshopt_compression');
    for (const e of json.extensionsUsed ?? []) expect(LIMITS.modell.erweiterungen).toContain(e);
    expect(json.images ?? []).toEqual([]);
    expect(json.textures ?? []).toEqual([]);
    expect(json.buffers.every((b: Record<string, unknown>) => !('uri' in b))).toBe(true);
  });

  it('trägt Materialien als Katalog-IDs und Pick-Daten in extras', async () => {
    const { json } = leseGlb(await exportiereGlb(p, MeshoptEncoder));
    const mats = json.materials as Array<{ name: string; extras?: { raumstrom?: { kategorie: string; ref?: { material: string } } } }>;
    const ids = mats.flatMap((m) => (m.extras?.raumstrom?.ref ? [m.extras.raumstrom.ref.material] : []));
    expect(ids).toContain('putz.kalk');
    expect(ids).toContain('boden.parkett');
    expect(ids).toContain('fliese.matt');
    expect(ids).toContain('farbe.matt');
    const akzent = mats.find((m) => m.extras?.raumstrom?.ref?.material === 'farbe.matt')!;
    expect((akzent.extras!.raumstrom!.ref as { farbe?: string }).farbe).toBe('#7a8b6f');
    const knoten = json.nodes as Array<{ name?: string; extras?: Record<string, unknown> }>;
    expect(knoten.some((n) => n.extras?.art === 'wand' && n.extras?.seite === 'links')).toBe(true);
    expect(knoten.some((n) => n.extras?.art === 'boden')).toBe(true);
    expect(knoten.some((n) => n.extras?.art === 'elektro')).toBe(true);
    expect(knoten.some((n) => n.extras?.art === 'moebel')).toBe(true);
    expect(json.scenes[json.scene ?? 0].extras.raumstrom.projektVersion).toBe(2);
  });

  it('lädt mit GLTFLoader und MeshoptDecoder mit unveränderter Geometrie', async () => {
    const roh = await lade(await exportiereRohGlb(p));
    const glb = await lade(await exportiereGlb(p, MeshoptEncoder));
    const box = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o);
    const a = box(roh.scene);
    const b = box(glb.scene);
    expect(b.min.distanceTo(a.min)).toBeLessThan(1e-4);
    expect(b.max.distanceTo(a.max)).toBeLessThan(1e-4);
    let dreieckeA = 0;
    let dreieckeB = 0;
    roh.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) dreieckeA += m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position!.count;
    });
    glb.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) dreieckeB += m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position!.count;
    });
    expect(dreieckeB).toBe(dreieckeA);
    let mitRef = 0;
    glb.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && (m.material as THREE.Material).userData.raumstrom) mitRef++;
    });
    expect(mitRef).toBeGreaterThan(10);
  });

  it('Container: Schreiben/Lesen ist verlustfrei, Prüfung erkennt Fehler', () => {
    const json = { asset: { version: '2.0' }, buffers: [{ byteLength: 4 }] };
    const glb = schreibeGlb(json, new Uint8Array([1, 2, 3, 4]));
    expect(pruefeGlb(glb)).toEqual([]);
    expect(leseGlb(glb).json).toEqual(json);
    expect([...leseGlb(glb).bin!]).toEqual([1, 2, 3, 4]);
    expect(pruefeGlb(schreibeGlb({ asset: { version: '2.0' }, buffers: [{ byteLength: 1, uri: 'data:,' }] }, null))).toContain('uri');
    expect(pruefeGlb(schreibeGlb({ asset: { version: '2.0' }, extensionsUsed: ['KHR_draco_mesh_compression'] }, null))).toContain('Erweiterung KHR_draco_mesh_compression');
    const kaputt = glb.slice();
    kaputt[8] = 0;
    expect(pruefeGlb(kaputt)).toContain('Längenfeld');
    // nothing compressible -> unchanged
    expect(komprimiereMeshopt(glb, MeshoptEncoder)).toBe(glb);
  });
});
