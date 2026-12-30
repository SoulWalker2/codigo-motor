// Dibujar un rectángulo sobre la lámina y decir qué pieza es. Se guarda como corrección y vuelve en el próximo paquete.
import { useEffect, useRef, useState } from 'react';
import { buscar, listaDePiezas } from '../dominio/buscar';
import type { Caja } from '../dominio/geometria';
import { useAuto } from '../estado/selectores';
import { anotar, avisar, contarError, nav } from '../estado/tienda';
import type { Capa as DatosCapa } from '../estado/tipos';
import { ZonasLamina, useZonas } from './Circuito';
import { Lienzo, type MandoLienzo } from './Lienzo';
import { Capa } from './comunes/Capa';
import { Partes } from './comunes/datos';
import { Icono } from './comunes/Icono';
import { useImagen } from './comunes/Imagen';

/** Un rectángulo en partes de la imagen (0 a 1), recortado a sus bordes. */
export function enPartes(c: Caja, ancho: number, alto: number): { x: number; y: number; w: number; h: number } {
  const r = (n: number) => Math.round(n * 1e4) / 1e4, x = Math.max(0, c.x / ancho), y = Math.max(0, c.y / alto);
  return { x: r(x), y: r(y), w: r(Math.min(1, (c.x + c.ancho) / ancho) - x), h: r(Math.min(1, (c.y + c.alto) / alto) - y) };
}

/** Una imagen sobre la que se dibuja un rectángulo. La usan la lámina y la placa de la computadora. */
export function Marcador({ imagen, ancho, alto, caja, poner, children, clase = 'papel' }: { imagen: string; ancho: number; alto: number; caja: Caja | null; poner: (c: Caja | null) => void; children?: React.ReactNode; clase?: string }) {
  const mando = useRef<MandoLienzo>(null), url = useImagen({ ruta: imagen }), [modo, setModo] = useState<'marcar' | 'mover'>('marcar');
  const g = Math.max(1, Math.max(ancho, alto) / 1000), primera = useRef(caja);
  // Si ya viene marcada, se muestra de cerca para poder revisarla.
  useEffect(() => { if (primera.current) mando.current?.enfocar(primera.current); }, []);
  return (
    <div className="marcador">
      <Lienzo mando={mando} ancho={ancho} alto={alto} maximo={4} etiqueta="Dibuja un rectángulo sobre la pieza" clase={`${clase} ${modo === 'marcar' ? 'marcando' : ''}`}
        alMarcar={modo === 'marcar' ? (c, terminado) => poner(terminado && (c.ancho < ancho * 0.004 || c.alto < alto * 0.004) ? null : c) : undefined}>
        {url && <img className="lamina" src={url} width={ancho} height={alto} alt="" draggable={false} />}
        {children}
        {caja && <svg className="zonas" width={ancho} height={alto} viewBox={`0 0 ${ancho} ${alto}`} style={{ '--g': g } as React.CSSProperties}><rect className="zona nueva" x={caja.x} y={caja.y} width={caja.ancho} height={caja.alto} /></svg>}
      </Lienzo>
      <div className="mandos">
        <Partes que="Qué hace el dedo" valor={modo} opciones={[['marcar', 'Marcar'], ['mover', 'Mover']]} elegir={setModo} />
        <button type="button" className="redondo" onClick={() => mando.current?.acercar(1.5)} aria-label="Acercar"><Icono de="mas" grueso={2.6} /></button>
        <button type="button" className="redondo" onClick={() => mando.current?.acercar(0.67)} aria-label="Alejar"><Icono de="menos" grueso={2.6} /></button>
      </div>
    </div>
  );
}

export function MarcarZona({ capa }: { capa: Extract<DatosCapa, { tipo: 'zona' }> }) {
  const auto = useAuto()!, lamina = auto.datos.laminas.find((l) => l.id === capa.lamina)!, zonas = useZonas(lamina), [caja, setCaja] = useState<Caja | null>(capa.caja ?? null), [texto, setTexto] = useState('');
  const piezas = texto.trim() ? buscar(texto, auto.datos, null).flatMap((h) => (h.tipo === 'pieza' ? [h.pieza] : [])) : listaDePiezas(auto.datos.componentes);
  const guardar = async (componente: string) => {
    if (!caja) return;
    try {
      await anotar({ tipo: 'correccion', texto: `En la lámina, ${auto.piezas.get(componente)!.codigo} está en este lugar.`, sobre: { lamina: lamina.id, componente }, propuesta: { campo: 'zona', valor: { componente, ...enPartes(caja, lamina.ancho, lamina.alto) } } });
      nav.cerrarCapa();
      avisar(`${auto.piezas.get(componente)!.codigo} quedó marcada. Ya se puede tocar.`);
    } catch (e) { await contarError(e, 'No se pudo guardar.'); }
  };
  return (
    <Capa titulo="Marcar una pieza" bajada={caja ? 'Ahora elige cuál es.' : 'Arrastra el dedo para encerrarla en un rectángulo.'} clase="alta">
      <Marcador imagen={lamina.imagen} ancho={lamina.ancho} alto={lamina.alto} caja={caja} poner={setCaja}><ZonasLamina lamina={lamina} zonas={zonas} /></Marcador>
      {caja && <>
        <input className="campo" type="search" placeholder="Buscar la pieza" aria-label="Buscar la pieza" value={texto} onChange={(e) => setTexto(e.target.value)} />
        <div className="hallazgos">{piezas.map((p) => <button key={p.id} className="hallazgo" onClick={() => void guardar(p.id)}><span className="cod">{p.codigo}</span><span><b>{p.nombre}</b></span></button>)}</div>
        {!piezas.length && <p className="gris">Esa pieza no está cargada en este carro. Pídela con «Me falta un dato», en Notas.</p>}
      </>}
    </Capa>
  );
}
