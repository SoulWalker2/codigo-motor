// La cámara en vivo se dibuja detrás de la app: mientras lee, la app se vuelve transparente.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { contarError, useTienda } from '../estado/tienda';
import type { Escaneo } from '../plataforma';
import { Icono } from './comunes/Icono';

export function LectorCodigos({ alLeer, cerrar }: { alLeer: (texto: string) => void; cerrar: () => void }) {
  const escanear = useTienda((s) => s.plataforma.escanear), sesion = useRef<Escaneo | null>(null), [visto, setVisto] = useState<string | null>(null);
  const salidas = useRef({ alLeer, cerrar });
  salidas.current = { alLeer, cerrar };
  useEffect(() => {
    let vivo = true;
    document.documentElement.classList.add('escaneando');
    // Una lectura sola puede salir mal: acepta un código cuando lo ve dos veces seguidas.
    let anterior = '';
    escanear!((t) => { if (!vivo) return; if (t === anterior) { vivo = false; salidas.current.alLeer(t); } else { anterior = t; setVisto(t); } }, (m) => console.warn('Lector:', m))
      .then((s) => { if (vivo) sesion.current = s; else void s.detener(); }, async (e) => { salidas.current.cerrar(); await contarError(e, 'No se pudo abrir la cámara.'); });
    return () => { vivo = false; document.documentElement.classList.remove('escaneando'); void sesion.current?.detener(); };
  }, [escanear]);
  return createPortal(
    <div className="lector" role="dialog" aria-label="Leer un código">
      <div className="mira" />
      <p>{visto ?? 'Pon el código adentro del cuadro'}</p>
      <div className="fila"><button className="btn" onClick={() => void sesion.current?.linterna()}><Icono de="linterna" />Luz</button><button className="btn lleno" onClick={cerrar}>Cancelar</button></div>
    </div>, document.body);
}
