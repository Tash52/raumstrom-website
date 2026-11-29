# Static Archivo instances (wght 400/700, wdth 100) as TTF for embedding in the PDF summary, plus the
# WinAnsi (cp1252) metrics the PDF writer needs (src/lib/export/pdf/schrift.ts). Archivo has no reserved
# font name; instancing is allowed under the OFL (see src/assets/fonts/archivo/OFL.txt).
#
#   pip install fonttools==4.60.1 brotli
#   python src/lib/export/schriften/erzeugen.py src/assets/fonts/archivo/archivo-var-latin.woff2 src/lib/export/schriften
import json
import sys

from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

src, out = sys.argv[1], sys.argv[2]


def winansi():
    m = {}
    for c in range(32, 256):
        try:
            ch = bytes([c]).decode('cp1252')
        except UnicodeDecodeError:
            continue
        m[c] = ord(ch)
    return m


WIN = winansi()
meta = {}
for name, wght in (('regular', 400), ('bold', 700)):
    f = TTFont(src)
    inst = instancer.instantiateVariableFont(f, {'wght': wght, 'wdth': 100})
    inst.flavor = None
    # tables a PDF viewer does not need for simple (WinAnsi) text
    for t in ('STAT', 'DSIG', 'GPOS', 'GSUB', 'GDEF', 'HVAR', 'MVAR'):
        if t in inst:
            del inst[t]
    path = f'{out}/archivo-{name}.ttf'
    inst.save(path)
    g = TTFont(path)
    cmap = g.getBestCmap()
    hmtx = g['hmtx']
    upm = g['head'].unitsPerEm
    s = 1000 / upm
    widths = []
    for c in range(32, 256):
        u = WIN.get(c)
        gn = cmap.get(u) if u else None
        widths.append(round(hmtx[gn][0] * s) if gn else 0)
    os2 = g['OS/2']
    head = g['head']
    meta[name] = {
        'datei': f'archivo-{name}.ttf',
        'postscriptName': f'Archivo-{name.capitalize()}',
        'ersteZeichen': 32,
        'breiten': widths,
        'ascent': round(os2.sTypoAscender * s),
        'descent': round(os2.sTypoDescender * s),
        'capHeight': round(getattr(os2, 'sCapHeight', 700) * s),
        'bbox': [round(head.xMin * s), round(head.yMin * s), round(head.xMax * s), round(head.yMax * s)],
        'stemV': 80 if name == 'regular' else 140,
    }
    fehlend = [c for i, c in enumerate(range(32, 256)) if widths[i] == 0 and c in WIN]
    print(name, 'ohne Glyphe:', fehlend)

with open(f'{out}/archivo-metriken.json', 'w') as fh:
    json.dump(meta, fh, separators=(',', ':'))
