// backend-api: small valid planner files for unit and E2E tests (built in code, no binary fixtures).
import { ladeVorlage, type Projekt } from '../../../src/lib/geometry/index.ts';

const pad4 = (b: Buffer, fuell: number) => (b.length % 4 === 0 ? b : Buffer.concat([b, Buffer.alloc(4 - (b.length % 4), fuell)]));

/** GLB from a JSON value (or raw JSON text) and an optional BIN chunk. */
export function glbAus(json: unknown, bin: Buffer | null): Buffer {
  const text = typeof json === 'string' ? json : JSON.stringify(json);
  const j = pad4(Buffer.from(text, 'utf8'), 0x20);
  const teile: Buffer[] = [];
  const kopf = Buffer.alloc(8);
  kopf.writeUInt32LE(j.length, 0);
  kopf.writeUInt32LE(0x4e4f534a, 4);
  teile.push(kopf, j);
  if (bin) {
    const b = pad4(bin, 0);
    const k = Buffer.alloc(8);
    k.writeUInt32LE(b.length, 0);
    k.writeUInt32LE(0x004e4942, 4);
    teile.push(k, b);
  }
  const rumpf = Buffer.concat(teile);
  const h = Buffer.alloc(12);
  h.write('glTF', 0, 'latin1');
  h.writeUInt32LE(2, 4);
  h.writeUInt32LE(12 + rumpf.length, 8);
  return Buffer.concat([h, rumpf]);
}

/** One triangle with a material id in extras (shape of the planner export). */
export function minimalesGlb(): Buffer {
  const pos = Buffer.alloc(36);
  [0, 0, 0, 1, 0, 0, 0, 1, 0].forEach((v, i) => pos.writeFloatLE(v, i * 4));
  return glbAus(
    {
      asset: { version: '2.0', generator: 'raumstrom-test' },
      scene: 0,
      scenes: [{ nodes: [0] }],
      nodes: [{ mesh: 0, name: 'wand-w1-links' }],
      meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }] }],
      materials: [{ name: 'wand', extras: { material: 'wand.glattputz', farbe: '#f4f1ea' } }],
      buffers: [{ byteLength: 36 }],
      bufferViews: [{ buffer: 0, byteLength: 36 }],
      accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] }],
    },
    pos,
  );
}

/** Minimal passive PDF with one page and a text line (valid xref offsets). */
export function minimalesPdf(text = 'Raumplan Zusammenfassung'): Buffer {
  const inhalt = `BT /F1 12 Tf 72 720 Td (${text.replace(/[()\\]/g, '')}) Tj ET`;
  const objekte = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${inhalt.length} >>\nstream\n${inhalt}\nendstream`,
  ];
  let s = '%PDF-1.7\n';
  const offsets: number[] = [];
  objekte.forEach((o, i) => {
    offsets.push(s.length);
    s += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = s.length;
  s += `xref\n0 ${objekte.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  s += `trailer\n<< /Size ${objekte.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(s, 'latin1');
}

/** Project v2 from the 1-room template. */
export function minimalesProjekt(): Projekt {
  const p = ladeVorlage('1-zimmer');
  if (!p) throw new Error('Vorlage fehlt');
  return p;
}
