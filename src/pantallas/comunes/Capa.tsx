// Una pantalla completa por encima de las otras. En la PC es un panel al costado.
import { useEffect, useRef, type ReactNode } from 'react';
import { nav } from '../../estado/tienda';
import { Icono } from './Icono';

export function Capa({ titulo, bajada, children, pie, cerrar = nav.cerrarCapa, clase = '' }: { titulo: string; bajada?: ReactNode; children: ReactNode; pie?: ReactNode; cerrar?: () => void; clase?: string }) {
  const ref = useRef<HTMLElement>(null), antes = useRef(document.activeElement?.matches('button:focus-visible') ? document.activeElement as HTMLElement : null);
  useEffect(() => {
    // Quien usa teclado o lector de pantalla entra al panel; el buscador ya pone el foco en su campo.
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus({ preventScroll: true });
    // Al cerrar, el teclado sigue desde el botón que la abrió. Con el dedo no hace falta, y dejaría un borde marcado.
    const abrio = antes.current;
    return () => { if (abrio?.isConnected) abrio.focus({ preventScroll: true }); };
  }, []);
  return (
    <div className={`capa ${clase}`} onClick={(e) => { if (e.target === e.currentTarget) cerrar(); }}>
      <section ref={ref} role="dialog" aria-modal="true" aria-label={titulo} tabIndex={-1} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); cerrar(); } }}>
        <header>
          <div><h2>{titulo}</h2>{bajada && <p className="gris">{bajada}</p>}</div>
          <button className="redondo" onClick={cerrar} aria-label="Cerrar"><Icono de="cerrar" grueso={2.4} /></button>
        </header>
        <div className="cuerpo">{children}</div>
        {pie && <footer>{pie}</footer>}
      </section>
    </div>
  );
}
