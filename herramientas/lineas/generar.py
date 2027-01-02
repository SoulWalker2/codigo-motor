"""Diagramas inventados al estilo de los de taller, con la respuesta sabida. Uso: generar.py semilla salida [ancho] [grueso] [estilo]"""
import os, sys, json, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np, io
sem, sal = int(sys.argv[1]), sys.argv[2]
W = int(sys.argv[3]) if len(sys.argv) > 3 else 3508
G = int(sys.argv[4]) if len(sys.argv) > 4 else 4
estilo = sys.argv[5] if len(sys.argv) > 5 else 'escaneo'
H = int(W * 0.707); rnd = random.Random(sem); k = W / 3508
img = Image.new('RGB', (W, H), (250, 249, 244)); d = ImageDraw.Draw(img)
def letra(t):
    for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 'arial.ttf'):
        try: return ImageFont.truetype(f, max(9, int(t * k)))
        except Exception: pass
    return ImageFont.load_default()
F = letra(26)
C = 9; FILAS = 3
colw = (W - 160 * k) / C; filah = (H - 420 * k) / FILAS
tinta = (25, 25, 28)
comp = []; xs_usadas = {f: [] for f in range(FILAS + 1)}
for f in range(FILAS):
    for c in range(C):
        if rnd.random() < .12: continue
        w = rnd.uniform(.38, .62) * colw; h = rnd.uniform(.20, .30) * filah
        x = 80 * k + c * colw + (colw - w) / 2; y = 210 * k + f * filah + (filah - h) / 2
        n = rnd.randint(1, 3)
        pins = []
        for lado in ('sup', 'inf'):
            m = rnd.randint(1, 3)
            for i in range(m):
                can = f if lado == 'sup' else f + 1
                # Dos patas de piezas distintas no pueden quedar una encima de la otra en el mismo canal.
                for _ in range(60):
                    px = rnd.uniform(x + w * .08, x + w * .92)
                    if all(abs(px - q) >= max(18 * k, G * 4 + 6) for q in xs_usadas[can]): break
                else: continue
                xs_usadas[can].append(px); pins.append((px, y if lado == 'sup' else y + h, lado, can))
        comp.append(dict(id=f'c{len(comp)}', x=x, y=y, w=w, h=h, pins=pins, f=f, c=c))
# Canales entre filas: f=0 arriba de la primera, FILAS abajo de la última. Pistas horizontales sin repetir.
def ycanal(f):
    if f == 0: return (120 * k, 210 * k + filah * .32)
    if f == FILAS: return (210 * k + filah * (FILAS - 1) + filah * .68, H - 130 * k)
    return (210 * k + filah * (f - 1) + filah * .68, 210 * k + filah * f + filah * .32)
paso = max(16 * k, G * 4 + 6)
pistas = {f: [y for y in np.arange(ycanal(f)[0] + paso, ycanal(f)[1] - paso, paso)] for f in range(FILAS + 1)}
for v in pistas.values(): rnd.shuffle(v)
huecos = {c: [x for x in np.arange(80 * k + c * colw - colw * .16, 80 * k + c * colw + colw * .16, paso) if 30 * k < x < W - 30 * k] for c in range(C + 1)}
for v in huecos.values(): rnd.shuffle(v)
libres = [(c['id'], p) for c in comp for p in c['pins']]; rnd.shuffle(libres)
redes = []; tramos = []
def linea(x1, y1, x2, y2, red): tramos.append((x1, y1, x2, y2, red))
while len(libres) > 2:
    n = 3 if rnd.random() < .3 else 2
    grupo = [libres.pop() for _ in range(min(n, len(libres)))]
    ids = [g[0] for g in grupo]
    if len(set(ids)) < 2: continue
    r = len(redes); can = sorted({g[1][3] for g in grupo})
    if any(not pistas[c] for c in can): continue
    ys = {c: pistas[c].pop() for c in can}; puntos = []; ant = None
    porcanal = {c: [g for g in grupo if g[1][3] == c] for c in can}
    # columna vertical que une los canales
    xv = None
    if len(can) > 1:
        cc = rnd.randrange(C + 1)
        if not huecos[cc]: continue
        xv = huecos[cc].pop()
    for c in can:
        xs = [g[1][0] for g in porcanal[c]] + ([xv] if xv else [])
        for g in porcanal[c]: linea(g[1][0], g[1][1], g[1][0], ys[c], r)
        linea(min(xs), ys[c], max(xs), ys[c], r)
        for xx in xs:
            if min(xs) + 1 < xx < max(xs) - 1: puntos.append((xx, ys[c]))
    if xv:
        linea(xv, ys[can[0]], xv, ys[can[-1]], r)
        for c in can[1:-1]: puntos.append((xv, ys[c]))
        # la vertical toca a cada canal en una punta de la horizontal: esquina, salvo que quede en el medio
    redes.append(dict(ids=sorted(set(ids)), puntos=puntos))
# Dibujo
COLORES = {'ro': (214, 38, 30), 'sw': (30, 30, 30), 'br': (120, 72, 36), 'gn': (28, 140, 66), 'bl': (30, 90, 190), 'ge': (250, 214, 20), 'li': (140, 80, 170), 'ws': (255, 255, 255), 'rs': (246, 150, 180), 'gr': (150, 155, 160)}
pinta = {i: (rnd.choice([c for c in COLORES if c != 'ws']), rnd.choice([None, 'ws', 'sw', 'ge', 'ws'])) for i in range(len(redes))}
def trazo(x1, y1, x2, y2, red=None):
    if estilo != 'color' or red is None: d.line([(x1, y1), (x2, y2)], fill=tinta, width=G); return
    b, r = pinta[red]; an = G * 2 + 1
    d.line([(x1, y1), (x2, y2)], fill=COLORES[b], width=an)
    if r and r != b: d.line([(x1, y1), (x2, y2)], fill=COLORES[r], width=max(1, an // 3))
etiquetas = []
cortadas = 0
# Los textos van donde no hay otra línea ni otro texto, como en un diagrama de verdad.
puestos = [(c['x'], c['y'], c['x'] + c['w'], c['y'] + c['h']) for c in comp]
def libre(xa, ya, xb, yb, red, propio=None):
    for q in tramos:
        if propio is not None and q[:4] == propio: continue
        if min(q[0], q[2]) - 3 < xb and max(q[0], q[2]) + 3 > xa and min(q[1], q[3]) - 3 < yb and max(q[1], q[3]) + 3 > ya: return False
    if any(p[0] < xb and p[2] > xa and p[1] < yb and p[3] > ya for p in puestos): return False
    puestos.append((xa, ya, xb, yb)); return True
for (x1, y1, x2, y2, r) in tramos:
    largo = abs(x2 - x1) + abs(y2 - y1)
    if largo < 2: continue
    txt = rnd.choice(['ro/bl', 'sw/ge', 'br', 'gn/ws', 'li/ro', 'bl', 'ge/sw']) + ' ' + rnd.choice(['0,35', '0,5', '1,0', '2,5'])
    if x1 == x2 and largo > 330 * k and rnd.random() < .35:
        t = Image.new('L', (int(150 * k), int(34 * k)), 0); ImageDraw.Draw(t).text((4, 2), txt, font=F, fill=255); t = t.rotate(90, expand=True)
        a, b = min(y1, y2), max(y1, y2); ym = a + (b - a) * rnd.uniform(.35, .6); hh = t.height
        # el hueco solo donde no cruza otra línea
        if libre(x1 - t.width / 2 - 3, ym - 6, x1 + t.width / 2 + 3, ym + 150 * k, r, (x1, y1, x2, y2)):
            hueco = 116 * k
            trazo(x1, a, x1, ym + 8 * k, r); trazo(x1, ym + hueco + 30 * k, x1, b, r)
            img.paste(tinta, (int(x1 - t.width / 2), int(ym + 4 * k)), t); cortadas += 1; continue
    trazo(x1, y1, x2, y2, r)
    if largo > 260 * k: etiquetas.append((x1, y1, x2, y2, txt))
for red in redes:
    for (x, y) in red['puntos']:
        q = G * float(os.environ.get('PUNTO', 2.6 if estilo == 'color' else 1.5)) + 1; d.ellipse([x - q, y - q, x + q, y + q], fill=tinta)
for (x1, y1, x2, y2, txt) in etiquetas:
    if x1 == x2:
        t = Image.new('L', (int(150 * k), int(34 * k)), 0); ImageDraw.Draw(t).text((4, 2), txt, font=F, fill=255); t = t.rotate(90, expand=True)
        for n in (.5, .3, .7, .2, .8):
            px, py = int(x1 - t.width - 4 * k), int(y1 + (y2 - y1) * n - t.height / 2)
            if libre(px, py, px + t.width, py + t.height, -1): img.paste(tinta, (px, py), t); break
    else:
        for n in (.5, .3, .7, .2, .8):
            px, py = x1 + (x2 - x1) * n - 40 * k, y1 - 36 * k
            if libre(px, py, px + 130 * k, py + 32 * k, -1): d.text((px, py), txt, font=F, fill=tinta); break
for c in comp:
    d.rectangle([c['x'], c['y'], c['x'] + c['w'], c['y'] + c['h']], fill=(250, 249, 244), outline=tinta, width=max(2, G - 1))
    d.text((c['x'] + c['w'] / 2 - 20 * k, c['y'] + c['h'] / 2 - 14 * k), c['id'].upper(), font=F, fill=tinta)
    for i, p in enumerate(c['pins']): d.text((p[0] + 6 * k, p[1] + (4 * k if p[2] == 'sup' else -32 * k)), str(i + 1), font=F, fill=tinta)
rot = 0
if estilo in ('escaneo', 'torcida'):
    rot = rnd.uniform(-.5, .5) if estilo == 'escaneo' else rnd.choice([-1, 1]) * rnd.uniform(1.5, 3); img = img.rotate(rot, resample=Image.BICUBIC, fillcolor=(250, 249, 244))
    img = img.filter(ImageFilter.GaussianBlur(.8 * max(k, .5)))
    a = np.asarray(img).astype(np.float32)
    lum = np.linspace(.86, 1.0, W)[None, :, None] * np.linspace(1, .93, H)[:, None, None]
    a = a * lum + np.random.default_rng(sem).normal(0, 7, a.shape)
    img = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); b = io.BytesIO(); img.save(b, 'JPEG', quality=62); img = Image.open(b).convert('RGB')
img.save(sal + '.png')
np.dstack([np.asarray(img), np.full((H, W), 255, np.uint8)]).tofile(sal + '.rgba')
json.dump(dict(ancho=W, alto=H, rot=rot, comp=[dict(id=c['id'], x=c['x'], y=c['y'], ancho=c['w'], alto=c['h']) for c in comp], redes=redes, tramos=[[float(v) for v in t[:4]] + [t[4]] for t in tramos], cortadas=cortadas), open(sal + '.json', 'w'))
print(sal, W, H, len(comp), 'piezas', len(redes), 'redes', cortadas, 'cortadas')
