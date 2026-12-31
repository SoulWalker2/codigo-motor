// La cuenta para enderezar la foto de una hoja: de las cuatro esquinas marcadas a un rectángulo derecho.
import type { Coord } from './tipos';

/** Arriba izquierda, arriba derecha, abajo derecha, abajo izquierda. */
export type Cuatro = [Coord, Coord, Coord, Coord];

const lado = (p: Coord, q: Coord): number => Math.hypot(p[0] - q[0], p[1] - q[1]);

/** El tamaño de la hoja derecha: el lado más largo de cada par, para no perder detalle. */
export const medidaDerecha = ([a, b, c, d]: Cuatro): { ancho: number; alto: number } => ({ ancho: Math.max(1, Math.round(Math.max(lado(a, b), lado(d, c)))), alto: Math.max(1, Math.round(Math.max(lado(a, d), lado(b, c)))) });

/** Las cuatro esquinas de la imagen entera. */
export const enteras = (ancho: number, alto: number): Cuatro => [[0, 0], [ancho, 0], [ancho, alto], [0, alto]];

/** Si las esquinas forman una hoja: ninguna cruzada ni metida hacia adentro. */
export function sirven(e: Cuatro, minimo: number): boolean {
  return e.every((p, i) => { const q = e[(i + 1) % 4]!, r = e[(i + 2) % 4]!; return (q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0]) > 0 && lado(p, q) > minimo; });
}

/** Un cuarto de vuelta para la derecha. */
export const girar = ([a, b, c, d]: Cuatro): Cuatro => [d, a, b, c];

/** De un punto de la hoja derecha (0 a ancho, 0 a alto) al punto de la foto donde está. */
export function deCuatro([p0, p1, p2, p3]: Cuatro, ancho: number, alto: number): (x: number, y: number) => Coord {
  // La transformación de un cuadrado a cuatro puntos cualesquiera (Heckbert, 1989).
  const dx1 = p1[0] - p2[0], dx2 = p3[0] - p2[0], sx = p0[0] - p1[0] + p2[0] - p3[0], dy1 = p1[1] - p2[1], dy2 = p3[1] - p2[1], sy = p0[1] - p1[1] + p2[1] - p3[1];
  const det = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / det, h = (dx1 * sy - sx * dy1) / det;
  const a = p1[0] - p0[0] + g * p1[0], b = p3[0] - p0[0] + h * p3[0], d = p1[1] - p0[1] + g * p1[1], e = p3[1] - p0[1] + h * p3[1];
  return (x, y) => { const u = x / ancho, v = y / alto, w = g * u + h * v + 1; return [(a * u + b * v + p0[0]) / w, (d * u + e * v + p0[1]) / w]; };
}
