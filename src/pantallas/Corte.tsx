// Buscar un corte midiendo por mitades: la app dice dónde poner la punta y descarta la mitad con cada medida.
import { useMemo, useState } from 'react';
import { nombreColor, colorDe } from '../dominio/colores';
import { caminosHasta, claseDe, empezar, encontrado, faltan, responder, siguiente, sintomas, type Avance, type Camino, type Culpable, type PuntoMedir, type Tramo } from '../dominio/mitades';
import { rango, unidadNormal } from '../dominio/medir';
import { enMinuscula, num, verPin } from '../dominio/textos';
import type { Pieza, PuntoPin } from '../dominio/tipos';
import { redEntera, useAuto } from '../estado/selectores';
import { nav, useEnsamblado, useVista } from '../estado/tienda';
import type { Capa as DatosCapa } from '../estado/tipos';
import { Capa } from './comunes/Capa';
import { Aviso, Chip, Punta } from './comunes/datos';
import { Icono } from './comunes/Icono';

/** El síntoma, con sus palabras. */
export function noLeLlega(pieza: Pieza, pin: string): string {
  if (claseDe(pieza, pin) === 'masa') return 'No tiene buena masa';
  return pieza.pines.find((p) => p.n === pin)?.funcion === 'referencia_5v' ? 'No le llegan los 5 V' : 'No le llega corriente';
}

export function Corte({ capa }: { capa: Extract<DatosCapa, { tipo: 'corte' }> }) {
  const auto = useAuto()!, vista = useVista(), [objetivo, setObjetivo] = useState<PuntoPin | null>(capa.objetivo ?? null), [elegido, setElegido] = useState<number | null>(null);
  const red = useMemo(() => redEntera(auto), [auto]);
  const caminos = useMemo(() => (objetivo ? caminosHasta(red, objetivo) : []), [red, objetivo]);
  const circuito = auto.datos.circuitos.find((c) => c.id === vista.circuito);
  const lista = useMemo(() => { const todos = sintomas(red); const aqui = todos.filter((s) => circuito?.dibujo.piezas.some((p) => p.componente === s.pieza.id)); return aqui.length ? aqui : todos; }, [red, circuito]);
  const pieza = objetivo && auto.piezas.get(objetivo.componente);

  if (!objetivo || !pieza) {
    return (
      <Capa titulo="Buscar un corte" bajada="¿Qué es lo que no funciona?">
        {!lista.length && <p>Este carro todavía no tiene un circuito con el camino completo. Hace falta cargarlo.</p>}
        <div className="hallazgos">{lista.map((s) => (
          <button key={`${s.pieza.id}.${s.pin}`} className="hallazgo" onClick={() => setObjetivo({ componente: s.pieza.id, pin: s.pin })}>
            <span className="cod">{s.pieza.codigo}</span><span><b>{noLeLlega(s.pieza, s.pin)}</b><span className="gris bloque">{s.pieza.nombre}, pin {verPin(s.pin)}</span></span>
          </button>
        ))}</div>
      </Capa>
    );
  }
  const que = `${claseDe(pieza, objetivo.pin) === 'masa' ? 'Masa de' : 'Corriente de'} ${pieza.codigo}, ${enMinuscula(pieza.nombre)}`;
  if (!caminos.length) return <Capa titulo="Buscar un corte" bajada={que}><p>No está cargado el camino completo hasta esta pieza, así que no puedo decir dónde medir. Sigue el cable desde el circuito.</p></Capa>;
  if (caminos.length > 1 && elegido === null) {
    return (
      <Capa titulo="¿Por qué rama seguimos?" bajada={que}>
        <p>Aquí el cable se divide. Elige de dónde le tiene que llegar.</p>
        <div className="hallazgos">{caminos.map((c, i) => <button key={i} className="hallazgo" onClick={() => setElegido(i)}><span className="cod">{c.origen.pieza.codigo}</span><span><b>Desde {enMinuscula(c.origen.pieza.nombre)}</b><span className="gris bloque">pasa por {c.puntos.slice(1, -1).map((p) => p.pieza.codigo).filter((x, j, a) => a.indexOf(x) === j).join(', ') || 'un cable directo'}</span></span></button>)}</div>
      </Capa>
    );
  }
  return <Buscar camino={caminos[elegido ?? 0]!} que={que} />;
}

function Buscar({ camino, que }: { camino: Camino; que: string }) {
  const auto = useAuto()!, [pasos, setPasos] = useState<Avance[]>([empezar(camino)]), avance = pasos.at(-1)!;
  const masa = camino.clase === 'masa', punto = siguiente(camino, avance), hallado = encontrado(camino, avance);
  const contestar = (llega: boolean) => setPasos([...pasos, responder(avance, punto!, llega)]);
  return (
    <Capa titulo="Buscar un corte" bajada={que}>
      {avance.medidos.length === 0 && punto !== null && <p className="gris">Partimos de que en {lugar(camino.objetivo)}, {masa ? 'no hay buena masa' : 'no hay corriente'}. Si no lo mediste, hazlo primero.</p>}
      {punto !== null ? <Paso punto={camino.puntos[punto]!} masa={masa} quedan={faltan(camino, avance)} contestar={contestar} />
        : hallado === 'antes' ? <AntesDelOrigen camino={camino} /> : hallado && <Resultado tramo={hallado} camino={camino} />}
      <ol className="puntos">{camino.puntos.map((p, i) => {
        const medido = avance.medidos.find((m) => m.punto === i), no = i >= avance.no, llega = !no && i <= avance.si;
        return <li key={i} className={`${i === punto ? 'ahora' : ''} ${llega ? 'llega' : no ? 'no' : ''}`}><Icono de={llega ? 'tilde' : no ? 'cerrar' : 'menos'} grueso={3} /><span><b>{p.pieza.codigo}</b> {['alimentacion', 'masa'].includes(p.pieza.tipo) ? enMinuscula(p.pieza.nombre) : `pin ${verPin(p.pin)}`}{medido && <span className="gris"> medido</span>}</span></li>;
      })}</ol>
      {pasos.length > 1 && <div className="fila"><button className="btn ancho" onClick={() => setPasos(pasos.slice(0, -1))}>Me equivoqué</button><button className="btn ancho" onClick={() => setPasos([empezar(camino)])}>Empezar de nuevo</button></div>}
      <p className="gris con-aire">Sirve para un cable cortado o un contacto que no une. {auto.aviso ? auto.aviso : ''}</p>
    </Capa>
  );
}

function Paso({ punto: p, masa, quedan, contestar }: { punto: PuntoMedir; masa: boolean; quedan: number; contestar: (si: boolean) => void }) {
  const auto = useAuto()!, prueba = p.prueba, esperado = prueba?.esperado, conValor = esperado && typeof esperado.valor === 'number';
  const condicion = prueba ? prueba.condicion : p.condiciones.length ? `${p.condiciones.join('. ')}.` : 'No hace falta poner contacto.';
  const es5 = p.pieza.pines.find((x) => x.n === p.pin)?.funcion === 'referencia_5v';
  return (
    <div className="prueba abierta paso"><div className="dentro">
      <p className="gris">{quedan === 1 ? 'Última medida' : `Faltan ${quedan} medidas como mucho`}</p>
      <h3>Mide en {lugar(p)}</h3>
      <p className="gris">{p.pieza.nombre}. {condicion}{prueba && p.condiciones.some((c) => /relé|llave|activad/i.test(c)) ? ` ${p.condiciones.filter((c) => /relé|llave|activad/i.test(c)).join('. ')}.` : ''}</p>
      <div className="puntas"><Punta color="roja" en={{ componente: p.pieza.id, pin: p.pin }} piezas={auto.piezas} /><Punta color="negra" en={{ lugar: 'masa_chasis' }} piezas={auto.piezas} /></div>
      {p.pieza.advertencias?.filter((a) => a.nivel === 'peligro').map((a) => <Aviso key={a.texto} nivel="peligro">{a.texto}</Aviso>)}
      {conValor && !masa && <p>Debe dar <b className="n">{num(esperado.valor as number)} {unidadNormal(esperado.unidad ?? '')}</b>{rango(esperado) ? `, ${rango(esperado)}` : ''}.</p>}
      <p><b>{masa ? '¿Hay continuidad con el chasis?' : es5 ? '¿Están los 5 V?' : '¿Hay corriente?'}</b></p>
      <div className="fila"><button className="btn ancho lleno" onClick={() => contestar(true)}>Sí hay</button><button className="btn ancho" onClick={() => contestar(false)}>No hay</button></div>
    </div></div>
  );
}

/** «K1, pin 86»; en una barra o un punto de masa el pin no dice nada. */
const lugar = (p: PuntoMedir) => (p.pieza.tipo === 'alimentacion' || p.pieza.tipo === 'masa' ? `${p.pieza.codigo}, ${enMinuscula(p.pieza.nombre)}` : `${p.pieza.codigo}, pin ${verPin(p.pin)}`);

function AntesDelOrigen({ camino }: { camino: Camino }) {
  const p = camino.origen.pieza;
  return (
    <div className="prueba abierta paso" role="status"><div className="dentro">
      <p className="gris">Este cable está bien</p>
      <h3>La falla está antes de {p.codigo}, {enMinuscula(p.nombre)}</h3>
      {p.tipo === 'computadora'
        ? <p>De la computadora tampoco sale. Desconecta lo que cuelga de esa línea y mide otra vez: si vuelve, el corto está en el cableado o en un sensor. Si no vuelve, revisa la alimentación y la masa de la computadora.</p>
        : <p>Revisa la batería, los fusibles principales y la llave de contacto.</p>}
      <div className="botonera"><button className="btn" onClick={() => nav.irAPestana('circuito', { modo: 'circuito', elegido: { tipo: 'pieza', id: p.id } })}>Ver {p.codigo} en el circuito</button></div>
    </div></div>
  );
}

function Resultado({ tramo: { culpables, desde, hasta }, camino }: { tramo: Tramo; camino: Camino }) {
  const donde = useEnsamblado(), auto = useAuto()!;
  const cable = culpables.find((c) => c.tipo === 'cable'), pieza = culpables.find((c) => c.tipo === 'pieza');
  const nombre = (c: Culpable) => c.tipo === 'cable' ? `el cable ${nombreColor(colorDe(c.cable, donde))}` : `${c.pieza.codigo}, ${enMinuscula(c.pieza.nombre)}`;
  const texto = culpables.map(nombre).join(', o '), causa = texto.charAt(0).toUpperCase() + texto.slice(1);
  const rele = pieza?.tipo === 'pieza' && pieza.cuando ? pieza.pieza : null;
  const verEn = cable?.tipo === 'cable' ? { tipo: 'cable' as const, id: cable.cable.id } : pieza?.tipo === 'pieza' ? { tipo: 'pieza' as const, id: pieza.pieza.id } : null;
  const circuito = cable?.tipo === 'cable' ? auto.cables.get(cable.cable.id)?.circuito.id : auto.datos.circuitos.find((c) => pieza?.tipo === 'pieza' && c.dibujo.piezas.some((p) => p.componente === pieza.pieza.id))?.id;
  return (
    <div className="prueba abierta paso" role="status"><div className="dentro">
      <p className="gris">La falla está entre {desde.pieza.codigo} y {hasta.pieza.codigo}</p>
      <h3>{causa}</h3>
      {cable?.tipo === 'cable' && <p><Chip color={colorDe(cable.cable, donde)} />Va de {lugar(desde)}, a {lugar(hasta)}. Con la batería desconectada, comprueba la continuidad de punta a punta.</p>}
      {rele && <p>Puede ser el contacto del relé, o que no se esté activando. Escucha si hace clic y mide su bobina.</p>}
      {pieza?.tipo === 'pieza' && pieza.pieza.tipo === 'fusible' && <p>Saca el fusible y míralo. Si está quemado, busca qué lo quemó antes de poner otro.</p>}
      {camino.clase === 'masa' && desde.pieza.tipo === 'masa' && <p>Mira también que el punto de masa esté limpio y apretado.</p>}
      <div className="botonera">
        {verEn && <button className="btn" onClick={() => nav.irAPestana('circuito', { modo: 'circuito', ...(circuito ? { circuito } : {}), elegido: verEn })}>Verlo en el circuito</button>}
        <button className="btn lleno" onClick={() => nav.ir({ capa: { tipo: 'nota', clase: 'falla_resuelta', sobre: { componente: pieza?.tipo === 'pieza' ? pieza.pieza.id : camino.objetivo.pieza.id, ...(cable?.tipo === 'cable' ? { cable: cable.cable.id } : {}) }, causa } })}>Era esto: anotarlo</button>
      </div>
    </div></div>
  );
}
