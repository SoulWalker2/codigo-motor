// Una línea de la lámina, seguida de punta a punta: a qué piezas llega y dónde hay que mirar con cuidado.
import { colorDe, nombreColor } from '../dominio/colores';
import type { Final, Llegada } from '../dominio/lineas';
import { enLista, verPin } from '../dominio/textos';
import type { Lamina } from '../dominio/tipos';
import { useLinea, type LineaVista } from '../estado/lineas';
import { useAuto } from '../estado/selectores';
import { nav, useEnsamblado } from '../estado/tienda';
import type { AutoAbierto } from '../estado/tipos';
import { useZonas } from './Circuito';
import { Aviso, Chip, plural } from './comunes/datos';
import { FilaPieza } from './comunes/FilaPieza';
import { Icono } from './comunes/Icono';
import { useImagen } from './comunes/Imagen';
import { Anotar, Cabeza } from './comunes/partesFicha';

const LLEGA: Record<Exclude<Llegada, 'zona' | 'caja'>, [string, string]> = {
  linea: ['Llega a otra línea', 'No hay un punto que las una. Si quieres seguir por ahí, toca esa línea.'],
  larga: ['Llega a una línea larga', 'Puede ser positivo, contacto o masa. Mira su número en la lámina.'],
  simbolo: ['Llega a un símbolo o a un texto', 'Fíjate en la lámina qué es.'],
  fin: ['Aquí se termina la línea', 'Puede seguir en otra lámina, o haber algo que tapa el dibujo.'],
};

/** Los cables cargados que van entre las mismas piezas. */
function cablesIguales(auto: AutoAbierto, piezas: string[]) {
  const s = new Set(piezas);
  return s.size < 2 ? [] : [...auto.cables.values()].filter(({ cable: c }) => c.de.componente !== c.a.componente && s.has(c.de.componente) && s.has(c.a.componente));
}

export function FichaLinea({ lamina, x, y }: { lamina: Lamina; x: number; y: number }) {
  const auto = useAuto()!, url = useImagen({ ruta: lamina.imagen }), zonas = useZonas(lamina), v = useLinea(url, lamina, zonas, { x, y });
  const codigos = (v?.piezas ?? []).map((id) => auto.piezas.get(id)?.codigo ?? id), entera = codigos.length === 2 && !v!.sueltas.length;
  const titulo = v?.borde ? 'Una pieza sin marcar' : entera ? `Línea de ${codigos[0]} a ${codigos[1]}` : codigos.length === 1 ? `Línea que sale de ${codigos[0]}` : codigos.length ? `Línea que une ${enLista(codigos)}` : 'Línea de la lámina';
  return <>
    <Cabeza titulo={titulo}><p className="gris">{lamina.titulo}</p></Cabeza>
    {v === undefined ? <p role="status">Siguiendo la línea…</p> : v === null ? <p>Aquí no se ve ninguna línea.</p> : v.borde ? <SinMarcar lamina={lamina} caja={v.borde} /> : <Seguida lamina={lamina} v={v} />}
  </>;
}

const SinMarcar = ({ lamina, caja }: { lamina: Lamina; caja: NonNullable<Final['caja']> }) => <>
  <p>Todavía no se sabe qué pieza es. Si le pones nombre, la próxima vez se puede tocar y las líneas dicen que llegan a ella.</p>
  <button className="btn lleno ancho con-aire" onClick={() => nav.ir({ capa: { tipo: 'zona', lamina: lamina.id, caja } })}>Decir qué pieza es</button>
</>;

function Seguida({ lamina, v }: { lamina: Lamina; v: LineaVista }) {
  const auto = useAuto()!, lugar = useEnsamblado(), piezas = v.piezas.flatMap((id) => auto.piezas.get(id) ?? []), cables = cablesIguales(auto, v.piezas);
  const saltos = v.tramos.filter((t) => t.salto).length, cajas = v.sueltas.filter((f) => f.caja), otras = [...new Set(v.sueltas.filter((f) => !f.caja).map((f) => f.que as keyof typeof LLEGA))];
  const cod = (id: string) => auto.piezas.get(id)?.codigo ?? id;
  return <>
    {!!piezas.length && <div>{piezas.map((p) => <FilaPieza key={p.id} pieza={p} abrir={nav.elegir} />)}</div>}
    {v.siguen.map((id) => { const l = auto.datos.laminas.find((q) => q.id === id); return l && <button key={id} className="btn ancho izq" onClick={() => nav.irAPestana('circuito', { modo: 'lamina', lamina: id })}>Sigue en {l.titulo}<Icono de="seguir" /></button>; })}
    {cajas.map((f, i) => <div key={i} className="llegada"><p><b>{piezas.length ? 'También llega a una pieza sin marcar' : 'Llega a una pieza sin marcar'}</b></p><button className="btn chico" onClick={() => nav.ir({ capa: { tipo: 'zona', lamina: lamina.id, caja: f.caja! } })}>Decir qué pieza es</button></div>)}
    {otras.map((q) => <p key={q} className="llegada"><b>{LLEGA[q][0]}</b><span className="gris bloque">{LLEGA[q][1]}</span></p>)}
    {!!cables.length && <>
      <h3>{cables.length === 1 ? 'En el circuito es este cable' : 'En el circuito puede ser uno de estos'}</h3>
      {cables.map(({ cable: c, circuito }) => { const color = colorDe(c, lugar); return (
        <button key={c.id} className="cable" onClick={() => nav.irAPestana('circuito', { modo: 'circuito', circuito: circuito.id, elegido: { tipo: 'cable', id: c.id } })}>
          <Chip color={color} /><span>{nombreColor(color)} <span className="gris">de {cod(c.de.componente)}, pin&nbsp;{verPin(c.de.pin)}, a {cod(c.a.componente)}, pin&nbsp;{verPin(c.a.pin)}</span></span>
        </button>
      ); })}
    </>}
    <h3>Cuánto confiar</h3>
    <Aviso>La app siguió el dibujo sola. Antes de medir, repásala con el dedo{saltos + v.dudas.length ? ', sobre todo aquí:' : ': en un cruce o debajo de un texto se puede equivocar.'}</Aviso>
    {!!(saltos + v.dudas.length) && <ul className="lista">
      {!!saltos && <li>En {plural(saltos, 'lugar', 'lugares')} la línea se corta, casi siempre por un texto, y la app supuso que sigue derecho. Está a puntos.</li>}
      {!!v.dudas.length && <li>En {plural(v.dudas.length, 'lugar', 'lugares')} la toca otra línea sin un punto que las una. Están con un círculo.</li>}
    </ul>}
    <Anotar sobre={{ lamina: lamina.id }} cable />
  </>;
}
