// Cargar una computadora desde el teléfono: la etiqueta, las seis caras y los dos lados de la placa.
// Todo sale en la exportación y se ve enseguida en la app. Se puede hacer de a partes.
import { useEffect, useState } from 'react';
import { medidas } from '../datos/fotos';
import { parecenNumeros, limpiarEtiqueta, verNumero } from '../dominio/etiqueta';
import type { Caja } from '../dominio/geometria';
import type { Cara } from '../dominio/tipos';
import { useBorrador } from '../estado/borrador';
import { ECU_VACIA, ecuDe, fotosDeEcu, type EcuPropia, type PiezaPropia, type SiNoNoSe } from '../estado/ecuPropia';
import { useAuto } from '../estado/selectores';
import { anotar, avisar, contarError, imagenes, nav, useTienda } from '../estado/tienda';
import type { Capa as DatosCapa } from '../estado/tipos';
import { Marcador, enPartes } from './MarcarZona';
import { Capa } from './comunes/Capa';
import { Partes } from './comunes/datos';
import { BotonesFoto } from './comunes/Fotos';
import { Icono } from './comunes/Icono';
import { Imagen } from './comunes/Imagen';

const CARAS: [Exclude<Cara, 'etiqueta'>, string, string][] = [
  ['frente', 'Frente', 'La cara de los conectores'], ['atras', 'Atrás', 'La de enfrente a los conectores'], ['arriba', 'Arriba', 'La tapa'],
  ['abajo', 'Abajo', 'La base'], ['izquierda', 'Izquierda', 'Mirando los conectores de frente'], ['derecha', 'Derecha', 'Mirando los conectores de frente'],
];

export function NuevaEcu({ capa }: { capa: Extract<DatosCapa, { tipo: 'nueva-ecu' }> }) {
  const auto = useAuto(), plataforma = useTienda((s) => s.plataforma), anterior = useTienda((s) => s.eventos.find((e) => e.id === capa.evento));
  const [e, setE, quitar, listo] = useBorrador<EcuPropia>(`ecu:${capa.evento ?? 'nueva'}`, (anterior && ecuDe(anterior)) ?? ECU_VACIA);
  const [lado, setLado] = useState<number | null>(null), [error, setError] = useState(''), [sugeridos, setSugeridos] = useState<string[]>([]);
  if (!listo) return <Capa titulo="Cargar una computadora"><p className="gris">Abriendo…</p></Capa>;
  const poner = (c: Partial<EcuPropia>) => { setE((a) => ({ ...a, ...c })); setError(''); };

  const ponerFoto = async (cara: Cara, ruta: string) => {
    setE((a) => ({ ...a, fotos: { ...a.fotos, [cara]: ruta } }));
    if (cara !== 'etiqueta' || !plataforma.leerEtiqueta) return;
    try {
      const url = await imagenes.foto(ruta), r = await plataforma.leerEtiqueta(await (await fetch(url!)).blob());
      setSugeridos(parecenNumeros([...r.codigos, ...r.renglones]).slice(0, 5));
    } catch { /* si no se puede leer, se escribe a mano */ }
  };
  const guardar = async () => {
    const limpia: EcuPropia = { ...e, marca: e.marca.trim(), familia: e.familia.trim(), numeros: e.numeros.map(limpiarEtiqueta).filter(Boolean) };
    const fotos = fotosDeEcu(limpia);
    if (!fotos.length && !limpia.numeros.length) { setError('Pon por lo menos una foto o el número de la etiqueta.'); return; }
    try {
      await anotar({ tipo: auto ? 'correccion' : 'nota', deEsteAuto: Boolean(auto), texto: `Computadora ${[limpia.marca, limpia.familia, ...limpia.numeros].filter(Boolean).join(' ') || 'sin número'}, cargada desde el ${plataforma.equipo === 'telefono' ? 'teléfono' : 'taller'}.`,
        propuesta: { campo: 'ecu', valor: limpia }, fotos, ...(auto ? { sobre: {} } : {}), ...(anterior ? { reemplaza: anterior.id } : {}) });
      await quitar();
      nav.cerrarCapa();
      avisar('Guardada. Ya se ve en Computadora y sale en el archivo que exportas.');
    } catch (x) { await contarError(x, 'No se pudo guardar.'); }
  };

  if (lado !== null && e.placa[lado]) {
    return <PiezasDePlaca lado={e.placa[lado]} poner={(piezas) => setE((a) => ({ ...a, placa: a.placa.map((l, i) => (i === lado ? { ...l, piezas } : l)) }))} volver={() => setLado(null)} />;
  }
  return (
    <Capa titulo="Cargar una computadora" bajada="Puedes hacerlo de a partes: lo que pongas queda guardado." pie={<><button className="btn lleno ancho" onClick={() => void guardar()}>Guardar</button></>}>
      <div className="formulario">
        <h3>1. La etiqueta</h3>
        {e.fotos.etiqueta && <Imagen className="foto-ancha" ruta={e.fotos.etiqueta} alt="Etiqueta" />}
        <BotonesFoto texto={e.fotos.etiqueta ? 'Sacar otra' : 'Foto de la etiqueta'} alTener={([r]) => { if (r) void ponerFoto('etiqueta', r); }} />
        {!!sugeridos.length && <div className="leido"><p><b>En la foto se lee:</b> <span className="gris">toca el que sea correcto</span></p>{sugeridos.map((n) => <button key={n} className="btn" onClick={() => { poner({ numeros: [...new Set([...e.numeros, limpiarEtiqueta(n)])] }); setSugeridos(sugeridos.filter((x) => x !== n)); }}>{n}</button>)}</div>}
        <label className="campo-con-nombre"><b>Números</b><span className="gris">El de Volkswagen y el del fabricante, separados por una coma. Pon ? donde no se lea.</span>
          <input className="campo n" value={e.numeros.map(verNumero).join(', ')} onChange={(x) => poner({ numeros: x.target.value.split(',').map((n) => n.replace(/^\s/, '').toUpperCase()) })} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="032 906 032 AA" /></label>
        <div className="fila"><label className="campo-con-nombre"><b>Marca</b><input className="campo" value={e.marca} onChange={(x) => poner({ marca: x.target.value })} placeholder="Bosch" /></label>
          <label className="campo-con-nombre"><b>Modelo</b><input className="campo" value={e.familia} onChange={(x) => poner({ familia: x.target.value })} placeholder="ME7.5.10" /></label></div>

        <h3>2. Las seis caras</h3>
        <p className="gris">Con estas fotos se puede girar en la pantalla. Que la cara llene la foto y se vea derecha.</p>
        <div className="seis">{CARAS.map(([cara, nombre, ayuda]) => (
          <div key={cara} className="cara-foto">{e.fotos[cara] ? <Imagen ruta={e.fotos[cara]} alt={nombre} /> : <span className="hueco"><Icono de="computadora" /></span>}
            <b>{nombre}</b><span className="gris">{ayuda}</span><BotonesFoto texto="Foto" alTener={([r]) => { if (r) void ponerFoto(cara, r); }} /></div>
        ))}</div>
        <Medidas valor={e.medidas_mm} poner={(m) => setE(({ medidas_mm: _, ...a }) => (m ? { ...a, medidas_mm: m } : a))} />

        <h3>3. La placa por dentro</h3>
        <p className="gris">Solo si la abriste. Una foto de cada lado y después marcas las piezas.</p>
        {e.placa.map((l, i) => (
          <div key={l.imagen} className="tarjeta"><b>Lado {l.cara}</b><Imagen className="foto-ancha" ruta={l.imagen} alt={`Lado ${l.cara}`} />
            <div className="fila"><button className="btn ancho" onClick={() => setLado(i)}><Icono de="marcar" />Marcar piezas ({l.piezas.length})</button><button className="btn" onClick={() => poner({ placa: e.placa.filter((_, j) => j !== i) })} aria-label={`Quitar el lado ${l.cara}`}><Icono de="borrar" /></button></div></div>
        ))}
        {e.placa.length < 2 && <BotonesFoto texto={`Foto del lado ${e.placa.some((l) => l.cara === 'A') ? 'B' : 'A'}`} alTener={([r]) => { if (r) setE((a) => ({ ...a, placa: [...a.placa, { cara: a.placa.some((l) => l.cara === 'A') ? 'B' : 'A', imagen: r, piezas: [] }] })); }} />}
        {error && <p className="error" role="alert">{error}</p>}
      </div>
    </Capa>
  );
}

type Medida = NonNullable<EcuPropia['medidas_mm']>;
function Medidas({ valor, poner }: { valor: Medida | undefined; poner: (m: Medida | undefined) => void }) {
  const [t, setT] = useState({ ancho: String(valor?.ancho ?? ''), alto: String(valor?.alto ?? ''), fondo: String(valor?.fondo ?? '') });
  const cambiar = (k: keyof Medida, v: string) => {
    const n = { ...t, [k]: v.replace(/[^\d]/g, '').slice(0, 4) };
    setT(n);
    const m = { ancho: Number(n.ancho), alto: Number(n.alto), fondo: Number(n.fondo) };
    poner(m.ancho && m.alto && m.fondo ? m : undefined);
  };
  return <div><b>Medidas en milímetros</b><span className="gris"> si las tienes</span><div className="fila">{(['ancho', 'alto', 'fondo'] as const).map((k) => <input key={k} className="campo" inputMode="numeric" value={t[k]} onChange={(e) => cambiar(k, e.target.value)} placeholder={k === 'ancho' ? 'Ancho' : k === 'alto' ? 'Alto' : 'Fondo'} aria-label={`${k} en milímetros`} />)}</div></div>;
}

const PREGUNTAS: [keyof Pick<PiezaPropia, 'hay_repuesto' | 'conviene_cambiarla' | 'hay_que_reprogramar'>, string][] = [['hay_repuesto', '¿Hay repuesto?'], ['conviene_cambiarla', '¿Conviene cambiarla?'], ['hay_que_reprogramar', '¿Hay que reprogramar?']];

function PiezasDePlaca({ lado, poner, volver }: { lado: EcuPropia['placa'][number]; poner: (p: PiezaPropia[]) => void; volver: () => void }) {
  const [tam, setTam] = useState<{ ancho: number; alto: number } | null>(null), [caja, setCaja] = useState<Caja | null>(null), [p, setP] = useState<Partial<PiezaPropia>>({});
  useEffect(() => { void imagenes.foto(lado.imagen).then(async (u) => { if (u) setTam(await medidas(await (await fetch(u)).blob())); }); }, [lado.imagen]);
  const agregar = () => {
    if (!caja || !tam) return;
    poner([...lado.piezas, { ...p, id: `z-${crypto.randomUUID().slice(0, 8)}`, que_es: p.que_es?.trim() || 'Sin identificar', ...enPartes(caja, tam.ancho, tam.alto) }]);
    setCaja(null); setP({});
  };
  return (
    <Capa titulo={`Piezas del lado ${lado.cara}`} bajada={caja ? 'Cuenta qué es. Lo que no sepas, déjalo vacío.' : 'Encierra una pieza en un rectángulo.'} cerrar={volver} clase="alta" pie={<button className="btn lleno ancho" onClick={volver}>Listo</button>}>
      {tam && <Marcador imagen={lado.imagen} ancho={tam.ancho} alto={tam.alto} caja={caja} poner={setCaja} clase="oscuro">
        <svg className="zonas claras" width={tam.ancho} height={tam.alto} viewBox={`0 0 ${tam.ancho} ${tam.alto}`} style={{ '--g': Math.max(tam.ancho, tam.alto) / 1000 } as React.CSSProperties}>{lado.piezas.map((z) => <rect key={z.id} className="zona" x={z.x * tam.ancho} y={z.y * tam.alto} width={z.w * tam.ancho} height={z.h * tam.alto} />)}</svg>
      </Marcador>}
      {caja ? (
        <div className="formulario">
          <div className="fila"><label className="campo-con-nombre"><b>Lo que tiene escrito</b><input className="campo n" value={p.marcado ?? ''} onChange={(e) => setP({ ...p, marcado: e.target.value })} placeholder="30639" /></label>
            <label className="campo-con-nombre"><b>Qué es</b><input className="campo" value={p.que_es ?? ''} onChange={(e) => setP({ ...p, que_es: e.target.value })} placeholder="Memoria, diodo…" /></label></div>
          <label className="campo-con-nombre"><b>Para qué sirve</b><input className="campo" value={p.para_que_sirve ?? ''} onChange={(e) => setP({ ...p, para_que_sirve: e.target.value })} /></label>
          {PREGUNTAS.map(([k, t]) => <div key={k}><b>{t}</b><Partes<SiNoNoSe | 'nose'> ancho que={t} valor={p[k] || null} opciones={[['sí', 'Sí'], ['no', 'No'], ['nose', 'No sé']]} elegir={(v) => setP({ ...p, [k]: v === 'nose' ? '' : v })} /></div>)}
          <button className="btn lleno ancho" onClick={agregar}>Agregar esta pieza</button>
        </div>
      ) : <div className="hallazgos">{lado.piezas.map((z) => <div key={z.id} className="hallazgo"><span className="cod">{z.marcado || '?'}</span><span><b>{z.que_es}</b><span className="gris bloque">{z.para_que_sirve}</span></span><button className="redondo chico" onClick={() => poner(lado.piezas.filter((x) => x.id !== z.id))} aria-label={`Quitar ${z.que_es}`}><Icono de="borrar" /></button></div>)}</div>}
    </Capa>
  );
}
