// La lista de láminas de un carro. Puede tener noventa: hace falta nombrarlas en corto y juntarlas para encontrar la que se busca.
import { sinAcentos } from './textos';
import type { Lamina } from './tipos';

/** Lo que va entre paréntesis al final es de qué carros es la hoja: «Bocina (Fox, desde 2009)». */
const DE_QUE_CARROS = /\s*\(([^()]*)\)$/;
/** «Retrovisores eléctricos, 1 de 2» */
const PARTE = /, (\d+) de (\d+)$/;
/** «Inyección: esquema eléctrico» */
const SISTEMA = /^([^:,(]{3,24}): (.+)$/;

const cortos = new WeakMap<Lamina[], Map<string, string>>();
/** El título sin los carros, que en todas las hojas de uno mismo casi siempre son los mismos. Si así quedan dos iguales, van enteros. */
export function tituloCorto(l: Lamina, laminas: Lamina[]): string {
  let r = cortos.get(laminas);
  if (!r) {
    const veces = new Map<string, number>(), corto = (x: Lamina) => x.titulo.replace(DE_QUE_CARROS, '');
    for (const x of laminas) veces.set(corto(x), (veces.get(corto(x)) ?? 0) + 1);
    cortos.set(laminas, r = new Map(laminas.map((x) => [x.id, veces.get(corto(x)) === 1 ? corto(x) : x.titulo])));
  }
  return r.get(l.id) ?? l.titulo;
}

/** Una hoja, o varias que son la misma cortada en partes. */
export interface Hoja { titulo: string; carros: string | null; partes: Lamina[] }
export interface Grupo { nombre: string; hojas: Hoja[] }

/**
 * Las láminas juntas por sistema. El sistema es lo que va antes de los dos puntos; las que no lo dicen quedan en «Lo demás de la
 * electricidad», al final. Las partes de una misma hoja van en un solo renglón.
 */
export function agrupar(laminas: Lamina[]): Grupo[] {
  const grupos = new Map<string, Hoja[]>();
  for (const l of laminas) {
    const carros = DE_QUE_CARROS.exec(l.titulo)?.[1] ?? null, entero = l.titulo.replace(DE_QUE_CARROS, ''), parte = PARTE.exec(entero), m = SISTEMA.exec(entero.replace(PARTE, '')), nombre = m?.[1] ?? '', titulo = m ? m[2]!.charAt(0).toUpperCase() + m[2]!.slice(1) : entero.replace(PARTE, '');
    const hojas = grupos.get(nombre) ?? [], misma = parte && hojas.find((h) => h.titulo === titulo && h.carros === carros && h.partes.length === Number(parte[1]) - 1);
    if (misma) misma.partes.push(l); else hojas.push({ titulo, carros, partes: [l] });
    grupos.set(nombre, hojas);
  }
  return [...grupos].sort((a, b) => Number(!a[0]) - Number(!b[0])).map(([nombre, hojas]) => ({ nombre, hojas }));
}

/** Las hojas cuyo título tiene todas las palabras que se escriben. */
export function filtrar(grupos: Grupo[], texto: string): Grupo[] {
  const buscadas = sinAcentos(texto).split(/\s+/).filter(Boolean);
  if (!buscadas.length) return grupos;
  return grupos.flatMap((g) => { const hojas = g.hojas.filter((h) => { const t = sinAcentos(`${g.nombre} ${h.titulo} ${h.carros ?? ''}`); return buscadas.every((b) => t.includes(b)); }); return hojas.length ? [{ ...g, hojas }] : []; });
}
