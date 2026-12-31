import { useEffect, useRef, useState } from 'react';
import { useTienda } from '../../estado/tienda';

/** Una pregunta que hay que contestar antes de seguir. Si hay detalle técnico, se puede copiar. */
export function Pregunta() {
  const p = useTienda((s) => s.pregunta);
  const ref = useRef<HTMLDialogElement>(null);
  const [copiado, setCopiado] = useState(false);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (p && !d.open) d.showModal(); else if (!p && d.open) d.close();
    setCopiado(false);
  }, [p]);
  return (
    <dialog ref={ref} className="pregunta" onCancel={(e) => { e.preventDefault(); p?.responder(false); }}>
      {p && <>
        <h2>{p.titulo}</h2>
        {p.texto && <p>{p.texto}</p>}
        {!!p.detalle?.length && <>
          <pre>{p.detalle.slice(0, 40).join('\n')}{p.detalle.length > 40 ? `\n… y ${p.detalle.length - 40} más` : ''}</pre>
          <button className="btn" onClick={() => void navigator.clipboard?.writeText([p.titulo, ...p.detalle!].join('\n')).then(() => setCopiado(true), () => {})}>{copiado ? 'Copiado' : 'Copiar el detalle'}</button>
        </>}
        <div className="fila">
          {p.no && <button className="btn ancho" onClick={() => p.responder(false)}>{p.no}</button>}
          <button className={`btn ancho lleno ${p.peligro ? 'rojo' : ''}`} autoFocus onClick={() => p.responder(true)}>{p.si}</button>
        </div>
      </>}
    </dialog>
  );
}
