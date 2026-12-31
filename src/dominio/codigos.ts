// Los códigos del escáner: leerlos como los muestre el aparato y decir qué pieza mirar en el carro abierto.
//
// La lista es general, no de un carro: sale de datos/codigos-falla.json, con su fuente.
import lista from '../../datos/codigos-falla.json';
import { palabras, puntosPieza } from './buscar';
import type { Pieza } from './tipos';

export interface CodigoFalla { codigo: string; titulo: string; causas: string[]; pieza?: string }
export interface CodigoLeido {
  /** Como lo escribe la norma: «P0321». */
  codigo: string;
  /** Lo que sabe la lista general. Si falta, `falta` dice por qué. */
  dato?: CodigoFalla;
  falta?: string;
}

const CODIGOS = new Map<string, CodigoFalla>(Object.entries(lista.codigos as Record<string, Omit<CodigoFalla, 'codigo'>>).map(([codigo, d]) => [codigo, { codigo, ...d }]));
const PIEZAS = lista.piezas as Record<string, { vw: string[]; nombres: string[] }>;
export const FUENTE_CODIGOS = lista.fuentes[0]!.titulo;

/** Volkswagen numera los mismos códigos con cinco cifras: P0321 es 16705. Está en las tablas de fallas de sus manuales. */
const DESDE_VW: [number, string][] = [[16384, 'P0'], [17408, 'P1'], [18432, 'P2']];

export function numeroVw(codigo: string): string | null {
  const desde = DESDE_VW.find(([, p]) => codigo.startsWith(p))?.[0], resto = codigo.slice(2);
  return desde && /^\d{3}$/.test(resto) ? String(desde + Number(resto)) : null;
}

function deVw(n: number): string | null {
  const t = DESDE_VW.find(([desde]) => n >= desde && n <= desde + 999);
  return t ? `${t[1]}${String(n - t[0]).padStart(3, '0')}` : null;
}

function porQueFalta(codigo: string): string {
  if (/^[BCU]/.test(codigo)) return 'Los códigos con B, C o U son de la carrocería, los frenos o la comunicación. La lista de la app trae solo los del motor.';
  if (/^P[13]/.test(codigo)) return 'Los que empiezan con P1 o P3 los define cada marca, y la lista general no los trae.';
  return 'No está en la lista de la app, que trae los más comunes de los motores a gasolina.';
}

/**
 * Reconoce un código escrito como lo muestre el escáner: P0321, 0321, 16705 (cinco cifras de Volkswagen) o 000801 (seis cifras).
 * Con la letra adelante contesta siempre. Un número suelto puede ser otra cosa, un pin o una pieza: ahí solo contesta si lo conoce.
 */
export function leerCodigo(texto: string): CodigoLeido | null {
  const t = texto.trim().toUpperCase().replace(/[\s.-]/g, '');
  const arma = (codigo: string): CodigoLeido => { const dato = CODIGOS.get(codigo); return dato ? { codigo, dato } : { codigo, falta: porQueFalta(codigo) }; };
  if (/^[PBCU][0-3][0-9A-F]{3}$/.test(t)) return arma(t);
  if (/^0\d{3}$/.test(t) && CODIGOS.has(`P${t}`)) return arma(`P${t}`);
  if (/^2\d{3}$/.test(t) && CODIGOS.has(`P${t}`)) return arma(`P${t}`);
  if (/^1\d{4}$/.test(t)) { const c = deVw(Number(t)); return c ? arma(c) : null; }
  // Los más nuevos: el mismo código, pasado de hexadecimal a decimal. P0513 es 001299.
  if (/^00\d{4}$/.test(t)) { const c = `P${Number(t).toString(16).toUpperCase().padStart(4, '0')}`; return CODIGOS.has(c) || /^P1\d{3}$/.test(c) ? arma(c) : null; }
  return null;
}

const SIN_FICHA = new Set(['alimentacion', 'masa', 'empalme', 'conector']);
const VALE = 40;

/** Cuánto se parece el nombre de una pieza a lo que busca un código. 0 si no alcanza; entre dos iguales, gana el nombre que está primero en la lista. */
const parecido = (p: Pieza, nombres: string[]): number => (SIN_FICHA.has(p.tipo) ? 0 : Math.max(0, ...nombres.map((n, i) => {
  const puntos = puntosPieza(p, palabras(n).filter((w) => w.length > 2), false);
  return puntos >= VALE ? puntos - i / 100 : 0;
})));

/** Las piezas de este carro que ese código manda a mirar: las que lo dicen en su ficha, y si no, por código de Volkswagen o por nombre. */
export function piezasDelCodigo(codigo: string, piezas: Pieza[]): Pieza[] {
  const suyas = piezas.filter((p) => p.codigos_falla?.some((f) => f.codigo.toUpperCase() === codigo));
  const que = PIEZAS[CODIGOS.get(codigo)?.pieza ?? ''];
  if (!que) return suyas;
  const porCodigo = piezas.filter((p) => que.vw.includes(p.codigo.toUpperCase()));
  const porNombre = porCodigo.length ? [] : piezas.map((p) => ({ p, puntos: parecido(p, que.nombres) })).filter((x) => x.puntos).sort((a, b) => b.puntos - a.puntos).map((x) => x.p);
  return [...new Set([...suyas, ...porCodigo, ...porNombre])].slice(0, 3);
}

/** Cómo nombra Volkswagen en sus diagramas la pieza de ese código: P0321 es G28. */
export const designacionesDelCodigo = (codigo: string): string[] => PIEZAS[CODIGOS.get(codigo)?.pieza ?? '']?.vw ?? [];

/** Al revés: los códigos de la lista general que mandan a mirar esta pieza, sin los que ya están en su ficha. */
export function codigosDeLaPieza(pieza: Pieza, piezas: Pieza[]): CodigoFalla[] {
  const suyos = new Set(pieza.codigos_falla?.map((f) => f.codigo.toUpperCase()));
  const claves = new Set(Object.entries(PIEZAS).filter(([, q]) => q.vw.includes(pieza.codigo.toUpperCase())
    || (!piezas.some((p) => q.vw.includes(p.codigo.toUpperCase())) && parecido(pieza, q.nombres))).map(([k]) => k));
  return [...CODIGOS.values()].filter((c) => c.pieza && claves.has(c.pieza) && !suyos.has(c.codigo));
}

/** Por palabras: «mezcla pobre», «sonda lenta». Tienen que estar todas. */
export function buscarCodigos(texto: string): CodigoFalla[] {
  const buscadas = palabras(texto).filter((p) => p.length > 2);
  if (!buscadas.length) return [];
  return [...CODIGOS.values()].filter((c) => { const w = palabras(`${c.titulo} ${PIEZAS[c.pieza ?? '']?.nombres.join(' ') ?? ''}`); return buscadas.every((b) => w.some((x) => x.startsWith(b))); });
}
