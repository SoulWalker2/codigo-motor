// Las operaciones del taller sobre lo guardado: importar, anotar, exportar.
import LEEME_IA from '../../datos/ejemplos/notas-exportadas/LEEME-IA.md?raw';
import { porFecha, resumen, unir, vigentes } from '../dominio/registro';
import { fechaLocal } from '../dominio/textos';
import type { Contenido, Evento, Sobre } from '../dominio/tipos';
import { erroresDeNota, type NotasAbiertas, type PaqueteAbierto } from './abrir';
import type { Base, FilaPaquete } from './base';
import { armarZip } from './zip';

export const claveDe = (id: string, version: string): string => `${id}@${version}`;

/** «1.4.2» contra «1.10.0», número por número. */
export function compararVersion(a: string, b: string): number {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
  return 0;
}

// ---------------------------------------------------------------- Paquetes

/** Los ids que existen en un paquete, para saber qué notas quedaron sin su pieza. */
function idsDe(d: Contenido): Record<'componente' | 'cable' | 'prueba' | 'lamina' | 'pieza_placa', Set<string>> {
  const placa = d.ecus.flatMap((e) => e.placa ?? []).flatMap((l) => l.piezas);
  return {
    componente: new Set(d.componentes.map((c) => c.id)),
    cable: new Set(d.circuitos.flatMap((c) => c.cables).map((c) => c.id)),
    prueba: new Set([...d.componentes, ...placa].flatMap((c) => c.pruebas ?? []).map((p) => p.id)),
    lamina: new Set(d.laminas.map((l) => l.id)),
    pieza_placa: new Set(placa.map((p) => p.id)),
  };
}

/** Notas de este auto que apuntan a algo que el paquete ya no trae. No se borran: se muestran aparte. */
export function notasSinPieza(eventos: Evento[], d: Contenido): Evento[] {
  const ids = idsDe(d);
  return vigentes(eventos).filter((e) => e.sobre?.auto === d.auto.id
    && (Object.keys(ids) as (keyof typeof ids)[]).some((k) => { const v = e.sobre![k as keyof Sobre]; return v !== undefined && !ids[k].has(v); }));
}

export interface ResultadoPaquete { fila: FilaPaquete; anterior: string | null; sinPieza: number }

/** Todo o nada: en una sola transacción entra el nuevo y el que estaba queda de respaldo. Las notas no se tocan. */
export async function guardarPaquete(base: Base, p: PaqueteAbierto, ahora = new Date()): Promise<ResultadoPaquete> {
  const { id, version } = p.contenido.manifest, clave = claveDe(id, version);
  const fila: FilaPaquete = { clave, id, version, activo: 1, instalado: fechaLocal(ahora), conteo: p.conteo, tamano: p.tamano, contenido: p.contenido };
  let anterior: string | null = null;
  await base.transaction('rw', base.paquetes, base.imagenes, async () => {
    const previas = await base.paquetes.where('id').equals(id).toArray();
    const activa = previas.find((x) => x.activo && x.clave !== clave);
    anterior = activa?.version ?? null;
    // Se guarda una sola versión anterior: la que estaba a la vista.
    const sobran = previas.filter((x) => x.clave !== activa?.clave).map((x) => x.clave);
    await base.imagenes.where('paquete').anyOf([...sobran, clave]).delete();
    await base.paquetes.bulkDelete(sobran);
    if (activa) await base.paquetes.update(activa.clave, { activo: 0 });
    await base.paquetes.put(fila);
    await base.imagenes.bulkPut([...p.imagenes].map(([ruta, datos]) => ({ clave: `${clave}/${ruta}`, paquete: clave, datos })));
  });
  const eventos = await base.eventos.toArray();
  return { fila, anterior, sinPieza: notasSinPieza(eventos, p.contenido).length };
}

/** Pone a la vista la versión anterior de un auto. La que estaba queda guardada. */
export async function volverAnterior(base: Base, id: string): Promise<FilaPaquete | null> {
  return base.transaction('rw', base.paquetes, async () => {
    const filas = await base.paquetes.where('id').equals(id).toArray();
    const ahora = filas.find((f) => f.activo), otra = filas.find((f) => !f.activo);
    if (!ahora || !otra) return null;
    await base.paquetes.update(ahora.clave, { activo: 0 });
    await base.paquetes.update(otra.clave, { activo: 1 });
    return { ...otra, activo: 1 as const };
  });
}

/** Quita el auto del aparato. Las notas se conservan. */
export async function quitarPaquete(base: Base, id: string): Promise<void> {
  await base.transaction('rw', base.paquetes, base.imagenes, async () => {
    const claves = (await base.paquetes.where('id').equals(id).toArray()).map((f) => f.clave);
    await base.imagenes.where('paquete').anyOf(claves).delete();
    await base.paquetes.bulkDelete(claves);
  });
}

// ---------------------------------------------------------------- Notas

export type NotaNueva = Omit<Evento, 'id' | 'fecha' | 'equipo' | 'app'>;

const sinVacios = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '')) as T;

/** Arma la nota completa y comprueba que cumple el formato, para que lo guardado siempre se pueda exportar. */
export function crearNota(parte: NotaNueva, quien: { equipo: string; app: string }, ahora = new Date()): Evento {
  const e = sinVacios({ id: crypto.randomUUID(), fecha: fechaLocal(ahora), equipo: quien.equipo, app: quien.app, ...parte, texto: parte.texto ?? '' }) as Evento;
  e.texto = parte.texto ?? '';
  for (const k of ['sobre', 'carro'] as const) if (e[k]) { e[k] = sinVacios(e[k]!); if (!Object.keys(e[k]!).length) delete e[k]; }
  const errores = erroresDeNota(e);
  if (errores.length) throw new Error(`Nota mal armada: ${errores.join('; ')}`);
  return e;
}

export async function guardarNota(base: Base, e: Evento, fotos: Map<string, Blob> = new Map()): Promise<void> {
  await base.transaction('rw', base.eventos, base.fotos, async () => {
    await base.fotos.bulkPut([...fotos].map(([ruta, datos]) => ({ ruta, datos })));
    await base.eventos.add(e);
  });
}

export async function importarNotas(base: Base, n: NotasAbiertas): Promise<{ nuevas: number; repetidas: number }> {
  return base.transaction('rw', base.eventos, base.fotos, async () => {
    const { nuevos, repetidos } = unir(await base.eventos.toArray(), n.eventos);
    await base.eventos.bulkAdd(nuevos);
    const ya = new Set(await base.fotos.toCollection().primaryKeys());
    await base.fotos.bulkPut([...n.fotos].filter(([ruta]) => !ya.has(ruta)).map(([ruta, datos]) => ({ ruta, datos })));
    return { nuevas: nuevos.length, repetidas: repetidos };
  });
}

/** El archivo .vwnotas: el registro completo, un resumen para leer, las instrucciones para la IA y las fotos. */
export async function exportarNotas(base: Base, ahora = new Date()): Promise<{ datos: Uint8Array; cantidad: number }> {
  const eventos = porFecha(await base.eventos.toArray());
  const paquetes = new Map((await base.paquetes.toArray()).filter((p) => p.activo).map((p) => [p.id, p.contenido]));
  const partes = new Map<string, Uint8Array | string>([
    ['eventos.jsonl', eventos.map((e) => JSON.stringify(e)).join('\n') + (eventos.length ? '\n' : '')],
    ['resumen.md', resumen(eventos, (id) => paquetes.get(id), fechaLocal(ahora))],
    ['LEEME-IA.md', LEEME_IA],
  ]);
  const usadas = new Set(eventos.flatMap((e) => e.fotos ?? []));
  for (const f of await base.fotos.toArray()) if (usadas.has(f.ruta)) partes.set(f.ruta, new Uint8Array(await f.datos.arrayBuffer()));
  return { datos: armarZip(partes), cantidad: eventos.length };
}

export const nombreExportado = (ahora = new Date()): string => `notas-taller-${fechaLocal(ahora).slice(0, 16).replace('T', '-').replace(':', '')}.vwnotas`;
export const NOMBRE_RESPALDO = 'respaldo-taller.vwnotas';
