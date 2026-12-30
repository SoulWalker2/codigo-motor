// La forma de los datos. Sigue datos/esquema/paquete-1.schema.json y notas-1.schema.json:
// si cambia el esquema, cambia también aquí.
import type { TextoLamina } from './textosLamina';

export type EstadoDato = 'medido' | 'con_fuente' | 'sin_verificar' | 'contradictorio' | 'no_encontrado';
export type Idioma = 'pt' | 'de' | 'en' | 'es';

export interface Cita { fuente: string; pagina?: string; texto?: string }

export interface Respaldo {
  estado: EstadoDato;
  fuentes?: Cita[];
  confirmado_por?: string;
  confirmado_el?: string;
  nota?: string;
}

export interface Alternativa { valor: number | string; unidad?: string | null; fuentes: Cita[] }

export interface Dato extends Respaldo {
  valor?: number | string | boolean | null;
  unidad?: string | null;
  min?: number | null;
  max?: number | null;
  alternativas?: Alternativa[];
}

export type ColorIec = 'BK' | 'BN' | 'RD' | 'OG' | 'YE' | 'GN' | 'BU' | 'VT' | 'GY' | 'WH' | 'PK' | 'TQ';

export interface Color extends Respaldo {
  base?: ColorIec;
  raya?: ColorIec | null;
  texto_fuente?: string;
  idioma_fuente?: Idioma;
}

export interface PuntoPin { componente: string; pin: string }
export interface PuntoLugar { lugar: 'bateria_positivo' | 'bateria_negativo' | 'masa_chasis' }
export type Punto = PuntoPin | PuntoLugar;

export type Magnitud =
  | 'tension_dc' | 'tension_ac' | 'resistencia' | 'continuidad'
  | 'corriente' | 'frecuencia' | 'forma_de_onda' | 'presion';

export interface Prueba {
  id: string;
  titulo: string;
  condicion: string;
  magnitud: Magnitud;
  roja: Punto;
  negra: Punto;
  esperado: Dato;
  si_no_da?: string;
  riesgo?: string;
}

export type TipoPieza =
  | 'sensor' | 'actuador' | 'computadora' | 'fusible' | 'rele' | 'interruptor' | 'motor' | 'luz'
  | 'conector' | 'empalme' | 'masa' | 'alimentacion' | 'otro';

export type FuncionPin =
  | 'bateria' | 'contacto' | 'referencia_5v' | 'masa' | 'senal' | 'control' | 'bobina'
  | 'contacto_rele' | 'comunicacion' | 'blindaje' | 'paso' | 'desconocida';

export interface Pin { n: string; nombre?: string; funcion: FuncionPin }

export interface Pieza {
  id: string;
  codigo: string;
  nombre: string;
  otros_nombres?: string[];
  tipo: TipoPieza;
  tecnologia?: string;
  que_es?: string;
  como_funciona?: string;
  ubicacion?: { texto: string; imagen?: string };
  pines: Pin[];
  continuidad?: [string, string][];
  conmutada?: { pines: [string, string]; cuando: string }[];
  amperaje?: Dato;
  pruebas?: Prueba[];
  advertencias?: { nivel: 'peligro' | 'cuidado'; texto: string; fuentes?: Cita[] }[];
  fallas?: { sintoma: string; causa?: string; fuentes?: Cita[] }[];
  codigos_falla?: { codigo: string; texto: string; fuentes?: Cita[] }[];
  repuestos?: { numero: string; marca?: string; fuentes?: Cita[] }[];
}

export interface Cable {
  id: string;
  de: PuntoPin;
  a: PuntoPin;
  conexion: Respaldo;
  color: Color;
  seccion_mm2?: Dato;
  variantes?: { ensamblado: string[]; color: Color }[];
}

export type Coord = [number, number];

export interface PiezaDibujada {
  componente: string;
  x: number; y: number; ancho: number; alto: number;
  pines: { n: string; x: number; y: number }[];
}

export interface Dibujo {
  ancho: number;
  alto: number;
  piezas: PiezaDibujada[];
  rutas: { cable: string; puntos: Coord[] }[];
}

export interface Circuito { id: string; titulo: string; resumen?: string; cables: Cable[]; dibujo: Dibujo }

export interface Zona {
  id: string;
  x: number; y: number; w: number; h: number;
  componente?: string;
  circuito?: string;
  sigue_en?: string;
}

export interface Lamina {
  id: string; titulo: string; imagen: string; ancho: number; alto: number; cita: Cita; zonas: Zona[];
  /** Solo en las que agregó él: lo que dice la hoja y en qué lugar, y en qué idioma están los colores. */
  textos?: TextoLamina[];
  idioma?: Idioma;
  propia?: true;
}

export type SentidoPin =
  | 'entrada' | 'salida' | 'alimentacion' | 'masa' | 'referencia_5v' | 'comunicacion' | 'sin_uso' | 'desconocido';

export interface PinEcu {
  n: string; sentido: SentidoPin; senal: string;
  va_a?: { componente: string; pin?: string };
  respaldo?: Respaldo;
}

export type Cara = 'frente' | 'atras' | 'arriba' | 'abajo' | 'izquierda' | 'derecha' | 'etiqueta';

export interface PiezaPlaca {
  id: string;
  x: number; y: number; w: number; h: number;
  marcado?: string;
  que_es: string;
  para_que_sirve?: string;
  pruebas?: Prueba[];
  hay_repuesto?: Dato;
  conviene_cambiarla?: Dato;
  hay_que_reprogramar?: Dato;
}

export interface LadoPlaca { cara: string; imagen: string; piezas: PiezaPlaca[] }

export interface Ecu {
  id: string;
  componente: string;
  marca: string;
  familia: string;
  numeros: string[];
  medidas_mm?: { ancho: number; alto: number; fondo: number };
  fotos?: { cara: Cara; imagen: string }[];
  conectores: { id: string; vias: number; filas: string[][]; pines: PinEcu[] }[];
  placa?: LadoPlaca[];
}

export interface Fuente {
  id: string;
  tipo: 'manual' | 'diagrama' | 'articulo' | 'catalogo' | 'medicion' | 'audio' | 'foro' | 'inventado' | 'otro';
  titulo: string;
  detalle?: string;
  enlace?: string;
  idioma?: Idioma;
  consultado?: string;
}

export interface Ensamblado { id: string; pais: string; vin_prefijos: string[] }

export interface Manifest {
  formato: 1;
  id: string;
  version: string;
  titulo: string;
  creado: string;
  hecho_por: 'ia' | 'persona';
  ficticio: boolean;
  novedades?: string[];
}

export interface Auto {
  id: string;
  marca: string;
  modelo: string;
  generacion?: string;
  anio_desde: number;
  anio_hasta: number;
  motor: { nombre: string; familia?: string; codigos?: string[] };
  ensamblado: Ensamblado[];
  falta: { que: string; como_conseguirlo?: string }[];
}

/** Todo lo que trae un paquete, ya leído y revisado. */
export interface Contenido {
  manifest: Manifest;
  auto: Auto;
  fuentes: Fuente[];
  componentes: Pieza[];
  circuitos: Circuito[];
  laminas: Lamina[];
  ecus: Ecu[];
}

// ---------------------------------------------------------------- Notas

export type TipoEvento =
  | 'nota' | 'medicion' | 'correccion' | 'confirmacion' | 'falla_resuelta'
  | 'pedido_auto' | 'pedido_dato' | 'mejora_app' | 'anulacion';

export type Resultado = 'dentro' | 'fuera' | 'sin_referencia';

export interface Sobre {
  auto?: string; circuito?: string; componente?: string; pin?: string; cable?: string;
  prueba?: string; ecu?: string; pieza_placa?: string; lamina?: string;
}

export interface CarroReal { descripcion?: string; vin?: string; ensamblado?: string; sano?: boolean }

export interface Medicion {
  magnitud: string; valor: number; unidad: string; condicion?: string; resultado?: Resultado;
}

export interface Evento {
  id: string;
  fecha: string;
  equipo: string;
  app: string;
  tipo: TipoEvento;
  reemplaza?: string;
  paquete?: { id: string; version: string };
  sobre?: Sobre;
  carro?: CarroReal;
  medicion?: Medicion;
  propuesta?: Record<string, unknown> | null;
  texto: string;
  fotos?: string[];
}
