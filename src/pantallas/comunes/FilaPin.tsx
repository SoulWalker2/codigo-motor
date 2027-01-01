import { avisosDelPin, enDuda, FUNCION, nombreDelPin } from '../../dominio/pinesComputadora';
import type { Pieza, Pin } from '../../dominio/tipos';
import type { Elegido } from '../../estado/tipos';
import { Icono } from './Icono';

/** Un pin de la computadora en una lista: su número, qué es, qué hace y si hay algo que leer antes de usarlo. */
export function FilaPin({ pin: p, pieza, abrir, elegido }: { pin: Pin; pieza: Pieza; abrir: (e: Elegido) => void; elegido?: boolean }) {
  const duda = enDuda(p), aviso = duda ? 'En duda: lee su aviso' : avisosDelPin(pieza, p.n).length ? 'Tiene un aviso' : '';
  return (
    <button className="hallazgo pin-suelto" aria-current={elegido ? 'true' : undefined} onClick={() => abrir({ tipo: 'pin', ecu: pieza.id, conector: '', n: p.n })}>
      <span className="cod">{p.n}</span><span><b>{nombreDelPin(p)}</b>{FUNCION[p.funcion] && <span className="gris bloque">{FUNCION[p.funcion]}</span>}{aviso && <span className="bloque"><Icono de="peligro" />{aviso}</span>}</span>
    </button>
  );
}
