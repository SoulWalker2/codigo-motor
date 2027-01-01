// Las fichas: pieza, cable, pin de la computadora y pieza de la placa. Las de la lámina, una línea o un texto, están en FichaLinea.tsx y FichaTexto.tsx.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { colorDe, nombreColor } from '../dominio/colores';
import { caminosHasta } from '../dominio/mitades';
import { cablesDelPin, otraPunta, type Paso } from '../dominio/recorrido';
import { hojasDeLaComputadora, tituloCorto } from '../dominio/laminas';
import { avisosDelPin, computadoraConPines, enQueLaminas, fuenteDeLosPines, FUNCION, nombreDelPin } from '../dominio/pinesComputadora';
import { fallasRepetidas } from '../dominio/sanos';
import { pinEnTablas } from '../dominio/tablas';
import { enMinuscula, num, verPin } from '../dominio/textos';
import { textosDe } from '../dominio/textosLamina';
import type { Cable, Circuito, Dato, Ecu, Pieza, SentidoPin } from '../dominio/tipos';
import { cablesDeLaPieza } from '../estado/pieza';
import { redEntera, seguir, useAuto, useVigentes } from '../estado/selectores';
import { nav, useEnsamblado, useVista } from '../estado/tienda';
import type { AutoAbierto, Elegido } from '../estado/tipos';
import { useArrastrar, type Alto } from './comunes/arrastrar';
import { Aviso, Chip, Estado, Muestra, plural, tonosVia } from './comunes/datos';
import { Anotar, Cabeza } from './comunes/partesFicha';
import { Icono } from './comunes/Icono';
import { Imagen } from './comunes/Imagen';
import { CodigosDeLaPieza } from './Codigo';
import { noLeLlega } from './Corte';
import { FichaLinea } from './FichaLinea';
import { CableDelPin, FichaTexto, FilaDeTabla, IrAlCable } from './FichaTexto';
import { Medir } from './Medir';
import { NotasDe } from './NotasDe';

export function Ficha() {
  const auto = useAuto(), { elegido, pestana } = useVista(), ref = useRef<HTMLElement>(null), [alto, setAlto] = useState<Alto>('media');
  const clave = JSON.stringify(elegido), arrastrar = useArrastrar(ref, setAlto, nav.cerrarFicha);
  useEffect(() => { ref.current?.scrollTo(0, 0); }, [clave]);
  if (!auto || !elegido || (pestana !== 'circuito' && pestana !== 'computadora')) return null;
  const que = contenido(auto, elegido);
  return que && <aside ref={ref} className={`ficha ${alto}`} key={clave} {...arrastrar} data-elegido={elegido.tipo === 'pin' ? elegido.n : 'id' in elegido ? elegido.id : elegido.tipo} aria-label="Ficha">{que}</aside>;
}

function contenido(auto: AutoAbierto, e: Elegido): ReactNode {
  switch (e.tipo) {
    case 'pieza': { const p = auto.piezas.get(e.id); return p && <FichaPieza pieza={p} />; }
    case 'cable': { const c = auto.cables.get(e.id); return c && <FichaCable {...c} />; }
    case 'pin': { const ecu = auto.datos.ecus.find((x) => x.id === e.ecu), pieza = auto.piezas.get(e.ecu); return ecu ? <FichaPin ecu={ecu} conector={e.conector} n={e.n} /> : pieza && <FichaPinSuelto pieza={pieza} n={e.n} />; }
    case 'linea': { const lamina = auto.datos.laminas.find((l) => l.id === e.lamina); return lamina && <FichaLinea lamina={lamina} x={e.x} y={e.y} />; }
    case 'texto': { const lamina = auto.datos.laminas.find((l) => l.id === e.lamina); return lamina?.textos?.[e.n] && <FichaTexto lamina={lamina} n={e.n} />; }
    case 'placa': { const ecu = auto.datos.ecus.find((x) => x.id === e.ecu); return ecu && <FichaPlaca ecu={ecu} lado={e.lado} id={e.id} />; }
  }
}

// ---------------------------------------------------------------- Pieza

function FichaPieza({ pieza: p }: { pieza: Pieza }) {
  const auto = useAuto()!, notas = useVigentes();
  const repetidas = fallasRepetidas(notas, { auto: auto.datos.auto.id, componente: p.id });
  const ecu = auto.datos.ecus.find((e) => e.componente === p.id), conPines = !ecu && computadoraConPines([p]);
  const barra = p.tipo === 'alimentacion' || p.tipo === 'masa';
  // Solo donde el camino está cargado entero: si no, no habría cómo decir dónde medir.
  const buscables = useMemo(() => p.pines.filter((q) => caminosHasta(redEntera(auto), { componente: p.id, pin: q.n }).length), [auto, p]);
  return <>
    <Cabeza izq={<span className="cod">{p.codigo}</span>} titulo={p.nombre}>
      {p.amperaje && <p className="gris">{typeof p.amperaje.valor === 'number' ? `${num(p.amperaje.valor)} amperios` : 'Falta de cuántos amperios es'}</p>}
    </Cabeza>
    {!!p.otros_nombres?.length && <p className="gris otros">También: {p.otros_nombres.join(', ')}</p>}
    {conPines && <button className="btn lleno ancho" onClick={() => nav.irAPestana('computadora')}><Icono de="computadora" />Ver sus {p.pines.length} pines</button>}
    {p.advertencias?.map((a) => <Aviso key={a.texto} nivel={a.nivel}>{a.texto}</Aviso>)}
    {p.amperaje && <Estado de={p.amperaje} />}
    {!!p.pruebas?.length && <Medir pruebas={p.pruebas} sobre={{ componente: p.id }} />}
    {ecu && <button className="btn ancho" onClick={() => nav.irAPestana('computadora', { ecu: ecu.id, ecuModo: 'pines' })}><Icono de="computadora" />Ver todos sus pines</button>}
    {!!buscables.length && <>
      <h3>¿No funciona?</h3>
      {buscables.map((q) => (
        <button key={q.n} className="btn ancho izq" onClick={() => nav.ir({ capa: { tipo: 'corte', objetivo: { componente: p.id, pin: q.n } } })}>
          {noLeLlega(p, q.n)}<span className="gris">pin {verPin(q.n)}</span>
        </button>
      ))}
    </>}
    {(p.que_es || p.como_funciona) && <><h3>Qué es</h3><p>{p.que_es} {p.como_funciona}</p></>}
    {p.ubicacion && <><p className="con-aire"><b>Dónde está:</b> {p.ubicacion.texto}</p>{p.ubicacion.imagen && <Imagen className="foto-ancha" ruta={p.ubicacion.imagen} alt={`Dónde está ${p.nombre}`} />}</>}
    {barra ? <CablesDeLaBarra pieza={p} /> : !conPines && <PinesYCables pieza={p} />}
    {!!repetidas.length && <>
      <h3>Lo que te pasó en este modelo</h3>
      <ul className="lista">{repetidas.map((f) => <li key={f.causa}><b>{f.causa}</b>, {plural(f.veces, 'vez', 'veces')}.{!!(f.sintomas.length + f.codigos.length) && <span className="gris"> {[...f.sintomas, ...f.codigos].join('; ')}</span>}</li>)}</ul>
    </>}
    {!!p.fallas?.length && <><h3>Fallas conocidas</h3><ul className="lista">{p.fallas.map((f) => <li key={f.sintoma}>{f.sintoma}{f.causa && <span className="gris">. {f.causa}</span>}</li>)}</ul></>}
    {!!p.codigos_falla?.length && <><h3>Códigos del escáner</h3><ul className="lista">{p.codigos_falla.map((f) => <li key={f.codigo}><b className="n">{f.codigo}</b> {f.texto}</li>)}</ul></>}
    <CodigosDeLaPieza pieza={p} />
    {!!p.repuestos?.length && <><h3>Números de repuesto</h3><ul className="lista">{p.repuestos.map((r) => <li key={r.numero}><b className="n">{r.numero}</b> <span className="gris">{r.marca}</span></li>)}</ul></>}
    <NotasDe sobre={{ auto: auto.datos.auto.id, componente: p.id }} />
    <Anotar sobre={{ componente: p.id }} />
  </>;
}

function BotonCable({ cable, desde, pin }: { cable: Cable; desde: Pieza; pin?: string }) {
  const auto = useAuto()!, color = colorDe(cable, useEnsamblado()), o = otraPunta(cable, desde.id, pin), otra = auto.piezas.get(o.componente);
  const sinPin = !otra || otra.tipo === 'alimentacion' || otra.tipo === 'masa' || otra.tipo === 'empalme';
  return (
    <button className="cable" onClick={() => nav.elegir({ tipo: 'cable', id: cable.id })}>
      <Chip color={color} /><span>{nombreColor(color)} <span className="gris">va a {otra?.codigo ?? o.componente}{sinPin ? '' : `, pin ${verPin(o.pin)}`}</span></span>
    </button>
  );
}

function PinesYCables({ pieza: p }: { pieza: Pieza }) {
  const auto = useAuto()!;
  if (!p.pines.length) return null;
  return (
    <><h3>Pines y cables</h3>
      <table><tbody>{p.pines.map((q) => (
        <tr key={q.n}><td>{verPin(q.n)}</td><td>{q.nombre}{cablesDeLaPieza(auto, p.id, q.n).map((c) => <BotonCable key={c.id} cable={c} desde={p} pin={q.n} />)}</td></tr>
      ))}</tbody></table></>
  );
}

function CablesDeLaBarra({ pieza }: { pieza: Pieza }) {
  const cables = cablesDeLaPieza(useAuto()!, pieza.id);
  return cables.length ? <><h3>Qué cuelga de aquí</h3>{cables.map((c) => <BotonCable key={c.id} cable={c} desde={pieza} />)}</> : null;
}

// ---------------------------------------------------------------- Cable

function Parada({ p }: { p: Extract<Paso, { tipo: 'pieza' }> }) {
  const lugar = useEnsamblado();
  return (
    <li className="nodo"><span className="via" />
      <button onClick={() => nav.elegir({ tipo: 'pieza', id: p.pieza.id })}>
        <b>{p.pieza.codigo}</b>{p.pieza.nombre}{typeof p.pieza.amperaje?.valor === 'number' && ` de ${num(p.pieza.amperaje.valor)} A`}
        {p.cuando && <span className="gris"> (pasa {p.cuando})</span>}
        {!!p.otras.length && <span className="gris bloque">También sale de aquí: {p.otras.map((o) => { const c = colorDe(o.cable, lugar); return `cable ${c.base ? nombreColor(c) : 'sin color'} hacia ${o.fin.codigo}, ${enMinuscula(o.fin.nombre)}${o.cuando ? ` (${o.cuando})` : ''}`; }).join('; ')}</span>}
      </button>
    </li>
  );
}

function FichaCable({ cable: k, circuito }: { cable: Cable; circuito: Circuito }) {
  const auto = useAuto()!, lugar = useEnsamblado(), color = colorDe(k, lugar), r = seguir(auto, circuito, k.id);
  const lugares = auto.datos.auto.ensamblado, conLamina = auto.datos.laminas.length > 0;
  const nombre = nombreColor(color);
  return <>
    <Cabeza izq={<Muestra color={color} />} titulo={color.base ? `Cable ${nombre}` : 'Cable sin color cargado'}>
      {typeof k.seccion_mm2?.valor === 'number' && <p className="gris">{num(k.seccion_mm2.valor)} mm²</p>}
    </Cabeza>
    {!!k.variantes?.length && <Aviso>El color cambia según dónde se armó: {lugares.map((e) => `en ${e.pais}, ${nombreColor(colorDe(k, e.id))}`).join('; ')}.</Aviso>}
    <h3>De punta a punta</h3>
    <ul className="camino">{r?.pasos.map((p, i) => {
      if (p.tipo === 'pieza') return <Parada key={i} p={p} />;
      const c = colorDe(p.cable, lugar);
      return (
        <li key={i} className={p.tocado ? 'aqui' : ''}><span className="via" style={tonosVia(c)} />
          {p.tocado ? <span className="tramo">{nombreColor(c)}, el que tocaste</span> : <button className="tramo" onClick={() => nav.elegir({ tipo: 'cable', id: p.cable.id })}>{nombreColor(c)}</button>}
        </li>
      );
    })}</ul>
    <h3>Cuánto confiar</h3>
    <p>De dónde a dónde va</p><Estado de={k.conexion} />
    <p className="con-aire">Color{color.texto_fuente && <span className="gris">, en el diagrama dice «{color.texto_fuente}»</span>}</p><Estado de={color} />
    <button className="btn ancho con-aire" onClick={() => nav.ir({ capa: { tipo: 'revision', cable: k.id } })}>{conLamina ? 'Compararlo con la lámina' : 'Revisarlo contra el diagrama'}</button>
    <NotasDe sobre={{ auto: auto.datos.auto.id, cable: k.id }} />
    <Anotar sobre={{ circuito: circuito.id, cable: k.id }} cable />
  </>;
}

// ---------------------------------------------------------------- Pin de la computadora

export const SENTIDO: Record<SentidoPin, [corto: string, largo: string]> = {
  entrada: ['entra', 'Entra a la computadora'], salida: ['sale', 'Sale de la computadora'], alimentacion: ['12 V', 'Alimentación'],
  referencia_5v: ['5 V', 'Referencia de 5 V'], masa: ['masa', 'Masa'], comunicacion: ['datos', 'Comunicación'], sin_uso: ['libre', 'Sin uso'], desconocido: ['?', 'No se sabe qué es'],
};

function FichaPin({ ecu, conector, n }: { ecu: Ecu; conector: string; n: string }) {
  const auto = useAuto()!, lugar = useEnsamblado();
  const q = ecu.conectores.find((c) => c.id === conector)?.pines.find((x) => x.n === n);
  const cable = [...auto.cables.values()].find(({ cable: c }) => cablesDelPin([c], ecu.componente, n).length);
  const va = q?.va_a && auto.piezas.get(q.va_a.componente);
  if (!q) return <><Cabeza izq={<span className="cod">{n}</span>} titulo="Pin sin cargar"><p className="gris">Conector {conector}</p></Cabeza><p>Todavía no se sabe qué hace este pin.</p><Anotar sobre={{ ecu: ecu.id, componente: ecu.componente, pin: n }} cable /></>;
  const color = cable && colorDe(cable.cable, lugar);
  return <>
    <Cabeza izq={<span className="cod">{n}</span>} titulo={q.senal}><p className="gris">{SENTIDO[q.sentido][1]}, conector {conector}</p></Cabeza>
    {q.sentido === 'referencia_5v' && <Aviso nivel="peligro">Línea de 5 V. No le metas 12 V: puede quemar la computadora.</Aviso>}
    {color && va ? <p><Chip color={color} />Cable {nombreColor(color)}, va a <b>{va.codigo}</b> {enMinuscula(va.nombre)}{q.va_a?.pin && va.tipo !== 'masa' && va.tipo !== 'alimentacion' && va.tipo !== 'empalme' ? `, pin ${verPin(q.va_a.pin)}` : ''}</p>
      : va ? <p>Va a <b>{va.codigo}</b> {enMinuscula(va.nombre)}</p> : null}
    {q.respaldo && <Estado de={q.respaldo} />}
    {cable && <button className="btn lleno ancho con-aire" onClick={() => nav.irAPestana('circuito', { circuito: cable.circuito.id, modo: 'circuito', elegido: { tipo: 'cable', id: cable.cable.id } })}>Verlo en el circuito</button>}
    {va && <button className="btn ancho con-aire" onClick={() => nav.irAPestana('circuito', { ...(cable ? { circuito: cable.circuito.id } : {}), modo: 'circuito', elegido: { tipo: 'pieza', id: va.id } })}>Ver {va.codigo} y qué medir</button>}
    <NotasDe sobre={{ auto: auto.datos.auto.id, ecu: ecu.id, pin: n }} />
    <Anotar sobre={{ ecu: ecu.id, componente: ecu.componente, pin: n }} cable />
  </>;
}

/** Un pin de una computadora que trae solo la lista: qué es, de qué hay que cuidarse y su cable en las láminas. */
function FichaPinSuelto({ pieza, n }: { pieza: Pieza; n: string }) {
  const auto = useAuto()!, { laminas } = auto.datos, q = pieza.pines.find((p) => p.n === n), fuente = fuenteDeLosPines(pieza), en = enQueLaminas(n, pieza, laminas);
  if (!q) return null;
  // Una que agregó él puede ser justo esa: ahí no se puede decir que falta.
  const tabla = pinEnTablas(n, laminas)[0], sinEsquema = !hojasDeLaComputadora(laminas).length && !laminas.some((l) => l.propia);
  return <>
    <Cabeza izq={<span className="cod">{n}</span>} titulo={nombreDelPin(q)}>{FUNCION[q.funcion] && <p className="gris">{FUNCION[q.funcion]}</p>}</Cabeza>
    <Estado de={{ estado: 'sin_verificar', ...(fuente ? { fuentes: [fuente] } : {}) }} />
    {q.funcion === 'referencia_5v' && <Aviso nivel="peligro">Línea de 5 V. No le metas 12 V: puede quemar la computadora.</Aviso>}
    {avisosDelPin(pieza, n).map((a) => <Aviso key={a.texto} nivel={a.nivel}>{a.texto}</Aviso>)}
    <h3>En las láminas</h3>
    {en.map(({ lamina, hay }, i) => (i ? <IrAlCable key={lamina.id} en={lamina} texto={textosDe(lamina)[hay[0]!]!}>{tituloCorto(lamina, laminas)}</IrAlCable> : <CableDelPin key={lamina.id} lamina={lamina} n={hay[0]!} />))}
    {!en.length && <p>{tabla ? 'Su cable no está en los dibujos de este carro.' : sinEsquema ? 'Este carro no trae el esquema de la inyección. Por eso no se ve su cable.' : 'En las láminas de este carro no se lee ese número. Búscalo por el nombre de la pieza.'}</p>}
    {tabla && <><p>La tabla de pines de la lámina dice:</p><FilaDeTabla f={tabla} /></>}
    <NotasDe sobre={{ auto: auto.datos.auto.id, componente: pieza.id, pin: n }} />
    <Anotar sobre={{ componente: pieza.id, pin: n }} cable />
  </>;
}

// ---------------------------------------------------------------- Pieza de la placa

const Respuesta = ({ que, d }: { que: string; d: Dato | undefined }) => <div><span>{que}</span><b>{d && d.estado !== 'no_encontrado' ? String(d.valor ?? 'dudoso') : 'falta'}</b>{d && d.estado !== 'no_encontrado' && <Estado de={d} />}</div>;

function FichaPlaca({ ecu, lado, id }: { ecu: Ecu; lado: number; id: string }) {
  const auto = useAuto()!, z = ecu.placa?.[lado]?.piezas.find((p) => p.id === id);
  if (!z) return null;
  const sobre = { ecu: ecu.id, componente: ecu.componente, pieza_placa: z.id };
  return <>
    <Cabeza izq={z.marcado ? <span className="cod">{z.marcado}</span> : undefined} titulo={z.que_es}>{z.para_que_sirve && <p className="gris">{z.para_que_sirve}</p>}</Cabeza>
    {!!z.pruebas?.length && <><Aviso>En el banco: fuente con límite de corriente, polaridad revisada y masas conectadas.</Aviso><Medir pruebas={z.pruebas} sobre={sobre} /></>}
    <div className="tres"><Respuesta que="¿Hay repuesto?" d={z.hay_repuesto} /><Respuesta que="¿Conviene cambiarla?" d={z.conviene_cambiarla} /><Respuesta que="¿Hay que reprogramar?" d={z.hay_que_reprogramar} /></div>
    <NotasDe sobre={{ auto: auto.datos.auto.id, pieza_placa: z.id }} />
    <Anotar sobre={sobre} />
  </>;
}
