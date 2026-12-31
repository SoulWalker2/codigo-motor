# Mide sobre la foto el contraste de los textos que axe no pudo calcular.
import json,glob,sys,collections
from PIL import Image
def lum(c):
    v=[x/255 for x in c[:3]]; v=[x/12.92 if x<=.03928 else ((x+.055)/1.055)**2.4 for x in v]; return .2126*v[0]+.7152*v[1]+.0722*v[2]
def razon(a,b):
    a,b=lum(a),lum(b); return (max(a,b)+.05)/(min(a,b)+.05)
malos=collections.defaultdict(list); n=0
for f in sorted(glob.glob('salida/recorrido/*.json')):
    k=f.split('/')[-1][:-5]
    if len(sys.argv)>1 and k[0] not in sys.argv[1]: continue
    fotos={}
    for d in json.load(open(f)).get('dudas',[]):
        im=fotos.setdefault(d['foto'],Image.open(d['foto']).convert('RGB')); c=im.crop((int(d['x']*2),int(d['y']*2),int((d['x']+d['w'])*2)+1,int((d['y']+d['h'])*2)+1)); t=c.width*c.height
        col=c.quantize(48).convert('RGB').getcolors(t+1); fondo=max(col)[1]; n+=1
        # la letra: lo más distinto del fondo que ocupe al menos el 1,5 % de la caja
        cand=[razon(x,fondo) for q,x in col if q>=t*.012]; r=max(cand) if cand else 1
        grande=d['talle']>=24 or (d['talle']>=18.66 and d['peso']>=700)
        if r<(3 if grande else 4.5): malos[(k,d['que'][:70],d['texto'][:30],round(r,2),'grande' if grande else '')].append(d['donde'])
print(n,'textos medidos,',len(malos),'por mirar')
for a,b in sorted(malos.items()): print(*a,'|',', '.join(dict.fromkeys(b))[:80])
