// Lo que se calcula a partir de lo guardado y lo elegido.
import { useMemo } from 'react';
import { haciaDonde, recorrido, type Recorrido, type Red } from '../dominio/recorrido';
import { hablaDe, vigentes } from '../dominio/registro';
import type { Circuito, Evento, Sobre, Zona } from '../dominio/tipos';
import type { AutoAbierto, Elegido } from './tipos';
import { useTienda } from './tienda';

export const useAuto = (): AutoAbierto | null => useTienda((s) => s.auto);

export function useVigentes(): Evento[] {
  const eventos = useTienda((s) => s.eventos);
  return useMemo(() => vigentes(eventos), [eventos]);
}

/** Las notas de una pieza, un cable, una lámina… de este auto. De la más nueva a la más vieja. */
export function useNotasDe(sobre: Sobre): Evento[] {
  const todas = useVigentes(), clave = JSON.stringify(sobre);
  return useMemo(() => todas.filter((e) => hablaDe(e, JSON.parse(clave) as Sobre)).reverse(), [todas, clave]);
}

export const redDe = (auto: AutoAbierto, circuito: Circuito): Red => ({ piezas: auto.piezas, cables: circuito.cables });

/** Todos los cables del auto juntos: un camino puede empezar en un circuito y terminar en otro. */
export const redEntera = (auto: AutoAbierto): Red => ({ piezas: auto.piezas, cables: auto.datos.circuitos.flatMap((c) => c.cables) });

export interface Seguido extends Recorrido { sentido: Map<string, 1 | -1> }
export function seguir(auto: AutoAbierto, circuito: Circuito, cable: string): Seguido | null {
  const r = recorrido(redDe(auto, circuito), cable);
  return r && { ...r, sentido: haciaDonde(r) };
}

/** Qué se enciende en el dibujo según lo elegido. */
export function encender(auto: AutoAbierto, circuito: Circuito, elegido: Elegido | null) {
  if (elegido?.tipo === 'cable') {
    const r = seguir(auto, circuito, elegido.id);
    return r && { cables: r.cables, piezas: r.piezas, sentido: r.sentido };
  }
  if (elegido?.tipo === 'pieza' && circuito.dibujo.piezas.some((p) => p.componente === elegido.id)) {
    const tocan = circuito.cables.filter((k) => k.de.componente === elegido.id || k.a.componente === elegido.id);
    return { cables: new Set(tocan.map((k) => k.id)), piezas: new Set([elegido.id, ...tocan.flatMap((k) => [k.de.componente, k.a.componente])]), elegida: elegido.id };
  }
  return null;
}

/** Las zonas que marcó él desde la app y que todavía no volvieron en un paquete. */
export function zonasPropias(notas: Evento[], lamina: string): (Zona & { propia: true })[] {
  return notas.flatMap((e) => {
    const p = e.propuesta as { campo?: string; valor?: Partial<Zona> } | null | undefined, v = p?.valor;
    if (e.sobre?.lamina !== lamina || p?.campo !== 'zona' || !v?.componente || [v.x, v.y, v.w, v.h].some((n) => typeof n !== 'number')) return [];
    return [{ id: `mia-${e.id}`, x: v.x!, y: v.y!, w: v.w!, h: v.h!, componente: v.componente, propia: true as const }];
  });
}
