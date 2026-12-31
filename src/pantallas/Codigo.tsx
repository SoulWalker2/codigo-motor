// Un código del escáner: qué quiere decir, qué suele ser y qué pieza mirar en el carro abierto.
import { FUENTE_CODIGOS, codigosDeLaPieza, designacionesDelCodigo, numeroVw, piezasDelCodigo, type CodigoFalla, type CodigoLeido } from '../dominio/codigos';
import { buscarEnLaminas } from '../dominio/textosLamina';
import type { Pieza } from '../dominio/tipos';
import { useAuto } from '../estado/selectores';
import { nav } from '../estado/tienda';
import type { Elegido } from '../estado/tipos';
import { Plegado } from './comunes/datos';
import { FilaPieza } from './comunes/FilaPieza';
import { Icono } from './comunes/Icono';
import { FilaEnLamina } from './FichaTexto';

/** La lista es general y la resumió una IA: va dicho al lado, como en cualquier otro dato. */
const DeDondeSale = () => <p className="estado"><Icono de="sin_verificar" grueso={2.4} /><span>Sin verificar. Es una lista general, no de este carro. Sale de: {FUENTE_CODIGOS}, resumida por una IA</span></p>;

export function TarjetaCodigo({ leido: { codigo, dato, falta }, abrir }: { leido: CodigoLeido; abrir: (e: Elegido) => void }) {
  const auto = useAuto(), vw = numeroVw(codigo), piezas = auto ? piezasDelCodigo(codigo, auto.datos.componentes) : [];
  const enLaminas = auto ? designacionesDelCodigo(codigo).flatMap((d) => buscarEnLaminas(d, auto.datos.laminas).filter((h) => h.t === d)) : [];
  const propios = piezas.flatMap((p) => (p.codigos_falla ?? []).filter((f) => f.codigo.toUpperCase() === codigo));
  return (
    <section className="codigo" aria-label={`Código ${codigo}`}>
      <header><span className="cod">{codigo}</span><div><h3>{dato?.titulo ?? propios[0]?.texto ?? 'Código sin cargar'}</h3>{vw && <p className="gris">En el escáner de Volkswagen, {vw}</p>}</div></header>
      {falta && !propios.length && <p>{falta}</p>}
      {dato && <><h4>Lo que suele ser</h4><ul className="lista">{dato.causas.map((c) => <li key={c}>{c}</li>)}</ul><DeDondeSale /></>}
      {!!piezas.length && <div><h4>En este carro</h4>{piezas.map((p) => <FilaPieza key={p.id} pieza={p} abrir={abrir} />)}</div>}
      {!!enLaminas.length && <div><h4>En las láminas</h4>{enLaminas.map((h) => <FilaEnLamina key={`${h.lamina.id} ${h.n}`} h={h} />)}</div>}
      {auto && !piezas.length && !enLaminas.length && dato?.pieza && <p className="gris">Esa pieza todavía no está cargada en este carro.</p>}
      {!dato && !propios.length && <button className="btn ancho" onClick={() => nav.ir({ capa: { tipo: 'nota', clase: 'pedido_dato', sobre: {}, causa: codigo } })}>Pedir este dato</button>}
    </section>
  );
}

export const FilaCodigo = ({ codigo: c, abrir }: { codigo: CodigoFalla; abrir: () => void }) => (
  <button className="hallazgo" onClick={abrir}><span className="cod ancho">{c.codigo}</span><span>{c.titulo}</span></button>
);

/** En la ficha de una pieza: los códigos que mandan a mirarla. */
export function CodigosDeLaPieza({ pieza }: { pieza: Pieza }) {
  const auto = useAuto()!, codigos = codigosDeLaPieza(pieza, auto.datos.componentes);
  if (!codigos.length) return null;
  return (
    <Plegado titulo={codigos.length === 1 ? 'Un código que apunta aquí' : `${codigos.length} códigos que apuntan aquí`}>
      <div className="codigos"><DeDondeSale />{codigos.map((c) => <FilaCodigo key={c.codigo} codigo={c} abrir={() => nav.ir({ capa: { tipo: 'buscador', texto: c.codigo } })} />)}</div>
    </Plegado>
  );
}
