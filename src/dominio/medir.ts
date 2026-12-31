// Comparar lo que marcó el tester con lo que debía dar.
import { num } from './textos';
import type { Dato, Magnitud, Medicion, Prueba, Resultado } from './tipos';

/** Cómo se guarda «OL» o «infinito», que es lo que marca el tester con un circuito cortado. */
export const INFINITO = 1e9;
export const SI_NO = 'sí/no';

/** Acepta coma y punto. Devuelve null si no es un número suelto. */
export function leerNumero(texto: string): number | null {
  const t = texto.trim().replace(/\s/g, '').replace('−', '-').replace(',', '.');
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

const NORMAL: Record<string, string> = { '\u2126': 'Ω', ohm: 'Ω', ohms: 'Ω', ohmios: 'Ω', volt: 'V', volts: 'V', v: 'V', a: 'A', hz: 'Hz' };
export const unidadNormal = (u: string): string => NORMAL[u] ?? NORMAL[u.toLowerCase()] ?? u;

const POR_MAGNITUD: Partial<Record<Magnitud, string>> = { tension_dc: 'V', tension_ac: 'V', resistencia: 'Ω', corriente: 'A', frecuencia: 'Hz' };

/** La unidad en la que se compara: la del dato, y si el dato falta, la de siempre para esa medida. */
export function unidadDe(p: Prueba): string {
  const u = p.esperado.unidad ?? p.esperado.alternativas?.find((a) => a.unidad)?.unidad ?? POR_MAGNITUD[p.magnitud] ?? '';
  return unidadNormal(u);
}

/** El tester puede estar en otra escala: 2,5 kΩ son 2500 Ω. */
const ESCALAS: Record<string, [string, number][]> = {
  Ω: [['Ω', 1], ['kΩ', 1e3], ['MΩ', 1e6]],
  V: [['V', 1], ['mV', 1e-3]],
  A: [['A', 1], ['mA', 1e-3]],
  Hz: [['Hz', 1], ['kHz', 1e3]],
};
export const escalasDe = (unidad: string): [string, number][] => ESCALAS[unidad] ?? [[unidad, 1]];

/** Continuidad y forma de onda se contestan con dos botones, no con un número. */
export const esDeSiONo = (p: Prueba): boolean =>
  (p.magnitud === 'continuidad' || p.magnitud === 'forma_de_onda') && typeof p.esperado.valor !== 'number';

export const BOTONES: Record<string, [string, string]> = {
  continuidad: ['Sí hay', 'No hay'],
  forma_de_onda: ['Se ve bien', 'Se ve mal'],
};

const redondo = (n: number) => Math.round(n * 1e9) / 1e9;

export function comparar(esperado: Dato, valor: number): Resultado {
  if (esperado.estado === 'no_encontrado' || esperado.estado === 'contradictorio') return 'sin_referencia';
  const { min, max } = esperado;
  if (min == null && max == null) return 'sin_referencia';
  const v = redondo(valor);
  return (min == null || v >= min) && (max == null || v <= max) ? 'dentro' : 'fuera';
}

/** Para los dos botones. En una prueba de aislamiento lo correcto es que NO haya continuidad. */
export function compararSiNo(p: Prueba, si: boolean): Resultado {
  if (p.esperado.estado === 'no_encontrado' || p.esperado.estado === 'contradictorio') return 'sin_referencia';
  const debeNo = p.magnitud === 'continuidad' && (p.esperado.valor === false || /^\s*(no|sin)\b/i.test(String(p.esperado.valor ?? '')));
  return si !== debeNo ? 'dentro' : 'fuera';
}

/** La escala de un reloj, de una punta a la otra, y entre qué partes (de 0 a 1) está lo correcto. */
export interface Escala { desde: number; hasta: number; zona: [number, number] }

const SIN_NEGATIVOS: Magnitud[] = ['resistencia', 'frecuencia', 'presion'];

/** Lo correcto ocupa el tercio del medio: así se ve de un golpe si la aguja cayó adentro, sean 5 V o 900 Ω. Con un solo límite, la mitad. */
export function escalaDe({ esperado: d, magnitud }: Pick<Prueba, 'esperado' | 'magnitud'>): Escala | null {
  if (d.estado === 'no_encontrado' || d.estado === 'contradictorio') return null;
  const max = d.max ?? null, min = max !== null && (d.min ?? 0) <= 0 && SIN_NEGATIVOS.includes(magnitud) ? null : d.min ?? null;
  const a = min ?? max, b = max ?? min;
  if (a === null || b === null) return null;
  const aire = (min === null || max === null ? Math.abs(a) : b - a) || Math.abs(a) * 0.1 || 1;
  const e = { desde: redondo(a - aire), hasta: redondo(b + aire) };
  return { ...e, zona: [min === null ? 0 : enEscala(e, min), max === null ? 1 : enEscala(e, max)] };
}

/** Dónde cae la aguja, de 0 a 1. Lo que se sale de la escala queda en la punta. */
export const enEscala = (e: Pick<Escala, 'desde' | 'hasta'>, valor: number): number => Math.max(0, Math.min(1, (valor - e.desde) / (e.hasta - e.desde)));

/** Marcó bien pero en negativo: casi siempre son las puntas cambiadas. */
export const puntasAlReves = (esperado: Dato, valor: number): boolean =>
  valor < 0 && comparar(esperado, valor) === 'fuera' && comparar(esperado, -valor) === 'dentro';

export function verMedida(m: Pick<Medicion, 'valor' | 'unidad' | 'magnitud'>): string {
  if (m.unidad === SI_NO) return (BOTONES[m.magnitud] ?? ['Sí', 'No'])[m.valor ? 0 : 1];
  if (m.unidad === 'Ω' && m.valor >= INFINITO) return 'infinito (OL)';
  return `${num(m.valor)} ${m.unidad}`.trim();
}

/** «entre 4,8 y 5,2» */
export function rango(d: Dato): string | null {
  if (d.min != null && d.max != null) return `entre ${num(d.min)} y ${num(d.max)}`;
  if (d.min != null) return `${num(d.min)} o más`;
  if (d.max != null) return `${num(d.max)} o menos`;
  return null;
}

/** El valor esperado en una línea, para las listas. */
export function esperadoCorto(d: Dato): string {
  if (d.estado === 'no_encontrado') return 'falta';
  if (d.estado === 'contradictorio') return 'dudoso';
  if (typeof d.valor === 'number') return `${num(d.valor)} ${unidadNormal(d.unidad ?? '')}`.trim();
  return '';
}

export const NOMBRE_MAGNITUD: Record<Magnitud, string> = {
  tension_dc: 'Tensión continua (V⎓)',
  tension_ac: 'Tensión alterna (V~)',
  resistencia: 'Resistencia (Ω)',
  continuidad: 'Continuidad (pitido)',
  corriente: 'Corriente (A)',
  frecuencia: 'Frecuencia (Hz)',
  forma_de_onda: 'Osciloscopio',
  presion: 'Manómetro',
};
