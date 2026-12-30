// Seguir una línea en la imagen. Los dibujos se arman aquí mismo, píxel por píxel.
import { describe, expect, it } from 'vitest';
import { leerTrazos, lineasEntre, seguirLinea, type Seguida, type ZonaPx } from '../src/dominio/lineas';

const W = 800, H = 600;
/** Una hoja y lo que se puede dibujar en ella. */
function hoja({ papel = 245, tinta = [30, 30, 30], g = 3 }: { papel?: number; tinta?: [number, number, number]; g?: number } = {}) {
  const px = new Uint8ClampedArray(W * H * 4).fill(papel);
  const punto = (x: number, y: number, c = tinta) => { if (x >= 0 && y >= 0 && x < W && y < H) px.set(c, (Math.floor(y) * W + Math.floor(x)) * 4); };
  const lleno = (x0: number, y0: number, x1: number, y1: number, c = tinta) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) punto(x, y, c); };
  const yo = {
    linea(x0: number, y0: number, x1: number, y1: number, c = tinta) { const m = Math.floor(g / 2); lleno(Math.min(x0, x1) - m, Math.min(y0, y1) - m, Math.max(x0, x1) - m + g, Math.max(y0, y1) - m + g, c); return yo; },
    unir(x: number, y: number) { const r = g * 1.6 + 1; for (let j = -r; j <= r; j += 0.5) for (let i = -r; i <= r; i += 0.5) if (i * i + j * j <= r * r) punto(x + i + 0.5, y + j + 0.5); return yo; },
    caja(x: number, y: number, w: number, h: number) { return yo.linea(x, y, x + w, y).linea(x, y + h, x + w, y + h).linea(x, y, x, y + h).linea(x + w, y, x + w, y + h); },
    /** Palitos sueltos del tamaño de una letra. */
    texto(x: number, y: number, letras = 4) { for (let i = 0; i < letras; i++) { lleno(x, y + i * 13, x + 7, y + i * 13 + 2); lleno(x, y + i * 13, x + 2, y + i * 13 + 8); } return yo; },
    leer: () => leerTrazos((y, alto) => px.subarray(y * W * 4, (y + alto) * W * 4), W, H),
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
