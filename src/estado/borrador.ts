import { useCallback, useEffect, useRef, useState } from 'react';
import { borradores } from './tienda';

/**
 * Como useState, pero se guarda mientras se escribe. En teléfonos con poca memoria, abrir la cámara puede cerrar
 * la app: al volver, lo escrito y las fotos siguen ahí.
 */
export function useBorrador<T>(clave: string, inicial: T): [T, (v: T | ((antes: T) => T)) => void, () => Promise<void>, boolean] {
  const [valor, setValor] = useState(inicial), [listo, setListo] = useState(false), espera = useRef<ReturnType<typeof setTimeout>>(undefined), terminado = useRef(false);
  useEffect(() => {
    let vivo = true;
    void borradores.leer<T>(clave).then((v) => { if (!vivo) return; if (v !== undefined) setValor(v); setListo(true); }, () => setListo(true));
    return () => { vivo = false; };
  }, [clave]);
  const poner = useCallback((v: T | ((antes: T) => T)) => {
    setValor((antes) => {
      const nuevo = typeof v === 'function' ? (v as (a: T) => T)(antes) : v;
      clearTimeout(espera.current);
      espera.current = setTimeout(() => { if (!terminado.current) void borradores.poner(clave, nuevo); }, 250);
      return nuevo;
    });
  }, [clave]);
  const quitar = useCallback(async () => { terminado.current = true; clearTimeout(espera.current); await borradores.quitar(clave); }, [clave]);
  return [valor, poner, quitar, listo];
}
