// El VIN dice dónde se armó el auto en sus tres primeros caracteres, y de eso dependen los colores.
import type { Ensamblado } from './tipos';

export const limpiarVin = (texto: string): string => texto.toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Un VIN nunca lleva I, O ni Q: si aparecen, son un 1 o un 0 mal leídos. */
export const corregirVin = (texto: string): string => limpiarVin(texto).replace(/[OQ]/g, '0').replace(/I/g, '1');

export function revisarVin(texto: string): string | null {
  const v = limpiarVin(texto);
  if (!v) return null;
  if (/[IOQ]/.test(v)) return 'Un VIN no lleva las letras I, O ni Q. Suelen ser un 1 o un 0.';
  if (v.length !== 17) return `Un VIN tiene 17 caracteres y aquí hay ${v.length}.`;
  return null;
}

/** Dónde se armó, si el paquete conoce ese prefijo. */
export function ensambladoPorVin(vin: string, lugares: Ensamblado[]): Ensamblado | null {
  const prefijo = corregirVin(vin).slice(0, 3);
  return prefijo.length === 3 ? lugares.find((e) => e.vin_prefijos.includes(prefijo)) ?? null : null;
}
