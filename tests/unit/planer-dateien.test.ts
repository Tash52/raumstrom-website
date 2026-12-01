// backend-api: structural checks of the planner files (GLB, project JSON; the PDF is made by the server). Test files are built in code.
import { describe, expect, it } from 'vitest';
import { pruefeGlb } from '../../src/lib/uploads/glb.ts';
import { pruefeProjektJson } from '../../src/lib/uploads/projekt-json.ts';
import { LIMITS } from '../../src/components/forms/planer-schnittstelle.ts';
import { glbAus, minimalesGlb, minimalesProjekt } from '../fixtures/backend-api/planer-dateien.ts';

describe('GLB', () => {
  it('accepts a minimal model and one with BIN chunk and allowed extensions', () => {
    expect(pruefeGlb(minimalesGlb()).ok).toBe(true);
    const json = {
      asset: { version: '2.0' },
      extensionsUsed: ['KHR_mesh_quantization', 'KHR_materials_emissive_strength'],
      extensionsRequired: ['KHR_mesh_quantization'],
      buffers: [{ byteLength: 8 }],
      bufferViews: [{ buffer: 0, byteLength: 8 }],
      accessors: [{ bufferView: 0, count: 2, componentType: 5126, type: 'SCALAR' }],
      materials: [{ extras: { material: 'wand.glattputz' }, extensions: { KHR_materials_emissive_strength: { emissiveStrength: 1 } } }],
    };
    expect(pruefeGlb(glbAus(json, Buffer.alloc(8)))).toMatchObject({ ok: true, binBytes: 8 });
  });

  it('rejects wrong signature, version, length and chunk layout', () => {
    const g = minimalesGlb();
    const kaputt = (f: (b: Buffer) => void) => {
      const b = Buffer.from(g);
      f(b);
      return pruefeGlb(b);
    };
    expect(kaputt((b) => b.write('glTX', 0))).toEqual({ ok: false, grund: 'signatur' });
    expect(kaputt((b) => b.writeUInt32LE(1, 4))).toEqual({ ok: false, grund: 'version' });
    expect(kaputt((b) => b.writeUInt32LE(b.length + 4, 8))).toEqual({ ok: false, grund: 'laenge' });
    expect(kaputt((b) => b.writeUInt32LE(0x12345678, 16))).toEqual({ ok: false, grund: 'chunk' });
    expect(pruefeGlb(Buffer.concat([g, Buffer.alloc(4)]))).toEqual({ ok: false, grund: 'laenge' });
    // trailing data after the BIN chunk
    const mitBin = glbAus({ asset: { version: '2.0' }, buffers: [{ byteLength: 4 }] }, Buffer.alloc(4));
    const lang = Buffer.concat([mitBin, Buffer.alloc(8)]);
    lang.writeUInt32LE(lang.length, 8);
    expect(pruefeGlb(lang)).toEqual({ ok: false, grund: 'chunk' });
  });

  it('rejects invalid JSON, BOM and asset version', () => {
    expect(pruefeGlb(glbAus('{"asset":', null))).toEqual({ ok: false, grund: 'json' });
    expect(pruefeGlb(glbAus('\ufeff{"asset":{"version":"2.0"}}', null))).toEqual({ ok: false, grund: 'json' });
    expect(pruefeGlb(glbAus({ asset: { version: '1.0' } }, null))).toEqual({ ok: false, grund: 'version' });
    expect(pruefeGlb(glbAus([1, 2], null))).toEqual({ ok: false, grund: 'json' });
  });

  it('rejects any uri (external, data:) anywhere', () => {
    expect(pruefeGlb(glbAus({ asset: { version: '2.0' }, buffers: [{ byteLength: 4, uri: 'https://example.org/b.bin' }] }, null))).toEqual({ ok: false, grund: 'uri' });
    expect(pruefeGlb(glbAus({ asset: { version: '2.0' }, images: [{ uri: 'data:image/png;base64,AAAA' }] }, null))).toEqual({ ok: false, grund: 'uri' });
    expect(pruefeGlb(glbAus({ asset: { version: '2.0' }, nodes: [{ extras: { a: { uri: 'file:///etc/passwd' } } }] }, null))).toEqual({ ok: false, grund: 'uri' });
  });

  it('rejects extensions outside the allow-list (lists and extension objects)', () => {
    expect(pruefeGlb(glbAus({ asset: { version: '2.0' }, extensionsUsed: ['KHR_draco_mesh_compression'] }, null))).toEqual({ ok: false, grund: 'erweiterung' });
    expect(pruefeGlb(glbAus({ asset: { version: '2.0' }, extensionsUsed: [], extensionsRequired: ['KHR_mesh_quantization'] }, null))).toEqual({ ok: false, grund: 'erweiterung' });
    expect(pruefeGlb(glbAus({ asset: { version: '2.0' }, materials: [{ extensions: { KHR_materials_variants: {} } }] }, null))).toEqual({ ok: false, grund: 'erweiterung' });
    expect(LIMITS.modell.erweiterungen).toContain('EXT_meshopt_compression');
  });

  it('rejects inconsistent buffers, views, accessors and images', () => {
    const basis = { asset: { version: '2.0' } };
    expect(pruefeGlb(glbAus({ ...basis, buffers: [{ byteLength: 16 }] }, Buffer.alloc(8)))).toEqual({ ok: false, grund: 'verweis' });
    expect(pruefeGlb(glbAus({ ...basis, buffers: [{ byteLength: 8 }], bufferViews: [{ buffer: 0, byteOffset: 4, byteLength: 8 }] }, Buffer.alloc(8)))).toEqual({ ok: false, grund: 'verweis' });
    expect(pruefeGlb(glbAus({ ...basis, buffers: [{ byteLength: 8 }], bufferViews: [{ buffer: 1, byteLength: 8 }] }, Buffer.alloc(8)))).toEqual({ ok: false, grund: 'verweis' });
    expect(pruefeGlb(glbAus({ ...basis, accessors: [{ bufferView: 3, count: 1 }] }, null))).toEqual({ ok: false, grund: 'verweis' });
    expect(pruefeGlb(glbAus({ ...basis, buffers: [{ byteLength: 8 }], bufferViews: [{ buffer: 0, byteLength: 8 }], images: [{ bufferView: 0, mimeType: 'image/svg+xml' }] }, Buffer.alloc(8)))).toEqual({ ok: false, grund: 'umfang' });
    expect(pruefeGlb(glbAus({ ...basis, buffers: [{ byteLength: 4 }, { byteLength: 4 }] }, Buffer.alloc(4)))).toEqual({ ok: false, grund: 'verweis' });
    // meshopt fallback buffer without data is allowed
    const meshopt = { ...basis, extensionsUsed: ['EXT_meshopt_compression'], buffers: [{ byteLength: 4 }, { byteLength: 64, extensions: { EXT_meshopt_compression: { fallback: true } } }] };
    expect(pruefeGlb(glbAus(meshopt, Buffer.alloc(4))).ok).toBe(true);
  });

  it('bounds resources: no images, accessors inside their view, meshopt fields and fallbacks (P6-L-3)', () => {
    const basis = { asset: { version: '2.0' } };
    const bin = Buffer.alloc(64);
    const ein = { buffers: [{ byteLength: 64 }], bufferViews: [{ buffer: 0, byteLength: 64 }] };
    // images, textures, samplers: the export has none
    expect(pruefeGlb(glbAus({ ...basis, ...ein, images: [{ bufferView: 0, mimeType: 'image/png' }] }, bin))).toEqual({ ok: false, grund: 'umfang' });
    expect(pruefeGlb(glbAus({ ...basis, textures: [{}] }, null))).toEqual({ ok: false, grund: 'umfang' });
    expect(pruefeGlb(glbAus({ ...basis, samplers: [{}] }, null))).toEqual({ ok: false, grund: 'umfang' });
    // accessors: bufferView required, data inside the view, known types, no sparse
    const acc = (a: Record<string, unknown>) => pruefeGlb(glbAus({ ...basis, ...ein, accessors: [{ bufferView: 0, componentType: 5126, type: 'VEC4', count: 4, ...a }] }, bin));
    expect(acc({}).ok).toBe(true);
    expect(acc({ bufferView: undefined, count: 1e8, type: 'MAT4' })).toEqual({ ok: false, grund: 'verweis' });
    expect(acc({ count: 2 ** 53 - 1 })).toEqual({ ok: false, grund: 'verweis' });
    expect(acc({ count: 5 })).toEqual({ ok: false, grund: 'verweis' });
    expect(acc({ byteOffset: 4 })).toEqual({ ok: false, grund: 'verweis' });
    expect(acc({ componentType: 1 })).toEqual({ ok: false, grund: 'verweis' });
    expect(acc({ type: 'VEC9' })).toEqual({ ok: false, grund: 'verweis' });
    expect(acc({ sparse: { count: 1 } })).toEqual({ ok: false, grund: 'verweis' });
    // meshopt: source in buffer 0 (BIN), decoded size within the view, fallbacks bounded
    const fallback = (n: number) => ({ byteLength: n, extensions: { EXT_meshopt_compression: { fallback: true } } });
    const mo = (m: Record<string, unknown>, fb = 64, view: Record<string, unknown> = {}) =>
      pruefeGlb(
        glbAus(
          {
            ...basis,
            extensionsUsed: ['EXT_meshopt_compression'],
            extensionsRequired: ['EXT_meshopt_compression'],
            buffers: [{ byteLength: 64 }, fallback(fb)],
            bufferViews: [{ buffer: 1, byteLength: 64, ...view, extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: 0, byteLength: 32, byteStride: 16, mode: 'ATTRIBUTES', count: 4, ...m } } }],
          },
          bin,
        ),
      );
    expect(mo({}).ok).toBe(true);
    expect(mo({ count: 1e9 })).toEqual({ ok: false, grund: 'verweis' });
    expect(mo({ count: 5 })).toEqual({ ok: false, grund: 'verweis' });
    expect(mo({ buffer: 99, byteOffset: 1e12 })).toEqual({ ok: false, grund: 'verweis' });
    expect(mo({ buffer: 1 })).toEqual({ ok: false, grund: 'verweis' });
    expect(mo({ byteOffset: 40 })).toEqual({ ok: false, grund: 'verweis' });
    expect(mo({ byteStride: 6 })).toEqual({ ok: false, grund: 'verweis' });
    expect(mo({ mode: 'TRIANGLES', byteStride: 8 })).toEqual({ ok: false, grund: 'verweis' });
    expect(mo({ mode: 'BOGUS' })).toEqual({ ok: false, grund: 'verweis' });
    expect(mo({ filter: 'X' })).toEqual({ ok: false, grund: 'verweis' });
    expect(mo({}, 2 ** 52, { byteLength: 64 })).toEqual({ ok: false, grund: 'umfang' });
    expect(mo({}, 64 * 1024 * 1024 + 4)).toEqual({ ok: false, grund: 'umfang' });
    // a view in the fallback buffer without meshopt data
    expect(
      pruefeGlb(glbAus({ ...basis, extensionsUsed: ['EXT_meshopt_compression'], buffers: [{ byteLength: 64 }, fallback(64)], bufferViews: [{ buffer: 1, byteLength: 64 }] }, bin)),
    ).toEqual({ ok: false, grund: 'verweis' });
  });

  it('rejects excessive nesting', () => {
    let tief: Record<string, unknown> = {};
    const wurzel = tief;
    for (let i = 0; i < 40; i++) {
      const n = {};
      tief.a = n;
      tief = n;
    }
    expect(pruefeGlb(glbAus({ asset: { version: '2.0' }, extras: wurzel }, null))).toEqual({ ok: false, grund: 'umfang' });
  });
});

describe('Projekt-JSON', () => {
  const bytes = (s: string) => new TextEncoder().encode(s);
  it('accepts v2 and returns the normalised serialisation', () => {
    const r = pruefeProjektJson(bytes(JSON.stringify({ ...minimalesProjekt(), unbekannt: 'weg' })));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.projekt.version).toBe(2);
      expect(r.text).not.toContain('unbekannt');
    }
  });
  it('rejects BOM, non-object start, invalid UTF-8, v1, v3 and schema errors', () => {
    const p = JSON.stringify(minimalesProjekt());
    expect(pruefeProjektJson(bytes(`\ufeff${p}`))).toEqual({ ok: false, grund: 'signatur' });
    expect(pruefeProjektJson(bytes(`[${p}]`))).toEqual({ ok: false, grund: 'signatur' });
    expect(pruefeProjektJson(new Uint8Array([0x7b, 0xff, 0x7d]))).toEqual({ ok: false, grund: 'signatur' });
    expect(pruefeProjektJson(bytes('{"version":2'))).toEqual({ ok: false, grund: 'json' });
    expect(pruefeProjektJson(bytes(JSON.stringify({ ...minimalesProjekt(), version: 1 })))).toEqual({ ok: false, grund: 'version' });
    expect(pruefeProjektJson(bytes(JSON.stringify({ ...minimalesProjekt(), version: 3 })))).toEqual({ ok: false, grund: 'version' });
    expect(pruefeProjektJson(bytes(JSON.stringify({ ...minimalesProjekt(), knoten: 'x' })))).toEqual({ ok: false, grund: 'schema' });
    expect(pruefeProjektJson(bytes(`  \n${p}`)).ok).toBe(true);
  });
});
