// Cómo se escriben los números, las fechas y las palabras en pantalla.
import type { Auto } from './tipos';

/** Quita acentos y mayúsculas: «Rotação» y «rotacao» quedan iguales. */
export function sinAcentos(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

const formato = new Intl.NumberFormat('es', { maximumFractionDigits: 3, useGrouping: false });

/** 4.97 → «4,97». Nunca pone separador de miles: en un tester confunde. */
export const num = (n: number): string => formato.format(n).replace('-', '−');

/** Un pin que empieza con ? no se sabe cuál es: en pantalla sale solo «?». */
export const verPin = (n: string): string => (n.startsWith('?') ? '?' : n);

/** «2026-12-30» o una fecha completa → «30/12/2026». */
export function fechaCorta(iso: string): string {
  const [a, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
}

/** «14:05» en la hora en que se anotó, sin convertirla a otra zona. */
export const horaCorta = (iso: string): string => iso.slice(11, 16);

/** La fecha con la hora del lugar: 2026-12-30T14:05:00.123-04:00. Los milisegundos dejan en orden dos notas seguidas. */
export function fechaLocal(d: Date): string {
  const dos = (n: number) => String(Math.trunc(Math.abs(n))).padStart(2, '0');
  const zona = -d.getTimezoneOffset();
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}T${dos(d.getHours())}:${dos(d.getMinutes())}:${dos(d.getSeconds())}`
    + `.${String(d.getMilliseconds()).padStart(3, '0')}${zona < 0 ? '-' : '+'}${dos(zona / 60)}:${dos(zona % 60)}`;
}

/** cuenta(1, 'cable', 'cables') → «1 cable». */
export const cuenta = (n: number, uno: string, varios: string): string => `${n} ${n === 1 ? uno : varios}`;

/** «a, b y c» */
export function enLista(partes: string[], union = 'y'): string {
  if (partes.length < 2) return partes.join('');
  return `${partes.slice(0, -1).join(', ')} ${union} ${partes.at(-1)}`;
}

export const mayuscula = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
/** Baja la primera letra, salvo que sea una sigla o un código: «Sensor de giro» → «sensor de giro», «ECU» → «ECU». */
export function enMinuscula(texto: string): string {
  return /^[A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ0-9]/.test(texto) ? texto : texto.charAt(0).toLowerCase() + texto.slice(1);
}

/** Un texto largo, cortado en una palabra entera. */
export function recortar(texto: string, largo: number): string {
  if (texto.length <= largo) return texto;
  const t = texto.slice(0, largo), fin = t.lastIndexOf(' ');
  return `${t.slice(0, fin > largo * 0.6 ? fin : largo).replace(/[,;:.]$/, '')}…`;
}

export function tamano(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} kB`;
  return `${num(Math.round(bytes / 1024 / 1024 * 10) / 10)} MB`;
}

export const nombreAuto = (a: Pick<Auto, 'marca' | 'modelo'>): string => `${a.marca} ${a.modelo}`.trim();

/** El nombre que alcanza para no confundir dos carros en una lista: «Volkswagen Fox 1.6 8V, 2004 a 2009». */
export const nombreCompleto = (a: Auto): string => [nombreAuto(a), aniosAuto(a)].filter(Boolean).join(' ');

/** «1.6 8V, 2004 a 2009». Vacío en un carro que todavía no tiene datos. */
export const aniosAuto = (a: Pick<Auto, 'motor' | 'anio_desde' | 'anio_hasta'>): string =>
  [a.motor.nombre, a.anio_desde && (a.anio_desde === a.anio_hasta ? a.anio_desde : `${a.anio_desde} a ${a.anio_hasta}`)].filter(Boolean).join(', ');
