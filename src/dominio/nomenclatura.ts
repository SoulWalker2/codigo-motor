// Qué quiere decir un código de un diagrama de Volkswagen: «G28», «T80/12», «J220».
//
// Es la forma general en que esa marca nombra las cosas, con su fuente en datos/nomenclatura-vw.json. No dice nada de un carro
// en particular: si la leyenda del diagrama dice otra cosa, vale la leyenda.
import tabla from '../../datos/nomenclatura-vw.json';
import { palabras } from './buscar';

export interface Designacion {
  /** «Sensor de giro del motor» */
  que: string;
  /** El código sin el pin: «T80» de «T80/12». */
  codigo: string;
  pin?: string;
  /** Solo se sabe la clase de pieza, por su letra. */
  clase?: true;
}

const PIEZAS = tabla.piezas as Record<string, string>, LETRAS = tabla.letras as Record<string, string>, UNIONES = tabla.uniones as Record<string, string>, BORNES = tabla.bornes as Record<string, string>;
const mayuscula = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);

/** Lee un código como sale impreso. null si no parece uno: «ro/sw», «0,5», una palabra. */
export function leerDesignacion(texto: string): Designacion | null {
  const m = /^([A-Z])(\d{1,3})?([a-z]{1,2})?(?:\s?\/\s?(\d{1,3}[a-z]?))?$/.exec(texto.trim());
  if (!m) return null;
  const [, letra, numero = '', sufijo = '', pin] = m, codigo = `${letra}${numero}${sufijo}`;
  const dice = (que: string, clase?: true): Designacion => ({ que: mayuscula(que) + (pin ? `, pin ${pin}` : ''), codigo, ...(pin ? { pin } : {}), ...(clase ? { clase } : {}) });
  if (letra === 'T' && numero) return dice(numero === '1' ? 'conector de un pin' : `conector de ${numero} pines`);
  if (PIEZAS[codigo]) return dice(PIEZAS[codigo]);
  // Una letra sola que no está en la lista puede ser cualquier cosa: una referencia a otra hoja, por ejemplo.
  const clase = numero && !sufijo && (UNIONES[letra!] ?? LETRAS[letra!]);
  return clase ? dice(clase, true) : null;
}

/** «30» es positivo directo, si es el nombre de un borne. El mismo número también puede ser un pin o una pista. */
export const leerBorne = (texto: string): string | null => (BORNES[texto.trim()] ? mayuscula(BORNES[texto.trim()]!) : null);

/** Al revés: los códigos de las piezas que se llaman así. «sensor de giro» → G28. */
export function codigosPorNombre(texto: string): string[] {
  const buscadas = palabras(texto).filter((p) => p.length > 2);
  if (!buscadas.length) return [];
  return Object.entries(PIEZAS).filter(([, que]) => { const w = palabras(que); return buscadas.every((b) => w.some((x) => x.startsWith(b))); }).map(([c]) => c);
}
