// Los pines de la computadora del motor: qué hace uno que se lee en una lámina («A12», «B/47», «T80/B45»), y la lista entera para buscar.
import { dice, maneras } from './enLaminas';
import { sistemaDe } from './laminas';
import { leerManual, lectorDe } from './manual';
import { estaEnTabla } from './tablas';
import { sinAcentos } from './textos';
import { textosDe } from './textosLamina';
import type { Cita, FuncionPin, Lamina, Pieza, Pin } from './tipos';

const sinCeros = (n: string): string => n.replace(/^([A-Z]*)0+(?=\d)/, '$1');

/** El pin de la computadora cargada que se llama así. No dice que ese recuadro sea la computadora: eso lo mira quien pregunta. */
export function pinDeComputadora(texto: string, piezas: Pieza[]): { pieza: Pieza; pin: Pin } | null {
  const m = /^(?:T\d{2,3}[a-z]?\s?\/\s?)?([A-D])\s?[-/]?\s?(\d{1,3})$/.exec(texto.trim());
  if (!m) return null;
  const n = sinCeros(m[1]! + m[2]!);
  for (const pieza of piezas) if (pieza.tipo === 'computadora') { const pin = pieza.pines.find((p) => sinCeros(p.n) === n); if (pin?.nombre) return { pieza, pin }; }
  return null;
}

/** Si el nombre que la hoja le pone a un recuadro puede ser el de la computadora del motor. Sin nombre, también puede ser. */
export const puedeSerLaComputadora = (nombre: string | undefined): boolean => !nombre || (/comput|^u\.?c\b|uce\b|\becu\b|centralina|(unidade|central|m[oó]dulo).*(motor|inje)/i.test(nombre) && !/abs|airbag|conforto|imobil|porta|ventil|c[aâ]mbio|dire[cç]/i.test(nombre));

// ---------------------------------------------------------------- La lista entera

/** Qué hace un pin, en pocas palabras. Del que no se sabe, queda su nombre. */
export const FUNCION: Record<FuncionPin, string> = {
  bateria: '12 V de la batería', contacto: '12 V con el contacto puesto', referencia_5v: 'Referencia de 5 V', masa: 'Masa', senal: 'Señal', control: 'Salida de la computadora',
  bobina: 'Bobina', contacto_rele: 'Contacto del relé', comunicacion: 'Comunicación', blindaje: 'Blindaje', paso: 'De paso', desconocida: '',
};

/** La computadora de un carro que trae sus pines en una lista, sin sus fotos ni la forma del conector. Con tres o cuatro pines es la de un circuito. */
export const computadoraConPines = (piezas: Pieza[]): Pieza | undefined => piezas.find((p) => p.tipo === 'computadora' && p.pines.length > 8);

const conectorDe = (n: string): string => /^[A-Z]+/.exec(n)?.[0] ?? '';
/** Los pines juntos por conector, que es la letra con la que empiezan. */
export function porConector(pines: Pin[]): { conector: string; pines: Pin[] }[] {
  const grupos = new Map<string, Pin[]>();
  for (const p of pines) grupos.set(conectorDe(p.n), [...(grupos.get(conectorDe(p.n)) ?? []), p]);
  return [...grupos].sort(([a], [b]) => a.localeCompare(b)).map(([conector, suyos]) => ({ conector, pines: suyos.sort((a, b) => a.n.localeCompare(b.n, 'es', { numeric: true })) }));
}

/** Los que se llaman así, o lo dicen en su nombre o en lo que hacen. «a5» es el A05, y «5» el 5 de cada conector. */
export function filtrarPines(pines: Pin[], texto: string): Pin[] {
  const q = texto.trim().replace(/^pin\s+/i, ''), m = /^(?:t\d{2,3}\s?\/\s?)?([a-z]?)\s?[-/]?\s?0*(\d{1,3})$/i.exec(q), partes = maneras(q);
  if (m) return pines.filter((p) => { const k = /^([A-Z]*)0*(\d+)$/.exec(p.n); return k && (!m[1] || k[1] === m[1].toUpperCase()) && k[2] === m[2]; });
  return partes.length ? pines.filter((p) => dice(`${p.nombre ?? ''} ${FUNCION[p.funcion]}`, partes)) : pines;
}

const EN_DUDA = /\s*\(en duda[^)]*\)/i;
/** Un pin que no coincide entre las fuentes lleva «(en duda…)» en el nombre: se muestra aparte, con su aviso. */
export const enDuda = (p: Pin): boolean => EN_DUDA.test(p.nombre ?? '');
export const nombreDelPin = (p: Pin): string => p.nombre?.replace(EN_DUDA, '') ?? 'Sin nombre';

/**
 * De qué habla un aviso: lo que dice antes de los dos puntos. «Inyectores y arranque en frío:» es «inyector» y «arranque». Uno que
 * explica qué quiere decir «en duda» habla de toda la lista, no de un pin.
 */
const temaDe = (texto: string): string[] => (/«en duda»/i.test(texto) ? [] : sinAcentos(texto.split(':')[0]!).match(/[a-z]{5,}/g)?.map((p) => p.replace(/e?s$/, '')).filter((p) => p.length > 4) ?? []);
/** Los avisos de la computadora que hablan de ese pin: por su número, porque citan una palabra de su nombre o, si está en duda, por su tema. */
export function avisosDelPin(pieza: Pieza, n: string): NonNullable<Pieza['advertencias']> {
  const m = /^([A-Z]*)0*(\d+)$/.exec(n), pin = pieza.pines.find((p) => p.n === n), avisos = pieza.advertencias ?? [];
  if (!m || !pin) return [];
  const numero = new RegExp(`(?<![A-Za-z0-9])${m[1]}[-/]?0*${m[2]}(?![0-9])`), nombre = sinAcentos(nombreDelPin(pin)), cita = (t: string) => [...t.matchAll(/«([^»]{4,})»/g)].some((c) => nombre.includes(sinAcentos(c[1]!)));
  const suyos = avisos.filter((a) => numero.test(a.texto)), tema = suyos.length || !enDuda(pin) ? [] : avisos.filter((a) => a.texto.includes(':') && temaDe(a.texto).some((p) => nombre.includes(p)));
  return avisos.filter((a) => suyos.includes(a) || tema.includes(a) || cita(a.texto));
}

/** De dónde salió la lista: lo que más citan sus avisos. */
export function fuenteDeLosPines(pieza: Pieza): Cita | null {
  const veces = new Map<string, { cita: Cita; n: number }>();
  for (const c of (pieza.advertencias ?? []).flatMap((a) => a.fuentes ?? [])) { const k = `${c.fuente} ${c.pagina ?? ''}`, v = veces.get(k); if (v) v.n++; else veces.set(k, { cita: { fuente: c.fuente, ...(c.pagina ? { pagina: c.pagina } : {}) }, n: 1 }); }
  return [...veces.values()].sort((a, b) => b.n - a.n)[0]?.cita ?? null;
}

/**
 * En qué dibujos está. El mismo «A12» puede ser de la radio o de otra computadora: la que nombra más pines de esta es la suya, y
 * cuentan solo ella y las del mismo sistema.
 */
export function enQueLaminas(n: string, pieza: Pieza, laminas: Lamina[]): { lamina: Lamina; hay: number[] }[] {
  const todas = laminas.flatMap((lamina) => {
    if (lectorDe(lamina, laminas) !== leerManual) return [];
    // En una tabla de pines no hay ningún cable que mostrar: esa va aparte.
    const leidos = textosDe(lamina).flatMap((t) => { const p = pinDeComputadora(t.t, [pieza]); return p && !estaEnTabla(lamina, t) ? [{ pin: p.pin.n, en: t.n }] : []; });
    return [{ lamina, hay: leidos.filter((l) => l.pin === n).map((l) => l.en), suyos: new Set(leidos.map((l) => l.pin)).size }];
  }).sort((a, b) => b.suyos - a.suyos), mejor = todas[0], sistema = mejor && sistemaDe(mejor.lamina);
  return todas.filter((t) => t.hay.length && (sistema ? sistemaDe(t.lamina) === sistema : t.suyos * 2 >= mejor!.suyos)).map(({ lamina, hay }) => ({ lamina, hay }));
}
