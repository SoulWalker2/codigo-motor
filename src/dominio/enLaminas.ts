// Buscar en las láminas del carro: por lo que dice la hoja, por el nombre de la pieza o por su código, y en español aunque la hoja
// esté en portugués. Y lo que dice una tabla de fusibles sobre uno de ellos.
import sinonimos from '../../datos/sinonimos.json';
import { letreroDe, letrerosDe } from './letreros';
import { leerManual, lectorDe } from './manual';
import { codigosPorNombre, leerDesignacion } from './nomenclatura';
import { paraBuscar } from './portugues';
import { sinAcentos } from './textos';
import { buscarTextos, esDeCable, pegado, textosDe, type TextoPx } from './textosLamina';
import type { Lamina } from './tipos';

export interface HalladoEnLamina { lamina: Lamina; t: string; n: number; veces: number }

/** «inyectores» encuentra «inyector», y al revés. */
const sinPlural = (p: string): string => (p.length > 4 ? p.replace(/(?<=[lnrd])es$|(?<=[aeiou])s$/, '') : p);
/**
 * Lo que se busca, palabra por palabra. De cada una, todas las maneras de decirla: «claxon» también es «bocina». Las que son una frase,
 * como «sensor de oxígeno», cuentan como una sola.
 */
function maneras(q: string): string[][] {
  let t = ` ${sinAcentos(q).replace(/[^a-z0-9]+/g, ' ').trim()} `;
  const salida: string[][] = [], grupos = sinonimos.grupos as string[][], todas = (g: string[], dicha: string) => [dicha, ...g.filter((x) => x !== dicha)];
  for (const g of grupos) for (const frase of g) if (frase.includes(' ') && t.includes(` ${frase} `)) { salida.push(todas(g, frase)); t = t.replace(` ${frase} `, ' '); }
  for (const p of t.split(' ').filter((x) => x && !/^(de|del|la|el|los|las|y|en)$/.test(x)).map(sinPlural)) salida.push([...new Set([p, ...grupos.filter((g) => g.includes(p)).flat()])]);
  return salida;
}
/** «fusible 34», «relé 2» y «pin a12» son F34, R2 y A12. */
const comoCodigo = (q: string): string => q.replace(/^fusible\s+(?=\d)/i, 'F').replace(/^rel[eé]\s+(?=\d)/i, 'R').replace(/^(fusible|pin|conector)\s+/i, '').toUpperCase();

/** Una fila por cada cosa distinta que dice cada lámina. Primero lo que dice justo eso, al final los párrafos que lo nombran. */
export function buscarEnLaminas(texto: string, laminas: Lamina[]): HalladoEnLamina[] {
  const q = texto.trim(), partes = maneras(q), codigos = codigosPorNombre(q), codigo = leerManual(comoCodigo(q))?.codigo;
  if (pegado(q).length < 2) return [];
  return laminas.flatMap((lamina) => {
    const textos = textosDe(lamina), letreros = letrerosDe(lamina), otro = lectorDe(lamina, laminas) === leerManual, filas = new Map<string, HalladoEnLamina & { puntos: number }>();
    const justos = [...(otro ? textos.filter((t) => codigo && leerManual(t.t)?.codigo === codigo) : codigos.flatMap((c) => textos.filter((t) => leerDesignacion(t.t)?.codigo === c))), ...buscarTextos(q, textos)];
    // 1 si dice justo esas palabras, un poco menos si las dice de otra manera, 0 si falta alguna.
    const dicen = !partes.length || (q.length < 4 && partes[0]!.length < 2) ? [] : letreros.flatMap((k) => { const s = ` ${sinAcentos(k.t)} ${lamina.idioma === 'pt' ? paraBuscar(k.t) : ''} `.replace(/[^a-z0-9]+/g, ' ');
      // Una palabra corta puede estar a medio escribir. Otra manera de decirla, no: «ac» no es el comienzo de «aceite».
      const esta = (p: string, i: number) => s.includes(p.length > 3 ? p : i ? ` ${p} ` : ` ${p}`);
      return partes.every((p) => p.some(esta)) ? [{ k, justo: partes.every((p) => esta(p[0]!, 0)) ? 1 : 0.6 }] : []; });
    const pone = (t: string, n: number, puntos: number) => { const f = filas.get(t); if (f) { f.veces++; f.puntos = Math.max(f.puntos, puntos); } else filas.set(t, { lamina, t, n, veces: 1, puntos }); };
    for (const t of new Set(justos)) pone(t.t, t.n, 1);
    for (const { k, justo } of dicen) if (!justos.includes(k.partes[0]!)) pone(k.t, k.partes[0]!.n, Math.min(0.99, q.length / k.t.length) * justo);
    return [...filas.values()];
  }).sort((a, b) => b.puntos - a.puntos).map(({ puntos: _, ...h }) => h);
}

export interface EnTabla { lamina: Lamina; n: number; dice: string }
interface Fila { codigo: string; c: TextoPx; t: TextoPx }
const AMPERES = /^[\d.,\s-]*A?$/, tablas = new WeakMap<object, (Fila & { dice: string })[]>();

/**
 * Las filas de las tablas de fusibles y de relés de una hoja: el código, a veces el amperaje, y lo que protege. Para que sea una
 * tabla tiene que haber varias filas con los códigos en una columna y los nombres en otra: en el dibujo también hay fusibles con algo
 * escrito al lado, pero no están en fila.
 */
function filasDe(lamina: Lamina): (Fila & { dice: string })[] {
  if (!lamina.textos) return [];
  let r = tablas.get(lamina.textos);
  if (r) return r;
  const textos = textosDe(lamina).filter((t) => !t.v), codigos = textos.flatMap((t) => { const d = leerManual(t.t); return d && /^(Fusible|Relé)/.test(d.que) ? [{ t, codigo: d.codigo }] : []; }), mismaFila = (c: TextoPx, t: TextoPx) => Math.abs(t.y + t.alto / 2 - c.y - c.alto / 2) < c.alto * 0.6;
  const filas = codigos.flatMap(({ t: c, codigo }): Fila[] => {
    let hasta = c;
    for (const t of textos.filter((x) => x.x > c.x + c.ancho * 0.8 && mismaFila(c, x)).sort((p, q) => p.x - q.x)) {
      if (t.x - hasta.x - hasta.ancho > c.alto * 50) return [];
      if (AMPERES.test(t.t)) { hasta = t; continue; }
      return /[a-zà-ÿ]{3}/i.test(t.t) && !esDeCable(t.t) && !leerManual(t.t) ? [{ codigo, c, t }] : [];
    }
    return [];
  });
  // Las columnas van alineadas a la izquierda o centradas. Centradas, además, las filas tienen que estar una pegada a la otra: en el
  // dibujo puede haber varios fusibles en columna, pero con más aire.
  const medio = (t: TextoPx) => t.x + t.ancho / 2, cerca = (a: number, b: number, f: Fila) => Math.abs(a - b) < f.c.alto * 1.5;
  const izquierda = (f: Fila) => f.t.x - f.c.x - f.c.ancho < f.c.alto * 20 && filas.filter((o) => cerca(o.c.x, f.c.x, f) && cerca(o.t.x, f.t.x, f)).length > 3;
  const centrada = (f: Fila) => { const suyas = filas.filter((o) => cerca(medio(o.c), medio(f.c), f) && cerca(medio(o.t), medio(f.t), f)); return suyas.length > 4 && suyas.some((o) => o !== f && Math.abs(o.c.y - f.c.y) < f.c.alto * 2.8); };
  r = filas.filter((f) => izquierda(f) || centrada(f)).map((f) => {
    // El nombre puede seguir en el renglón de abajo, pero no en la fila de otro código.
    const partes = letreroDe(lamina, f.t).partes, desde = partes.indexOf(f.t), fin = partes.findIndex((p, i) => i > desde && codigos.some((o) => o.t !== f.c && mismaFila(o.t, p)));
    return { ...f, dice: partes.slice(desde, fin < 0 ? undefined : fin).map((p) => p.t).join(' ').replace(/\s*\(?\d+\s?A\)?$/, '') };
  });
  tablas.set(lamina.textos, r);
  return r;
}

/** Si un código es una fila de una tabla y no algo del dibujo. */
export const estaEnTabla = (lamina: Lamina, t: TextoPx): boolean => filasDe(lamina).some((f) => f.c === t || f.t === t);

/** Lo que dicen las tablas del carro sobre un fusible o un relé. Puede haber varias cajas con los mismos números: devuelve todas. */
export const enTablas = (codigo: string, laminas: Lamina[]): EnTabla[] => laminas.flatMap((lamina) => (lectorDe(lamina, laminas) === leerManual ? filasDe(lamina).filter((f) => f.codigo === codigo).map((f) => ({ lamina, n: f.c.n, dice: f.dice })) : []));
