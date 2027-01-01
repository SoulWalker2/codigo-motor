// La lista de láminas de un carro. Puede tener noventa: hace falta nombrarlas en corto y juntarlas para encontrar la que se busca.
import { dice, maneras } from './enLaminas';
import type { Lamina } from './tipos';

/** Hasta esta cantidad, al abrir el carro se ve la primera. Con más, hay una pantalla para buscarlas. */
export const MUCHAS = 8;
/** Las letras que se ven de un título en una lista desplegable cerrada, en un teléfono angosto. */
const ENTRAN = 28;
/** Lo que va entre paréntesis al final es de qué carros es la hoja: «Bocina (Fox, desde 2009)». */
const DE_QUE_CARROS = /\s*\(([^()]*)\)$/;
/** De qué carros dice ser una hoja. Una que se parece pero es de otro modelo se nota ahí. */
export const carrosDe = (l: Lamina): string | null => DE_QUE_CARROS.exec(l.titulo)?.[1] ?? null;
/** «Retrovisores eléctricos, 1 de 2» */
const PARTE = /, (\d+) de (\d+)$/;
/** «Inyección: esquema eléctrico» */
const SISTEMA = /^([^:,(]{3,24}): (.+)$/;

/** De qué sistema dice ser una hoja. Vacío en las de electricidad, que no lo dicen. */
export const sistemaDe = (l: Lamina): string => (l.propia ? '' : SISTEMA.exec(l.titulo.replace(DE_QUE_CARROS, '').replace(PARTE, ''))?.[1] ?? '');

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

/** El título, y aparte qué pedazo de la hoja es: con un título largo, «3 de 10» no puede ser lo que se corta. */
export function conParte(titulo: string): { titulo: string; parte: string | null } {
  const carros = DE_QUE_CARROS.exec(titulo)?.[0] ?? '', entero = titulo.slice(0, titulo.length - carros.length), m = PARTE.exec(entero);
  return { titulo: (m ? entero.slice(0, m.index) : entero) + carros, parte: m && `${m[1]} de ${m[2]}` };
}

/** Una hoja, o varias que son la misma cortada en partes. */
export interface Hoja { titulo: string; carros: string | null; partes: Lamina[] }
/** `carros`: de qué carros son casi todas las del grupo. Así se dice una sola vez, y las que son de otros saltan a la vista. */
export interface Grupo { nombre: string; carros: string | null; hojas: Hoja[] }

/** Las que agregó él van primero. Después, lo que más se busca; lo que no dice de qué sistema es, que suele ser lo más largo, al final. */
const SUYAS = 'Las que agregaste tú', PRIMERO = [SUYAS, 'Inyección', 'Motor', 'ABS', 'Airbag'];
const lugarDe = (nombre: string): number => { const i = PRIMERO.indexOf(nombre); return i >= 0 ? i : nombre ? PRIMERO.length : PRIMERO.length + 1; };

const agrupadas = new WeakMap<Lamina[], Grupo[]>();
/**
 * Las láminas juntas por sistema, que es lo que va antes de los dos puntos. Las partes de una misma hoja van en un solo renglón, y las
 * que están en blanco no van: no hay nada que ver.
 */
export function agrupar(laminas: Lamina[]): Grupo[] {
  const ya = agrupadas.get(laminas);
  if (ya) return ya;
  const grupos = new Map<string, Hoja[]>();
  for (const l of laminas) {
    if (!l.textos?.length && /\bhoja en blanco\b/i.test(l.titulo)) continue;
    const carros = carrosDe(l), entero = l.titulo.replace(DE_QUE_CARROS, ''), parte = PARTE.exec(entero), m = l.propia ? null : SISTEMA.exec(entero.replace(PARTE, '')), nombre = l.propia ? SUYAS : m?.[1] ?? '', titulo = m ? m[2]!.charAt(0).toUpperCase() + m[2]!.slice(1) : entero.replace(PARTE, '');
    const hojas = grupos.get(nombre) ?? [], misma = parte && hojas.find((h) => h.titulo === titulo && h.carros === carros && h.partes.length === Number(parte[1]) - 1);
    if (misma) misma.partes.push(l); else hojas.push({ titulo, carros, partes: [l] });
    grupos.set(nombre, hojas);
  }
  const salen = [...grupos].sort(([a], [b]) => lugarDe(a) - lugarDe(b)).map(([nombre, hojas]): Grupo => {
    const veces = new Map<string | null, number>();
    for (const h of hojas) veces.set(h.carros, (veces.get(h.carros) ?? 0) + 1);
    const [carros, cuantas] = [...veces].sort((a, b) => b[1] - a[1])[0]!;
    // Una lista larga se recorre mejor por abecedario.
    return { nombre, carros: cuantas > hojas.length / 2 ? carros : null, hojas: nombre ? hojas : [...hojas].sort((a, b) => a.titulo.localeCompare(b.titulo, 'es')) };
  });
  agrupadas.set(laminas, salen);
  return salen;
}
/** Todas, en el orden de la lista. */
export const enOrden = (laminas: Lamina[]): Lamina[] => agrupar(laminas).flatMap((g) => g.hojas.flatMap((h) => h.partes));

/** Si se eligen de la lista grande: cuando son muchas, o cuando un título del manual saldría cortado y dos hojas se verían iguales.
 *  A los diagramas que agrega él les pone el nombre él: con esos sigue la lista simple, que deja el botón de agregar otro al lado. */
export const conLista = (laminas: Lamina[]): boolean => laminas.length > MUCHAS || laminas.some((l) => !l.propia && tituloCorto(l, laminas).length > ENTRAN);
/** La que se ve al abrir el carro. undefined si primero va la lista, o si no hay ninguna. */
export const alAbrir = (laminas: Lamina[]): Lamina | undefined => (laminas.length > MUCHAS ? undefined : (conLista(laminas) ? enOrden(laminas)[0] : undefined) ?? laminas[0]);

/** Las hojas donde se ve la computadora del motor: su conector o el esquema de la inyección. */
export const hojasDeLaComputadora = (laminas: Lamina[]): Grupo[] => agrupar(laminas).filter((g) => g.nombre === 'Inyección').flatMap((g) => { const hojas = g.hojas.filter((h) => /computadora|esquema|completa/i.test(h.titulo)); return hojas.length ? [{ ...g, hojas }] : []; });

/** Las hojas cuyo título dice lo que se escribe, aunque en el taller se diga de otra manera: «claxon» encuentra «Bocina». */
export function filtrar(grupos: Grupo[], texto: string): Grupo[] {
  const partes = maneras(texto);
  if (!partes.length) return grupos;
  return grupos.flatMap((g) => { const hojas = g.hojas.filter((h) => dice(`${g.nombre} ${h.titulo} ${h.carros ?? g.carros ?? ''}`, partes)); return hojas.length ? [{ ...g, hojas }] : []; });
}
