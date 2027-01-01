// Buscar en las láminas del carro: por lo que dice la hoja, por el nombre de la pieza o por su código, y en español aunque la hoja
// esté en portugués.
import sinonimos from '../../datos/sinonimos.json';
import { letrerosDe } from './letreros';
import { leerManual, lectorDe } from './manual';
import { codigosPorNombre, leerDesignacion } from './nomenclatura';
import { paraBuscar } from './portugues';
import { sinAcentos } from './textos';
import { buscarTextos, pegado, textosDe } from './textosLamina';
import type { Lamina } from './tipos';

export interface HalladoEnLamina { lamina: Lamina; t: string; n: number; veces: number }

/** «inyectores» encuentra «inyector», y al revés. */
const sinPlural = (p: string): string => (p.length > 4 ? p.replace(/(?<=[lnrd])es$|(?<=[aeiou])s$/, '') : p);
/**
 * Lo que se busca, palabra por palabra. De cada una, todas las maneras de decirla: «claxon» también es «bocina». Las que son una frase,
 * como «sensor de oxígeno», cuentan como una sola.
 */
export function maneras(q: string): string[][] {
  let t = ` ${sinAcentos(q).replace(/[^a-z0-9]+/g, ' ').trim()} `;
  const salida: string[][] = [], grupos = sinonimos.grupos as string[][], todas = (g: string[], dicha: string) => [dicha, ...g.filter((x) => x !== dicha)];
  for (const g of grupos) for (const frase of g) if (frase.includes(' ') && t.includes(` ${frase} `)) { salida.push(todas(g, frase)); t = t.replace(` ${frase} `, ' '); }
  for (const p of t.split(' ').filter((x) => x && !/^(de|del|la|el|los|las|y|en)$/.test(x))) { const s = sinPlural(p); salida.push([...new Set([s, ...grupos.filter((g) => g.includes(s) || g.includes(p)).flat()])]); }
  return salida;
}
/** Si un texto dice todo lo que se busca: 1 con esas mismas palabras, 0,6 si lo dice de otra manera, 0 si falta algo. */
export function dice(texto: string, partes: string[][]): number {
  const s = ` ${sinAcentos(texto)} `.replace(/[^a-z0-9]+/g, ' ');
  // Una palabra corta puede estar a medio escribir. Otra manera de decirla, no: «ac» no es el comienzo de «aceite».
  const esta = (p: string, i: number) => s.includes(p.length > 3 ? p : i ? ` ${p} ` : ` ${p}`);
  return !partes.every((p) => p.some(esta)) ? 0 : partes.every((p) => esta(p[0]!, 0)) ? 1 : 0.6;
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
    const dicen = !partes.length || (q.length < 4 && partes[0]!.length < 2) ? [] : letreros.flatMap((k) => { const justo = dice(`${k.t} ${lamina.idioma === 'pt' ? paraBuscar(k.t) : ''}`, partes); return justo ? [{ k, justo }] : []; });
    const pone = (t: string, n: number, puntos: number) => { const f = filas.get(t); if (f) { f.veces++; f.puntos = Math.max(f.puntos, puntos); } else filas.set(t, { lamina, t, n, veces: 1, puntos }); };
    for (const t of new Set(justos)) pone(t.t, t.n, 1);
    for (const { k, justo } of dicen) if (!justos.includes(k.partes[0]!)) pone(k.t, k.partes[0]!.n, Math.min(0.99, q.length / k.t.length) * justo);
    return [...filas.values()];
  }).sort((a, b) => b.puntos - a.puntos).map(({ puntos: _, ...h }) => h);
}
