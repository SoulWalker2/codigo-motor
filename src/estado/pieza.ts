import { cablesDelPin } from '../dominio/recorrido';
import type { Cable } from '../dominio/tipos';
import type { AutoAbierto } from './tipos';

/** Los cables de una pieza (o de un pin), en todos los circuitos del auto. */
export const cablesDeLaPieza = (auto: AutoAbierto, pieza: string, pin?: string): Cable[] =>
  cablesDelPin(auto.datos.circuitos.flatMap((c) => c.cables), pieza, pin);
