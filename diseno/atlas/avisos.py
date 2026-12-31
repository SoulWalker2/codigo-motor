import json,glob,collections,sys
r=collections.defaultdict(list)
for f in sorted(glob.glob('salida/recorrido/*.json')):
    k=f.split('/')[-1][:-5]; d=json.load(open(f))
    if len(sys.argv)>1 and k[0] not in sys.argv[1]: continue
    for m in d['males']:
        r[(k,m['id'],m.get('que','')[:120],m.get('letra'),m.get('fondo'),m.get('da'),m.get('pide'))].append(m['donde'])
for (k,i,q,l,fo,da,pi),v in sorted(r.items(),key=lambda x:x[0][:3]): print(k,'|',i,'|',q,'|',f'{l} sobre {fo}: {da} de {pi}' if da else '','|',', '.join(dict.fromkeys(v))[:110])
