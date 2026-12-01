// GLB container helpers (pure TS, no three.js): read/write the binary glTF container, apply
// EXT_meshopt_compression to the vertex and index buffer views of an exported GLB, and check a GLB the
// same way the server does (planer-schnittstelle.ts LIMITS.modell, docs/agent-reports/6-backend-api-vertrag.md).
import { LIMITS, SIGNATUR } from '../../components/forms/planer-schnittstelle.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
export type GltfJson = Record<string, any>;

const MAGIC = 0x46546c67; // "glTF"
const pad4 = (n: number) => (n + 3) & ~3;

export function leseGlb(daten: Uint8Array): { json: GltfJson; bin: Uint8Array | null } {
  const dv = new DataView(daten.buffer, daten.byteOffset, daten.byteLength);
  if (daten.byteLength < 20 || dv.getUint32(0, true) !== MAGIC) throw new Error('Keine GLB-Datei');
  if (dv.getUint32(4, true) !== SIGNATUR.glb.version) throw new Error('GLB-Version wird nicht unterstützt');
  const jsonLaenge = dv.getUint32(12, true);
  if (dv.getUint32(16, true) !== SIGNATUR.glb.chunkJson) throw new Error('GLB ohne JSON-Chunk');
  const json = JSON.parse(new TextDecoder().decode(daten.subarray(20, 20 + jsonLaenge))) as GltfJson;
  let bin: Uint8Array | null = null;
  const o = 20 + jsonLaenge;
  if (o + 8 <= daten.byteLength && dv.getUint32(o + 4, true) === SIGNATUR.glb.chunkBin) {
    bin = daten.subarray(o + 8, o + 8 + dv.getUint32(o, true));
  }
  return { json, bin };
}

export function schreibeGlb(json: GltfJson, bin: Uint8Array | null): Uint8Array {
  const jsonBytes = new TextEncoder().encode(JSON.stringify(json));
  const jl = pad4(jsonBytes.length);
  const bl = bin ? pad4(bin.length) : 0;
  const gesamt = 12 + 8 + jl + (bin ? 8 + bl : 0);
  const out = new Uint8Array(gesamt);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, MAGIC, true);
  dv.setUint32(4, 2, true);
  dv.setUint32(8, gesamt, true);
  dv.setUint32(12, jl, true);
  dv.setUint32(16, SIGNATUR.glb.chunkJson, true);
  out.set(jsonBytes, 20);
  out.fill(0x20, 20 + jsonBytes.length, 20 + jl); // JSON chunk padded with spaces
  if (bin) {
    const o = 20 + jl;
    dv.setUint32(o, bl, true);
    dv.setUint32(o + 4, SIGNATUR.glb.chunkBin, true);
    out.set(bin, o + 8);
  }
  return out;
}

const KOMPONENTE: Record<number, number> = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const ANZAHL: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };

export interface MeshoptKodierer {
  encodeGltfBuffer(source: Uint8Array, count: number, size: number, mode: string): Uint8Array;
}

/**
 * EXT_meshopt_compression for every buffer view that holds exactly one tightly packed vertex attribute
 * (element size multiple of 4) or index accessor. Compressed data goes into the BIN chunk (buffer 0);
 * the views point into a fallback buffer without data (buffer 1), so the extension is required.
 * Returns the input unchanged when nothing can be compressed.
 */
export function komprimiereMeshopt(glb: Uint8Array, kodierer: MeshoptKodierer): Uint8Array {
  const { json, bin } = leseGlb(glb);
  if (!bin || !Array.isArray(json.bufferViews) || (json.buffers?.length ?? 0) !== 1) return glb;
  const accessors: any[] = json.accessors ?? [];
  const nutzer = new Map<number, number[]>();
  accessors.forEach((a, i) => {
    if (typeof a.bufferView === 'number') nutzer.set(a.bufferView, [...(nutzer.get(a.bufferView) ?? []), i]);
  });
  const indexAcc = new Map<number, boolean>(); // accessor -> only used by triangle lists
  for (const m of json.meshes ?? [])
    for (const pr of m.primitives ?? [])
      if (typeof pr.indices === 'number') indexAcc.set(pr.indices, (indexAcc.get(pr.indices) ?? true) && (pr.mode ?? 4) === 4);

  const teile: Uint8Array[] = [];
  let binLaenge = 0;
  let fallbackLaenge = 0;
  let komprimiert = 0;
  const lege = (d: Uint8Array) => {
    const o = binLaenge;
    teile.push(d);
    binLaenge = pad4(o + d.length);
    if (binLaenge > o + d.length) teile.push(new Uint8Array(binLaenge - o - d.length));
    return o;
  };

  json.bufferViews.forEach((bv: any, i: number) => {
    const start = bv.byteOffset ?? 0;
    const daten = bin.subarray(start, start + bv.byteLength);
    const acc = nutzer.get(i);
    const a = acc?.length === 1 ? accessors[acc[0]!] : null;
    let modus: 'ATTRIBUTES' | 'TRIANGLES' | 'INDICES' | null = null;
    let groesse = 0;
    if (a && !a.sparse && (a.byteOffset ?? 0) === 0) {
      groesse = (KOMPONENTE[a.componentType] ?? 0) * (ANZAHL[a.type] ?? 0);
      // the exporter pads views to 4 bytes (e.g. an odd number of uint16 indices)
      const dicht = groesse > 0 && bv.byteLength >= a.count * groesse && bv.byteLength - a.count * groesse < 4;
      if (indexAcc.has(acc![0]!)) {
        if (dicht && (groesse === 2 || groesse === 4) && a.type === 'SCALAR') modus = indexAcc.get(acc![0]!) && a.count % 3 === 0 ? 'TRIANGLES' : 'INDICES';
      } else if (dicht && groesse % 4 === 0 && groesse <= 256 && (bv.byteStride === undefined || bv.byteStride === groesse) && bv.target !== 34963) {
        modus = 'ATTRIBUTES';
      }
    }
    if (modus) {
      const kodiert = kodierer.encodeGltfBuffer(daten.slice(0, a.count * groesse), a.count, groesse, modus);
      bv.byteLength = a.count * groesse;
      const o = lege(kodiert);
      bv.extensions = { ...(bv.extensions ?? {}), EXT_meshopt_compression: { buffer: 0, byteOffset: o, byteLength: kodiert.length, byteStride: groesse, mode: modus, count: a.count } };
      bv.buffer = 1;
      bv.byteOffset = fallbackLaenge;
      fallbackLaenge = pad4(fallbackLaenge + bv.byteLength);
      komprimiert++;
    } else {
      bv.byteOffset = lege(daten);
    }
  });
  if (!komprimiert) return glb;
  const neu = new Uint8Array(binLaenge);
  let o = 0;
  for (const t of teile) {
    neu.set(t, o);
    o += t.length;
  }
  json.buffers = [{ byteLength: binLaenge }, { byteLength: fallbackLaenge, extensions: { EXT_meshopt_compression: { fallback: true } } }];
  const ext = 'EXT_meshopt_compression';
  json.extensionsUsed = [...new Set([...(json.extensionsUsed ?? []), ext])];
  json.extensionsRequired = [...new Set([...(json.extensionsRequired ?? []), ext])];
  return schreibeGlb(json, neu);
}

/** Upper bound for the memory three.js allocates for decoded geometry of one GLB (viewer). */
export const GLB_DEKODIERT_MAX = 64 * 1024 * 1024;

/**
 * Structure counts of a planner GLB (Fix-Runde 2, P6-L-3: 6000 accessors on one bufferView hung the tab
 * for 122 s). Measured on a saturated export (EFH-EG template, 7 rooms, every wall side with 6 electrical
 * points, 3 ceiling lights and all 10 furniture types per room, accent walls, wall tiles): 425 accessors,
 * 147 meshes/primitives, 1696 nodes, 1308 drawn primitives, 0.14 MiB decoded. The bounds leave a factor
 * of 5 to 10; a GLB right at all bounds parses in about 1 s (Node, three GLTFLoader).
 */
export const GLB_GRENZEN = {
  accessoren: 4096,
  meshes: 2048,
  primitives: 2048,
  knoten: 8192,
  /** sum over all nodes of the primitives of their mesh (draw calls three creates) */
  zeichnungen: 8192,
  /** sum of count * element size over all accessors; views referenced several times count several times */
  accessorBytes: GLB_DEKODIERT_MAX,
} as const;

/**
 * Memory bounds a planner GLB keeps (the viewer checks them before GLTFLoader.parseAsync, P6-L-3):
 * no images/textures (materials are catalogue IDs), no animations/skins/morph targets, every accessor
 * dense inside its bufferView (no sparse accessors, none without bufferView: three would allocate
 * count * size zero-filled), meshopt views read from the BIN chunk and decode to exactly their declared
 * size, all decoded data and the fallback buffers together at most GLB_DEKODIERT_MAX, and the counts of
 * GLB_GRENZEN (accessors, meshes, primitives, nodes, draw calls, accessor bytes). Empty list = fine.
 */
export function glbSpeicherGrenzen(json: GltfJson, binBytes: number): string[] {
  const p: string[] = [];
  const zahl = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
  const liste = (v: unknown): any[] => (Array.isArray(v) ? v : []);
  if ((json.images?.length ?? 0) > 0 || (json.textures?.length ?? 0) > 0) p.push('Bilder/Texturen');
  if ((json.animations?.length ?? 0) > 0 || (json.skins?.length ?? 0) > 0) p.push('Animationen');
  const meshes = liste(json.meshes);
  const nodes = liste(json.nodes);
  const accessorListe = liste(json.accessors);
  const primJeMesh = meshes.map((m) => liste(m?.primitives).length);
  const primitives = primJeMesh.reduce((s, n) => s + n, 0);
  if (accessorListe.length > GLB_GRENZEN.accessoren) p.push(`${accessorListe.length} Accessoren`);
  if (meshes.length > GLB_GRENZEN.meshes) p.push(`${meshes.length} Meshes`);
  if (primitives > GLB_GRENZEN.primitives) p.push(`${primitives} Primitives`);
  if (nodes.length > GLB_GRENZEN.knoten) p.push(`${nodes.length} Knoten`);
  if (meshes.some((m) => liste(m?.primitives).some((pr) => pr?.targets !== undefined))) p.push('Morph-Targets');
  const zeichnungen = nodes.reduce((s: number, n) => s + (zahl(n?.mesh) ? (primJeMesh[n.mesh] ?? 0) : 0), 0);
  if (zeichnungen > GLB_GRENZEN.zeichnungen) p.push(`${zeichnungen} Zeichnungen`);
  const views: any[] = Array.isArray(json.bufferViews) ? json.bufferViews : [];
  const buffers: any[] = Array.isArray(json.buffers) ? json.buffers : [];
  let dekodiert = 0;
  let fallback = 0;
  buffers.forEach((b, i) => {
    if (!zahl(b?.byteLength)) p.push(`buffer ${i}`);
    else if (i > 0) fallback += b.byteLength;
  });
  views.forEach((bv, i) => {
    if (!zahl(bv?.byteLength)) return void p.push(`bufferView ${i}`);
    const m = bv.extensions?.EXT_meshopt_compression;
    if (!m) return;
    if (m.buffer !== 0 || !zahl(m.byteOffset) || !zahl(m.byteLength) || m.byteOffset + m.byteLength > binBytes) return void p.push(`meshopt ${i} Quelle`);
    if (!zahl(m.count) || !zahl(m.byteStride) || m.byteStride < 1 || m.byteStride > 256 || m.count * m.byteStride !== bv.byteLength) return void p.push(`meshopt ${i} Größe`);
    dekodiert += m.count * m.byteStride;
  });
  let accessorBytes = 0;
  accessorListe.forEach((a: any, i: number) => {
    const elem = (KOMPONENTE[a?.componentType] ?? 0) * (ANZAHL[a?.type] ?? 0);
    const bv = zahl(a?.bufferView) ? views[a.bufferView] : undefined;
    if (!elem || !zahl(a.count) || a.count < 1 || a.sparse !== undefined || !bv || !zahl(bv.byteLength)) return void p.push(`accessor ${i}`);
    const offset = a.byteOffset ?? 0;
    const schritt = bv.byteStride ?? elem;
    if (!zahl(offset) || !zahl(schritt) || offset + (a.count - 1) * schritt + elem > bv.byteLength) return void p.push(`accessor ${i} außerhalb`);
    accessorBytes += a.count * elem;
  });
  if (accessorBytes > GLB_GRENZEN.accessorBytes) p.push('Accessor-Daten zu groß');
  if (dekodiert > GLB_DEKODIERT_MAX || fallback > GLB_DEKODIERT_MAX) p.push('dekodiert zu groß');
  return p;
}

/** Structure check like the server (empty list = fine). */
export function pruefeGlb(daten: Uint8Array): string[] {
  const p: string[] = [];
  if (daten.byteLength > LIMITS.modell.maxBytes) p.push('zu groß');
  const dv = new DataView(daten.buffer, daten.byteOffset, daten.byteLength);
  if (daten.byteLength < 20 || SIGNATUR.glb.magic.some((b, i) => daten[i] !== b)) return [...p, 'Signatur'];
  if (dv.getUint32(4, true) !== SIGNATUR.glb.version) p.push('Version');
  if (dv.getUint32(8, true) !== daten.byteLength) p.push('Längenfeld');
  let o = 12;
  let nr = 0;
  let json: GltfJson | null = null;
  while (o < daten.byteLength) {
    if (o + 8 > daten.byteLength) {
      p.push('Chunk-Kopf');
      break;
    }
    const len = dv.getUint32(o, true);
    const typ = dv.getUint32(o + 4, true);
    if (len % 4 || o + 8 + len > daten.byteLength) {
      p.push('Chunk-Länge');
      break;
    }
    if (nr === 0) {
      if (typ !== SIGNATUR.glb.chunkJson) p.push('erster Chunk nicht JSON');
      else if (len > 1024 * 1024) p.push('JSON-Chunk zu groß');
      else
        try {
          json = JSON.parse(new TextDecoder().decode(daten.subarray(o + 8, o + 8 + len)));
        } catch {
          p.push('JSON');
        }
    } else if (nr === 1 && typ !== SIGNATUR.glb.chunkBin) p.push('zweiter Chunk nicht BIN');
    else if (nr > 1) p.push('zu viele Chunks');
    o += 8 + len;
    nr++;
  }
  if (!json) return [...p, 'kein JSON'];
  if (json.asset?.version !== '2.0') p.push('asset.version');
  for (const b of [...(json.buffers ?? []), ...(json.images ?? [])]) if (b && 'uri' in b) p.push('uri');
  const erlaubt = new Set<string>(LIMITS.modell.erweiterungen);
  for (const e of [...(json.extensionsUsed ?? []), ...(json.extensionsRequired ?? [])]) if (!erlaubt.has(e)) p.push(`Erweiterung ${e}`);
  return p;
}
