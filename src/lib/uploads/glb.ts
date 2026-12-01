// Structural check of a glTF 2.0 binary (GLB) from the room planner. The file cannot be re-encoded, so it
// is accepted only if it has exactly the shape the planner export produces (contract:
// src/components/forms/planer-schnittstelle.ts, LIMITS.modell / SIGNATUR.glb):
// - 12-byte header: magic "glTF", version 2, length = file size (multiple of 4),
// - chunk 0 JSON (4-byte aligned, inside the file, at most 1 MiB, strict UTF-8, padding only spaces),
//   optional chunk 1 BIN (4-byte aligned), nothing after it,
// - JSON: object, asset.version "2.0", no `uri` anywhere (neither external nor data:), extensions only from
//   the allow-list (also every key inside any `extensions` object), extensionsRequired ⊆ extensionsUsed,
//   buffers/bufferViews/accessors consistent with the BIN chunk, bounded counts and nesting,
// - resources bounded (P6-L-3): no images/textures/samplers (the export has none), every accessor lies
//   inside its bufferView, meshopt fallback buffers at most GLB_MAX_FALLBACK_BYTES in total, and every
//   EXT_meshopt_compression view reads from the BIN chunk and decodes to at most its bufferView.
// Pure function without I/O; never logs content.
import { LIMITS, SIGNATUR } from '../../components/forms/planer-schnittstelle.ts';

export const GLB_JSON_MAX = 1024 * 1024;
/** Upper bounds for array lengths in the glTF JSON (a planner model stays far below). */
export const GLB_MAX_EINTRAEGE = 20_000;
export const GLB_MAX_TIEFE = 32;
const ERLAUBTE_ERWEITERUNGEN = new Set<string>(LIMITS.modell.erweiterungen);
/** Sum of the meshopt fallback buffers (decoded size of the compressed views). */
export const GLB_MAX_FALLBACK_BYTES = 64 * 1024 * 1024;
const KOMPONENTE: Record<number, number> = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const ANZAHL: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
const MESHOPT_MODI = new Set(['ATTRIBUTES', 'TRIANGLES', 'INDICES']);
const MESHOPT_FILTER = new Set(['NONE', 'OCTAHEDRAL', 'QUATERNION', 'EXPONENTIAL', 'COLOR']);

/** Byte size of one accessor element without padding; matrices of 1/2-byte components are padded per column. */
function elementGroesse(componentType: number, type: string): number | null {
  const k = KOMPONENTE[componentType];
  const n = ANZAHL[type];
  if (!k || !n) return null;
  if (type.startsWith('MAT') && k < 4) {
    const spalten = Math.sqrt(n);
    return spalten * Math.ceil((spalten * k) / 4) * 4;
  }
  return k * n;
}

export type GlbFehler =
  | 'signatur'
  | 'laenge'
  | 'chunk'
  | 'json'
  | 'version'
  | 'uri'
  | 'erweiterung'
  | 'verweis'
  | 'umfang';

export type GlbErgebnis = { ok: true; json: Record<string, unknown>; binBytes: number } | { ok: false; grund: GlbFehler };

const istObjekt = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const nichtNeg = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;

class Abbruch extends Error {
  readonly grund: GlbFehler;
  constructor(grund: GlbFehler) {
    super(grund);
    this.grund = grund;
  }
}

/** Walks the JSON iteratively: no `uri` keys, extension keys only from the allow-list, depth and size bounded. */
function durchlaufe(wurzel: unknown) {
  const stapel: { wert: unknown; tiefe: number; inErweiterungen: boolean }[] = [{ wert: wurzel, tiefe: 0, inErweiterungen: false }];
  let knoten = 0;
  while (stapel.length) {
    const { wert, tiefe, inErweiterungen } = stapel.pop()!;
    if (++knoten > 2_000_000) throw new Abbruch('umfang');
    if (tiefe > GLB_MAX_TIEFE) throw new Abbruch('umfang');
    if (Array.isArray(wert)) {
      if (wert.length > GLB_MAX_EINTRAEGE * 16) throw new Abbruch('umfang');
      for (const w of wert) if (typeof w === 'object' && w !== null) stapel.push({ wert: w, tiefe: tiefe + 1, inErweiterungen: false });
      continue;
    }
    if (!istObjekt(wert)) continue;
    for (const [k, w] of Object.entries(wert)) {
      if (k === 'uri') throw new Abbruch('uri');
      if (inErweiterungen && !ERLAUBTE_ERWEITERUNGEN.has(k)) throw new Abbruch('erweiterung');
      if (typeof w === 'object' && w !== null) stapel.push({ wert: w, tiefe: tiefe + 1, inErweiterungen: k === 'extensions' });
    }
  }
}

function liste(json: Record<string, unknown>, name: string): unknown[] {
  const v = json[name];
  if (v === undefined) return [];
  if (!Array.isArray(v)) throw new Abbruch('json');
  if (v.length > GLB_MAX_EINTRAEGE) throw new Abbruch('umfang');
  return v;
}

function pruefeErweiterungslisten(json: Record<string, unknown>) {
  const benutzt = json.extensionsUsed ?? [];
  const noetig = json.extensionsRequired ?? [];
  if (!Array.isArray(benutzt) || !Array.isArray(noetig)) throw new Abbruch('json');
  for (const e of [...benutzt, ...noetig]) {
    if (typeof e !== 'string' || !ERLAUBTE_ERWEITERUNGEN.has(e)) throw new Abbruch('erweiterung');
  }
  for (const e of noetig) if (!benutzt.includes(e)) throw new Abbruch('erweiterung');
}

function pruefeVerweise(json: Record<string, unknown>, binBytes: number | null) {
  // The export never embeds images (plain colour materials only).
  for (const name of ['images', 'textures', 'samplers']) if (liste(json, name).length) throw new Abbruch('umfang');
  const buffers = liste(json, 'buffers');
  const laengen: number[] = [];
  let fallbackSumme = 0;
  buffers.forEach((b, i) => {
    if (!istObjekt(b) || !nichtNeg(b.byteLength)) throw new Abbruch('verweis');
    // Only buffer 0 may refer to the BIN chunk; further buffers without uri exist only as meshopt fallbacks.
    const fallback = istObjekt(b.extensions) && istObjekt(b.extensions.EXT_meshopt_compression) && b.extensions.EXT_meshopt_compression.fallback === true;
    if (i === 0 && !fallback) {
      if (binBytes === null || b.byteLength > binBytes) throw new Abbruch('verweis');
    } else if (!fallback) {
      throw new Abbruch('verweis');
    } else {
      fallbackSumme += b.byteLength;
      if (fallbackSumme > GLB_MAX_FALLBACK_BYTES) throw new Abbruch('umfang');
    }
    laengen.push(b.byteLength);
  });
  const istFallback = laengen.map((_, i) => {
    const b = buffers[i] as Record<string, unknown>;
    return istObjekt(b.extensions) && istObjekt(b.extensions.EXT_meshopt_compression) && b.extensions.EXT_meshopt_compression.fallback === true;
  });
  const views = liste(json, 'bufferViews');
  for (const v of views) {
    if (!istObjekt(v) || !nichtNeg(v.buffer) || !nichtNeg(v.byteLength) || v.byteLength < 1) throw new Abbruch('verweis');
    const offset = v.byteOffset ?? 0;
    if (!nichtNeg(offset) || v.buffer >= laengen.length || offset + v.byteLength > laengen[v.buffer]!) throw new Abbruch('verweis');
    if (v.byteStride !== undefined && (!nichtNeg(v.byteStride) || v.byteStride < 4 || v.byteStride > 252)) throw new Abbruch('verweis');
    const m = istObjekt(v.extensions) ? v.extensions.EXT_meshopt_compression : undefined;
    if (m !== undefined) pruefeMeshopt(m, v.byteLength, laengen, istFallback);
    // A view in a fallback buffer has no data of its own: it must be decoded from meshopt.
    else if (istFallback[v.buffer]) throw new Abbruch('verweis');
  }
  for (const a of liste(json, 'accessors')) {
    if (!istObjekt(a) || !nichtNeg(a.count) || a.count < 1) throw new Abbruch('verweis');
    // Accessors without bufferView (zero-filled) or with sparse data are never exported: reject, so the
    // count cannot make a loader allocate arbitrary memory.
    if (!nichtNeg(a.bufferView) || a.bufferView >= views.length || a.sparse !== undefined) throw new Abbruch('verweis');
    if (typeof a.componentType !== 'number' || typeof a.type !== 'string') throw new Abbruch('verweis');
    const groesse = elementGroesse(a.componentType, a.type);
    if (groesse === null) throw new Abbruch('verweis');
    const view = views[a.bufferView] as Record<string, unknown> & { byteLength: number; byteStride?: number };
    const offset = a.byteOffset ?? 0;
    if (!nichtNeg(offset)) throw new Abbruch('verweis');
    const schritt = view.byteStride ?? groesse;
    // last element must end inside the view (glTF 2.0 spec, accessor data size)
    if (offset + (a.count - 1) * schritt + groesse > view.byteLength) throw new Abbruch('verweis');
  }
  for (const name of ['meshes', 'nodes', 'materials', 'scenes', 'animations', 'skins', 'cameras']) liste(json, name);
}

/** EXT_meshopt_compression on a bufferView: source inside the BIN buffer, decoded size within the view. */
function pruefeMeshopt(m: unknown, viewBytes: number, laengen: number[], istFallback: boolean[]) {
  if (!istObjekt(m)) throw new Abbruch('verweis');
  const quelle = m.buffer;
  if (!nichtNeg(quelle) || quelle >= laengen.length || istFallback[quelle]) throw new Abbruch('verweis');
  const offset = m.byteOffset ?? 0;
  if (!nichtNeg(offset) || !nichtNeg(m.byteLength) || m.byteLength < 1 || offset + m.byteLength > laengen[quelle]!) throw new Abbruch('verweis');
  if (!nichtNeg(m.byteStride) || m.byteStride < 1 || m.byteStride > 256 || !nichtNeg(m.count) || m.count < 1) throw new Abbruch('verweis');
  if (typeof m.mode !== 'string' || !MESHOPT_MODI.has(m.mode)) throw new Abbruch('verweis');
  if (m.mode === 'ATTRIBUTES' ? m.byteStride % 4 !== 0 : m.byteStride !== 2 && m.byteStride !== 4) throw new Abbruch('verweis');
  if (m.filter !== undefined && (typeof m.filter !== 'string' || !MESHOPT_FILTER.has(m.filter))) throw new Abbruch('verweis');
  // The decoder writes count * byteStride bytes into the view.
  if (m.count * m.byteStride > viewBytes) throw new Abbruch('verweis');
}

export function pruefeGlb(daten: Uint8Array): GlbErgebnis {
  try {
    const sig = SIGNATUR.glb;
    if (daten.length < 20 || !sig.magic.every((b, i) => daten[i] === b)) return { ok: false, grund: 'signatur' };
    const dv = new DataView(daten.buffer, daten.byteOffset, daten.byteLength);
    if (dv.getUint32(4, true) !== sig.version) return { ok: false, grund: 'version' };
    const gesamt = dv.getUint32(8, true);
    if (gesamt !== daten.length || gesamt % 4 !== 0) return { ok: false, grund: 'laenge' };

    // Chunk 0: JSON
    const jsonLaenge = dv.getUint32(12, true);
    if (dv.getUint32(16, true) !== sig.chunkJson) return { ok: false, grund: 'chunk' };
    if (jsonLaenge === 0 || jsonLaenge % 4 !== 0 || 20 + jsonLaenge > gesamt) return { ok: false, grund: 'chunk' };
    if (jsonLaenge > GLB_JSON_MAX) return { ok: false, grund: 'umfang' };
    const pos = 20 + jsonLaenge;

    // Optional chunk 1: BIN, then the file must end.
    let binBytes: number | null = null;
    if (pos < gesamt) {
      if (pos + 8 > gesamt) return { ok: false, grund: 'chunk' };
      const binLaenge = dv.getUint32(pos, true);
      if (dv.getUint32(pos + 4, true) !== sig.chunkBin) return { ok: false, grund: 'chunk' };
      if (binLaenge % 4 !== 0 || pos + 8 + binLaenge !== gesamt) return { ok: false, grund: 'chunk' };
      binBytes = binLaenge;
    }

    // JSON: strict UTF-8 (no BOM), trailing padding only spaces (glTF spec).
    let ende = 20 + jsonLaenge;
    while (ende > 20 && daten[ende - 1] === 0x20) ende--;
    let text: string;
    try {
      text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(daten.subarray(20, ende));
    } catch {
      return { ok: false, grund: 'json' };
    }
    if (text.charCodeAt(0) === 0xfeff) return { ok: false, grund: 'json' };
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      return { ok: false, grund: 'json' };
    }
    if (!istObjekt(json)) return { ok: false, grund: 'json' };
    if (!istObjekt(json.asset) || json.asset.version !== '2.0') return { ok: false, grund: 'version' };
    if (json.asset.minVersion !== undefined && json.asset.minVersion !== '2.0') return { ok: false, grund: 'version' };

    durchlaufe(json);
    pruefeErweiterungslisten(json);
    pruefeVerweise(json, binBytes);
    return { ok: true, json, binBytes: binBytes ?? 0 };
  } catch (e) {
    if (e instanceof Abbruch) return { ok: false, grund: e.grund };
    return { ok: false, grund: 'json' };
  }
}
