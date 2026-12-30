import { useEffect, useMemo, useRef, useState } from 'react';
import { buscar, listaDePiezas, type Hallazgo } from '../dominio/buscar';
import { buscarCodigos, leerCodigo } from '../dominio/codigos';
import { colorDe, nombreColor } from '../dominio/colores';
import { nombreAuto, verPin } from '../dominio/textos';
import { buscarEnLaminas } from '../dominio/textosLamina';
import type { Cable, Contenido } from '../dominio/tipos';
import { useAuto } from '../estado/selectores';
import { abrirAuto, nav, useEnsamblado, useTienda } from '../estado/tienda';
import type { Elegido, Vista } from '../estado/tipos';
import { FilaCodigo, TarjetaCodigo } from './Codigo';
import { irATexto, queEs } from './FichaTexto';
import { Capa } from './comunes/Capa';
import { Chip, Plegado, plural } from './comunes/datos';
import { FilaPieza } from './comunes/FilaPieza';

const DE_ENTRADA = 30;

/** A dónde lleva cada resultado: a su circuito si está dibujado, y si no a la ficha igual. */
function destino(d: Contenido, elegido: Elegido): Partial<Vista> {
  const circuito = d.circuitos.find((c) => (elegido.tipo === 'cable' ? c.cables.some((k) => k.id === elegido.id) : elegido.tipo === 'pieza' && c.dibujo.piezas.some((p) => p.componente === elegido.id)));
  return { modo: 'circuito', elegido, ...(circuito ? { circuito: circuito.id } : {}) };
}

function Resultado({ h, datos, lugar, abrir }: { h: Hallazgo; datos: Contenido; lugar: string | null; abrir: (e: Elegido) => void }) {
  if (h.tipo === 'cable') return <FilaCable cable={h.cable} datos={datos} lugar={lugar} abrir={abrir} />;
  if (h.tipo === 'pin') {
    const ecu = datos.ecus.find((e) => e.componente === h.pieza.id), conector = ecu?.conectores.find((c) => c.pines.some((p) => p.n === h.pin.n));
    return (
      <button className="hallazgo" onClick={() => abrir(ecu && conector ? { tipo: 'pin', ecu: ecu.id, conector: conector.id, n: h.pin.n } : { tipo: 'pieza', id: h.pieza.id })}>
        <span className="cod">{verPin(h.pin.n)}</span><span><b>Pin {verPin(h.pin.n)} de {h.pieza.codigo}</b><span className="gris bloque">{h.pin.nombre ?? h.pieza.nombre}</span></span>
      </button>
    );
  }
  return <FilaPieza pieza={h.pieza} abrir={abrir} />;
}

function FilaCable({ cable: c, datos, lugar, abrir }: { cable: Cable; datos: Contenido; lugar: string | null; abrir: (e: Elegido) => void }) {
  const cod = (id: string) => datos.componentes.find((p) => p.id === id)?.codigo ?? id, color = colorDe(c, lugar);
  return (
    <button className="hallazgo" onClick={() => abrir({ tipo: 'cable', id: c.id })}>
      <Chip color={color} /><span><b>Cable {nombreColor(color)}</b><span className="gris bloque">de {cod(c.de.componente)}, pin {verPin(c.de.pin)}, a {cod(c.a.componente)}, pin {verPin(c.a.pin)}</span></span>
    </button>
  );
}

export function Buscador({ inicial = '' }: { inicial?: string | undefined }) {
  const auto = useAuto(), filas = useTienda((s) => s.filas), lugar = useEnsamblado(), [texto, setTexto] = useState(inicial), ref = useRef<HTMLInputElement>(null);
  // Si ya viene escrito, es para leer: no hace falta el teclado.
  useEffect(() => { if (!inicial) ref.current?.focus(); }, [inicial]);
  const codigo = useMemo(() => leerCodigo(texto), [texto]);
  const aqui = useMemo(() => (auto && !codigo?.dato ? buscar(texto, auto.datos, lugar) : []), [texto, auto, lugar, codigo]);
  // Si en este auto no hay nada, mira en los otros: a veces se busca con el auto equivocado abierto.
  const otros = useMemo(() => (texto.trim() && !aqui.length && !codigo ? filas.filter((f) => f.id !== auto?.fila.id).map((f) => ({ f, r: buscar(texto, f.contenido, null).slice(0, 5) })).filter((x) => x.r.length) : []), [texto, aqui, filas, auto, codigo]);
  const codigos = useMemo(() => (codigo ? [] : buscarCodigos(texto)), [texto, codigo]);
  const enLaminas = useMemo(() => (auto && !codigo?.dato ? buscarEnLaminas(texto, auto.datos.laminas) : []), [texto, auto, codigo]);
  const abrir = (e: Elegido) => nav.irAPestana(e.tipo === 'pin' ? 'computadora' : 'circuito', e.tipo === 'pin' ? { elegido: e, ecu: e.ecu, ecuModo: 'pines' } : destino(auto!.datos, e));
  return (
    <Capa titulo="Buscar" bajada={auto ? `En ${nombreAuto(auto.datos.auto)}` : 'En todos los carros'} clase="buscador">
      <input ref={ref} className="campo" type="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck={false} placeholder="G28, bulbo, verde, 53, P0321…" aria-label="Qué buscas" value={texto} onChange={(e) => setTexto(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && aqui[0]) document.querySelector<HTMLButtonElement>('.hallazgo')?.click(); }} />
      <div className="hallazgos">
        {codigo && <TarjetaCodigo leido={codigo} abrir={abrir} />}
        {!texto.trim() && auto && listaDePiezas(auto.datos.componentes).map((p) => <FilaPieza key={p.id} pieza={p} abrir={abrir} />)}
        {auto && aqui.slice(0, DE_ENTRADA).map((h) => <Resultado key={h.tipo === 'cable' ? `c${h.cable.id}` : h.tipo === 'pin' ? `n${h.pieza.id}.${h.pin.n}` : `p${h.pieza.id}`} h={h} datos={auto.datos} lugar={lugar} abrir={abrir} />)}
        {!!enLaminas.length && <div><h3>En las láminas</h3>{enLaminas.slice(0, DE_ENTRADA).map((h) => {
          const que = queEs(h.t, auto!.datos.laminas)?.que, corto = h.t.length < 12;
          return <button key={`${h.lamina.id} ${h.n}`} className="hallazgo" onClick={() => irATexto(h.lamina, h.n)}>{corto && <span className="cod">{h.t}</span>}<span>{(que || !corto) && <b>{que ?? h.t}</b>}<span className="gris bloque">{h.lamina.titulo}{h.veces > 1 && `, ${h.veces} veces`}</span></span></button>;
        })}</div>}
        {otros.map(({ f, r }) => <div key={f.clave}><h3>En {nombreAuto(f.contenido.auto)}</h3>{r.map((h, i) => <Resultado key={i} h={h} datos={f.contenido} lugar={null} abrir={(e) => void abrirAuto(f.id, e.tipo === 'pin' ? { pestana: 'computadora', elegido: e, ecu: e.ecu } : destino(f.contenido, e))} />)}</div>)}
        {!!codigos.length && (
          <Plegado key={aqui.length || otros.length ? 'con' : 'sin'} abierto={!aqui.length && !otros.length} titulo={plural(codigos.length, 'código del escáner', 'códigos del escáner')}>
            {codigos.map((c) => <FilaCodigo key={c.codigo} codigo={c} abrir={() => setTexto(c.codigo)} />)}
          </Plegado>
        )}
        {texto.trim() && !aqui.length && !otros.length && !codigo && !codigos.length && !enLaminas.length && (
          <div className="tarjeta"><p>No encontré «{texto.trim()}». Prueba con el código del diagrama, el nombre del taller, el color del cable o el número del pin.</p>
            <button className="btn ancho" onClick={() => nav.ir({ capa: { tipo: 'nota', clase: 'pedido_dato', sobre: {}, causa: texto.trim() } })}>Pedir este dato</button></div>
        )}
      </div>
    </Capa>
  );
}
