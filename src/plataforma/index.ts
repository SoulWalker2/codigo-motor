import type { Plataforma } from './tipos';
import { crearWeb } from './web';

export type { Archivo, Escaneo, Plataforma } from './tipos';

/** Cada aparato carga solo lo suyo. */
export async function crearPlataforma(): Promise<Plataforma> {
  const w = window as { Capacitor?: { isNativePlatform?(): boolean }; __TAURI_INTERNALS__?: unknown };
  if (w.Capacitor?.isNativePlatform?.()) return (await import('./android')).crearAndroid();
  if (w.__TAURI_INTERNALS__) return (await import('./windows')).crearWindows();
  if (import.meta.env.MODE === 'muestra') return (await import('./muestra')).crearMuestra();
  return crearWeb();
}
