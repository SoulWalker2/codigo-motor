// Aviso de versión nueva. Es la única vez que la app usa internet, y solo lee: no manda nada.
import { compararVersion } from './taller';

export interface VersionNueva { version: string; novedades: string[]; enlace: string; tamano: number | null }

interface Publicada {
  version?: unknown; novedades?: unknown; pagina?: unknown;
  apk?: { url?: unknown; tamano?: unknown }; exe?: { url?: unknown; tamano?: unknown };
}

const enlaceSeguro = (u: unknown): string | null => {
  try { const x = new URL(String(u)); return x.protocol === 'https:' ? x.href : null; } catch { return null; }
};

/** Lo que dice version.json, si es más nuevo que lo instalado y está bien armado. */
export function leerVersion(datos: unknown, actual: string, aparato: 'android' | 'windows'): VersionNueva | null {
  const p = (datos ?? {}) as Publicada;
  if (typeof p.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(p.version) || compararVersion(p.version, actual) <= 0) return null;
  // Si esa versión no trae archivo para este aparato, no hay nada que ofrecer.
  const archivo = aparato === 'android' ? p.apk : p.exe, enlace = enlaceSeguro(archivo?.url);
  if (!enlace) return null;
  return {
    version: p.version, enlace, tamano: typeof archivo!.tamano === 'number' ? archivo!.tamano : null,
    novedades: Array.isArray(p.novedades) ? p.novedades.filter((n): n is string => typeof n === 'string').slice(0, 6) : [],
  };
}

export async function hayVersionNueva(url: string, actual: string, aparato: 'android' | 'windows'): Promise<VersionNueva | null> {
  const r = await fetch(url, { cache: 'no-store', credentials: 'omit' });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return leerVersion(await r.json(), actual, aparato);
}
