// Comparar con el diagrama: qué cables siguen en duda y qué dijo él de cada uno.
import { colorDe } from './colores';
import type { Cable, EstadoDato, Evento } from './tipos';

const confirmado = (d: { estado: EstadoDato }): boolean => d.estado === 'medido' || d.estado === 'con_fuente';

/** Un cable está en duda mientras nadie haya confirmado por dónde va y de qué color es. */
export const enDuda = (c: Cable, ensamblado: string | null): boolean => !confirmado(c.conexion) || !confirmado(colorDe(c, ensamblado));

/** Los cables que ya miró y qué dijo. Vale para esa versión del paquete: en la siguiente se vuelve a mirar. */
export function revisados(notas: Evento[], paquete: { id: string; version: string }): Map<string, 'bien' | 'mal'> {
  const m = new Map<string, 'bien' | 'mal'>();
  for (const e of notas) {
    if (!e.sobre?.cable || e.paquete?.id !== paquete.id || e.paquete.version !== paquete.version) continue;
    if (e.tipo === 'confirmacion') m.set(e.sobre.cable, 'bien');
    if (e.tipo === 'correccion') m.set(e.sobre.cable, 'mal');
  }
  return m;
}
