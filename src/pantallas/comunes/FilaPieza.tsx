import { esperadoCorto } from '../../dominio/medir';
import type { Pieza } from '../../dominio/tipos';
import type { Elegido } from '../../estado/tipos';

/** Una pieza en una lista: su código, sus nombres y el primer valor que hay que medir. */
export function FilaPieza({ pieza: p, abrir }: { pieza: Pieza; abrir: (e: Elegido) => void }) {
  const valor = p.pruebas?.[0] && esperadoCorto(p.pruebas[0].esperado);
  return (
    <button className="hallazgo" onClick={() => abrir({ tipo: 'pieza', id: p.id })}>
      <span className="cod">{p.codigo}</span><span><b>{p.nombre}</b>{!!p.otros_nombres?.length && <span className="gris bloque">{p.otros_nombres.slice(0, 2).join(', ')}</span>}</span>{valor && <span className="n">{valor}</span>}
    </button>
  );
}
