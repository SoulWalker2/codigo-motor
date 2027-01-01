// Una línea de la lámina, seguida de punta a punta: a qué piezas llega y dónde hay que mirar con cuidado.
import { colorDe, nombreColor } from '../dominio/colores';
import type { Final, Llegada } from '../dominio/lineas';
import { leerDesignacion } from '../dominio/nomenclatura';
import { colorImpreso, esDeCable, textosDe, textosDeLaLinea, textosDeLaPunta, type TextoPx } from '../dominio/textosLamina';
import { enLista, verPin } from '../dominio/textos';
import type { Lamina } from '../dominio/tipos';
import { useLinea, type LineaVista } from '../estado/lineas';
import { useAuto } from '../estado/selectores';
import { nav, useEnsamblado } from '../estado/tienda';
import type { AutoAbierto } from '../estado/tipos';
import { useZonas } from './Circuito';
import { Sigue, dondeSiguen, queEs } from './FichaTexto';
import { Aviso, Chip, plural } from './comunes/datos';
import { FilaPieza } from './comunes/FilaPieza';
import { Icono } from './comunes/Icono';
import { useImagen } from './comunes/Imagen';
import { Anotar, Cabeza } from './comunes/partesFicha';

const LLEGA: Record<Exclude<Llegada, 'zona' | 'caja'>, [string, string]> = {
  linea: ['Llega a otra línea', 'No hay un punto que las una. Si quieres seguir por ahí, toca esa línea.'],
  larga: ['Llega a una línea larga', 'Puede ser positivo, contacto o masa. Mira su número en la lámina.'],
  masa: ['Va a masa', 'Es el símbolo de las rayas cada vez más cortas: la carrocería o el negativo de la batería.'],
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
  // Las puntas se nombran por la pieza marcada o, si no hay, por el código que tienen al lado.
  const textos = textosDe(lamina), leidos = (v?.sueltas ?? []).flatMap((f) => textosDeLaPunta(f, textos).find((t) => leerDesignacion(t.t))?.t ?? []);
  const codigos = [...new Set([...(v?.piezas ?? []).map((id) => auto.piezas.get(id)?.codigo ?? id), ...leidos])], entera = codigos.length === 2 && v!.finales.length === 2;
  const titulo = v?.borde ? 'Una pieza sin marcar' : entera ? `Línea de ${codigos[0]} a ${codigos[1]}` : codigos.length === 1 ? `Línea que sale de ${codigos[0]}` : codigos.length ? `Línea que une ${enLista(codigos)}` : 'Línea de la lámina';
  return <>
    <Cabeza titulo={titulo}><p className="gris">{lamina.titulo}</p></Cabeza>
    {v === undefined ? <p role="status">Siguiendo la línea…</p> : v === null ? <p>Aquí no se ve ninguna línea.</p> : v.borde ? <SinMarcar lamina={lamina} caja={v.borde} x={x} y={y} /> : <Seguida lamina={lamina} v={v} />}
  </>;
}

/** Los textos de una punta: el primero es el que mejor la nombra. */
function LoQueDice({ dice, laminas, abrir }: { dice: TextoPx[]; laminas: Lamina[]; abrir: (n: number) => void }) {
  const [t, ...mas] = dice as [TextoPx, ...TextoPx[]], que = queEs(t.t, laminas);
  return (
    <button className="hallazgo" onClick={() => abrir(t.n)}><span className="cod">{t.t}</span><span><b>{que?.que ?? 'Eso dice en la punta'}</b>{que?.suele && <span className="bloque">Suele ser: {que.suele}</span>}{!!mas.length && <span className="gris bloque">También dice {enLista(mas.map((x) => x.t))}</span>}</span></button>
  );
}

function SinMarcar({ lamina, caja, x, y }: { lamina: Lamina; caja: NonNullable<Final['caja']>; x: number; y: number }) {
  const auto = useAuto()!, dice = textosDeLaPunta({ x, y, caja }, textosDe(lamina));
  return <>
    {dice.length > 0 && <LoQueDice dice={dice} laminas={[lamina, ...auto.datos.laminas]} abrir={(n) => nav.elegir({ tipo: 'texto', lamina: lamina.id, n })} />}
    {auto.piezas.size ? <>
      <p>Si le pones nombre, la próxima vez se puede tocar y las líneas dicen que llegan a ella.</p>
      <button className="btn lleno ancho con-aire" onClick={() => nav.ir({ capa: { tipo: 'zona', lamina: lamina.id, caja } })}>Decir qué pieza es</button>
    </> : !dice.length && <p>La app no sabe qué pieza es. Búscala en la leyenda del diagrama.</p>}
  </>;
}

function Seguida({ lamina, v }: { lamina: Lamina; v: LineaVista }) {
  const auto = useAuto()!, lugar = useEnsamblado(), piezas = v.piezas.flatMap((id) => auto.piezas.get(id) ?? []), cables = cablesIguales(auto, v.piezas);
  const textos = textosDe(lamina), puntas = v.sueltas.map((f) => ({ f, dice: textosDeLaPunta(f, textos) })), saltos = v.tramos.filter((t) => t.salto).length;
  const siguen = puntas.flatMap((p) => p.dice.flatMap((t) => dondeSiguen(t.t, p.f.x, lamina, auto.datos.laminas).map((s) => ({ ...s, pista: t.t, p }))));
  // La punta que sigue en otra hoja ya tiene su botón.
  const quedan = puntas.filter((p) => !siguen.some((s) => s.p === p)), cajas = quedan.filter((p) => p.f.caja), conTexto = quedan.filter((p) => !p.f.caja && p.dice.length), otras = [...new Set(quedan.filter((p) => !p.f.caja && !p.dice.length).map((p) => p.f.que as keyof typeof LLEGA))];
  // En el corte de un cable van su grueso y su color. Si dice el nombre de algo, puede haber una pieza en el medio.
  const enCorte = textosDeLaLinea({ ...v, tramos: v.tramos.filter((t) => t.salto) }, textos).filter((t) => leerDesignacion(t.t));
  const cod = (id: string) => auto.piezas.get(id)?.codigo ?? id, alLado = textosDeLaLinea(v, textos), color = alLado.map((t) => colorImpreso(t.t, lamina.idioma)).find((c) => c?.base);
  return <>
    {!!piezas.length && <div>{piezas.map((p) => <FilaPieza key={p.id} pieza={p} abrir={nav.elegir} />)}</div>}
    {v.siguen.map((id) => { const l = auto.datos.laminas.find((q) => q.id === id); return l && <button key={id} className="btn ancho izq" onClick={() => nav.irAPestana('circuito', { modo: 'lamina', lamina: id })}>Sigue en {l.titulo}<Icono de="seguir" /></button>; })}
    {siguen.map(({ lamina: l, texto, pista }) => <Sigue key={`${l.id} ${pista}`} pista={pista} lamina={lamina} en={l} texto={texto} />)}
    {cajas.map(({ f, dice }, i) => (
      <div key={i} className="llegada">
        {dice.length ? <LoQueDice dice={dice} laminas={[lamina, ...auto.datos.laminas]} abrir={(n) => nav.elegir({ tipo: 'texto', lamina: lamina.id, n })} /> : <p><b>{piezas.length ? 'También llega a una pieza sin marcar' : 'Llega a una pieza sin marcar'}</b></p>}
        {!!auto.piezas.size && <button className="btn chico" onClick={() => nav.ir({ capa: { tipo: 'zona', lamina: lamina.id, caja: f.caja! } })}>Decir qué pieza es</button>}
      </div>
    ))}
    {conTexto.map(({ dice }, i) => <div key={i} className="llegada"><LoQueDice dice={dice} laminas={[lamina, ...auto.datos.laminas]} abrir={(n) => nav.elegir({ tipo: 'texto', lamina: lamina.id, n })} /></div>)}
    {otras.map((q) => <p key={q} className="llegada"><b>{LLEGA[q][0]}</b><span className="gris bloque">{LLEGA[q][1]}</span></p>)}
    {!!alLado.length && <>
      <h3>Lo que dice al lado</h3>
      {color && <p className="cable"><Chip color={color} /><span>Cable {nombreColor(color)} <span className="gris">según el diagrama</span></span></p>}
      <div className="textos">{alLado.map((t) => <button key={t.n} className="btn chico" onClick={() => nav.elegir({ tipo: 'texto', lamina: lamina.id, n: t.n })}>{t.t}</button>)}</div>
      {!color && !lamina.idioma && alLado.some((t) => esDeCable(t.t)) && <p className="gris">No se traduce el color porque no se sabe en qué idioma está el diagrama.</p>}
    </>}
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
      {enCorte.map((t) => <li key={t.n}>Donde se corta dice <b>{t.t}</b>. Si ahí hay un conector, son dos cables y no uno.</li>)}
      {!!saltos && <li>En {plural(saltos, 'lugar', 'lugares')} la línea se corta, casi siempre por un texto, y la app supuso que sigue derecho. Está a puntos.</li>}
      {!!v.dudas.length && <li>En {plural(v.dudas.length, 'lugar', 'lugares')} la toca otra línea sin un punto que las una. Están con un círculo.</li>}
    </ul>}
    <Anotar sobre={{ lamina: lamina.id }} cable />
  </>;
}
