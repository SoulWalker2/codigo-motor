import type { Contenido, Evento } from '../src/dominio/tipos.ts';

export interface Lector { existe(ruta: string): boolean; leer(ruta: string): unknown; listar(carpeta: string): string[] }
export type Conteo = Record<'medido' | 'con_fuente' | 'sin_verificar' | 'contradictorio' | 'no_encontrado', number>;

export interface RevisionPaquete { errores: string[]; conteo: Conteo; resumen: string; titulo?: string; falta?: { que: string }[]; contenido?: Contenido }
export interface RevisionNotas { errores: string[]; eventos: Evento[]; resumen: string }

export function crearReglas(partes: { validadores: Record<string, ((datos: unknown) => boolean) & { errors?: unknown }>; colores: unknown[] }): {
  revisarPaquete(lector: Lector): RevisionPaquete;
  revisarNotas(texto: string): RevisionNotas;
};
