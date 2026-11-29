// The four renders of the request (RENDER_ANSICHTEN order) in an offscreen WebGL renderer, independent of
// the planner's 3D view (works from the 2D plan, too). WebP (PNG where the browser cannot encode WebP),
// within LIMITS.render. Without WebGL the four images are 2D plan drawings (canvas), so the request
// still works on devices without 3D.
import * as THREE from 'three';
import { LIMITS, RENDER_ANSICHTEN } from '../../../components/forms/planer-schnittstelle.ts';
import type { Projekt } from '../../../lib/geometry/index.ts';
import { type Kamera, renderKameras } from '../../../lib/export/ansichten.ts';
import { type Primitiv, zeichneGrundriss } from '../../../lib/export/grundriss.ts';
import { baueAnsichtsSzene } from './szene.ts';

export interface RenderOptionen {
  leicht: boolean;
  webgl: boolean;
  /** 0..1 per finished image. */
  fortschritt?: (anteil: number) => void;
}

const GROESSE = { voll: [1600, 1200], leicht: [1200, 900] } as const;

function alsBlob(canvas: HTMLCanvasElement, typ: string, qualitaet?: number): Promise<Blob | null> {
  return new Promise((res) => canvas.toBlob(res, typ, qualitaet));
}

/** Encode within the size limit: WebP 0.86 -> 0.72 -> smaller canvas; PNG where WebP is unsupported. */
async function kodiere(canvas: HTMLCanvasElement, name: string): Promise<File> {
  let quelle = canvas;
  for (let versuch = 0; versuch < 4; versuch++) {
    for (const q of [0.86, 0.72]) {
      const b = await alsBlob(quelle, 'image/webp', q);
      if (!b) continue;
      const typ = b.type === 'image/webp' ? 'image/webp' : 'image/png';
      if (b.size <= LIMITS.render.maxBytes && (typ === 'image/webp' || b.type === 'image/png'))
        return new File([b], `${name}.${typ === 'image/webp' ? 'webp' : 'png'}`, { type: typ });
      if (typ !== 'image/webp') break; // PNG ignores quality: scale down instead
    }
    const klein = document.createElement('canvas');
    klein.width = Math.max(LIMITS.render.minKante, Math.round(quelle.width * 0.75));
    klein.height = Math.round((quelle.height * klein.width) / quelle.width);
    klein.getContext('2d')!.drawImage(quelle, 0, 0, klein.width, klein.height);
    quelle = klein;
  }
  throw new Error('Ansicht zu groß');
}

function kameraFuer(k: Kamera, aspekt: number): THREE.Camera {
  if (k.art === 'ortho') {
    const c = new THREE.OrthographicCamera(-k.halbeBreite, k.halbeBreite, k.halbeHoehe, -k.halbeHoehe, 0.1, k.hoehe + 10);
    c.position.set(k.mitte[0], k.hoehe, k.mitte[2]);
    c.up.set(0, 0, -1);
    c.lookAt(k.mitte[0], 0, k.mitte[2]);
    return c;
  }
  const c = new THREE.PerspectiveCamera(k.fov, aspekt, 0.05, 1000);
  c.position.set(...k.position);
  c.lookAt(...k.ziel);
  return c;
}

export async function erzeugeRenders(p: Projekt, opt: RenderOptionen): Promise<File[]> {
  const [b, h] = opt.leicht ? GROESSE.leicht : GROESSE.voll;
  if (!opt.webgl) return planBilder(p, b, h, opt);
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), antialias: !opt.leicht, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  } catch {
    return planBilder(p, b, h, opt);
  }
  const ansicht = baueAnsichtsSzene(p, renderer, { leicht: opt.leicht });
  try {
    renderer.setPixelRatio(1);
    renderer.setSize(b, h, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping; // as the planner's R3F canvas
    renderer.shadowMap.enabled = !opt.leicht;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    await ansicht.bereit;
    const dateien: File[] = [];
    for (const k of renderKameras(p, b / h)) {
      ansicht.szene.decken.visible = k.decken;
      renderer.render(ansicht.scene, kameraFuer(k, b / h));
      dateien.push(await kodiere(renderer.domElement, k.id));
      opt.fortschritt?.(dateien.length / RENDER_ANSICHTEN.length);
    }
    return dateien;
  } finally {
    ansicht.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
}

/** Draw plan primitives onto a 2D canvas (fallback renders). */
export function zeichnePrimitive(ctx: CanvasRenderingContext2D, primitive: readonly Primitiv[]): void {
  for (const pr of primitive) {
    if (pr.art === 'text') {
      ctx.font = `${pr.fett ? 700 : 400} ${pr.groesse}px Archivo, Arial, sans-serif`;
      ctx.fillStyle = pr.farbe;
      ctx.textAlign = pr.ausrichtung === 'mitte' ? 'center' : 'left';
      ctx.fillText(pr.text, pr.x, pr.y);
      continue;
    }
    ctx.beginPath();
    if (pr.art === 'kreis') ctx.arc(pr.mitte.x, pr.mitte.y, pr.r, 0, Math.PI * 2);
    else pr.punkte.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
    if (pr.art === 'polygon') ctx.closePath();
    if ((pr.art === 'polygon' || pr.art === 'kreis') && pr.fuellung) {
      ctx.fillStyle = pr.fuellung;
      ctx.fill();
    }
    if (pr.linie) {
      ctx.strokeStyle = pr.linie;
      ctx.lineWidth = pr.breite ?? 1;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }
}

async function planBilder(p: Projekt, b: number, h: number, opt: RenderOptionen): Promise<File[]> {
  const dateien: File[] = [];
  for (const a of RENDER_ANSICHTEN) {
    const c = document.createElement('canvas');
    c.width = b;
    c.height = h;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#fbfaf7';
    ctx.fillRect(0, 0, b, h);
    ctx.fillStyle = '#5c5a55';
    ctx.font = '400 22px Archivo, Arial, sans-serif';
    ctx.fillText(`${a.label}: 3D-Ansicht auf diesem Gerät nicht verfügbar, Grundriss als Ersatz.`, 40, 50);
    zeichnePrimitive(ctx, zeichneGrundriss(p, { x: 40, y: 80, breite: b - 80, hoehe: h - 120 }, { symbol: 12, schrift: 16 }).primitive);
    dateien.push(await kodiere(c, a.id));
    opt.fortschritt?.(dateien.length / RENDER_ANSICHTEN.length);
  }
  return dateien;
}
