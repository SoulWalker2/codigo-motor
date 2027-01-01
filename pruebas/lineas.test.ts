// Seguir una línea en la imagen. Los dibujos se arman aquí mismo, píxel por píxel.
import { describe, expect, it } from 'vitest';
import { dondeLlegan, leerTrazos, lineasEntre, seguirLinea, type Rotulo, type Seguida, type ZonaPx } from '../src/dominio/lineas';

type Color = [number, number, number];
const AZUL: Color = [40, 70, 130], ROJO: Color = [200, 30, 30], BLANCO: Color = [250, 250, 250];
/** Una hoja y lo que se puede dibujar en ella. */
function hoja({ papel = 245, tinta = [30, 30, 30], g = 3, w: W = 800, h: H = 600 }: { papel?: number; tinta?: Color; g?: number; w?: number; h?: number } = {}) {
  const px = new Uint8ClampedArray(W * H * 4).fill(papel), rotulos: Rotulo[] = [];
  const punto = (x: number, y: number, c = tinta) => { if (x >= 0 && y >= 0 && x < W && y < H) px.set(c, (Math.floor(y) * W + Math.floor(x)) * 4); };
  const lleno = (x0: number, y0: number, x1: number, y1: number, c = tinta) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) punto(x, y, c); };
  const yo = {
    linea(x0: number, y0: number, x1: number, y1: number, c = tinta) { const m = Math.floor(g / 2); lleno(Math.min(x0, x1) - m, Math.min(y0, y1) - m, Math.max(x0, x1) - m + g, Math.max(y0, y1) - m + g, c); return yo; },
    unir(x: number, y: number, r = g * 1.6 + 1) { for (let j = -r; j <= r; j += 0.5) for (let i = -r; i <= r; i += 0.5) if (i * i + j * j <= r * r) punto(x + i + 0.5, y + j + 0.5); return yo; },
    caja(x: number, y: number, w: number, h: number) { return yo.linea(x, y, x + w, y).linea(x, y + h, x + w, y + h).linea(x, y, x, y + h).linea(x + w, y, x + w, y + h); },
    /** Un cable de dos colores: los bordes oscuros y el centro claro. Tapa lo que ya estaba dibujado. */
    doble(x0: number, y0: number, x1: number, y1: number) { const v = x0 === x1, m = (d: number) => lleno(Math.min(x0, x1) - (v ? 4 : 0) + (v ? d : 0), Math.min(y0, y1) - (v ? 0 : 4) + (v ? 0 : d), v ? x0 - 4 + d + 3 : Math.max(x0, x1), v ? Math.max(y0, y1) : y0 - 4 + d + 3, d === 3 ? BLANCO : tinta); [3, 0, 6].forEach(m); return yo; },
    /** Palitos sueltos del tamaño de una letra. */
    texto(x: number, y: number, letras = 4) { for (let i = 0; i < letras; i++) { lleno(x, y + i * 13, x + 7, y + i * 13 + 2); lleno(x, y + i * 13, x + 2, y + i * 13 + 8); } return yo; },
    bloque(x: number, y: number, w: number, h: number, c: Color = AZUL) { lleno(x, y, x + w, y + h, c); return yo; },
    /** Una palabra acostada, con letras de 7 por 10 y su lugar ya sabido. `cable`: es el color de un cable. */
    palabra(x: number, y: number, letras: number, { cable = false, c = tinta, sabida = true }: { cable?: boolean; c?: Color; sabida?: boolean } = {}) {
      for (let i = 0; i < letras; i++) { const a = x + i * 9; lleno(a, y, a + 2, y + 10, c); for (const d of [0, 4, 8]) lleno(a, y + d, a + 7, y + d + 2, c); }
      if (sabida) rotulos.push({ x, y, ancho: letras * 9 - 2, alto: 10, corta: cable });
      return yo;
    },
    /** El símbolo de masa al final de una línea que va hacia la derecha. */
    masa(x: number, y: number) { [[0, 13], [6, 8], [12, 4]].forEach(([d, r]) => lleno(x + d!, y - r!, x + d! + 2, y + r! + 1)); return yo; },
    leer: () => leerTrazos((y, alto) => px.subarray(y * W * 4, (y + alto) * W * 4), W, H, undefined, rotulos),
  };
  return yo;
}
const zona = (id: string, x: number, y: number, ancho: number, alto: number): ZonaPx => ({ id, x, y, ancho, alto });
const llega = (s: Seguida | null) => s?.finales.map((f) => f.zona ?? f.que).sort();

const A = zona('A', 98, 48, 84, 64), B = zona('B', 498, 398, 84, 64), C = zona('C', 598, 48, 84, 64);
const dosPiezas = (h = hoja()) => h.caja(100, 50, 80, 60).caja(500, 400, 80, 60);

describe('seguir una línea', () => {
  it('va de una pieza a otra, doblando en las esquinas', async () => {
    const t = await dosPiezas().linea(140, 110, 140, 250).linea(140, 250, 540, 250).linea(540, 250, 540, 400).leer();
    expect(llega(seguirLinea(t, [A, B], 300, 255, 20))).toEqual(['A', 'B']);
    expect(seguirLinea(t, [A, B], 300, 255, 20)!.desde[1]).toBeCloseTo(250.5, 0);
  });

  it('en un cruce sin punto sigue derecho; con punto se abre', async () => {
    const dibujo = () => dosPiezas().caja(600, 50, 80, 60).linea(140, 110, 140, 250).linea(140, 250, 540, 250).linea(540, 250, 540, 400).linea(300, 80, 300, 500).linea(640, 110, 640, 320).linea(300, 320, 640, 320);
    expect(llega(seguirLinea(await dibujo().leer(), [A, B, C], 200, 250, 20))).toEqual(['A', 'B']);
    expect(llega(seguirLinea(await dibujo().unir(300, 250).unir(300, 320).leer(), [A, B, C], 200, 250, 20))).toEqual(['A', 'B', 'C', 'fin', 'fin']);
  });

  it('si llega a otra línea sin un punto, se detiene y lo dice', async () => {
    const t = await dosPiezas().linea(140, 110, 140, 300).linea(60, 300, 700, 300).leer();
    expect(llega(seguirLinea(t, [A, B], 140, 200, 20))).toEqual(['A', 'linea']);
    const desdeLaOtra = seguirLinea(t, [A, B], 500, 300, 20)!;
    expect(desdeLaOtra.dudas).toHaveLength(1);
    expect(llega(desdeLaOtra)).not.toContain('A');
  });

  it('salta el hueco del texto de un cable y avisa; no salta por encima de un símbolo', async () => {
    const cortado = () => dosPiezas().linea(140, 110, 140, 200).linea(140, 262, 140, 330).linea(140, 330, 540, 330).linea(540, 330, 540, 400);
    const conTexto = seguirLinea(await cortado().texto(137, 206).leer(), [A, B], 300, 330, 20)!;
    expect(llega(conTexto)).toEqual(['A', 'B']);
    expect(conTexto.tramos.filter((q) => q.salto)).toHaveLength(1);
    const h = cortado();
    for (let i = 0; i <= 62; i++) h.linea(140 + Math.min(i, 62 - i), 200 + i, 141 + Math.min(i, 62 - i), 200 + i); // un contacto abierto
    expect(llega(seguirLinea(await h.leer(), [A, B], 300, 330, 20))).toEqual(['B', 'simbolo']);
  });

  it('un cable que pasa por debajo de otro de dos colores es uno solo, y no se une a él', async () => {
    const t = await dosPiezas().caja(600, 50, 80, 60).linea(140, 110, 140, 250).linea(140, 250, 540, 250).linea(540, 250, 540, 400).doble(300, 150, 300, 334).doble(300, 330, 640, 330).doble(640, 110, 640, 334).doble(60, 230, 720, 230).leer();
    for (const x of [200, 380, 500]) expect(llega(seguirLinea(t, [A, B, C], x, 250, 6)), `tocando en ${x}`).toEqual(['A', 'B']);
  });

  it('una pieza sin marcar la frena igual, y dice dónde está', async () => {
    const t = await dosPiezas().linea(140, 110, 140, 250).linea(140, 250, 540, 250).linea(540, 250, 540, 400).leer();
    const s = seguirLinea(t, [A], 300, 250, 20)!, f = s.finales.find((x) => x.que === 'caja')!;
    expect(f.caja!.x).toBeCloseTo(500, -1);
    expect(f.caja!.ancho).toBeCloseTo(80, -1);
    expect(seguirLinea(t, [], 500, 430, 20)!.borde).toBeTruthy(); // se tocó el borde de la pieza
  });

  it('una marca hecha a dedo que pisa el cable de al lado no lo corta', async () => {
    const t = await dosPiezas().linea(190, 20, 190, 250).linea(190, 250, 540, 250).linea(540, 250, 540, 400).leer();
    expect(llega(seguirLinea(t, [zona('A', 92, 40, 104, 80), B], 300, 250, 20))).toEqual(['B', 'fin']);
  });

  it('una barra con muchas uniones no enciende media hoja', async () => {
    const h = hoja().caja(100, 400, 80, 60).linea(40, 100, 760, 100).linea(140, 100, 140, 400).unir(140, 100);
    for (const x of [250, 350, 450, 550]) h.linea(x, 100, x, 350).unir(x, 100);
    expect(llega(seguirLinea(await h.leer(), [zona('A', 98, 398, 84, 64)], 140, 250, 20))).toEqual(['A', 'larga']);
  });

  it('ve cables de color y papel gastado, y no confunde una mancha con una línea', async () => {
    for (const tinta of [[250, 214, 20], [40, 90, 200], [246, 150, 180]] as [number, number, number][]) {
      const t = await dosPiezas(hoja({ papel: 215, tinta })).linea(140, 110, 140, 250).linea(140, 250, 540, 250).linea(540, 250, 540, 400).leer();
      expect(llega(seguirLinea(t, [A, B], 300, 250, 20)), String(tinta)).toEqual(['A', 'B']);
    }
    const vacia = await hoja().texto(300, 300).leer();
    expect(seguirLinea(vacia, [], 303, 310, 20)).toBeNull();
  });

  it('encuentra las líneas que unen dos piezas', async () => {
    const t = await dosPiezas().caja(600, 50, 80, 60).linea(140, 110, 140, 250).linea(140, 250, 540, 250).linea(540, 250, 540, 400).linea(160, 110, 160, 220).linea(160, 220, 560, 220).linea(560, 220, 560, 400).leer();
    expect(lineasEntre(t, [A, B, C], 'A', 'B')).toHaveLength(2);
    expect(lineasEntre(t, [A, B, C], 'A', 'C')).toHaveLength(0);
  });
});

describe('seguir una línea en una hoja con piezas pintadas', () => {
  /** Dos bloques de color a la misma altura, con lugar para un cable en y = 200. */
  const dosBloques = (h = hoja()) => h.bloque(60, 120, 120, 160).bloque(600, 120, 120, 160);

  it('llega a un bloque de color aunque nadie lo haya marcado', async () => {
    const t = await dosBloques().palabra(80, 190, 6, { c: BLANCO }).linea(180, 200, 600, 200).leer(), s = seguirLinea(t, [], 400, 204, 20)!;
    expect(llega(s)).toEqual(['caja', 'caja']);
    const izquierda = s.finales.find((f) => f.x < 400)!.caja!;
    for (const [dio, es] of [[izquierda.x, 60], [izquierda.y, 120], [izquierda.ancho, 120], [izquierda.alto, 160]] as const) expect(Math.abs(dio - es)).toBeLessThanOrEqual(4);
  });

  it('un fusible en el camino es una pieza: no lo atraviesa', async () => {
    const t = await dosBloques().linea(180, 200, 600, 200).bloque(360, 187, 62, 26, ROJO).palabra(370, 195, 5, { c: BLANCO }).leer(), s = seguirLinea(t, [], 250, 203, 20)!;
    expect(llega(s)).toEqual(['caja', 'caja']);
    expect(Math.abs(Math.max(...s.finales.map((f) => f.x)) - 360)).toBeLessThanOrEqual(6);
  });

  it('el color escrito en el medio no corta el cable, y tocarlo es tocar el cable', async () => {
    const dibujo = () => dosBloques().linea(180, 200, 300, 200).palabra(304, 195, 12, { cable: true }).linea(414, 200, 600, 200);
    const t = await dibujo().leer();
    for (const x of [240, 350, 500]) expect(llega(seguirLinea(t, [], x, 200, 24)), `tocando en ${x}`).toEqual(['caja', 'caja']);
  });

  it('dos colores seguidos, con una rayita en el medio, son el mismo cable', async () => {
    const t = await dosBloques().linea(180, 200, 260, 200).palabra(264, 195, 10, { cable: true }).linea(356, 200, 376, 200).palabra(380, 195, 10, { cable: true }).linea(472, 200, 600, 200).leer();
    expect(llega(seguirLinea(t, [], 220, 200, 20))).toEqual(['caja', 'caja']);
  });

  it('un cable tan corto que su texto lo tapa casi entero también se sigue', async () => {
    const t = await hoja().bloque(200, 120, 120, 160).bloque(440, 120, 120, 160).linea(320, 200, 326, 200).palabra(329, 195, 12, { cable: true }).linea(438, 200, 440, 200).leer();
    expect(llega(seguirLinea(t, [], 380, 200, 24))).toEqual(['caja', 'caja']);
  });

  it('un color escrito en el renglón de una tabla no es un cable', async () => {
    const t = await dosBloques().linea(180, 200, 600, 200).bloque(200, 400, 400, 120, [120, 190, 230]).palabra(300, 440, 8, { cable: true }).leer();
    expect(seguirLinea(t, [], 330, 445, 24)?.tramos ?? []).toEqual([]);
  });

  it('reconoce el símbolo de masa y dice que va a masa', async () => {
    const t = await hoja().bloque(60, 120, 120, 160).linea(180, 200, 480, 200).masa(480, 200).leer();
    expect(llega(seguirLinea(t, [], 300, 200, 20))).toEqual(['caja', 'masa']);
  });

  it('un cable que termina justo en el medio de otro está unido, aunque falte el punto', async () => {
    const dibujo = () => dosBloques().linea(180, 200, 600, 200).bloque(300, 420, 120, 100), t = await dibujo().linea(360, 200, 360, 420).leer();
    expect(llega(seguirLinea(t, [], 250, 200, 20))).toEqual(['caja', 'caja', 'caja']);
    expect(llega(seguirLinea(t, [], 360, 320, 20))).toEqual(['caja', 'caja', 'caja']);
  });

  it('si del otro lado sigue a rayitas, es un cruce y no los une', async () => {
    const h = dosBloques().linea(180, 200, 600, 200).bloque(300, 420, 120, 100).linea(360, 200, 360, 420);
    for (let y = 190; y > 60; y -= 14) h.linea(360, y, 360, y - 7);
    expect(llega(seguirLinea(await h.leer(), [], 250, 200, 20))).toEqual(['caja', 'caja']);
  });

  it('el anillo de un cable blindado no une los cables que encierra', async () => {
    const h = dosBloques().linea(180, 180, 600, 180).linea(180, 220, 600, 220);
    h.linea(380, 180, 380, 220).linea(400, 180, 400, 220);
    const t = await h.leer();
    for (const y of [180, 220]) { const s = seguirLinea(t, [], 260, y, 12)!; expect(s.finales.filter((f) => f.que === 'caja')).toHaveLength(2); expect(s.tramos.every((q) => Math.abs(q.de[1] - y) < 3 && Math.abs(q.a[1] - y) < 3)).toBe(true); }
  });

  it('la malla de un cable blindado cruza el cable y termina un poco después: no los une. Un punto chico, sí', async () => {
    const dibujo = (hasta: number) => dosBloques().bloque(300, 420, 120, 100).linea(180, 200, 600, 200).linea(360, hasta, 360, 420);
    expect(llega(seguirLinea(await dibujo(194).leer(), [], 250, 200, 20))).toEqual(['caja', 'caja']);
    expect(llega(seguirLinea(await dibujo(200).unir(360, 200, 4).leer(), [], 250, 200, 20))).toEqual(['caja', 'caja', 'caja']);
  });

  it('en una hoja altísima las letras y los cables miden lo mismo que en una normal', async () => {
    const t = await hoja({ w: 800, h: 6000 }).bloque(60, 5000, 120, 160).bloque(600, 5000, 120, 160).linea(180, 5080, 300, 5080).palabra(304, 5075, 12, { cable: true }).linea(414, 5080, 600, 5080).leer();
    expect(llega(seguirLinea(t, [], 350, 5080, 24))).toEqual(['caja', 'caja']);
  });
});

describe('los cables que llegan a una pieza', () => {
  it('los encuentra desde afuera de su borde, y no cuenta los que pasan de largo', async () => {
    const t = await hoja().bloque(300, 200, 160, 120).linea(100, 230, 300, 230).linea(460, 290, 700, 290).linea(100, 400, 700, 400).linea(380, 320, 380, 400).leer(), c = t.cajas.find((k) => Math.abs(k.x - 300) < 6 && Math.abs(k.ancho - 160) < 12)!;
    const llegan = dondeLlegan(t, c).map(([x, y]) => (x < 300 ? 'izquierda' : x > 460 ? 'derecha' : y > 320 ? 'abajo' : 'adentro'));
    expect(llegan.sort()).toEqual(['abajo', 'derecha', 'izquierda']);
    for (const [x, y] of dondeLlegan(t, c)) expect(seguirLinea(t, [], x, y, t.grueso)?.finales.some((f) => f.caja?.x === c.x)).toBe(true);
  });
});
