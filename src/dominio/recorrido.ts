// Sigue un cable de punta a punta.
//
// Pasa por lo que está unido por dentro (fusibles, empalmes, conectores) y por los contactos de relé.
// Se detiene en sensores, motores, computadoras, bobinas, positivos y masas: si siguiera de largo por
// un positivo, encendería medio auto.
import type { Cable, Pieza, PuntoPin } from './tipos';

export interface PasoPieza {
  tipo: 'pieza';
  pieza: Pieza;
  /** Por dónde entra y por dónde sale el camino. Iguales si ahí termina. */
  entra: string;
  sale: string;
  /** «con el relé activado», si el camino solo existe a veces. */
  cuando?: string;
  /** Lo que también sale de aquí y no está en la lista principal. */
  otras: Rama[];
}
export interface PasoCable { tipo: 'cable'; cable: Cable; tocado: boolean }
export type Paso = PasoPieza | PasoCable;
export interface Rama { cable: Cable; pasos: Paso[]; fin: Pieza; cuando?: string }

export interface Recorrido {
  /** Siempre alterna: pieza, cable, pieza… Dos piezas seguidas están unidas por el cable del medio. */
  pasos: Paso[];
  /** Todo lo que se enciende en el dibujo, incluidas las otras ramas. */
  cables: Set<string>;
  piezas: Set<string>;
}

export interface Red { piezas: Map<string, Pieza>; cables: Cable[] }

export const esFuente = (p: Pieza): boolean => p.tipo === 'alimentacion' || p.tipo === 'masa';

/** A qué otros pines de la misma pieza se llega por dentro, y en qué condición. */
export function unidosPorDentro(pieza: Pieza, pin: string): Map<string, string | undefined> {
  const vistos = new Map<string, string | undefined>([[pin, undefined]]);
  if (esFuente(pieza)) { vistos.delete(pin); return vistos; }
  const cola = [pin];
  while (cola.length) {
    const aqui = cola.shift()!, ya = vistos.get(aqui);
    const ir = (otro: string, cuando?: string) => {
      if (vistos.has(otro)) return;
      vistos.set(otro, cuando ?? ya);
      cola.push(otro);
    };
    // Un empalme une todos sus pines, aunque la lista solo los nombre contra el primero.
    if (pieza.tipo === 'empalme') for (const p of pieza.pines) ir(p.n);
    for (const [a, b] of pieza.continuidad ?? []) { if (a === aqui) ir(b); else if (b === aqui) ir(a); }
    for (const { pines: [a, b], cuando } of pieza.conmutada ?? []) { if (a === aqui) ir(b, cuando); else if (b === aqui) ir(a, cuando); }
  }
  vistos.delete(pin);
  return vistos;
}

// Para elegir qué rama se cuenta como la principal y qué punta va primero.
const PESO: Partial<Record<Pieza['tipo'], number>> = { alimentacion: 0, computadora: 1, masa: 9 };
const peso = (fin: Pieza): number => PESO[fin.tipo] ?? 5;

export function recorrido(red: Red, idCable: string): Recorrido | null {
  const tocado = red.cables.find((c) => c.id === idCable);
  if (!tocado) return null;
  const cables = new Set([idCable]);
  const piezas = new Set<string>();

  // Desde la punta de un cable hacia afuera. El primer paso es la pieza a la que llega.
  const seguir = (punta: PuntoPin): { pasos: Paso[]; fin: Pieza } | null => {
    const pieza = red.piezas.get(punta.componente);
    if (!pieza) return null;
    piezas.add(pieza.id);
    const aqui: PasoPieza = { tipo: 'pieza', pieza, entra: punta.pin, sale: punta.pin, otras: [] };
    const ramas: (Rama & { sale: string })[] = [];
    for (const [pin, cuando] of unidosPorDentro(pieza, punta.pin)) {
      for (const cable of red.cables) {
        if (cables.has(cable.id)) continue;
        const cerca = [cable.de, cable.a].find((e) => e.componente === pieza.id && e.pin === pin);
        if (!cerca) continue;
        cables.add(cable.id);
        const resto = seguir(cerca === cable.de ? cable.a : cable.de);
        if (resto) ramas.push({ cable, pasos: resto.pasos, fin: resto.fin, sale: pin, ...(cuando ? { cuando } : {}) });
      }
    }
    if (!ramas.length) return { pasos: [aqui], fin: pieza };
    ramas.sort((a, b) => peso(a.fin) - peso(b.fin));
    const [principal, ...otras] = ramas as [Rama & { sale: string }, ...(Rama & { sale: string })[]];
    aqui.sale = principal.sale;
    if (principal.cuando) aqui.cuando = principal.cuando;
    aqui.otras = otras;
    return { pasos: [aqui, { tipo: 'cable', cable: principal.cable, tocado: false }, ...principal.pasos], fin: principal.fin };
  };

  let a = seguir(tocado.de), b = seguir(tocado.a);
  if (!a || !b) return null;
  if (peso(a.fin) > peso(b.fin)) [a, b] = [b, a];
  // La primera mitad se recorrió de adentro hacia afuera: se da vuelta, y con ella por dónde entra y sale.
  const inicio = a.pasos.reverse().map((p): Paso => p.tipo === 'pieza' ? { ...p, entra: p.sale, sale: p.entra } : p);
  return { pasos: [...inicio, { tipo: 'cable', cable: tocado, tocado: true }, ...b.pasos], cables, piezas };
}

/** Los cables que llegan a un pin. */
export const cablesDelPin = (cables: Cable[], pieza: string, pin?: string): Cable[] =>
  cables.filter((c) => [c.de, c.a].some((e) => e.componente === pieza && (pin === undefined || e.pin === pin)));

/** La otra punta de un cable, mirado desde una pieza (y un pin, si los dos extremos están en la misma). */
export const otraPunta = (cable: Cable, pieza: string, pin?: string): PuntoPin =>
  cable.de.componente === pieza && (pin === undefined || cable.de.pin === pin) ? cable.a : cable.de;

/**
 * Hacia dónde avanza la corriente (o la señal) en cada cable del recorrido: 1 de `de` hacia `a`, −1 al revés.
 * Los pasos ya van del positivo hacia la masa. Si el camino nace en un pin de señal o de masa de la
 * computadora, es al revés: la señal va del sensor a la computadora.
 */
export function haciaDonde(r: Recorrido): Map<string, 1 | -1> {
  const primera = r.pasos[0];
  let alReves = false;
  if (primera?.tipo === 'pieza' && primera.pieza.tipo === 'computadora') {
    const f = primera.pieza.pines.find((p) => p.n === primera.sale)?.funcion;
    alReves = f === 'senal' || f === 'masa';
  }
  const salida = new Map<string, 1 | -1>();
  const anotar = (cable: Cable, desde: Pieza, pin?: string) => {
    const adelante = cable.de.componente === desde.id && (pin === undefined || cable.de.pin === pin || cable.a.componente !== desde.id);
    salida.set(cable.id, adelante !== alReves ? 1 : -1);
  };
  const ir = (pasos: Paso[]) => pasos.forEach((p, i) => {
    if (p.tipo === 'cable') { const antes = pasos[i - 1]; if (antes?.tipo === 'pieza') anotar(p.cable, antes.pieza, antes.sale); return; }
    for (const o of p.otras) { anotar(o.cable, p.pieza); ir(o.pasos); }
  });
  ir(r.pasos);
  return salida;
}
