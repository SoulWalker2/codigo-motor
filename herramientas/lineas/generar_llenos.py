"""Diagramas inventados al estilo de los manuales de taller con piezas rellenas de color: bloques con letra blanca, fusibles y redondeles
de color en el camino, y cada cable cortado por el nombre entero de su color. Suelen ser hojas chicas y a veces altísimas.
Uso: generar_llenos.py semilla salida [ancho] [grueso] [limpio|comprimido|foto] [secciones]"""
import os, sys, json, random, io
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np
sem, sal = int(sys.argv[1]), sys.argv[2]
W = int(sys.argv[3]) if len(sys.argv) > 3 else 920
G = int(sys.argv[4]) if len(sys.argv) > 4 else 2
estilo = sys.argv[5] if len(sys.argv) > 5 else 'comprimido'
SECCIONES = int(sys.argv[6]) if len(sys.argv) > 6 else 3
k = W / 920; rnd = random.Random(sem)
def letra(t, negra=True):
    for f in ('/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 'arialbd.ttf') if negra else ('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 'arial.ttf'):
        try: return ImageFont.truetype(f, max(9, int(t * k)))
        except Exception: pass
    return ImageFont.load_default()
F = letra(14); BLANCO, NEGRO = (255, 255, 255), (28, 26, 26)
BLOQUES = [(112, 111, 98), (121, 137, 126), (122, 114, 148), (84, 88, 104), (70, 96, 92), (196, 32, 40)]
NOMBRES = ['Interruptor', 'Sensor de nivel', 'Motor', 'Bocina', 'Luz trasera', 'Bomba', 'Relé principal', 'Faro', 'Válvula', 'Tablero', 'Unidad de control', 'Traba']
COLORES = ['Marrom', 'Preto', 'Vermelho', 'Branco', 'Verde', 'Azul', 'Amarelo', 'Cinza', 'Laranja', 'Lilás']
trazos = []; comp = []; tramos = []; redes = []; textos = []; masas = []
def pieza(x, y, w, h, **mas): comp.append(dict(id=f'c{len(comp)}', x=x, y=y, w=w, h=h, **mas)); return comp[-1]
def escribe(x, y, t, color, ancla='lm'):
    """Escribe con el medio de la letra en `y`. Guarda el lugar, como lo daría el lector de textos."""
    a, b, c, e = F.getbbox(t, anchor=ancla); trazos.append(('texto', x, y, t, color, ancla)); textos.append(dict(t=t, x=x + a, y=y + b, ancho=c - a, alto=e - b, cable=color == NEGRO)); return x + c
def raya(x1, y1, x2, y2, color=NEGRO, g=None): trazos.append(('raya', x1, y1, x2, y2, color, g or G))
def cable(x1, x2, y, red, rotulo=True):
    """Un cable acostado, cortado por su color si entra."""
    tramos.append((x1, y, x2, y, red)); t = rnd.choice(COLORES) + ('' if rnd.random() < .25 else '/' + rnd.choice(COLORES)); largo = F.getlength(t)
    if not rotulo or x2 - x1 < largo + 40 * k: raya(x1, y, x2, y); return
    a = x1 + 16 * k + (x2 - x1 - largo - 32 * k) * rnd.random(); aire = rnd.uniform(1, 5) * k
    raya(x1, y, a - aire, y); raya(a + largo + aire, y, x2, y); escribe(a, y - rnd.choice([0, 1, 2]) * k, t, NEGRO)
def flecha(x, y, izq):
    a, b = (x + 37 * k, x) if izq else (x, x + 37 * k); raya(a, y, b, y, (226, 20, 110)); s = 1 if izq else -1; trazos.append(('tri', b, y, b + s * 12 * k, y - 6 * k, b + s * 12 * k, y + 6 * k, (226, 20, 110)))
def masa(x, y, largo, izq):
    s = -1 if izq else 1; raya(x, y, x + s * largo, y, (40, 150, 200)); masas.append([x + s * largo, y])
    if os.environ.get('MASA') == 'tupida':
        # Como queda en una hoja chica: cinco rayas pegadas, con gris en el medio. De lejos parece un punto de unión.
        for i, h in enumerate((13, 9, 6, 4, 3)):
            for g, c in ((4, (150, 205, 228)), (2, (40, 150, 200))): q = x + s * (largo + i * 4 * k); raya(q, y - h * k, q, y + h * k, c, max(1, round(g * k)))
        return
    for i, h in enumerate((13, 9, 6, 3)): q = x + s * (largo + i * 5 * k); raya(q, y - h * k, q, y + h * k, (40, 150, 200), max(2, int((3 if i == 0 else 2) * k)))
def nueva(*ids): redes.append(dict(ids=sorted(set(ids)), puntos=[])); return len(redes) - 1

y = 190 * k
for s in range(SECCIONES):
    # Primero qué va a la izquierda, y después los renglones: cada cosa con su alto, para que no se pisen.
    plan = []
    for _ in range(rnd.randint(2, 6)): q = rnd.random(); plan.append(('pieza', rnd.randint(1, 4), 18) if q < .6 else ('redondel', 1, 22) if q < .82 else ('union', rnd.randint(2, 4), 12))
    filas = []; suelo = y + 8 * k
    for que, m, aire in plan:
        for j in range(m): suelo += (aire + 4) * k if j == 0 else rnd.uniform(28, 46) * k; filas.append(suelo)
        suelo += (aire + 4) * k
    n = len(filas)
    xd = rnd.uniform(500, 560) * k; der = pieza(xd, y, rnd.uniform(140, 260) * k, filas[-1] + 26 * k - y, color=rnd.choice(BLOQUES[:5])); i = 0
    for q in filas: trazos.append(('pata', xd - 5 * k, q - 8 * k, xd + 2, q + 8 * k, der['color']))
    nombre = escribe(xd + der['w'] * .42, (filas[0] + filas[-1]) / 2, rnd.choice(NOMBRES), BLANCO)
    for q in filas: escribe(xd + 6 * k, q, rnd.choice(['T%d/%02d' % (rnd.choice([20, 32, 38]), rnd.randint(1, 38)), '%02d' % rnd.randint(1, 60)]), BLANCO)
    xr = xd - 5 * k
    for que, cuantos, _ in plan:
        if que == 'pieza':
            # Una pieza con uno o varios cables que van derecho.
            xi = rnd.uniform(24, 60) * k; w = rnd.uniform(120, 170) * k; izq = pieza(xi, filas[i] - 18 * k, w, filas[i + cuantos - 1] - filas[i] + 36 * k, color=rnd.choice(BLOQUES))
            if cuantos > 1 and rnd.random() < .8: escribe(xi + 10 * k, (filas[i] + filas[i + cuantos - 1]) / 2, rnd.choice(NOMBRES), BLANCO)
            for j in range(i, i + cuantos):
                q = filas[j]; trazos.append(('pata', xi + w - 2, q - 8 * k, xi + w + 5 * k, q + 8 * k, izq['color'])); escribe(xi + w - 8 * k, q, '%02d' % rnd.randint(1, 30), BLANCO, 'rm'); a = xi + w + 5 * k
                if rnd.random() < .12: masa(a, q, 34 * k, False); cable(a, a + 34 * k, q, nueva(izq['id']), False); trazos.pop(); masa(xr, q, 34 * k, True); cable(xr - 34 * k, xr, q, nueva(der['id']), False); trazos.pop(); continue
                if rnd.random() < .2 and xr - a > 250 * k:
                    f = pieza(a + rnd.uniform(70, 110) * k, q - 10 * k, 84 * k, 20 * k, color=(222, 30, 34)); escribe(f['x'] + 42 * k, q, 'F%d %dA' % (rnd.randint(1, 60), rnd.choice([5, 10, 15, 30])), BLANCO, 'mm')
                    cable(a, f['x'], q, nueva(izq['id'], f['id']), False); cable(f['x'] + f['w'], xr, q, nueva(f['id'], der['id']))
                else: cable(a, xr, q, nueva(izq['id'], der['id']))
                if rnd.random() < .4: flecha(xr - 56 * k, q - 10 * k, rnd.random() < .5)
            i += cuantos
        elif que == 'redondel':
            # Un redondel de positivo, a veces con su fusible.
            q = filas[i]; R = 22 * k; cx = rnd.uniform(70, 170) * k; c = pieza(cx - R, q - R, R * 2, R * 2, color=rnd.choice([(222, 30, 34), (232, 122, 24)]), redondo=True); escribe(cx, q, rnd.choice(['+30', '+15', '+15a']), BLANCO, 'mm')
            if rnd.random() < .7:
                f = pieza(cx + R + rnd.uniform(36, 80) * k, q - 10 * k, 84 * k, 20 * k, color=(222, 30, 34)); escribe(f['x'] + 42 * k, q, 'F%d %dA' % (rnd.randint(1, 60), rnd.choice([5, 10, 15, 30])), BLANCO, 'mm')
                cable(cx + R, f['x'], q, nueva(c['id'], f['id']), False); cable(f['x'] + f['w'], xr, q, nueva(f['id'], der['id']))
            else: cable(cx + R, xr, q, nueva(c['id'], der['id']))
            i += 1
        else:
            # Varios cables unidos con puntos por uno parado. A veces cruza a otro que pasa por el medio, sin punto.
            m = cuantos; xv = rnd.uniform(330, 400) * k; suyos = []; cruza = []; r = nueva(der['id'])
            for j in range(i, i + m):
                q = filas[j]; xi = rnd.uniform(24, 60) * k; w = rnd.uniform(110, 150) * k; izq = pieza(xi, q - 12 * k, w, 24 * k, color=rnd.choice(BLOQUES)); escribe(xi + w - 8 * k, q, '%02d' % rnd.randint(1, 30), BLANCO, 'rm'); a = xi + w
                if 0 < j - i < m - 1 and rnd.random() < .6: cruza.append(j); tramos.append((a, q, xr, q, nueva(izq['id'], der['id']))); raya(a, q, xr, q)
                else:
                    suyos.append(q); redes[r]['ids'] = sorted({*redes[r]['ids'], izq['id']}); cable(a, xv, q, r)
                    if j == i or rnd.random() < .5: cable(xv, xr, q, r, False); redes[r]['puntos'].append((xv, q))
                    elif j < i + m - 1: redes[r]['puntos'].append((xv, q))
            tramos.append((xv, suyos[0], xv, suyos[-1], r)); raya(xv, suyos[0], xv, suyos[-1]); i += m
    y = filas[-1] + rnd.uniform(40, 80) * k
H = int(y + 40 * k); img = Image.new('RGB', (W, H), (254, 254, 254)); d = ImageDraw.Draw(img)
d.rectangle([8 * k, 4 * k, W - 8 * k, 74 * k], fill=(214, 210, 200)); d.rectangle([8 * k, 74 * k, W - 8 * k, 100 * k], fill=(0, 128, 255)); d.text((W * .68, 38 * k), 'Capítulo %d' % rnd.randint(1, 200), font=letra(24, False), fill=BLANCO, anchor='lm'); d.text((40 * k, 140 * k), 'Sistema inventado %d' % sem, font=letra(18), fill=(0, 110, 110), anchor='lm')
for c in comp:
    caja = [c['x'], c['y'], c['x'] + c['w'], c['y'] + c['h']]
    d.ellipse(caja, fill=c['color']) if c.get('redondo') else d.rounded_rectangle(caja, radius=(0 if c['h'] <= 21 * k else 4 * k), fill=c['color'])
for t in trazos:
    if t[0] == 'raya':
        _, x1, y1, x2, y2, color, g = t; a, b = round(min(x1, x2)), round(min(y1, y2)); c, e = round(max(x1, x2)), round(max(y1, y2)); d.rectangle([a - (g // 2 if y1 != y2 else 0), b - (g // 2 if y1 == y2 else 0), c + ((g - 1) // 2 if y1 != y2 else 0), e + ((g - 1) // 2 if y1 == y2 else 0)], fill=color)
    elif t[0] == 'pata': d.rectangle(t[1:5], fill=t[5])
    elif t[0] == 'tri': d.polygon([(t[1], t[2]), (t[3], t[4]), (t[5], t[6])], fill=t[7])
for r in redes:
    for x, q in r['puntos']: z = G * float(os.environ.get('PUNTO', 1.5)) + 1.5 * k; d.ellipse([x - z, q - z, x + z, q + z], fill=NEGRO)
for t in trazos:
    if t[0] == 'texto': d.text((t[1], t[2]), t[3], font=F, fill=t[4], anchor=t[5])
if estilo != 'limpio':
    foto = estilo == 'foto'; img = img.filter(ImageFilter.GaussianBlur((1.0 if foto else .55) * max(k, .8))); a = np.asarray(img).astype(np.float32); azar = np.random.default_rng(sem); b = io.BytesIO()
    if foto: a = a * np.linspace(.8, 1, W)[None, :, None] * np.linspace(1, .85, H)[:, None, None] + azar.normal(0, 7, a.shape)
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(b, 'JPEG', quality=72); img = Image.open(b).convert('RGB')
img.save(sal + '.png'); np.dstack([np.asarray(img), np.full((H, W), 255, np.uint8)]).tofile(sal + '.rgba')
json.dump(dict(ancho=W, alto=H, rot=0, comp=[dict(id=c['id'], x=c['x'], y=c['y'], ancho=c['w'], alto=c['h']) for c in comp], redes=redes, tramos=[[float(v) for v in t[:4]] + [t[4]] for t in tramos], textos=textos, masas=masas), open(sal + '.json', 'w'))
print(sal, W, H, len(comp), 'piezas', len(redes), 'redes')
