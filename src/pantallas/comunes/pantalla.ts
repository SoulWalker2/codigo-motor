// Cómo está puesto el aparato. Las mismas medidas están en app.css.
import { useSyncExternalStore } from 'react';

/** Teléfono acostado: sobra ancho y falta alto. */
const ACOSTADO = '(min-width: 560px) and (max-height: 500px)';
export const estaAcostado = (): boolean => matchMedia(ACOSTADO).matches;

/** La ficha va al costado del dibujo y no lo tapa: en la PC, en una tablet ancha y en el teléfono acostado. */
export const fichaAlCostado = (): boolean => estaAcostado() || matchMedia('(min-width: 900px)').matches;

export const useAcostado = (): boolean => useSyncExternalStore((avisar) => {
  const m = matchMedia(ACOSTADO);
  m.addEventListener('change', avisar);
  return () => m.removeEventListener('change', avisar);
}, estaAcostado);
