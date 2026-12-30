// Dónde cae el dedo.
import type { Coord, Dibujo, Pieza, Zona } from './tipos';

/** Distancia de un punto a una línea quebrada. */
export function distanciaARuta(puntos: Coord[], x: number, y: number): number {
  let menor = Infinity;
  for (let i = 1; i < puntos.length; i++) {
    const [ax, ay] = puntos[i - 1]!, [bx, by] = puntos[i]!;
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    menor = Math.min(menor, Math.hypot(ax + t * dx - x, ay + t * dy - y));
  }
  return menor;
}

/** El dedo es grueso y los cables finos: se elige el más cercano, no el que está justo debajo. */
export function cableCercano(rutas: Dibujo['rutas'], x: number, y: number, radio: number): string | null {
  let mejor: string | null = null, dist = radio;
  for (const r of rutas) {
    const d = distanciaARuta(r.puntos, x, y);
    if (d < dist) { dist = d; mejor = r.cable; }
  }
  return mejor;
}

export type Tocado = { tipo: 'pieza' | 'cable'; id: string } | null;

/** Radio del dedo, en píxeles de pantalla. */
export const RADIO_DEDO = 24;
const MARGEN_PIEZA = 10;
const EMPALME_VISIBLE = 28;

/** Qué se eligió al tocar el dibujo en (x, y). `escala` es cuántos píxeles de pantalla mide una unidad. */
export function queToco(dibujo: Dibujo, piezas: Map<string, Pieza>, x: number, y: number, escala: number): Tocado {
  const m = MARGEN_PIEZA / escala;
  const cerca = dibujo.piezas.filter((p) => {
    if (x < p.x - m || x > p.x + p.ancho + m || y < p.y - m || y > p.y + p.alto + m) return false;
    // Un empalme es un punto encima de los cables: solo se elige si está bien ampliado.
    return piezas.get(p.componente)?.tipo !== 'empalme' || p.ancho * escala >= EMPALME_VISIBLE;
  });
  const dentro = cerca.find((p) => x >= p.x && x <= p.x + p.ancho && y >= p.y && y <= p.y + p.alto);
  if (dentro) return { tipo: 'pieza', id: dentro.componente };
  const cable = cableCercano(dibujo.rutas, x, y, RADIO_DEDO / escala);
  if (cable) return { tipo: 'cable', id: cable };
  return cerca[0] ? { tipo: 'pieza', id: cerca[0].componente } : null;
}

/** De un montón de rectángulos chicos (zonas de una lámina o piezas de una placa), el que está bajo el dedo o el más cercano. */
export function zonaCercana<T extends Pick<Zona, 'x' | 'y' | 'w' | 'h'>>(zonas: T[], x: number, y: number, ancho: number, alto: number, radio: number): T | null {
  let mejor: T | null = null, dist = radio, area = Infinity;
  for (const z of zonas) {
    const izq = z.x * ancho, arr = z.y * alto, der = izq + z.w * ancho, aba = arr + z.h * alto;
    const d = Math.hypot(Math.max(izq - x, 0, x - der), Math.max(arr - y, 0, y - aba));
    const a = (der - izq) * (aba - arr);
    // Si hay una zona adentro de otra, gana la más chica.
    if (d < dist || (d === dist && d === 0 && a < area)) { mejor = z; dist = d; area = a; }
  }
  return mejor;
}

/** El medio del tramo más largo: ahí va la etiqueta del cable. */
export function medioDeRuta(puntos: Coord[]): Coord {
  let mejor: Coord = puntos[0]!, largo = -1;
  for (let i = 1; i < puntos.length; i++) {
    const a = puntos[i - 1]!, b = puntos[i]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l > largo) { largo = l; mejor = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }
  }
  return mejor;
}

export interface Caja { x: number; y: number; ancho: number; alto: number }

export function cajaDe(puntos: Coord[]): Caja {
  const xs = puntos.map((p) => p[0]), ys = puntos.map((p) => p[1]);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, ancho: Math.max(...xs) - x, alto: Math.max(...ys) - y };
}
