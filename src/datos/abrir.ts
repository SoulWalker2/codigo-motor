// Revisa lo que llega antes de guardar nada. Las reglas son las mismas de datos/validar.mjs.
import * as validadores from 'virtual:esquemas';
import colores from '../../datos/colores.json';
import { crearReglas } from '../../datos/reglas.mjs';
import type { Conteo } from '../dominio/falta';
import type { Contenido, Evento } from '../dominio/tipos';
import { ErrorArchivo, abrirZip, tipoDe } from './zip';

const reglas = crearReglas({ validadores: { ...validadores }, colores: colores.colores });
export const FORMATO = 1;

export interface PaqueteAbierto { clase: 'paquete'; contenido: Contenido; conteo: Conteo; imagenes: Map<string, Blob>; tamano: number }
export interface NotasAbiertas { clase: 'notas'; eventos: Evento[]; fotos: Map<string, Blob> }
export type Abierto = PaqueteAbierto | NotasAbiertas;

const texto = (d: Uint8Array) => new TextDecoder('utf-8').decode(d).replace(/^\uFEFF/, '');
const blob = (ruta: string, d: Uint8Array) => new Blob([d as Uint8Array<ArrayBuffer>], { type: tipoDe(ruta)! });

/** No mira el nombre del archivo, porque WhatsApp a veces lo cambia: mira qué trae adentro. */
export function abrirArchivo(datos: Uint8Array): Abierto {
  const archivos = abrirZip(datos);
  if (archivos.has('manifest.json')) return abrirPaquete(archivos, datos.length);
  if (archivos.has('eventos.jsonl')) return abrirNotas(archivos);
  throw new ErrorArchivo('Este archivo no es un paquete ni unas notas del taller.', [`Trae: ${[...archivos.keys()].slice(0, 5).join(', ') || 'nada'}`]);
}

function abrirPaquete(archivos: Map<string, Uint8Array>, tamano: number): PaqueteAbierto {
  const leer = (ruta: string) => JSON.parse(texto(archivos.get(ruta)!)) as unknown;
  try {
    const { formato } = leer('manifest.json') as { formato?: unknown };
    if (typeof formato === 'number' && formato > FORMATO) throw new ErrorArchivo('Este paquete es para una versión más nueva de la app. Actualiza la app y ábrelo otra vez.', [`formato ${formato}`]);
  } catch (e) { if (e instanceof ErrorArchivo) throw e; }

  const r = reglas.revisarPaquete({
    existe: (ruta) => archivos.has(ruta),
    leer,
    listar: (carpeta) => [...archivos.keys()].filter((f) => f.startsWith(`${carpeta}/`) && !f.slice(carpeta.length + 1).includes('/')).map((f) => f.slice(carpeta.length + 1)),
  });
  if (r.errores.length || !r.contenido) {
    throw new ErrorArchivo(`Este paquete tiene ${r.errores.length === 1 ? 'un error' : `${r.errores.length} errores`} y no lo guardé. Lo que ya tenías quedó igual. Manda esta lista a quien lo armó.`, r.errores);
  }
  const imagenes = new Map([...archivos].filter(([ruta]) => tipoDe(ruta)).map(([ruta, d]) => [ruta, blob(ruta, d)]));
  return { clase: 'paquete', contenido: r.contenido, conteo: r.conteo, imagenes, tamano };
}

function abrirNotas(archivos: Map<string, Uint8Array>): NotasAbiertas {
  const r = reglas.revisarNotas(texto(archivos.get('eventos.jsonl')!));
  if (r.errores.length) throw new ErrorArchivo('Este archivo de notas está mal armado y no lo guardé. Tus notas quedaron igual.', r.errores);
  const fotos = new Map([...archivos].filter(([ruta]) => ruta.startsWith('fotos/') && tipoDe(ruta)).map(([ruta, d]) => [ruta, blob(ruta, d)]));
  return { clase: 'notas', eventos: r.eventos, fotos };
}

/** Para revisar una nota antes de guardarla: lo que se anota siempre se tiene que poder exportar. */
export function erroresDeNota(e: Evento): string[] {
  return validadores.evento(e) ? [] : (validadores.evento.errors ?? []).filter((x) => x.keyword !== 'if').map((x) => `${x.instancePath} ${x.message}`);
}
