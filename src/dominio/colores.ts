// Colores de los cables: cómo se llaman, cómo se abrevian y cuál toca según dónde se armó el auto.
import tabla from '../../datos/colores.json';
import type { Cable, Color, ColorIec, Idioma } from './tipos';

export interface InfoColor { iec: ColorIec; es: string; abrev: string; hex: string; de: string[]; pt: string[]; en: string[] }

export const COLORES = tabla.colores as InfoColor[];
const POR_IEC = new Map(COLORES.map((c) => [c.iec, c]));

export const infoColor = (iec: ColorIec): InfoColor => POR_IEC.get(iec)!;

/** El color del cable en un auto armado en ese lugar. Sin variante, manda el color general. */
export function colorDe(cable: Cable, ensamblado: string | null): Color {
  return cable.variantes?.find((v) => ensamblado !== null && v.ensamblado.includes(ensamblado))?.color ?? cable.color;
}

// «verde con raya amarilla»: la raya concuerda en femenino.
const FEMENINO: Record<string, string> = { negro: 'negra', rojo: 'roja', amarillo: 'amarilla', blanco: 'blanca' };

export function nombreColor(c: Pick<Color, 'base' | 'raya'>): string {
  if (!c.base) return 'sin color cargado';
  const base = infoColor(c.base).es;
  if (!c.raya) return base;
  const raya = infoColor(c.raya).es;
  return `${base} con raya ${FEMENINO[raya] ?? raya}`;
}

export function abrevColor(c: Pick<Color, 'base' | 'raya'>): string {
  if (!c.base) return '?';
  return infoColor(c.base).abrev + (c.raya ? `/${infoColor(c.raya).abrev}` : '');
}

/** Cuánta luz da un color, de 0 a 1, como la ve una persona. */
function claridad(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => { const x = parseInt(hex.slice(i, i + 2), 16) / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * El borde con que se dibuja un cable. El circuito va sobre un fondo oscuro: sin un borde claro, un cable negro no se ve.
 * Pero al lado del blanco el rojo parece rosa y el verde, verde claro, y esos también son colores de cable. Por eso el borde
 * claro va ancho solo en el negro, fino en los que son algo oscuros, y los claros llevan uno del color del fondo.
 */
export function bordeDe(base: ColorIec | null | undefined): 'ancho' | 'fino' | 'oscuro' {
  const luz = base ? claridad(infoColor(base).hex) : 0;
  return luz < 0.05 ? 'ancho' : luz < 0.25 ? 'fino' : 'oscuro';
}

/**
 * Traduce lo que está impreso en un diagrama. Hace falta el idioma: «br» en alemán es marrón y
 * «BR» en portugués es blanco. En español valen nuestras propias abreviaturas.
 */
export function traducir(texto: string, idioma: Idioma): { base?: ColorIec; raya?: ColorIec } {
  const uno = (t?: string) => t === undefined ? undefined : COLORES.find((c) =>
    (idioma === 'es' ? [c.abrev] : c[idioma]).some((a) => a.toLowerCase() === t.trim().toLowerCase()))?.iec;
  const [b, r] = texto.split(/[/-]/);
  return { base: uno(b), raya: uno(r) };
}

/** Los cables que cambian de color entre un lugar de armado y otro. */
export function cambianEntre(cables: Cable[], a: string, b: string): string[] {
  const clave = (c: Color) => `${c.base ?? ''}/${c.raya ?? ''}`;
  return cables.filter((k) => clave(colorDe(k, a)) !== clave(colorDe(k, b))).map((k) => k.id);
}
