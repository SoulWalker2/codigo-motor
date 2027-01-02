"""Diagramas inventados al estilo de los de Volkswagen: cables de arriba abajo, cortados por su grueso y su color en dos renglones.
Uso: generar_vw.py semilla salida [ancho] [grueso] [limpio|escaneo|foto]"""
import os, sys, json, random, io
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np
sem, sal = int(sys.argv[1]), sys.argv[2]
W = int(sys.argv[3]) if len(sys.argv) > 3 else 3508
G = int(sys.argv[4]) if len(sys.argv) > 4 else 4
estilo = sys.argv[5] if len(sys.argv) > 5 else 'limpio'
H = int(W * .707); k = W / 3508; rnd = random.Random(sem)
img = Image.new('RGB', (W, H), (252, 252, 250)); d = ImageDraw.Draw(img); tinta = (22, 22, 25)
def letra(t):
    for f in ('/usr/share/fonts/truetype/liberation/LiberationSansNarrow-Regular.ttf', '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 'ARIALN.TTF', 'arial.ttf'):
        try: return ImageFont.truetype(f, max(9, int(t * k)))
        except Exception: pass
    return ImageFont.load_default()
F, F2 = letra(29), letra(40)
PISTAS = 14; paso = (W - 300 * k) / PISTAS; X = [150 * k + paso * (i + .5) for i in range(PISTAS)]
arriba, abajo, masa = 300 * k, 1500 * k, 2080 * k
comp = []; tramos = []; redes = []; puntos = []
def pieza(x, y, w, h, nombre, lado=None): comp.append(dict(id=f'c{len(comp)}', x=x, y=y, w=w, h=h, nombre=nombre, lado=lado)); return comp[-1]
# Arriba, dos o tres computadoras o conectores anchos. Abajo, piezas chicas con su nombre al lado.
cortes = sorted(rnd.sample(range(3, PISTAS - 2), rnd.choice([1, 2]))); desde = 0; altas = []
for c in cortes + [PISTAS]:
    altas.append((pieza(X[desde] - paso * .35, 120 * k, X[c - 1] - X[desde] + paso * .7, arriba - 120 * k, rnd.choice(['J220', 'J17', 'J285', 'J362', 'E45'])), desde, c)); desde = c
alta = lambda i: next(a[0] for a in altas if a[1] <= i < a[2])
textos = []
def cable(x, y1, y2, red):
    """Un cable parado, con su texto en el medio si entra."""
    tramos.append((x, y1, x, y2, red)); largo = y2 - y1
    if largo < 260 * k or rnd.random() < .08: d.line([(x, y1), (x, y2)], fill=tinta, width=G); return
    m = y1 + largo * rnd.uniform(.35, .65); g = rnd.choice(['0,35', '0,5', '1,0', '2,5', '0,5']); c = rnd.choice(['ro/sw', 'sw', 'br/bl', 'gn', 'li/ws', 'ge/ro', 'ws', 'bl/sw', 'br', 'sw/ge'])
    alto = 34 * k; hueco = alto * 2 + 10 * k
    d.line([(x, y1), (x, m - hueco / 2)], fill=tinta, width=G); d.line([(x, m + hueco / 2), (x, y2)], fill=tinta, width=G)
    for t, dy in ((g, -alto), (c, 0)): a = d.textlength(t, font=F); d.text((x - a / 2, m + dy - 2 * k), t, font=F, fill=tinta)
i = 0
while i < PISTAS:
    r = len(redes); que = rnd.random(); x = X[i]
    if que < .5 or i > PISTAS - 3:
        # Derecho de una computadora a una pieza.
        y = abajo + rnd.choice([0, 0, 120 * k]); p = pieza(x - 62 * k, y, 124 * k, 150 * k, rnd.choice(['G28', 'G40', 'N30', 'N80', 'G62', 'F36']), 'der')
        cable(x, arriba, y, r); redes.append(dict(ids=[alta(i)['id'], p['id']])); r += 1
        if rnd.random() < .7: cable(x, y + 150 * k, masa, r); redes.append(dict(ids=[p['id']]))
        i += 1
    elif que < .8:
        # Dos piezas unidas con un punto, y de ahí sube uno solo.
        x2 = X[i + 1]; yj = (arriba + abajo) / 2 + rnd.uniform(-1, 1) * 160 * k + 120 * k; ps = [pieza(q - 62 * k, abajo, 124 * k, 150 * k, rnd.choice(['G28', 'N31', 'G70', 'N32', 'V60']), 'der') for q in (x, x2)]
        cable(x, arriba, yj, r); tramos.append((x, yj, x2, yj, r)); d.line([(x, yj), (x2, yj)], fill=tinta, width=G); cable(x, yj, abajo, r); cable(x2, yj, abajo, r); puntos.append((x, yj))
        redes.append(dict(ids=[alta(i)['id'], ps[0]['id'], ps[1]['id']])); i += 2
    else:
        # Un cable que cruza por delante de otro, sin unirse.
        x2 = X[i + 1]; ya, yb = arriba + 500 * k, arriba + 700 * k; p, q = [pieza(z - 62 * k, abajo, 124 * k, 150 * k, rnd.choice(['G61', 'N33', 'G39', 'J17']), 'der') for z in (x, x2)]
        cable(x, arriba, abajo, r); redes.append(dict(ids=[alta(i)['id'], p['id']])); r += 1
        xm = x - paso * .45
        for a, b, c, e in ((x2, arriba, x2, ya), (x2, ya, xm, ya), (xm, ya, xm, yb), (xm, yb, x2, yb)): tramos.append((a, b, c, e, r)); d.line([(a, b), (c, e)], fill=tinta, width=G)
        cable(x2, yb, abajo, r); redes.append(dict(ids=[alta(i + 1)['id'], q['id']])); i += 2
for (x, y) in puntos: q = G * float(os.environ.get('PUNTO', 1.5)) + 1; d.ellipse([x - q, y - q, x + q, y + q], fill=tinta)
d.line([(100 * k, masa), (W - 100 * k, masa)], fill=tinta, width=G * 2)
for c in comp:
    d.rectangle([c['x'], c['y'], c['x'] + c['w'], c['y'] + c['h']], fill=(252, 252, 250), outline=tinta, width=max(2, G - 1))
    if c['lado']: d.text((c['x'] + c['w'] + 10 * k, c['y'] + c['h'] / 2 - 20 * k), c['nombre'], font=F2, fill=tinta)
    else: d.text((c['x'] + c['w'] / 2 - 40 * k, c['y'] + 50 * k), c['nombre'], font=F2, fill=tinta)
for n, x in enumerate(X):
    if rnd.random() < .6: d.text((x + 8 * k, arriba + 6 * k), f'T80/{rnd.randint(1, 80)}', font=F, fill=tinta)
    d.text((x - 10 * k, masa + 14 * k), str(n + 1), font=F, fill=tinta)
rot = 0
if estilo != 'limpio':
    foto = estilo == 'foto'; img = img.filter(ImageFilter.GaussianBlur((1.5 if foto else .8) * max(k, .5))); a = np.asarray(img).astype(np.float32); azar = np.random.default_rng(sem)
    luz = np.linspace(.8 if foto else .9, 1.0, W)[None, :, None] * np.linspace(1, .85 if foto else .95, H)[:, None, None]
    b = io.BytesIO(); Image.fromarray(np.clip(a * luz + azar.normal(0, 9 if foto else 6, a.shape), 0, 255).astype(np.uint8)).save(b, 'JPEG', quality=70); img = Image.open(b).convert('RGB')
img.save(sal + '.png')
np.dstack([np.asarray(img), np.full((H, W), 255, np.uint8)]).tofile(sal + '.rgba')
json.dump(dict(ancho=W, alto=H, rot=rot, comp=[dict(id=c['id'], x=c['x'], y=c['y'], ancho=c['w'], alto=c['h']) for c in comp], redes=redes, tramos=[[float(v) for v in t[:4]] + [t[4]] for t in tramos]), open(sal + '.json', 'w'))
print(sal, W, H, len(comp), 'piezas', len(redes), 'redes')
