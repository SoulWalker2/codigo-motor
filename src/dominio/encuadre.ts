// Cómo mostrar una hoja al abrirla. Muchas son casi todo papel en blanco, y otras tan altas que enteras no se leen: se encuadra lo
// dibujado, y si entero queda muy chico, se muestra a lo ancho y desde arriba.
import type { Caja } from './geometria';
import type { TextoPx } from './textosLamina';
import type { Coord } from './tipos';

/** El ancho de la vista chica en la que se busca el dibujo. Alcanza de sobra, y es rápida hasta con una hoja altísima. */
export const ANCHO_CHICA = 320;
/** En esa vista, una raya así de fina y que va de lado a lado es el marco de la hoja. */
const FINA = 3, DE_LADO_A_LADO = 0.8;

/**
 * El recuadro de lo que hay en la hoja, de 0 a 1. null si está en blanco, o si no tiene el fondo claro, como la foto de un papel: ahí
 * vale la hoja entera.
 */
export function dondeHayDibujo(px: Uint8ClampedArray, ancho: number, alto: number): Caja | null {
  const oscuro = new Uint8Array(ancho * alto), columnas = new Uint32Array(ancho), filas = new Uint32Array(alto);
  let total = 0;
  // El canal más oscuro: así el amarillo sobre blanco también cuenta.
  for (let y = 0, i = 0, o = 0; y < alto; y++) for (let x = 0; x < ancho; x++, i += 4, o++) if (Math.min(px[i]!, px[i + 1]!, px[i + 2]!) < 215) { oscuro[o] = 1; columnas[x]!++; filas[y]!++; total++; }
  if (!total || total > ancho * alto * 0.6) return null;
  const marco = (cuenta: Uint32Array, largo: number): number[] => {
    const salen: number[] = [];
    for (let i = 0; i < cuenta.length; i++) { let j = i; while (j < cuenta.length && cuenta[j]! > largo * DE_LADO_A_LADO) j++; if (j > i && j - i <= FINA) for (let k = i; k < j; k++) salen.push(k); i = Math.max(i, j); }
    return salen;
  };
  const deArriba = marco(columnas, alto), deLado = marco(filas, ancho);
  for (const x of deArriba) { for (let y = 0; y < alto; y++) if (oscuro[y * ancho + x]) filas[y]!--; columnas[x] = 0; }
  for (const y of deLado) { for (let x = 0; x < ancho; x++) if (oscuro[y * ancho + x] && columnas[x]) columnas[x]!--; filas[y] = 0; }
  const x0 = columnas.findIndex(Boolean), y0 = filas.findIndex(Boolean);
  if (x0 < 0 || y0 < 0) return null;
  let x1 = ancho, y1 = alto;
  while (!columnas[x1 - 1]) x1--;
  while (!filas[y1 - 1]) y1--;
  return { x: x0 / ancho, y: y0 / alto, ancho: (x1 - x0) / ancho, alto: (y1 - y0) / alto };
}

export interface Camara { x: number; y: number; z: number }
/** El alto de letra con el que un texto se lee sin esfuerzo, en píxeles de pantalla. */
export const SE_LEE = 12;
/** Si entera queda de este tamaño o más, comparada con la que se lee mejor, se muestra entera. */
const CASI = 0.72;

/**
 * Las dos maneras de mostrar un dibujo en el lugar libre de la pantalla: todo, y para leer. Son la misma si entero se ve bien.
 * `letra`: cuánto miden sus letras. `tope`: cuánto agrandarlo, como mucho.
 */
export function encuadres(libre: Caja, dibujo: Caja, { letra, tope }: { letra?: number | undefined; tope: number }): { todo: Camara; leer: Camara } {
  const aLoAncho = Math.min(tope, libre.ancho / dibujo.ancho), entero = Math.min(aLoAncho, libre.alto / dibujo.alto), bueno = Math.max(entero, Math.min(aLoAncho, letra ? SE_LEE / letra : tope));
  const poner = (z: number, desdeArriba: boolean): Camara => ({ z, x: libre.x + (libre.ancho - dibujo.ancho * z) / 2 - dibujo.x * z, y: libre.y + (desdeArriba ? 0 : (libre.alto - dibujo.alto * z) / 2) - dibujo.y * z });
  const todo = poner(entero, false);
  return { todo, leer: entero >= bueno * CASI ? todo : poner(bueno, true) };
}

/** Cuánto miden las letras de una hoja: lo del medio, para que un título grande no engañe. */
export function altoDeLetras(textos: TextoPx[]): number | undefined {
  const altos = textos.map((t) => Math.min(t.ancho, t.alto)).sort((a, b) => a - b);
  return altos[altos.length >> 1];
}

/** El recuadro que encierra a todos. */
export function juntar(cajas: Caja[]): Caja {
  const x = Math.min(...cajas.map((c) => c.x)), y = Math.min(...cajas.map((c) => c.y));
  return { x, y, ancho: Math.max(...cajas.map((c) => c.x + c.ancho)) - x, alto: Math.max(...cajas.map((c) => c.y + c.alto)) - y };
}

/**
 * La cámara para mostrar lo elegido en un lugar libre. Se acerca hasta que se lea, pero no tanto que se salga. Si ni así entra, como un
 * cable que cruza una hoja larguísima, muestra la parte que se tocó (`foco`).
 */
export function alElegido(actual: Camara, libre: { ancho: number; alto: number }, caja: Caja, { minima = 0, buena = 0, foco, aire = 28 }: { minima?: number | undefined; buena?: number | undefined; foco?: Coord | undefined; aire?: number } = {}): Camara {
  const ancho = Math.max(40, libre.ancho - aire * 2), alto = Math.max(40, libre.alto - aire * 2), entra = Math.min(ancho / Math.max(caja.ancho, 1), alto / Math.max(caja.alto, 1));
  const z = Math.max(Math.min(Math.max(actual.z, buena), Math.max(entra, 0.2)), minima, foco ? buena * 0.4 : 0);
  // Donde entra, va al medio. Donde no, manda el foco, sin mostrar de más para ningún lado.
  const eje = (desde: number, largo: number, hay: number, f: number | undefined): number => { const medio = desde + largo / 2, media = hay / 2 / z; return f === undefined || largo <= media * 2 ? medio : Math.max(desde + media, Math.min(desde + largo - media, f)); };
  return { z, x: libre.ancho / 2 - eje(caja.x, caja.ancho, ancho, foco?.[0]) * z, y: libre.alto / 2 - eje(caja.y, caja.alto, alto, foco?.[1]) * z };
}
