// Encontrar un corte midiendo por mitades.
//
// Si en una punta del camino hay corriente y en la otra no, se mide en el medio. Si ahí hay, la falla está
// después; si no, antes. Se repite hasta que queda un solo tramo: un cable, un fusible o un relé.
import { otraPunta, cablesDelPin, unidosPorDentro, type Red } from './recorrido';
import type { Cable, FuncionPin, Pieza, Prueba, PuntoPin } from './tipos';

export type Clase = 'corriente' | 'masa';

export interface PuntoMedir {
  pieza: Pieza;
  pin: string;
  /** Lo que tiene que estar pasando para que la medida valga. */
  condiciones: string[];
  /** Si el paquete ya trae una prueba en este punto, con cuánto debe dar. */
  prueba?: Prueba;
}
export type Culpable = { tipo: 'cable'; cable: Cable } | { tipo: 'pieza'; pieza: Pieza; cuando?: string };
export interface Tramo { desde: PuntoMedir; hasta: PuntoMedir; culpables: Culpable[] }

/** De donde viene la corriente (o la masa) hasta donde no llega. */
export interface Camino { clase: Clase; origen: PuntoMedir; objetivo: PuntoMedir; puntos: PuntoMedir[]; tramos: Tramo[] }

const PIDE_CORRIENTE: FuncionPin[] = ['bateria', 'contacto', 'referencia_5v', 'bobina'];

/** Qué se espera en un pin: que llegue corriente, que llegue masa, o nada que se pueda buscar así. */
export function claseDe(pieza: Pieza, pin: string): Clase | null {
  const f = pieza.pines.find((p) => p.n === pin)?.funcion;
  if (!f || pieza.tipo === 'alimentacion' || pieza.tipo === 'masa') return null;
  if (f === 'masa') return 'masa';
  return PIDE_CORRIENTE.includes(f) ? 'corriente' : null;
}

/** ¿Aquí nace la corriente o la masa que estamos buscando? */
function esOrigen(pieza: Pieza, pin: string, clase: Clase, es5v: boolean): boolean {
  if (clase === 'masa' && pieza.tipo === 'masa') return true;
  if (clase === 'corriente' && !es5v && pieza.tipo === 'alimentacion') return true;
  if (pieza.tipo !== 'computadora') return false;
  const f = pieza.pines.find((p) => p.n === pin)?.funcion;
  return clase === 'masa' ? f === 'masa' : es5v && f === 'referencia_5v';
}

type Salto = { cable: Cable; entra: PuntoPin; sale?: { pin: string; cuando?: string } };

/** Todos los caminos posibles. Más de uno quiere decir que hay un empalme y hay que preguntar por qué rama seguir. */
export function caminosHasta(red: Red, objetivo: PuntoPin): Camino[] {
  const pieza = red.piezas.get(objetivo.componente);
  const clase = pieza && claseDe(pieza, objetivo.pin);
  if (!pieza || !clase) return [];
  const es5v = pieza.pines.find((p) => p.n === objetivo.pin)?.funcion === 'referencia_5v';
  const salida: Camino[] = [];

  // Se camina al revés, desde donde falta hacia el origen.
  const atras = (punta: PuntoPin, hechos: Salto[], usados: Set<string>) => {
    if (salida.length >= 12) return;
    for (const cable of cablesDelPin(red.cables, punta.componente, punta.pin)) {
      if (usados.has(cable.id)) continue;
      const otra = otraPunta(cable, punta.componente, punta.pin), p = red.piezas.get(otra.componente);
      if (!p) continue;
      const saltos = [...hechos, { cable, entra: otra }];
      if (esOrigen(p, otra.pin, clase, es5v)) { salida.push(armar(red, clase, objetivo, saltos)); continue; }
      const yaUsados = new Set(usados).add(cable.id);
      for (const [pin, cuando] of unidosPorDentro(p, otra.pin)) {
        atras({ componente: p.id, pin }, [...hechos, { cable, entra: otra, sale: { pin, ...(cuando ? { cuando } : {}) } }], yaUsados);
      }
    }
  };
  atras(objetivo, [], new Set());
  return salida.sort((a, b) => a.puntos.length - b.puntos.length);
}

function armar(red: Red, clase: Clase, objetivo: PuntoPin, saltos: Salto[]): Camino {
  const orden = [...saltos].reverse(); // ahora desde el origen
  const primero = red.piezas.get(orden[0]!.entra.componente)!;
  const condiciones: string[] = [];
  const f = primero.pines.find((p) => p.n === orden[0]!.entra.pin)?.funcion;
  if (clase === 'corriente' && f !== 'bateria') condiciones.push('Contacto puesto');
  if (clase === 'masa') condiciones.push('Contacto quitado y conector suelto');

  const punto = (pieza: Pieza, pin: string): PuntoMedir => {
    const prueba = clase === 'corriente' ? pieza.pruebas?.find((t) => t.magnitud === 'tension_dc' && 'pin' in t.roja && t.roja.componente === pieza.id && t.roja.pin === pin) : undefined;
    return { pieza, pin, condiciones: [...condiciones], ...(prueba ? { prueba } : {}) };
  };
  const puntos = [punto(primero, orden[0]!.entra.pin)];
  const tramos: Tramo[] = [];
  let culpables: Culpable[] = [];
  const cerrar = (p: PuntoMedir) => { tramos.push({ desde: puntos.at(-1)!, hasta: p, culpables }); puntos.push(p); culpables = []; };

  orden.forEach((s, i) => {
    culpables.push({ tipo: 'cable', cable: s.cable });
    const sig = orden[i + 1];
    if (!sig) return cerrar(punto(red.piezas.get(objetivo.componente)!, objetivo.pin));
    const pieza = red.piezas.get(sig.entra.componente)!, cuando = sig.sale?.cuando;
    // Se viene desde el origen: se entra por «sale» y se sale por «entra», porque el camino se armó al revés.
    // En un empalme no se puede apoyar una punta: está adentro del mazo.
    if (pieza.tipo === 'empalme') { culpables.push({ tipo: 'pieza', pieza }); return; }
    cerrar(punto(pieza, sig.sale!.pin));
    if (cuando) condiciones.push(cuando.charAt(0).toUpperCase() + cuando.slice(1));
    culpables.push({ tipo: 'pieza', pieza, ...(cuando ? { cuando } : {}) });
    cerrar(punto(pieza, sig.entra.pin));
  });
  return { clase, origen: puntos[0]!, objetivo: puntos.at(-1)!, puntos, tramos };
}

/** Entre qué dos puntos está la falla: en `si` llega, en `no` no llega. */
export interface Avance { si: number; no: number; medidos: { punto: number; llega: boolean }[] }

export const empezar = (c: Camino): Avance => ({ si: 0, no: c.puntos.length - 1, medidos: [] });

/**
 * El próximo punto donde medir, o null si ya no hace falta.
 * El origen se da por bueno mientras no haga falta mirarlo. Si la falla quedó pegada a él, se mide:
 * si ahí tampoco hay, el cable está sano y el problema viene de antes.
 */
export function siguiente(c: Camino, a: Avance): number | null {
  if (a.no - a.si > 1) return a.si + Math.floor((a.no - a.si) / 2);
  return a.si === 0 && a.no === 1 && c.origen.pieza.tipo !== 'masa' && !a.medidos.some((m) => m.punto === 0) ? 0 : null;
}

export const responder = (a: Avance, punto: number, llega: boolean): Avance =>
  ({ si: llega ? punto : Math.min(a.si, punto), no: llega ? a.no : punto, medidos: [...a.medidos, { punto, llega }] });

/** El tramo que falla; «antes», si ni siquiera en el origen hay; null si todavía falta medir. */
export function encontrado(c: Camino, a: Avance): Tramo | 'antes' | null {
  if (siguiente(c, a) !== null) return null;
  return a.no === 0 ? 'antes' : c.tramos[a.si]!;
}

/** Cuántas medidas faltan en el peor de los casos. */
export function faltan(c: Camino, a: Avance): number {
  const p = siguiente(c, a);
  return p === null ? 0 : 1 + Math.max(faltan(c, responder(a, p, true)), faltan(c, responder(a, p, false)));
}

/** Los pines desde donde se puede empezar a buscar, para la lista de síntomas. */
export function sintomas(red: Red): { pieza: Pieza; pin: string; clase: Clase }[] {
  return [...red.piezas.values()].flatMap((pieza) => pieza.pines.flatMap((p) => {
    const clase = claseDe(pieza, p.n);
    return clase && caminosHasta(red, { componente: pieza.id, pin: p.n }).length ? [{ pieza, pin: p.n, clase }] : [];
  }));
}
