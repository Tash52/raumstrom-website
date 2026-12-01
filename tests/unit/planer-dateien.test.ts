// backend-api: structural checks of the planner files (GLB, PDF, project JSON). Test files are built in code.
import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { pruefeGlb } from '../../src/lib/uploads/glb.ts';
import { PDF_GRENZEN, pruefePdf, VERBOTEN } from '../../src/lib/uploads/pdf.ts';
import { pruefeProjektJson } from '../../src/lib/uploads/projekt-json.ts';
import { LIMITS } from '../../src/components/forms/planer-schnittstelle.ts';
import { glbAus, minimalesGlb, minimalesPdf, minimalesProjekt } from '../fixtures/backend-api/planer-dateien.ts';

const pdf = (body: string) => Buffer.from(`%PDF-1.7\n${body}\n%%EOF\n`, 'latin1');
function pdfMitStream(dict: string, inhalt: Buffer, ende = '') {
  return Buffer.concat([
    Buffer.from(`%PDF-1.7\n5 0 obj\n<< ${dict} /Length ${inhalt.length} >>\nstream\n`, 'latin1'),
    inhalt,
    Buffer.from(`\nendstream\nendobj\n${ende}%%EOF\n`, 'latin1'),
  ]);
}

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

describe('PDF', () => {
  it('accepts a passive PDF (also with compressed content and object streams)', async () => {
    expect(await pruefePdf(minimalesPdf())).toEqual({ ok: true });
    const inhalt = deflateSync(Buffer.from('BT /F1 12 Tf 72 712 Td (Kundennachricht: bitte /URI /JavaScript beachten) Tj ET'));
    expect(await pruefePdf(pdfMitStream('/Filter /FlateDecode', inhalt))).toEqual({ ok: true });
    const objstm = deflateSync(Buffer.from('6 0 << /Type /Page /Parent 2 0 R >>'));
    expect(await pruefePdf(pdfMitStream('/Type /ObjStm /N 1 /First 4 /Filter /FlateDecode', objstm))).toEqual({ ok: true });
  });

  it('every forbidden name is rejected, plain and in #xx notation', async () => {
    for (const n of VERBOTEN) {
      expect(await pruefePdf(pdf(`1 0 obj << ${n} 2 0 R >> endobj`)), n).toMatchObject({ ok: false, grund: 'aktiv' });
      const hex = `/${n.slice(1, 2)}#${n.charCodeAt(2).toString(16)}${n.slice(3)}`;
      expect(await pruefePdf(pdf(`1 0 obj << /S ${hex} >> endobj`)), hex).toMatchObject({ ok: false, grund: 'aktiv' });
    }
    expect(await pruefePdf(pdf('1 0 obj << /S /javascript >> endobj'))).toMatchObject({ ok: false, grund: 'aktiv' });
    for (const n of ['/GoToE', '/EmbeddedFiles', '/AcroForm', '/ImportData', '/XFA', '/GoToR', '/SubmitForm']) expect(VERBOTEN).toContain(n);
  });

  it('names in strings and comments do not count', async () => {
    expect(await pruefePdf(pdf('1 0 obj << /Title (Bad /JS \\) /OpenAction) /Author <2F4A53> >> endobj\n% /JavaScript in a comment'))).toEqual({ ok: true });
  });

  it('finds actions inside compressed object streams', async () => {
    const objstm = deflateSync(Buffer.from('6 0 << /Type /Annot /A << /S /UR#49 /URI (https://boese.example) >> >>'));
    expect(await pruefePdf(pdfMitStream('/Type /ObjStm /N 1 /First 4 /Filter /FlateDecode', objstm))).toMatchObject({ ok: false, grund: 'aktiv', name: '/URI' });
    // object stream disguised as an image still has /First -> scanned
    expect(await pruefePdf(pdfMitStream('/Subtype /Image /N 1 /First 4 /Filter /FlateDecode', objstm))).toMatchObject({ ok: false, grund: 'aktiv' });
    // uncompressed object stream
    expect(await pruefePdf(pdfMitStream('/Type /ObjStm /N 1 /First 4', Buffer.from('6 0 << /OpenAction 7 0 R >>')))).toMatchObject({ ok: false, grund: 'aktiv' });
  });

  it('rejects filters it cannot inspect, predictors, external streams and broken Flate data', async () => {
    expect(await pruefePdf(pdfMitStream('/Type /ObjStm /First 4 /Filter /ASCIIHexDecode', Buffer.from('2F4A53>')))).toEqual({ ok: false, grund: 'filter' });
    expect(await pruefePdf(pdfMitStream('/Filter [/ASCII85Decode /FlateDecode]', Buffer.from('abc')))).toEqual({ ok: false, grund: 'filter' });
    expect(await pruefePdf(pdfMitStream('/Type /ObjStm /First 4 /Filter /FlateDecode /DecodeParms << /Predictor 12 /Columns 4 >>', deflateSync(Buffer.from('x'))))).toEqual({ ok: false, grund: 'filter' });
    expect(await pruefePdf(pdfMitStream('/F (extern.bin)', Buffer.alloc(0)))).toMatchObject({ ok: false, grund: 'aktiv' });
    expect(await pruefePdf(pdfMitStream('/Filter /FlateDecode', Buffer.from('kein flate')))).toEqual({ ok: false, grund: 'defekt' });
    // images with other filters are fine (not scanned)
    expect(await pruefePdf(pdfMitStream('/Subtype /Image /Width 1 /Height 1 /Filter /DCTDecode', Buffer.from([0xff, 0xd8, 0x2f, 0x4a, 0x53, 0x20])))).toEqual({ ok: true });
  });

  it('limits decompression (bomb) and rejects encryption', async () => {
    const bombe = deflateSync(Buffer.alloc(PDF_GRENZEN.maxStreamBytes + 1024, 0x20));
    expect(await pruefePdf(pdfMitStream('/Filter /FlateDecode', bombe))).toEqual({ ok: false, grund: 'umfang' });
    expect(await pruefePdf(pdf('trailer << /Root 1 0 R /Encrypt 9 0 R >>'))).toMatchObject({ ok: false, grund: 'aktiv', name: '/Encrypt' });
  });

  it('signature and structure', async () => {
    expect(await pruefePdf(Buffer.from('<html><body>kein pdf</body></html>%%EOF'))).toEqual({ ok: false, grund: 'signatur' });
    expect(await pruefePdf(Buffer.concat([Buffer.from('%PDF-1.7\n1 0 obj << >> endobj\n%%EOF'), Buffer.alloc(2048, 0x20)]))).toEqual({ ok: false, grund: 'signatur' });
    expect(await pruefePdf(pdf('1 0 obj << /Title (offen >> endobj'))).toEqual({ ok: false, grund: 'defekt' });
    expect(await pruefePdf(pdf('1 0 obj << /A 1 >> stream\nabc'))).toEqual({ ok: false, grund: 'defekt' });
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
