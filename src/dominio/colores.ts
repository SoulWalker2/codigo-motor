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
