// Fully designed scene of a project with the planner's original materials (MaterialCache, procedural
// textures, CC0 detail textures) and daylight, outside React. Used for the four renders and by the
// internal viewer (/planer/ansehen/).
import * as THREE from 'three';
import type { MaterialRef, Projekt } from '../../../lib/geometry/index.ts';
import { type Textur, materialVon } from '../../../lib/materials/index.ts';
import { baueAusstattung, entsorgeAusstattung } from '../szene/ausstattung3d.ts';
import { type Szene, baueSzene } from '../szene/bauen.ts';
import { entsorgeGestaltung, gestalteSzene } from '../szene/gestaltung3d.ts';
import { MaterialCache } from '../szene/materialien.ts';
import { ladeDetail } from '../szene/texturen.ts';

export interface AnsichtsSzene {
  scene: THREE.Scene;
  szene: Szene;
  cache: MaterialCache;
  /** Resolves when the detail textures used by the project are loaded (or failed). */
  bereit: Promise<void>;
  dispose(): void;
}

/** All material references of a project (rooms and wall-side overrides). */
export function alleRefs(p: Projekt): MaterialRef[] {
  const refs: MaterialRef[] = [];
  for (const r of p.raeume) for (const ref of Object.values(r.gestaltung)) if (ref) refs.push(ref);
  for (const s of p.wandSeiten) for (const ref of [s.wand, s.fliesen]) if (ref) refs.push(ref);
  return refs;
}

export function texturenVon(refs: readonly MaterialRef[]): Textur[] {
  const t = new Set<Textur>();
  for (const r of refs) {
    const x = materialVon(r.material)?.darstellung.textur;
    if (x) t.add(x);
  }
  return [...t];
}

/** Daylight like the planner at 14:00 (hemisphere, sun with shadows on capable devices, fill light). */
export function setzeTageslicht(scene: THREE.Scene, mitte: THREE.Vector3, groesse: number, schatten: boolean): void {
  scene.background = new THREE.Color('#f4f1eb');
  scene.add(new THREE.HemisphereLight('#ffffff', '#cfc6b6', 1.6));
  const sonne = new THREE.DirectionalLight('#fff4e6', 2.2);
  const r = Math.max(12, groesse);
  sonne.position.set(mitte.x + r * 0.55, r * 0.75, mitte.z + r * 0.35);
  sonne.target.position.copy(mitte).setY(0);
  sonne.castShadow = schatten;
  if (schatten) {
    sonne.shadow.mapSize.set(2048, 2048);
    sonne.shadow.normalBias = 0.03;
    sonne.shadow.bias = -0.0004;
    const halb = Math.max(8, groesse * 0.65);
    Object.assign(sonne.shadow.camera, { left: -halb, right: halb, top: halb, bottom: -halb, near: 0.5, far: groesse * 4 + 40 });
    sonne.shadow.camera.updateProjectionMatrix();
  }
  scene.add(sonne, sonne.target);
  const fuell = new THREE.DirectionalLight('#ffffff', 0.35);
  fuell.position.set(mitte.x - 6, 9, mitte.z - 8);
  scene.add(fuell);
}

export function baueAnsichtsSzene(p: Projekt, renderer: THREE.WebGLRenderer, opt: { leicht: boolean; neuZeichnen?: () => void }): AnsichtsSzene {
  const scene = new THREE.Scene();
  const szene = baueSzene(p, { decken: true });
  const cache = new MaterialCache(renderer, opt.leicht, opt.neuZeichnen ?? (() => {}));
  gestalteSzene(szene, p, cache);
  const ausstattung = baueAusstattung(p, { zonen: false, waendeSichtbar: true });
  const schatten = !opt.leicht;
  szene.gruppe.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = schatten && (m.userData.art === 'wand' || m.userData.art === 'tuer');
    m.receiveShadow = m.userData.art !== 'decke';
  });
  scene.add(szene.gruppe, ausstattung);
  setzeTageslicht(scene, szene.mitte, szene.groesse, schatten);
  // the cache attached its texture callbacks first, so after these promises the uniforms are set
  const bereit = Promise.all(texturenVon(alleRefs(p)).map((t) => ladeDetail(t, renderer, opt.leicht))).then(() => undefined);
  return {
    scene,
    szene,
    cache,
    bereit,
    dispose() {
      entsorgeGestaltung(szene);
      szene.dispose();
      entsorgeAusstattung(ausstattung);
      cache.dispose();
    },
  };
}
