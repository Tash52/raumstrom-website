// GLB export of the planner model (Briefing 7.4): same geometry as the 3D view (baueSzene + design layer
// + furnishing layer), but without textures: every designed surface gets a plain colour material whose
// name is the catalogue id and whose extras carry the full MaterialRef, so RAUMSTROM's viewer
// (/planer/ansehen/) re-applies the original materials. Mesh extras carry the pick data (art, id, seite,
// raumId). Geometry is compressed with EXT_meshopt_compression (lib/export/glb.ts).
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import type { MaterialRef, Projekt } from '../../../lib/geometry/index.ts';
import { PROJEKT_VERSION } from '../../../lib/geometry/index.ts';
import { type Kategorie, STANDARD, materialVon, normalisiereRef, standardRef, stilVon } from '../../../lib/materials/index.ts';
import { type MeshoptKodierer, komprimiereMeshopt } from '../../../lib/export/glb.ts';
import { baueAusstattung, entsorgeAusstattung } from '../szene/ausstattung3d.ts';
import { baueSzene } from '../szene/bauen.ts';
import { entsorgeGestaltung, gestalteSzene } from '../szene/gestaltung3d.ts';
import type { MaterialCache } from '../szene/materialien.ts';

/** Extras of an exported material (read back by the viewer). */
export interface MaterialExtras {
  raumstrom: { kategorie: Kategorie; ref: MaterialRef } | { kategorie: 'tuer'; stil: string; farbe: string | null };
}

/** Stand-in for MaterialCache (same methods gestalteSzene uses): untextured, id-named materials. */
export class ExportMaterialien {
  private karte = new Map<string, THREE.MeshStandardMaterial>();
  beginne(): void {}
  aufraeumen(): void {}
  hole(ref: MaterialRef | null, kategorie: Kategorie): THREE.MeshStandardMaterial {
    const norm = normalisiereRef(ref ?? standardRef(STANDARD[kategorie]), kategorie)!;
    const key = `${kategorie}|${JSON.stringify(norm)}`;
    let m = this.karte.get(key);
    if (!m) {
      const eintrag = materialVon(norm.material);
      m = new THREE.MeshStandardMaterial({
        color: norm.farbe ?? eintrag?.standard.farbe ?? '#eeeeee',
        roughness: eintrag?.darstellung.rauheit ?? 0.8,
        metalness: eintrag?.darstellung.metall ?? 0,
      });
      m.name = norm.material;
      m.userData = { raumstrom: { kategorie, ref: norm } } satisfies MaterialExtras;
      this.karte.set(key, m);
    }
    return m;
  }
  holeTuer(stil: string | undefined, farbe: string | undefined): THREE.MeshStandardMaterial {
    const s = stil ?? 'tuer.glatt';
    const key = `tuer|${s}|${farbe ?? ''}`;
    let m = this.karte.get(key);
    if (!m) {
      const f = farbe ?? stilVon(s)?.farbe ?? '#f4f2ee';
      m = s === 'tuer.ganzglas' ? new THREE.MeshStandardMaterial({ color: f, roughness: 0.1, transparent: true, opacity: 0.45 }) : new THREE.MeshStandardMaterial({ color: f, roughness: 0.55 });
      m.name = s;
      m.userData = { raumstrom: { kategorie: 'tuer', stil: s, farbe: farbe ?? null } } satisfies MaterialExtras;
      this.karte.set(key, m);
    }
    return m;
  }
  dispose(): void {
    for (const m of this.karte.values()) m.dispose();
    this.karte.clear();
  }
}

/** Scene for the GLB: model, design and furnishing (no zones, no ground plane). */
export function baueExportSzene(p: Projekt): { scene: THREE.Scene; dispose(): void } {
  const szene = baueSzene(p, { decken: true });
  const mats = new ExportMaterialien();
  gestalteSzene(szene, p, mats as unknown as MaterialCache);
  const ausstattung = baueAusstattung(p, { zonen: false, waendeSichtbar: true });
  // the ground plane is a viewing aid of the planner, not part of the model
  for (const c of szene.gruppe.children) if ((c as THREE.Mesh).isMesh && !c.userData.art) c.visible = false;
  const scene = new THREE.Scene();
  scene.name = 'raumstrom-raumplan';
  scene.userData = { raumstrom: { projektVersion: PROJEKT_VERSION, name: p.name, einheit: 'Meter', achsen: 'Plan x = x, Plan y = z, Höhe = y' } };
  scene.add(szene.gruppe, ausstattung);
  return {
    scene,
    dispose() {
      entsorgeGestaltung(szene);
      szene.dispose();
      entsorgeAusstattung(ausstattung);
      mats.dispose();
    },
  };
}

/** Uncompressed GLB as produced by GLTFExporter (no textures, extras from userData). */
export async function exportiereRohGlb(p: Projekt): Promise<Uint8Array> {
  const { scene, dispose } = baueExportSzene(p);
  try {
    const erg = await new GLTFExporter().parseAsync(scene, { binary: true, onlyVisible: true, includeCustomExtensions: false });
    return new Uint8Array(erg as ArrayBuffer);
  } finally {
    dispose();
  }
}

/** Final GLB for the request: exported and meshopt-compressed (encoder loaded on demand). */
export async function exportiereGlb(p: Projekt, kodierer?: MeshoptKodierer): Promise<Uint8Array> {
  const roh = await exportiereRohGlb(p);
  let k = kodierer;
  if (!k) {
    const { MeshoptEncoder } = await import('meshoptimizer');
    await MeshoptEncoder.ready;
    k = MeshoptEncoder;
  }
  return komprimiereMeshopt(roh, k);
}
