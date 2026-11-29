// Internal viewer /planer/ansehen/ (planner-export, Briefing 7.4): RAUMSTROM drops a project JSON or the
// GLB of a request and sees the model in 3D with the original materials. Everything runs locally in the
// browser: the file is read with File.arrayBuffer(), nothing is uploaded, no request besides the site's
// own textures under /textures/. GLB: materials are restored from their extras (catalogue MaterialRef).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { type Projekt, formatFlaeche } from '../../lib/geometry/index.ts';
import { leseProjektText } from '../../lib/export/projekt-datei.ts';
import type { MaterialExtras } from '../planner/export/modell.ts';
import { baueAnsichtsSzene, setzeTageslicht } from '../planner/export/szene.ts';
import { MaterialCache } from '../planner/szene/materialien.ts';

const MAX_BYTES = 50 * 1024 * 1024;

interface Geladen {
  wurzel: THREE.Object3D;
  decken: THREE.Object3D | null;
  dispose(): void;
}

export function starteViewer(host: HTMLElement): void {
  const ablage = host.querySelector<HTMLElement>('[data-viewer-ablage]')!;
  const eingabe = host.querySelector<HTMLInputElement>('[data-viewer-datei]')!;
  const status = host.querySelector<HTMLElement>('[data-viewer-status]')!;
  const info = host.querySelector<HTMLElement>('[data-viewer-info]')!;
  const buehne = host.querySelector<HTMLElement>('[data-viewer-buehne]')!;
  const knoepfe = host.querySelector<HTMLElement>('[data-viewer-knoepfe]')!;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true });
  } catch {
    status.textContent = 'Dieser Browser unterstützt kein WebGL. Die 3D-Ansicht ist nicht verfügbar.';
    host.dataset.viewerZustand = 'fehler';
    return;
  }
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  buehne.append(renderer.domElement);
  const kamera = new THREE.PerspectiveCamera(50, 1, 0.05, 1000);
  const steuerung = new OrbitControls(kamera, renderer.domElement);
  steuerung.maxPolarAngle = Math.PI / 2 - 0.05;
  let scene = new THREE.Scene();
  let geladen: Geladen | null = null;
  let mitte = new THREE.Vector3();
  let groesse = 10;

  const zeichne = () => renderer.render(scene, kamera);
  steuerung.addEventListener('change', zeichne);
  const passeAn = () => {
    const b = buehne.clientWidth || 800;
    const h = buehne.clientHeight || 500;
    renderer.setSize(b, h, false);
    kamera.aspect = b / h;
    kamera.updateProjectionMatrix();
    zeichne();
  };
  new ResizeObserver(passeAn).observe(buehne);

  const schraeg = () => {
    const d = Math.max(6, groesse * 1.05);
    kamera.position.set(mitte.x + d * 0.55, d * 0.85, mitte.z + d * 0.75);
    steuerung.target.copy(mitte).setY(0);
    steuerung.update();
    zeichne();
  };
  const drauf = () => {
    kamera.position.set(mitte.x, Math.max(6, groesse * 1.1), mitte.z + 0.001);
    steuerung.target.copy(mitte).setY(0);
    steuerung.update();
    zeichne();
  };

  const zeigeInfo = (zeilen: Array<[string, string]>) => {
    info.replaceChildren();
    const dl = document.createElement('dl');
    for (const [k, v] of zeilen) {
      const dt = document.createElement('dt');
      dt.textContent = k;
      const dd = document.createElement('dd');
      dd.textContent = v;
      dl.append(dt, dd);
    }
    info.append(dl);
  };

  const ladeProjekt = (p: Projekt): Geladen => {
    const a = baueAnsichtsSzene(p, renderer, { leicht: false, neuZeichnen: zeichne });
    void a.bereit.then(zeichne);
    scene = a.scene;
    zeigeInfo([
      ['Projekt', p.name || 'ohne Namen'],
      ['Räume', p.raeume.map((r) => `${r.name} (${formatFlaeche(r.flaeche)})`).join(', ') || 'keine'],
      ['Elektro-Punkte', String(p.elektro.length)],
      ['Möbel (nur Visualisierung)', String(p.einrichtung.length)],
    ]);
    return { wurzel: a.szene.gruppe, decken: a.szene.decken, dispose: a.dispose };
  };

  const ladeGlb = async (daten: ArrayBuffer): Promise<Geladen> => {
    const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(daten, '');
    const cache = new MaterialCache(renderer, false, zeichne);
    let ersetzt = 0;
    const ids = new Set<string>();
    gltf.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const extras = (m.material as THREE.Material).userData as Partial<MaterialExtras>;
      const r = extras.raumstrom;
      if (r && 'ref' in r) {
        m.material = cache.hole(r.ref, r.kategorie);
        ids.add(r.ref.material);
        ersetzt++;
      } else if (r && r.kategorie === 'tuer') {
        m.material = cache.holeTuer(r.stil, r.farbe ?? undefined);
        ersetzt++;
      }
      const art = m.userData.art;
      m.castShadow = art === 'wand' || art === 'tuer';
      m.receiveShadow = art !== 'decke';
    });
    const neu = new THREE.Scene();
    neu.add(gltf.scene);
    const box = new THREE.Box3().setFromObject(gltf.scene);
    setzeTageslicht(neu, box.getCenter(new THREE.Vector3()), box.getSize(new THREE.Vector3()).length(), true);
    scene = neu;
    const extras = (gltf.scene.userData.raumstrom ?? gltf.parser.json.scenes?.[0]?.extras?.raumstrom) as { name?: string; projektVersion?: number } | undefined;
    zeigeInfo([
      ['Projekt', extras?.name || 'ohne Namen'],
      ['Projektmodell', extras?.projektVersion ? `Version ${extras.projektVersion}` : 'unbekannt'],
      ['Flächen mit Katalog-Material', String(ersetzt)],
      ['Materialien', [...ids].sort().join(', ') || 'keine'],
    ]);
    return {
      wurzel: gltf.scene,
      decken: gltf.scene.getObjectByName('decken') ?? null,
      dispose() {
        cache.dispose();
        gltf.scene.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      },
    };
  };

  const oeffne = async (datei: File) => {
    status.textContent = `${datei.name} wird geöffnet …`;
    host.dataset.viewerZustand = 'laedt';
    try {
      if (datei.size > MAX_BYTES) throw new Error('Die Datei ist zu groß.');
      const daten = await datei.arrayBuffer();
      const kopf = new Uint8Array(daten, 0, Math.min(4, daten.byteLength));
      const istGlb = kopf[0] === 0x67 && kopf[1] === 0x6c && kopf[2] === 0x54 && kopf[3] === 0x46;
      let neu: Geladen;
      if (istGlb) neu = await ladeGlb(daten);
      else {
        const r = leseProjektText(new TextDecoder().decode(daten));
        if (!r.ok) throw new Error(r.fehler.slice(0, 3).join(' '));
        neu = ladeProjekt(r.projekt);
      }
      geladen?.dispose();
      geladen = neu;
      const box = new THREE.Box3().setFromObject(neu.wurzel);
      mitte = box.getCenter(new THREE.Vector3());
      groesse = box.getSize(new THREE.Vector3()).length();
      if (neu.decken) neu.decken.visible = false;
      knoepfe.hidden = false;
      host.dataset.viewerZustand = 'bereit';
      host.dataset.viewerArt = istGlb ? 'glb' : 'json';
      status.textContent = `${datei.name} geöffnet (${istGlb ? 'GLB' : 'Projekt-JSON'}).`;
      passeAn();
      schraeg();
    } catch (e) {
      host.dataset.viewerZustand = 'fehler';
      status.textContent = `Die Datei konnte nicht geöffnet werden. ${e instanceof Error ? e.message : ''}`;
    }
  };

  eingabe.addEventListener('change', () => {
    const f = eingabe.files?.[0];
    if (f) void oeffne(f);
  });
  ablage.addEventListener('dragover', (e) => {
    e.preventDefault();
    ablage.classList.add('ist-aktiv');
  });
  ablage.addEventListener('dragleave', () => ablage.classList.remove('ist-aktiv'));
  ablage.addEventListener('drop', (e) => {
    e.preventDefault();
    ablage.classList.remove('ist-aktiv');
    const f = e.dataTransfer?.files?.[0];
    if (f) void oeffne(f);
  });
  knoepfe.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-viewer-aktion]');
    if (!b) return;
    const aktion = b.dataset.viewerAktion;
    if (aktion === 'schraeg') schraeg();
    else if (aktion === 'drauf') drauf();
    else if (aktion === 'decken' && geladen?.decken) {
      geladen.decken.visible = !geladen.decken.visible;
      b.setAttribute('aria-pressed', String(geladen.decken.visible));
      zeichne();
    }
  });
  host.dataset.viewerZustand = 'leer';
  passeAn();
}
