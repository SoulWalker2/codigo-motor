// Las tablas que traen algunas hojas: qué protege cada fusible, para qué es cada relé y qué hace cada pin de la computadora.
import { palabras } from './buscar';
import { carrosDe, sistemaDe } from './laminas';
import { letreroDe } from './letreros';
import { amperesDe, leerManual, lectorDe } from './manual';
import { paraBuscar } from './portugues';
import { sinAcentos } from './textos';
import { esDeCable, textosDe, type TextoPx } from './textosLamina';
import type { Lamina } from './tipos';

export interface EnTabla { lamina: Lamina; n: number; dice: string; amperes: number | null }
type Que = 'fusibles' | 'pines';
interface Fila { codigo: string; c: TextoPx; t: TextoPx; amperes: number | null; dice: string }
const AMPERES = /^[\d.,\s-]*A?$/, tablas: Record<Que, WeakMap<object, Fila[]>> = { fusibles: new WeakMap(), pines: new WeakMap() };
const numero = (t: string): number | null => { const n = Number(/\d+(?:[.,]\d+)?/.exec(t)?.[0].replace(',', '.')); return n > 0 && n <= 250 ? n : null; };
/** «A12», «B-07» o «C/54», siempre igual: A12, B7, C54. */
const pinDe = (t: string): string | null => { const m = /^([A-D])\s?[-/]?\s?0*(\d{1,3})$/.exec(t.trim()); return m && m[1]! + m[2]!; };
/** El código con el que empieza una fila. */
const codigoDe: Record<Que, (t: string) => string | null> = { fusibles: (t) => { const d = leerManual(t); return d && /^(Fusible|Relé)/.test(d.que) ? d.codigo : null; }, pines: pinDe };
/** Cuántas filas seguidas hacen una tabla. Los pines van en fila también en el dibujo, con el color del cable al lado: hacen falta más. */
const SON_TABLA: Record<Que, number> = { fusibles: 4, pines: 8 };

/**
 * Las filas de las tablas de una hoja: el código, a veces el amperaje, y lo que dice. Para que sea una tabla tiene que haber varias filas
 * con los códigos en una columna y los nombres en otra: en el dibujo también hay fusibles con algo escrito al lado, pero no están en fila.
 */
function filasDe(lamina: Lamina, que: Que): Fila[] {
  if (!lamina.textos) return [];
  let r = tablas[que].get(lamina.textos);
  if (r) return r;
  const textos = textosDe(lamina).filter((t) => !t.v), codigos = textos.flatMap((t) => { const codigo = codigoDe[que](t.t); return codigo ? [{ t, codigo }] : []; }), mismaFila = (c: TextoPx, t: TextoPx) => Math.abs(t.y + t.alto / 2 - c.y - c.alto / 2) < c.alto * 0.6;
  const filas = codigos.length < SON_TABLA[que] ? [] : codigos.flatMap(({ t: c, codigo }): Fila[] => {
    const alLado = textos.filter((x) => x.x > c.x + c.ancho * 0.8 && mismaFila(c, x)).sort((p, q) => p.x - q.x);
    let hasta = c, amperes = amperesDe(c.t);
    for (const [i, t] of alLado.entries()) {
      if (t.x - hasta.x - hasta.ancho > c.alto * 50) return [];
      if (AMPERES.test(t.t)) { hasta = t; amperes ??= numero(t.t); continue; }
      if (!/[a-zà-ÿ]{3}/i.test(t.t) || esDeCable(t.t) || leerManual(t.t)) return [];
      // El amperaje también puede ir después del nombre, o pegado a él.
      const sigue = alLado[i + 1]?.t ?? '';
      return [{ codigo, c, t, amperes: amperes ?? (/\d/.test(sigue) && AMPERES.test(sigue) ? numero(sigue) : numero(/\(?(\d+)\s?A\)?$/.exec(t.t)?.[1] ?? '')), dice: t.t }];
    }
    return [];
  });
  // Las columnas van alineadas a la izquierda o centradas. Centradas, además, las filas tienen que estar una pegada a la otra: en el
  // dibujo puede haber varios fusibles en columna, pero con más aire.
  const medio = (t: TextoPx) => t.x + t.ancho / 2, cerca = (a: number, b: number, f: Fila) => Math.abs(a - b) < f.c.alto * 1.5;
  const izquierda = (f: Fila) => f.t.x - f.c.x - f.c.ancho < f.c.alto * 20 && filas.filter((o) => cerca(o.c.x, f.c.x, f) && cerca(o.t.x, f.t.x, f)).length >= SON_TABLA[que];
  const centrada = (f: Fila) => { const suyas = filas.filter((o) => cerca(medio(o.c), medio(f.c), f) && cerca(medio(o.t), medio(f.t), f)); return suyas.length > SON_TABLA[que] && suyas.some((o) => o !== f && Math.abs(o.c.y - f.c.y) < f.c.alto * 2.8); };
  r = filas.filter((f) => izquierda(f) || centrada(f)).map((f) => {
    // El nombre puede seguir en el renglón de abajo, pero no en la fila de otro código.
    const partes = letreroDe(lamina, f.t).partes, desde = partes.indexOf(f.t), fin = partes.findIndex((p, i) => i > desde && codigos.some((o) => o.t !== f.c && mismaFila(o.t, p)));
    return { ...f, dice: partes.slice(desde, fin < 0 ? undefined : fin).map((p) => p.t).join(' ').replace(/\s*\(?\d+\s?A\)?$/, '') };
  });
  tablas[que].set(lamina.textos, r);
  return r;
}

/** Si un código es una fila de una tabla y no algo del dibujo. */
export const estaEnTabla = (lamina: Lamina, t: TextoPx): boolean => filasDe(lamina, 'fusibles').some((f) => f.c === t || f.t === t) || filasDe(lamina, 'pines').some((f) => f.c === t || f.t === t);

const buscarFilas = (que: Que, codigo: string, laminas: Lamina[]): EnTabla[] => laminas.flatMap((lamina) => (lectorDe(lamina, laminas) === leerManual ? filasDe(lamina, que).filter((f) => f.codigo === codigo).map((f) => ({ lamina, n: f.c.n, dice: f.dice, amperes: f.amperes })) : []));
/** Lo que dicen las tablas del carro sobre un fusible o un relé. Puede haber varias cajas con los mismos números: devuelve todas. */
export const enTablas = (codigo: string, laminas: Lamina[]): EnTabla[] => buscarFilas('fusibles', codigo, laminas);
/** Lo que dicen las tablas sobre un pin de la computadora. */
export const pinEnTablas = (pin: string, laminas: Lamina[]): EnTabla[] => buscarFilas('pines', pinDe(pin) ?? '', laminas);

const SIN_USO = /(n[aã]o|sem) (est[aá] )?(ocupad|utilizad|usad|uso)|desocupad|^(vago|vazio|livre|reserva)$/i;
/** Las palabras que dicen algo de la pieza. «Relé de» o «unidad de» están en todas. */
const propias = (dice: string): string[] => palabras(dice).filter((p) => p.length > 2 && !/^(dos?|das?|nos?|nas?|com|por|para|pela|pelo|ate|unidade|comando|controle|central|sistema|rele|modulo|alimentac|lado|interruptor|unidad|control|para|las|los|del|con)$/.test(p));
/** Dicen lo mismo con otras palabras: «Limpador do vidro traseiro» y «Motor do limpador traseiro». */
function seParecen(a: string, b: string): boolean {
  const x = propias(a), y = propias(b), comunes = x.filter((p) => y.includes(p)).length;
  return sinAcentos(a) === sinAcentos(b) || (comunes > 0 && comunes >= Math.min(x.length, y.length) * 0.6);
}

/**
 * De todo lo que dicen las tablas con ese número, lo que vale para un fusible de esta hoja. Un carro trae tablas de varias cajas y de
 * varios años, y en cada una el mismo número es otra cosa. Se descarta con señales firmes: lo que no está ocupado, lo que tiene otro
 * amperaje y, si hay una del mismo capítulo que la hoja, las de otros. Si todavía quedan dos distintas, salen las dos: primero la que
 * tiene ese mismo amperaje o algo que ver con el título de la hoja.
 */
export function loQueProtege(codigo: string, amperes: number | null, lamina: Lamina, laminas: Lamina[]): EnTabla[] {
  const posibles = enTablas(codigo, laminas).filter((f) => !SIN_USO.test(f.dice) && (!amperes || !f.amperes || f.amperes === amperes)), suyas = posibles.filter((f) => sistemaDe(f.lamina) === sistemaDe(lamina) && carrosDe(f.lamina) === carrosDe(lamina));
  const filas = (suyas.length ? suyas : posibles).sort((a, b) => b.dice.length - a.dice.length), titulo = propias(lamina.titulo);
  const puntos = (f: EnTabla) => (amperes && f.amperes ? 2 : 0) + (propias(paraBuscar(f.dice)).some((p) => titulo.includes(p)) ? 1 : 0);
  // De las que dicen lo mismo, la más completa.
  return filas.filter((f, i) => !filas.slice(0, i).some((g) => seParecen(f.dice, g.dice))).sort((a, b) => puntos(b) - puntos(a));
}
