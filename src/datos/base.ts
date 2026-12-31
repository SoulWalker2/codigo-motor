// Lo que queda guardado en el aparato. IndexedDB con Dexie: el mismo código en Android, Windows y la web.
import Dexie, { type Table } from 'dexie';
import type { Conteo } from '../dominio/falta';
import type { Contenido, Evento } from '../dominio/tipos';

export interface FilaPaquete {
  /** «id@versión» */
  clave: string;
  id: string;
  version: string;
  /** Solo una versión de cada auto está a la vista. La anterior queda guardada por si hay que volver. */
  activo: 0 | 1;
  instalado: string;
  conteo: Conteo;
  tamano: number;
  contenido: Contenido;
}
export interface FilaImagen { clave: string; paquete: string; datos: Blob }
export interface FilaFoto { ruta: string; datos: Blob }

export class Base extends Dexie {
  paquetes!: Table<FilaPaquete, string>;
  imagenes!: Table<FilaImagen, string>;
  eventos!: Table<Evento, string>;
  fotos!: Table<FilaFoto, string>;
  ajustes!: Table<{ clave: string; valor: unknown }, string>;

  constructor(nombre = 'taller', opciones?: ConstructorParameters<typeof Dexie>[1]) {
    super(nombre, opciones);
    // Nunca se cambia una versión ya publicada: se agrega otra debajo. Si no, se pierden las notas.
    this.version(1).stores({ paquetes: 'clave, id', imagenes: 'clave, paquete', eventos: 'id', fotos: 'ruta', ajustes: 'clave' });
  }
}

/**
 * Si el navegador no deja guardar (una vista previa, una ventana privada), la app funciona igual pero en memoria.
 * `queda` dice si lo que se anote va a seguir ahí mañana: la app lo tiene que avisar.
 */
export async function abrirBase(): Promise<{ base: Base; queda: boolean }> {
  try {
    if (typeof indexedDB === 'undefined') throw new Error('sin IndexedDB');
    const base = new Base();
    await base.open();
    await base.ajustes.put({ clave: 'prueba-de-guardado', valor: Date.now() });
    return { base, queda: true };
  } catch (e) {
    console.warn('No se puede guardar en este navegador:', e);
    const { IDBFactory, IDBKeyRange } = await import('fake-indexeddb');
    const base = new Base('taller-en-memoria', { indexedDB: new IDBFactory() as never, IDBKeyRange: IDBKeyRange as never });
    await base.open();
    return { base, queda: false };
  }
}
