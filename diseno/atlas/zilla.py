# Zilla Slab con los números parejos de entrada. La letra los trae como opción, pero el navegador la pierde en los textos con «Ω».
# La licencia (OFL) deja cambiarla: por eso va con otro nombre.
import os
from fontTools.ttLib import TTFont
os.makedirs('salida',exist_ok=True)
for p in (600,700):
    f=TTFont(f'node_modules/@fontsource/zilla-slab/files/zilla-slab-latin-{p}-normal.woff2'); g=f['GSUB'].table; mapa={}
    for tag in ('lnum','tnum'):
        paso={}
        for r in g.FeatureList.FeatureRecord:
            if r.FeatureTag!=tag: continue
            for i in r.Feature.LookupListIndex:
                for s in g.LookupList.Lookup[i].SubTable:
                    s=getattr(s,'ExtSubTable',s); paso.update(getattr(s,'mapping',{}))
        mapa[tag]=paso
    for t in f['cmap'].tables:
        for c in range(0x30,0x3a):
            if c in t.cmap:
                n=t.cmap[c]; n=mapa['lnum'].get(n,n); n=mapa['tnum'].get(n,n); t.cmap[c]=n
    for r in f['name'].names:
        if r.nameID in (1,3,4,6,16): r.string=str(r).replace('Zilla Slab','Codigo Slab').replace('ZillaSlab','CodigoSlab')
    f.flavor='woff2'; f.save(f'salida/codigo-slab-{p}.woff2'); print(p,[f.getBestCmap()[c] for c in range(0x30,0x3a)][:4], open('node_modules/@fontsource/zilla-slab/LICENSE').readline().strip())
