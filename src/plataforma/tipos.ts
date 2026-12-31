// Lo único que cambia entre el teléfono, la PC y la web. Ninguna pantalla pregunta en qué sistema está:
// usa esto, y lo que aquí es null no se puede hacer en este aparato.

import type { TextoSuelto } from '../dominio/armarTextos';

export interface Archivo { nombre: string; datos: Uint8Array; titulo: string }

export interface Escaneo {
  detener(): Promise<void>;
  linterna(): Promise<void>;
}

export interface Plataforma {
  nombre: 'android' | 'windows' | 'web';
  /** Con este nombre quedan firmadas las notas. */
  equipo: 'telefono' | 'pc';
  /** Lo manda por WhatsApp o lo guarda, según lo que haya. */
  entregar(a: Archivo): Promise<'compartido' | 'guardado' | 'cancelado'>;
  /** Escribe la copia de seguridad en Documentos, sin preguntar nada. Devuelve con qué nombre quedó.
   *  `mia` es la que ya escribió esta instalación, y se reemplaza. Cualquier otra se deja como está y se escribe
   *  una al lado: puede ser lo único que quedó de una instalación anterior. */
  respaldar: null | ((nombre: string, datos: Uint8Array, mia?: string) => Promise<string>);
  /** Cada cuántas notas se escribe esa copia, además de al salir. */
  copiaCada: number;
  abrirEnlace(url: string): Promise<void>;
  mantenerEncendida(si: boolean): Promise<void>;
  /** La app pasa a segundo plano: es la última oportunidad para guardar la copia. */
  alSalir(hacer: () => void): void;
  /** El botón o el gesto de volver del teléfono. `hacer` devuelve false si ya no hay a dónde volver.
   *  Es null donde lo maneja el historial del navegador. */
  alVolver: null | ((hacer: () => boolean) => void);
  /** Un archivo que llega de afuera: «Abrir con» y «Compartir» en el teléfono; arrastrado a la ventana en la PC. */
  alRecibir(hacer: (traer: () => Promise<File>) => void): void;
  /** Los íconos de la barra de arriba del teléfono tienen que verse sobre el fondo de la app. */
  vestirBarras(oscuro: boolean): Promise<void>;
  /** Lee códigos de barras y QR con la cámara, sin internet. */
  escanear: null | ((alLeer: (texto: string) => void, alFallar: (mensaje: string) => void) => Promise<Escaneo>);
  /** Lee el texto y los códigos de una foto de la etiqueta, sin internet. */
  leerEtiqueta: null | ((foto: Blob) => Promise<{ renglones: string[]; codigos: string[] }>);
  /** Lee todo lo que dice una hoja y en qué lugar, en los píxeles de la imagen. */
  leerTextos: null | ((hoja: Blob) => Promise<TextoSuelto[]>);
}
