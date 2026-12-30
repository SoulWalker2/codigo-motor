// Lo que se repite en todas las fichas: el encabezado, que también sirve para arrastrarla, y los botones de anotar.
import type { ReactNode } from 'react';
import type { Sobre } from '../../dominio/tipos';
import { nav } from '../../estado/tienda';
import { Icono } from './Icono';

const Cerrar = () => <button className="redondo" onClick={nav.cerrarFicha} aria-label="Cerrar ficha"><Icono de="cerrar" grueso={2.4} /></button>;
export const Cabeza = ({ izq, titulo, children }: { izq?: ReactNode; titulo: string; children?: ReactNode }) => <header><button className="asa" aria-label="Agrandar o achicar la ficha" />{izq}<div><h2>{titulo}</h2>{children}</div><Cerrar /></header>;

/** Los botones de abajo de cada ficha. */
export function Anotar({ sobre, cable }: { sobre: Sobre; cable?: boolean }) {
  const abrir = (clase: 'nota' | 'correccion' | 'confirmacion' | 'falla_resuelta') => nav.ir({ capa: { tipo: 'nota', clase, sobre } });
  return (
    <div className="botonera">
      <button className="btn" onClick={() => abrir('nota')}>Anotar algo</button>
      <button className="btn" onClick={() => abrir('correccion')}>Esto está mal</button>
      <button className="btn" onClick={() => abrir('confirmacion')}>Lo comparé, está bien</button>
      {!cable && <button className="btn" onClick={() => abrir('falla_resuelta')}>Aquí estaba la falla</button>}
    </div>
  );
}
