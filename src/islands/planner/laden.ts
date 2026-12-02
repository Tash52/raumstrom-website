// Small loader in the /raumplaner/ page bundle: shows progress, checks WebGL, then imports the
// planner chunk (React app, geometry). three.js/CSG load later, only when the 3D view opens.
// State for tests: [data-planer-zustand] = laedt | bereit | fehler.
import { istSoftwareRenderer, pruefeWebGL } from '../../lib/motion/umgebung.ts';
import { istLeichtesGeraet } from './leistung.ts';

/** Active style packages, rendered by the page into data-planer-stilpakete (JSON, no inline script). */
function leseStilpakete(host: HTMLElement): import('../../lib/materials/index.ts').Stilpaket[] {
  try {
    const roh: unknown = JSON.parse(host.dataset.planerStilpakete ?? '[]');
    return Array.isArray(roh) ? roh.filter((x) => x && typeof x === 'object' && typeof x.id === 'string' && Array.isArray(x.wandfarben)) : [];
  } catch {
    return [];
  }
}

export async function ladePlaner(): Promise<void> {
  const host = document.querySelector<HTMLElement>('[data-planer-host]');
  const laden = host?.querySelector<HTMLElement>('[data-planer-laden]');
  const balken = laden?.querySelector('progress');
  if (!host || !laden) return;
  laden.hidden = false;
  const fortschritt = (wert: number, text?: string) => {
    if (balken) balken.value = wert;
    const t = laden.querySelector('[data-planer-laden-text]');
    if (text && t) t.textContent = text;
  };
  fortschritt(15);
  // planner works in 2D without WebGL; software renderers are allowed here (user asked for 3D explicitly)
  const gl = pruefeWebGL(false);
  host.dataset.planerWebgl = gl.ok ? 'ja' : 'nein';
  const leicht = istLeichtesGeraet({
    webgl: gl.ok,
    softwareRenderer: istSoftwareRenderer(gl.renderer),
    schmal: window.matchMedia('(max-width: 40rem)').matches,
    nurTouch: window.matchMedia('(pointer: coarse) and (hover: none)').matches,
    kerne: navigator.hardwareConcurrency || undefined,
    speicherGb: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
  });
  try {
    const modul = import('./start.tsx');
    fortschritt(55, 'Raumplaner wird gestartet …');
    const { startePlaner } = await modul;
    fortschritt(90);
    laden.remove();
    // Modus B (Grundriss-KI): the page sets data-planer-ki="an" only with features.floorplan_ai
    startePlaner(host, { webgl: gl.ok, leicht, stilpakete: leseStilpakete(host), ki: host.dataset.planerKi === 'an' });
    host.dataset.planerZustand = 'bereit';
  } catch {
    host.dataset.planerZustand = 'fehler';
    laden.hidden = false;
    laden.replaceChildren();
    const p = document.createElement('p');
    p.textContent = 'Der Raumplaner konnte nicht geladen werden. Bitte laden Sie die Seite neu oder schildern Sie uns Ihr Vorhaben über das ';
    const a = document.createElement('a');
    a.href = '/kontakt/';
    a.textContent = 'Kontaktformular';
    p.append(a, '.');
    laden.append(p);
  }
}
