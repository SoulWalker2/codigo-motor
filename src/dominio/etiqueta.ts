// Encontrar la computadora con lo que se alcance a leer de la etiqueta.
import type { Ecu } from './tipos';

/** Deja letras, números y «?». Ignora espacios, guiones y puntos. */
export const limpiarEtiqueta = (texto: string): string => texto.toUpperCase().replace(/[^A-Z0-9?]/g, '');

export interface Coincidencia { ecu: Ecu; numero: string; como: 'completo' | 'empieza' | 'contiene' }

const patron = (t: string) => t.replace(/\?/g, '.');

/**
 * «?» vale por cualquier carácter. Muestra todas las que coinciden, nunca elige una:
 * dos computadoras con números casi iguales pueden no ser intercambiables.
 */
export function buscarEtiqueta(texto: string, ecus: Ecu[]): Coincidencia[] {
  const t = limpiarEtiqueta(texto);
  if (t.replace(/\?/g, '').length < 2) return [];
  const completo = new RegExp(`^${patron(t)}$`), empieza = new RegExp(`^${patron(t)}`), contiene = new RegExp(patron(t));
  const orden = { completo: 0, empieza: 1, contiene: 2 };
  return ecus.flatMap((ecu) => ecu.numeros.flatMap((numero): Coincidencia[] => {
    const n = limpiarEtiqueta(numero);
    const como = completo.test(n) ? 'completo' : empieza.test(n) ? 'empieza' : contiene.test(n) ? 'contiene' : null;
    return como ? [{ ecu, numero, como }] : [];
  })).sort((a, b) => orden[a.como] - orden[b.como] || a.numero.localeCompare(b.numero));
}

// Lo que un lector de texto suele confundir en una etiqueta gastada.
const PARECIDOS: Record<string, string> = { O: '0', Q: '0', D: '0', I: '1', L: '1', Z: '2', S: '5', G: '6', B: '8' };
const igualar = (t: string) => [...t].map((c) => PARECIDOS[c] ?? c).join('');

/**
 * Para una lectura con la cámara: qué renglones de la foto se parecen a un número de computadora conocido,
 * del más parecido al menos. Solo propone; elige la persona.
 */
export function proponerDesdeFoto(renglones: string[], ecus: Ecu[]): { renglon: string; numero: string; ecu: Ecu; distintos: number }[] {
  const salida: { renglon: string; numero: string; ecu: Ecu; distintos: number }[] = [];
  for (const renglon of renglones) {
    const r = igualar(limpiarEtiqueta(renglon));
    if (r.length < 5) continue;
    for (const ecu of ecus) for (const numero of ecu.numeros) {
      const n = igualar(limpiarEtiqueta(numero));
      const d = distancia(r, n);
      if (d <= Math.max(1, Math.floor(n.length / 4))) salida.push({ renglon, numero, ecu, distintos: d });
    }
  }
  const mejor = new Map<string, (typeof salida)[number]>();
  for (const s of salida) if (!mejor.has(s.numero) || mejor.get(s.numero)!.distintos > s.distintos) mejor.set(s.numero, s);
  return [...mejor.values()].sort((a, b) => a.distintos - b.distintos);
}

/** Renglones que tienen pinta de número de pieza de VW (dos bloques de tres cifras) o de Bosch (0 261 …). */
export function parecenNumeros(renglones: string[]): string[] {
  const vistos = new Set<string>();
  return renglones.map((r) => r.trim()).filter((r) => {
    const t = limpiarEtiqueta(r);
    const ok = t.length >= 6 && t.length <= 20 && (t.match(/\d/g)?.length ?? 0) >= 5 && !vistos.has(t);
    if (ok) vistos.add(t);
    return ok;
  });
}

/** Cuántas letras hay que cambiar, agregar o sacar para ir de una palabra a la otra. */
export function distancia(a: string, b: string): number {
  let fila = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const nueva = [i];
    for (let j = 1; j <= b.length; j++) nueva[j] = Math.min(fila[j]! + 1, nueva[j - 1]! + 1, fila[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    fila = nueva;
  }
  return fila[b.length]!;
}

/** «000906000XX» → «000 906 000 XX», como sale impreso en las piezas de Volkswagen. */
export const verNumero = (n: string): string => n.replace(/^(\w{3})(\w{3})(\w{3})(\w*)$/, '$1 $2 $3 $4').trim();
