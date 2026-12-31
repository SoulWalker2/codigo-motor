// La computadora que gira, simple: una caja hecha con CSS y las seis fotos. Para las que carga él, y para los aparatos que no pueden mostrar el modelo de Modelo3D.tsx.
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { verNumero } from '../dominio/etiqueta';
import type { Cara } from '../dominio/tipos';
import { Imagen } from './comunes/Imagen';

/** Las que se usan si el paquete no trae las medidas. */
export const MEDIDAS = { ancho: 150, alto: 40, fondo: 130 };
const VISTAS: [Cara, string, number, number][] = [['frente', 'Frente', 0, 0], ['arriba', 'Arriba', -90, 0], ['atras', 'Atrás', 0, 180], ['abajo', 'Abajo', 90, 0], ['izquierda', 'Izquierda', 0, 90], ['derecha', 'Derecha', 0, -90]];

export function Caja3D({ marca, numero, conector, medidas = MEDIDAS, fotos }: { marca: string; numero: string; conector: string; medidas?: { ancho: number; alto: number; fondo: number } | undefined; fotos: Partial<Record<Cara, string>> }) {
  const caja = useRef<HTMLDivElement>(null), giro = useRef({ x: -24, y: -32 }), dedo = useRef<[number, number] | null>(null), [solo, setSolo] = useState(true);
  const f = 236 / Math.max(medidas.ancho, medidas.fondo), a = medidas.ancho * f, h = medidas.alto * f, p = medidas.fondo * f;

  const poner = (suave = false) => {
    if (!caja.current) return;
    caja.current.style.transition = suave ? 'transform .35s ease' : 'none';
    caja.current.style.transform = `rotateX(${giro.current.x}deg) rotateY(${giro.current.y}deg)`;
  };
  // Da vueltas sola hasta que la tocan. Si el teléfono pide menos movimiento, se queda quieta.
  useEffect(() => {
    poner();
    if (!solo || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let id = 0, antes = performance.now();
    const paso = (t: number) => { giro.current.y = (giro.current.y + (t - antes) * 0.02) % 360; antes = t; poner(); id = requestAnimationFrame(paso); };
    id = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(id);
  }, [solo]);

  const mover = (e: PointerEvent) => {
    if (!dedo.current) return;
    giro.current = { y: giro.current.y + (e.clientX - dedo.current[0]) * 0.5, x: Math.max(-90, Math.min(90, giro.current.x - (e.clientY - dedo.current[1]) * 0.5)) };
    dedo.current = [e.clientX, e.clientY];
    poner();
  };
  const caras: [Cara, number, number, string, string][] = [
    ['frente', a, h, `translateZ(${p / 2}px)`, 'oscura'], ['atras', a, h, `rotateY(180deg) translateZ(${p / 2}px)`, 'c2'],
    ['izquierda', p, h, `rotateY(-90deg) translateZ(${a / 2}px)`, 'c3'], ['derecha', p, h, `rotateY(90deg) translateZ(${a / 2}px)`, 'c3'],
    ['arriba', a, p, `rotateX(90deg) translateZ(${h / 2}px)`, 'c1'], ['abajo', a, p, `rotateX(-90deg) translateZ(${h / 2}px)`, 'c4'],
  ];
  return (
    <div className="grupo">
      <div className="escena" role="img" aria-label={`Computadora ${marca}, para girar con el dedo`}
        onPointerDown={(e) => { setSolo(false); dedo.current = [e.clientX, e.clientY]; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={mover} onPointerUp={() => { dedo.current = null; }} onPointerCancel={() => { dedo.current = null; }}>
        <div ref={caja} className="caja3d" style={{ width: a, height: h }}>
          {caras.map(([cara, w, al, transform, tono]) => (
            <div key={cara} className={`cara ${tono}`} style={{ width: w, height: al, left: (a - w) / 2, top: (h - al) / 2, transform }}>
              {fotos[cara] ? <Imagen ruta={fotos[cara]} alt="" />
                : cara === 'arriba' ? <span className="etiqueta"><b>{verNumero(numero)}</b>{marca}<i aria-hidden="true">▌▎▌▌▎▍▌▎▌▍▎▌</i></span>
                  : cara === 'frente' && conector ? <span>conector {conector}</span> : null}
            </div>
          ))}
        </div>
      </div>
      <div className="caras" role="group" aria-label="Ir a una cara">{VISTAS.map(([cara, nombre, x, y]) => <button key={cara} className="btn chico" onClick={() => { setSolo(false); giro.current = { x, y }; requestAnimationFrame(() => poner(true)); }}>{nombre}</button>)}</div>
      <p className="gris">Arrastra para girarla.{Object.keys(fotos).length ? '' : ' Todavía no tiene fotos: es un dibujo con sus medidas.'}</p>
    </div>
  );
}
