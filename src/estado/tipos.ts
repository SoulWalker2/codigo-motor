import type { FilaPaquete } from '../datos/base';
import type { Conteo } from '../dominio/falta';
import type { Caja } from '../dominio/geometria';
import type { Cable, Circuito, Contenido, Pieza, PuntoPin, Sobre, TipoEvento } from '../dominio/tipos';

export type Pestana = 'carros' | 'circuito' | 'computadora' | 'notas';

export type ElegidoEnLamina =
  /** Una línea de la lámina, por el lugar donde se tocó. */
  | { tipo: 'linea'; lamina: string; x: number; y: number }
  /** Algo escrito en la lámina: su lugar en la lista de textos. */
  | { tipo: 'texto'; lamina: string; n: number };

/** Lo que está abierto en la ficha. */
export type Elegido =
  | { tipo: 'pieza'; id: string }
  | { tipo: 'cable'; id: string }
  /** `desde`: lo que se estaba mirando en la lámina cuando se abrió. Sigue encendido. */
  | { tipo: 'pin'; ecu: string; conector: string; n: string; desde?: ElegidoEnLamina }
  | { tipo: 'placa'; ecu: string; lado: number; id: string }
  | ElegidoEnLamina;

export type ClaseNota = Exclude<TipoEvento, 'medicion' | 'anulacion' | 'pedido_auto'>;

/** Una pantalla completa por encima de las cuatro principales. */
export type Capa =
  | { tipo: 'buscador'; texto?: string }
  /** La lista para elegir entre muchas láminas. */
  | { tipo: 'laminas' }
  | { tipo: 'ayuda'; tema: string }
  | { tipo: 'ajustes' }
  | { tipo: 'exportar' }
  | { tipo: 'pedido' }
  | { tipo: 'carro' }
  | { tipo: 'nota'; clase: ClaseNota; sobre?: Sobre; causa?: string }
  | { tipo: 'corte'; objetivo?: PuntoPin }
  | { tipo: 'revision'; cable?: string | undefined; saltados?: string[] }
  | { tipo: 'zona'; lamina: string; caja?: Caja }
  | { tipo: 'nueva-ecu'; evento?: string }
  /** Agregar un diagrama: el archivo, si ya lo eligió, espera en `diagrama`. */
  | { tipo: 'lamina-nueva'; carro?: string };

export interface Vista {
  pestana: Pestana;
  circuito: string | null;
  lamina: string | null;
  modo: 'circuito' | 'lamina';
  ecu: string | null;
  ecuModo: 'pines' | 'placa' | 'girar';
  elegido: Elegido | null;
  capa: Capa | null;
}

/** El carro de verdad que está ahora en el taller, para este modelo. */
export interface CarroTaller { descripcion: string; vin: string; sano: boolean | null }

/** Un auto abierto, con los índices que usan todas las pantallas. */
export interface AutoAbierto {
  fila: FilaPaquete;
  datos: Contenido;
  conteo: Conteo;
  piezas: Map<string, Pieza>;
  cables: Map<string, { cable: Cable; circuito: Circuito }>;
  /** El aviso fijo de arriba, o null si ya hay algo confirmado. */
  aviso: string | null;
}

export interface Pregunta { titulo: string; texto?: string; detalle?: string[]; si: string; no?: string; peligro?: boolean }
