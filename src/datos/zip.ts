// Abrir y armar los archivos que van y vienen por WhatsApp.
// Son zips que hizo otra persona, así que se tratan con desconfianza.
import { unzipSync, zipSync, type Zippable } from 'fflate';

export const LIMITES = { archivo: 200 * 1024 * 1024, abierto: 400 * 1024 * 1024, cantidad: 4000, texto: 25 * 1024 * 1024 };

/** Un archivo que no se puede abrir. `message` es para el mecánico; `detalle`, para mandárselo a quien lo armó. */
export class ErrorArchivo extends Error {
  readonly detalle: string[];
  constructor(mensaje: string, detalle: string[] = []) { super(mensaje); this.name = 'ErrorArchivo'; this.detalle = detalle; }
}

const NO_ES = 'Este archivo no es un paquete del taller. Pide que te lo manden de nuevo como documento, no como foto.';
const BASURA = /(^|\/)(__MACOSX|\.DS_Store|Thumbs\.db|desktop\.ini)(\/|$)/i;

const rutaPeligrosa = (r: string): boolean => r.startsWith('/') || /^[a-z]:/i.test(r) || r.includes('\0') || r.split('/').some((p) => p === '..');

export function abrirZip(datos: Uint8Array): Map<string, Uint8Array> {
  if (datos.length > LIMITES.archivo) throw new ErrorArchivo('El archivo es demasiado grande para abrirlo aquí.', [`${datos.length} bytes`]);
  if (datos[0] !== 0x50 || datos[1] !== 0x4b) throw new ErrorArchivo(NO_ES, ['No empieza como un zip.']);
  let total = 0, cantidad = 0;
  let abiertos: Record<string, Uint8Array>;
  try {
    abiertos = unzipSync(datos, {
      filter: (f) => {
        const ruta = f.name.replaceAll('\\', '/');
        if (rutaPeligrosa(ruta)) throw new ErrorArchivo('El archivo trae rutas que no corresponden y no lo abrí.', [ruta]);
        if (ruta.endsWith('/') || BASURA.test(ruta)) return false;
        total += f.originalSize; cantidad++;
        if (total > LIMITES.abierto || cantidad > LIMITES.cantidad) throw new ErrorArchivo('El archivo trae más cosas de las que debería y no lo abrí.', [`${cantidad} archivos, ${total} bytes`]);
        if (/\.(jsonl?|md)$/i.test(ruta) && f.originalSize > LIMITES.texto) throw new ErrorArchivo('Uno de los archivos de adentro es demasiado grande.', [ruta]);
        return true;
      },
    });
  } catch (e) {
    if (e instanceof ErrorArchivo) throw e;
    throw new ErrorArchivo('El archivo llegó cortado o roto. Pide que te lo manden de nuevo.', [String((e as Error)?.message ?? e)]);
  }
  const salida = new Map(Object.entries(abiertos).map(([r, d]) => [r.replaceAll('\\', '/').replace(/^\.\//, ''), d]));
  return sinCarpetaDeAfuera(salida);
}

/** Al comprimir a mano suele quedar todo adentro de una carpeta: se quita. */
function sinCarpetaDeAfuera(archivos: Map<string, Uint8Array>): Map<string, Uint8Array> {
  if (archivos.has('manifest.json') || archivos.has('eventos.jsonl')) return archivos;
  const raices = new Set([...archivos.keys()].map((r) => r.split('/')[0]));
  const [raiz] = raices;
  if (raices.size !== 1 || !raiz || archivos.has(raiz)) return archivos;
  return new Map([...archivos].map(([r, d]) => [r.slice(raiz.length + 1), d]));
}

const YA_COMPRIMIDO = /\.(webp|jpe?g|png|avif)$/i;

export function armarZip(partes: Map<string, Uint8Array | string>): Uint8Array {
  const z: Zippable = {};
  for (const [ruta, d] of partes) z[ruta] = [typeof d === 'string' ? new TextEncoder().encode(d) : d, { level: YA_COMPRIMIDO.test(ruta) ? 0 : 6 }];
  return zipSync(z);
}

const TIPOS: Record<string, string> = { svg: 'image/svg+xml', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', avif: 'image/avif' };
export const tipoDe = (ruta: string): string | null => TIPOS[ruta.split('.').pop()!.toLowerCase()] ?? null;
