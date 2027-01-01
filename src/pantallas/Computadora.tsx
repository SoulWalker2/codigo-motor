// Reconocer la computadora que tiene en la mano, ver sus pines, abrirla y darla vuelta.
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { buscarEtiqueta, parecenNumeros, proponerDesdeFoto, verNumero } from '../dominio/etiqueta';
import { zonaCercana, RADIO_DEDO } from '../dominio/geometria';
import { hojasDeLaComputadora } from '../dominio/laminas';
import { computadoraConPines, filtrarPines, fuenteDeLosPines, porConector } from '../dominio/pinesComputadora';
import { sinAcentos } from '../dominio/textos';
import type { Ecu, Evento, Pieza } from '../dominio/tipos';
import { ecusPropias, type EcuPropia } from '../estado/ecuPropia';
import { useAuto, useVigentes } from '../estado/selectores';
import { abrirAuto, contarError, imagenes, nav, useTienda, useVista } from '../estado/tienda';
import { LectorCodigos } from './LectorCodigos';
import { Caja3D, MEDIDAS } from './Caja3D';
import { SENTIDO } from './Ficha';
import { FilaHoja } from './Laminas';
import { Aviso, Estado, Partes, Plegado, plural } from './comunes/datos';
import { FilaPin } from './comunes/FilaPin';
import { BotonesFoto } from './comunes/Fotos';
import { Icono } from './comunes/Icono';
import { Imagen } from './comunes/Imagen';
import { fichaAlCostado } from './comunes/pantalla';

export function Computadora() {
  const auto = useAuto(), vista = useVista(), propias = ecusPropias(useVigentes(), auto?.datos.auto.id ?? null);
  const ecus = auto?.datos.ecus ?? [], ecu = ecus.find((e) => e.id === vista.ecu) ?? ecus[0];
  const pieza = ecu && auto?.piezas.get(ecu.componente), conPines = ecu ? undefined : computadoraConPines(auto?.datos.componentes ?? []), ref = useRef<HTMLElement>(null), clave = JSON.stringify(vista.elegido);
  // En el teléfono la ficha tapa la mitad de abajo: sube el conector o la placa para que se vea lo elegido.
  useEffect(() => {
    if (clave === 'null') return;
    ref.current?.querySelector('.pin-suelto[aria-current="true"]')?.scrollIntoView({ block: fichaAlCostado() ? 'nearest' : 'start' });
    ref.current?.querySelector('.pin[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    if (!fichaAlCostado()) ref.current?.querySelector('.placa, .conector, .escena')?.scrollIntoView({ block: 'start' });
  }, [clave]);
  return (
    <section className="vista" ref={ref}><div className="hoja">
      {ecus.length > 1 && <select className="elegir" aria-label="Elegir computadora" value={ecu!.id} onChange={(e) => nav.irAPestana('computadora', { ecu: e.target.value })}>{ecus.map((e) => <option key={e.id} value={e.id}>{e.marca} {e.familia}</option>)}</select>}
      {ecu ? <>
        <div><h2>{pieza?.nombre ?? 'Computadora'}</h2><p className="gris">{ecu.marca} {ecu.familia}. {ecu.numeros.length === 1 ? `Número ${verNumero(ecu.numeros[0]!)}` : plural(ecu.numeros.length, 'número de pieza', 'números de pieza')}</p></div>
        <Partes que="Qué ver" valor={vista.ecuModo} opciones={[['pines', 'Pines'], ['placa', 'Por dentro'], ['girar', 'Girar']]} elegir={(ecuModo) => nav.irAPestana('computadora', { ecuModo })} />
        {vista.ecuModo === 'pines' && <Pines ecu={ecu} />}
        {vista.ecuModo === 'placa' && <Placa ecu={ecu} />}
        {vista.ecuModo === 'girar' && <Girar key={ecu.id} ecu={ecu} />}
      </> : conPines ? <PinesSueltos key={auto!.fila.clave} pieza={conPines} /> : (
        <div className="tarjeta"><h2>{auto ? 'Falta la computadora de este carro' : 'Elige un carro'}</h2><p>{auto ? 'Si la tienes en la mano, sácale fotos desde aquí. Se ven enseguida y salen en el archivo que exportas.' : 'También puedes buscar una computadora por su etiqueta aquí abajo.'}</p></div>
      )}
      {auto && !ecu && <EnLasLaminas />}
      <Identificar />
      {propias.map((p) => <Propia key={p.evento.id} propia={p} />)}
      <button className="btn ancho" onClick={() => nav.ir({ capa: { tipo: 'nueva-ecu' } })}><Icono de="camara" />Cargar una computadora</button>
    </div></section>
  );
}

// ---------------------------------------------------------------- Girar

const Modelo3D = lazy(() => import('./Modelo3D'));

/** En 3D si el aparato puede, y si no, la caja simple. */
function Girar({ ecu }: { ecu: Ecu }) {
  const auto = useAuto()!, { elegido } = useVista(), [simple, setSimple] = useState(false);
  const fotos = useMemo(() => Object.fromEntries((ecu.fotos ?? []).map((f) => [f.cara, f.imagen])), [ecu]), conectores = useMemo(() => ecu.conectores.map((k) => ({ id: k.id, filas: k.filas, libres: new Set(k.pines.filter((p) => p.sentido === 'sin_uso').map((p) => p.n)) })), [ecu]);
  const lado = ecu.placa?.[0], marca = `${ecu.marca} ${ecu.familia}`, caja = <Caja3D marca={marca} numero={ecu.numeros[0] ?? ''} conector={ecu.conectores.map((c) => c.id).join(' y ')} medidas={ecu.medidas_mm} fotos={fotos} />;
  if (simple) return caja;
  return (
    <Suspense fallback={<div className="escena"><p className="gris">Armando la computadora…</p></div>}>
      <Modelo3D nombre={marca} etiqueta={[verNumero(ecu.numeros[0] ?? ''), marca].filter(Boolean)} medidas={ecu.medidas_mm ?? MEDIDAS} conectores={conectores} fotos={fotos} placa={lado ? { imagen: lado.imagen, piezas: lado.piezas } : null} clave={auto.fila.clave}
        elegido={elegido?.tipo === 'pin' && elegido.ecu === ecu.id ? { tipo: 'pin', conector: elegido.conector, n: elegido.n } : elegido?.tipo === 'placa' && elegido.lado === 0 ? { tipo: 'placa', id: elegido.id } : null}
        alTocar={(t) => nav.elegir(t.tipo === 'pin' ? { ...t, ecu: ecu.id } : { ...t, ecu: ecu.id, lado: 0 })} alFallar={() => setSimple(true)} />
    </Suspense>
  );
}

// ---------------------------------------------------------------- Pines

function Pines({ ecu }: { ecu: Ecu }) {
  const { elegido } = useVista(), [filtro, setFiltro] = useState('');
  const abrir = (conector: string, n: string) => nav.elegir({ tipo: 'pin', ecu: ecu.id, conector, n });
  const f = sinAcentos(filtro.trim());
  return <>{ecu.conectores.map((k) => {
    const pines = new Map(k.pines.map((p) => [p.n, p])), largo = Math.max(...k.filas.map((x) => x.length));
    const lista = k.pines.filter((p) => p.sentido !== 'sin_uso' && (!f || p.n === f || sinAcentos(`${p.senal} ${SENTIDO[p.sentido].join(' ')}`).includes(f)));
    return (
      <div key={k.id} className="grupo">
        <p className="gris">Conector {k.id}, de {k.vias} vías, visto de frente a la computadora{largo > 8 ? '. Desliza para ver los demás' : ''}</p>
        <div className={`conector ${largo > 8 ? 'largo' : ''}`}>
          {k.filas.map((fila, i) => (
            <div key={i}>{fila.map((n) => {
              const p = pines.get(n), sentido = p?.sentido ?? 'desconocido';
              return <button key={n} className={`pin ${sentido === 'sin_uso' ? 'libre' : ''}`} aria-pressed={elegido?.tipo === 'pin' && elegido.n === n && elegido.conector === k.id} onClick={() => abrir(k.id, n)}><i className="oculto">Pin </i><b>{n}</b> <span>{SENTIDO[sentido][0]}</span><i className="oculto">, {p?.senal ?? 'sin cargar'}</i></button>;
            })}</div>
          ))}
        </div>
        {k.pines.length > 8 && <input className="campo" type="search" placeholder="Buscar un pin o una señal" aria-label="Buscar un pin o una señal" value={filtro} onChange={(e) => setFiltro(e.target.value)} />}
        <div className="hallazgos">{lista.map((p) => <button key={p.n} className="hallazgo" onClick={() => abrir(k.id, p.n)}><span className="cod">{p.n}</span><span><b>{p.senal}</b><span className="gris bloque">{SENTIDO[p.sentido][1]}</span></span></button>)}</div>
        {!lista.length && <p className="gris">Ningún pin con «{filtro}».</p>}
      </div>
    );
  })}</>;
}

// ---------------------------------------------------------------- Pines, sin el conector

const DE_ENTRADA = 20;
/** Los pines que copió alguien de un pinout: se sabe qué hace cada uno, y no cómo es el conector. */
function PinesSueltos({ pieza }: { pieza: Pieza }) {
  const { elegido } = useVista(), [filtro, setFiltro] = useState(''), [todos, setTodos] = useState<string[]>([]), fuente = fuenteDeLosPines(pieza), avisos = pieza.advertencias ?? [];
  const peligro = avisos.filter((a) => a.nivel === 'peligro'), cuidado = avisos.filter((a) => a.nivel !== 'peligro'), quedan = filtrarPines(pieza.pines, filtro), n = elegido?.tipo === 'pin' ? elegido.n : null;
  return <>
    <div><h2>{pieza.nombre}</h2><p className="gris">{plural(pieza.pines.length, 'pin', 'pines')}</p><Estado de={{ estado: 'sin_verificar', ...(fuente ? { fuentes: [fuente] } : {}) }} /></div>
    {peligro.map((a) => <Aviso key={a.texto} nivel="peligro">{a.texto}</Aviso>)}
    {!!cuidado.length && <div className="tarjeta"><Plegado titulo={`Antes de usarlos: ${plural(cuidado.length, 'aviso', 'avisos')}`}>{cuidado.map((a) => <Aviso key={a.texto}>{a.texto}</Aviso>)}</Plegado></div>}
    <div className="tarjeta de-pines">
      {/* Al escribir, el campo va arriba de todo: con el teclado abierto queda poco lugar para ver lo que encuentra. */}
      <input className="campo" type="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck={false} placeholder="A12, inyector, 5 V, masa…" aria-label="Buscar un pin o una señal" value={filtro} onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'start' })} onChange={(e) => setFiltro(e.target.value)} />
      {porConector(quedan).map(({ conector, pines }) => {
        // Una lista de cien no se recorre: se busca. Se ve el comienzo, y el resto si se pide.
        const entera = Boolean(filtro.trim()) || todos.includes(conector) || pines.length <= DE_ENTRADA + 5, corta = entera ? pines : pines.slice(0, DE_ENTRADA);
        return (
          <section key={conector}><h3>{conector ? `Conector ${conector}` : 'Pines'}</h3>
            <div className="hallazgos">{corta.map((p) => <FilaPin key={p.n} pin={p} pieza={pieza} abrir={nav.elegir} elegido={p.n === n} />)}</div>
            {!entera && <button className="btn ancho con-aire" onClick={() => setTodos([...todos, conector])}>Ver los {pines.length} del conector {conector}</button>}
          </section>
        );
      })}
      {!quedan.length && <p>Ningún pin con «{filtro.trim()}».</p>}
    </div>
  </>;
}

/** Las láminas donde está dibujada. */
function EnLasLaminas() {
  const grupos = hojasDeLaComputadora(useAuto()!.datos.laminas);
  return grupos.map((g) => <div key={g.nombre} className="tarjeta de-laminas"><h2>En las láminas</h2>{g.carros && <p className="gris">Para {g.carros}</p>}{g.hojas.map((h) => <FilaHoja key={h.partes[0]!.id} hoja={h} carros={g.carros} />)}</div>);
}

// ---------------------------------------------------------------- Placa

export interface ZonaPlaca { id: string; x: number; y: number; w: number; h: number; que_es: string; marcado?: string }

/** La foto de la placa con sus piezas. Las chicas se eligen por cercanía al dedo, como los cables. */
export function FotoPlaca({ imagen, zonas, elegida, alTocar }: { imagen: string; zonas: ZonaPlaca[]; elegida?: string | undefined; alTocar: (id: string) => void }) {
  return (
    <div className="placa" onClick={(e) => {
      const r = e.currentTarget.getBoundingClientRect(), z = zonaCercana(zonas, e.clientX - r.left, e.clientY - r.top, r.width, r.height, RADIO_DEDO);
      if (z) alTocar(z.id);
    }}>
      <Imagen ruta={imagen} alt="Foto de la placa" />
      {zonas.map((z) => <button key={z.id} aria-label={`${z.marcado ?? ''} ${z.que_es}`.trim()} aria-pressed={elegida === z.id} style={{ left: `${z.x * 100}%`, top: `${z.y * 100}%`, width: `${z.w * 100}%`, height: `${z.h * 100}%` }} onClick={(e) => { if (!e.detail) { e.stopPropagation(); alTocar(z.id); } }} />)}
    </div>
  );
}

function Placa({ ecu }: { ecu: Ecu }) {
  const { elegido } = useVista(), lados = ecu.placa ?? [], [cual, setCual] = useState(0), lado = lados[cual];
  if (!lado) return <div className="tarjeta"><p>Todavía no hay fotos de la placa. Si la abres, sácale una foto de cada lado con «Cargar una computadora».</p></div>;
  return <>
    {lados.length > 1 && <Partes que="Lado de la placa" valor={String(cual)} opciones={lados.map((l, i) => [String(i), `Lado ${l.cara}`])} elegir={(v) => setCual(Number(v))} />}
    <FotoPlaca imagen={lado.imagen} zonas={lado.piezas} elegida={elegido?.tipo === 'placa' ? elegido.id : undefined} alTocar={(id) => nav.elegir({ tipo: 'placa', ecu: ecu.id, lado: cual, id })} />
    <p className="gris">Lado {lado.cara}. Toca una pieza de la placa.</p>
    <div className="hallazgos">{lado.piezas.map((z) => <button key={z.id} className="hallazgo" onClick={() => nav.elegir({ tipo: 'placa', ecu: ecu.id, lado: cual, id: z.id })}><span className="cod">{z.marcado ?? '?'}</span><span><b>{z.que_es}</b></span></button>)}</div>
  </>;
}

// ---------------------------------------------------------------- ¿Cuál tienes en la mano?

function Identificar() {
  const filas = useTienda((s) => s.filas), plataforma = useTienda((s) => s.plataforma);
  const [texto, setTexto] = useState(''), [buscado, setBuscado] = useState<string | null>(null), [leido, setLeido] = useState<{ propuestas: ReturnType<typeof proponerDesdeFoto>; sueltos: string[] } | null>(null);
  const [leyendo, setLeyendo] = useState(false), [camara, setCamara] = useState(false);
  // Busca en todos los carros: la computadora que llega sola no dice de cuál es.
  const todas = useMemo(() => filas.flatMap((f) => f.contenido.ecus), [filas]), deQuien = useMemo(() => new Map(filas.flatMap((f) => f.contenido.ecus.map((e) => [e, f] as const))), [filas]);
  const hay = buscado === null ? [] : buscarEtiqueta(buscado, todas);
  const buscar = (t: string) => { setTexto(t); setBuscado(t); };
  const abrir = (ecu: Ecu) => { const f = deQuien.get(ecu)!; void abrirAuto(f.id, { pestana: 'computadora', ecu: ecu.id, ecuModo: 'pines' }); };

  const leerFoto = async (ruta: string) => {
    setLeyendo(true);
    try {
      const url = await imagenes.foto(ruta), foto = await (await fetch(url!)).blob();
      const { renglones, codigos } = await plataforma.leerEtiqueta!(foto), todo = [...codigos, ...renglones];
      setLeido({ propuestas: proponerDesdeFoto(todo, todas), sueltos: parecenNumeros(todo) });
    } catch (e) { await contarError(e, 'No se pudo leer la foto.'); } finally { setLeyendo(false); }
  };
  return (
    <form className="tarjeta" data-etiqueta onSubmit={(e) => { e.preventDefault(); setBuscado(texto); }}>
      <label htmlFor="etiqueta"><b>¿Cuál tienes en la mano?</b><span className="gris bloque">Escribe lo que se lea en la etiqueta y pon ? donde esté borrado.</span></label>
      <div className="fila"><input className="campo" id="etiqueta" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="03? 906 032 A?" autoComplete="off" autoCapitalize="characters" spellCheck={false} /><button className="btn lleno">Buscar</button></div>
      {plataforma.escanear && <button type="button" className="btn ancho" onClick={() => setCamara(true)}><Icono de="codigo" />Leer el código de barras o QR</button>}
      {plataforma.leerEtiqueta && <><BotonesFoto texto="Foto de la etiqueta" alTener={([r]) => { if (r) void leerFoto(r); }} />{leyendo && <p className="gris" role="status">Leyendo la etiqueta…</p>}</>}
      {leido && !leyendo && (
        <div className="leido"><p><b>{leido.propuestas.length ? 'En la foto se lee algo parecido a:' : leido.sueltos.length ? 'En la foto se leen estos números:' : 'No se pudo leer ningún número en esa foto. Escríbelo a mano.'}</b></p>
          {[...new Set([...leido.propuestas.map((p) => p.numero), ...leido.sueltos])].slice(0, 6).map((n) => <button key={n} type="button" className="btn" onClick={() => buscar(n)}>{verNumero(n)}</button>)}
          {!!(leido.propuestas.length + leido.sueltos.length) && <p className="gris">Compara con la etiqueta y toca el correcto. La foto se puede equivocar.</p>}</div>
      )}
      {buscado !== null && (hay.length ? (
        <div role="status"><p className="con-aire">{hay.length === 1 ? 'Puede ser:' : `Pueden ser ${hay.length}:`}</p>
          <div className="hallazgos">{hay.map((c) => <button key={`${c.ecu.id}${c.numero}`} type="button" className="hallazgo" onClick={() => abrir(c.ecu)}><span><b className="n grande">{verNumero(c.numero)}</b><span className="gris bloque">{c.ecu.marca} {c.ecu.familia}, {deQuien.get(c.ecu)!.contenido.auto.marca} {deQuien.get(c.ecu)!.contenido.auto.modelo}</span></span></button>)}</div>
          {hay.length > 1 && <p className="gris con-aire">Ojo: dos números casi iguales pueden no ser intercambiables.</p>}</div>
      ) : <p className="con-aire" role="status">{buscado.replace(/[^a-z0-9]/gi, '').length < 2 ? 'Escribe por lo menos dos letras o números.' : 'Ninguna coincide. Cárgala con «Cargar una computadora» y sale en el archivo que exportas.'}</p>)}
      {camara && <LectorCodigos alLeer={(t) => { setCamara(false); buscar(t); }} cerrar={() => setCamara(false)} />}
    </form>
  );
}

function Propia({ propia: { evento, ecu } }: { propia: { evento: Evento; ecu: EcuPropia } }) {
  const [lado, setLado] = useState(0), l = ecu.placa[lado], [elegida, setElegida] = useState<string>(), z = l?.piezas.find((p) => p.id === elegida);
  return (
    <article className="tarjeta"><h2>{ecu.marca || 'Computadora'} {ecu.familia}</h2><p className="gris">Cargada por ti. {ecu.numeros.map(verNumero).join(', ') || 'Sin número todavía'}</p>
      {Object.keys(ecu.fotos).some((c) => c !== 'etiqueta') && <Caja3D marca={`${ecu.marca} ${ecu.familia}`} numero={ecu.numeros[0] ?? ''} conector="" medidas={ecu.medidas_mm} fotos={ecu.fotos} />}
      {ecu.fotos.etiqueta && <Imagen className="foto-ancha" ruta={ecu.fotos.etiqueta} alt="Etiqueta" />}
      {ecu.placa.length > 1 && <Partes que="Lado de la placa" valor={String(lado)} opciones={ecu.placa.map((x, i) => [String(i), `Lado ${x.cara}`])} elegir={(v) => { setLado(Number(v)); setElegida(undefined); }} />}
      {l && <FotoPlaca imagen={l.imagen} zonas={l.piezas} elegida={elegida} alTocar={setElegida} />}
      {z && <p className="con-aire"><b>{z.marcado} {z.que_es}</b> {z.para_que_sirve}</p>}
      <button className="btn ancho con-aire" onClick={() => nav.ir({ capa: { tipo: 'nueva-ecu', evento: evento.id } })}>Seguir cargándola</button></article>
  );
}
