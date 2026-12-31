// La memoria del taller: qué dio en los autos que andan bien y qué fallas se repiten.
import { vigentes } from './registro';
import { SI_NO } from './medir';
import { sinAcentos } from './textos';
import type { Evento, Sobre } from './tipos';

/** Con menos autos que estos, todavía no es una referencia. */
export const MINIMO_SANOS = 3;

export interface ReferenciaSana {
  autos: number;
  alcanza: boolean;
  unidad: string;
  min: number;
  max: number;
  /** Solo en pruebas de sí o no: cuántos dieron que sí. */
  si: number;
}

// Dos medidas del mismo carro no son dos carros. Si no se sabe cuál era, cuenta uno por día.
const queCarro = (e: Evento): string =>
  e.carro?.vin ? `v:${e.carro.vin}` : e.carro?.descripcion ? `d:${sinAcentos(e.carro.descripcion).trim()}` : `f:${e.fecha.slice(0, 10)}`;

/** Junta lo que dio la misma prueba en autos sanos del mismo modelo. Los que tienen una falla no entran. */
export function referenciaSana(eventos: Evento[], sobre: Required<Pick<Sobre, 'auto' | 'prueba'>>): ReferenciaSana | null {
  const porCarro = new Map<string, Evento>();
  for (const e of vigentes(eventos)) {
    if (e.tipo !== 'medicion' || !e.medicion || e.carro?.sano !== true) continue;
    if (e.sobre?.auto !== sobre.auto || e.sobre?.prueba !== sobre.prueba) continue;
    porCarro.set(queCarro(e), e); // la última medida de cada carro
  }
  const medidas = [...porCarro.values()].map((e) => e.medicion!);
  if (!medidas.length) return null;
  const valores = medidas.map((m) => m.valor);
  return {
    autos: medidas.length, alcanza: medidas.length >= MINIMO_SANOS, unidad: medidas[0]!.unidad,
    min: Math.min(...valores), max: Math.max(...valores),
    si: medidas[0]!.unidad === SI_NO ? valores.filter(Boolean).length : 0,
  };
}

export interface DatosFalla { sintoma: string; codigo: string; causa: string }
export interface FallaRepetida { causa: string; veces: number; sintomas: string[]; codigos: string[]; ultima: string }

export function datosFalla(e: Evento): DatosFalla | null {
  const p = e.propuesta as { campo?: string; valor?: Partial<DatosFalla> } | null | undefined;
  if (e.tipo !== 'falla_resuelta' || p?.campo !== 'falla' || !p.valor) return null;
  return { sintoma: p.valor.sintoma ?? '', codigo: p.valor.codigo ?? '', causa: p.valor.causa ?? '' };
}

/** Por modelo y pieza: cuántas veces pasó y cuál fue la causa. */
export function fallasRepetidas(eventos: Evento[], sobre: Sobre): FallaRepetida[] {
  const grupos = new Map<string, FallaRepetida>();
  for (const e of vigentes(eventos)) {
    const f = datosFalla(e);
    if (!f || !f.causa.trim()) continue;
    if (sobre.auto && e.sobre?.auto !== sobre.auto) continue;
    if (sobre.componente && e.sobre?.componente !== sobre.componente) continue;
    const clave = sinAcentos(f.causa).replace(/[^a-z0-9]+/g, ' ').trim();
    const g = grupos.get(clave) ?? { causa: f.causa.trim(), veces: 0, sintomas: [], codigos: [], ultima: e.fecha };
    g.veces++; g.ultima = e.fecha;
    if (f.sintoma && !g.sintomas.includes(f.sintoma)) g.sintomas.push(f.sintoma);
    if (f.codigo && !g.codigos.includes(f.codigo)) g.codigos.push(f.codigo);
    grupos.set(clave, g);
  }
  return [...grupos.values()].sort((a, b) => b.veces - a.veces || Date.parse(b.ultima) - Date.parse(a.ultima));
}
