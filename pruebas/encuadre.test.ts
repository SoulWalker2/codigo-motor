import { describe, expect, it } from 'vitest';
import { alElegido, dondeHayDibujo, encuadres } from '../src/dominio/encuadre';
import type { Caja } from '../src/dominio/geometria';

/** Una hoja blanca de 100 × 200 con rectángulos pintados. */
function hoja(cajas: (Caja & { color?: [number, number, number] })[], fondo = 255) {
  const px = new Uint8ClampedArray(100 * 200 * 4).fill(fondo);
  for (const { x, y, ancho, alto, color = [20, 20, 20] } of cajas) for (let j = y; j < y + alto; j++) for (let i = x; i < x + ancho; i++) px.set([...color, 255], (j * 100 + i) * 4);
  return dondeHayDibujo(px, 100, 200);
}

describe('dónde está el dibujo', () => {
  it('el recuadro de lo que hay, también si es amarillo', () => {
    expect(hoja([{ x: 10, y: 20, ancho: 30, alto: 10 }, { x: 50, y: 60, ancho: 10, alto: 40, color: [255, 240, 0] }])).toEqual({ x: 0.1, y: 0.1, ancho: 0.5, alto: 0.4 });
  });
  it('la raya del marco no cuenta, pero una pieza ancha sí', () => {
    const marco = [{ x: 1, y: 0, ancho: 1, alto: 200 }, { x: 1, y: 197, ancho: 98, alto: 1 }], dibujo = { x: 20, y: 30, ancho: 20, alto: 20 };
    expect(hoja([...marco, dibujo])).toEqual({ x: 0.2, y: 0.15, ancho: 0.2, alto: 0.1 });
    expect(hoja([...marco, { x: 5, y: 30, ancho: 90, alto: 20 }])).toEqual({ x: 0.05, y: 0.15, ancho: 0.9, alto: 0.1 });
  });
  it('en blanco, solo con el marco, o con el fondo oscuro de una foto: la hoja entera', () => {
    expect(hoja([])).toBeNull();
    expect(hoja([{ x: 1, y: 0, ancho: 1, alto: 200 }])).toBeNull();
    expect(hoja([{ x: 10, y: 10, ancho: 10, alto: 10, color: [255, 255, 255] }], 90)).toBeNull();
  });
});

describe('cómo se muestra al abrirla', () => {
  const libre = { x: 8, y: 70, ancho: 374, alto: 460 }, seVe = ({ x, y, z }: { x: number; y: number; z: number }, c: Caja) => ({ izquierda: c.x * z + x, arriba: c.y * z + y, derecha: (c.x + c.ancho) * z + x, abajo: (c.y + c.alto) * z + y });
  it('una hoja que entera se ve bien, entera y en el medio', () => {
    const d = { x: 20, y: 30, ancho: 700, alto: 800 }, { todo, leer } = encuadres(libre, d, { letra: 12, tope: 1.15 }), v = seVe(leer, d);
    expect(leer).toEqual(todo);
    expect(v.derecha - v.izquierda).toBeCloseTo(374);
    expect(v.arriba - 70).toBeCloseTo(530 - v.abajo);
  });
  it('una muy alta, a lo ancho y desde arriba', () => {
    const d = { x: 20, y: 30, ancho: 700, alto: 6000 }, { todo, leer } = encuadres(libre, d, { letra: 12, tope: 1.15 }), v = seVe(leer, d);
    expect([v.izquierda, v.arriba, v.derecha].map(Math.round)).toEqual([8, 70, 382]);
    expect(seVe(todo, d).abajo).toBeCloseTo(530);
  });
  it('en una PC, ancha, no la agranda más de lo que hace falta para leerla', () => {
    const { leer } = encuadres({ x: 8, y: 70, ancho: 1240, alto: 540 }, { x: 0, y: 0, ancho: 700, alto: 3000 }, { letra: 12, tope: 1.15 });
    expect(leer.z).toBe(1);
    expect(leer.x).toBeCloseTo(8 + (1240 - 700) / 2);
  });
});

describe('cómo se muestra lo elegido', () => {
  const libre = { ancho: 390, alto: 260 }, lejos = { x: 150, y: 0, z: 0.05 }, medio = (c: { x: number; y: number; z: number }, x: number, y: number) => [Math.round(x * c.z + c.x), Math.round(y * c.z + c.y)];
  it('se acerca hasta que se lea, y queda en el medio', () => {
    const c = alElegido(lejos, libre, { x: 500, y: 9000, ancho: 100, alto: 40 }, { buena: 1 });
    expect(c.z).toBe(1);
    expect(medio(c, 550, 9020)).toEqual([195, 130]);
  });
  it('si así no entra, se acerca menos', () => expect(alElegido(lejos, libre, { x: 0, y: 100, ancho: 668, alto: 40 }, { buena: 1, foco: [10, 100] }).z).toBe(0.5));
  it('un cable larguísimo no se aleja hasta no verse: muestra donde se tocó, sin pasarse del borde', () => {
    const c = alElegido(lejos, libre, { x: 100, y: 1000, ancho: 300, alto: 8000 }, { buena: 1, foco: [120, 5000] });
    expect(c.z).toBe(0.4);
    expect(medio(c, 250, 5000)).toEqual([195, 130]);
    const punta = alElegido(lejos, libre, { x: 100, y: 1000, ancho: 300, alto: 8000 }, { buena: 1, foco: [120, 1000] });
    expect(medio(punta, 250, 1000)[1]).toBe(28);
  });
  it('sin pedirlo, no se acerca: en el circuito el tamaño lo elige la persona', () => expect(alElegido({ x: 0, y: 0, z: 0.5 }, libre, { x: 0, y: 0, ancho: 50, alto: 50 }).z).toBe(0.5));
});
