// Comparar el circuito cargado con el diagrama original, un cable por vez.
// La lámina arriba y el circuito abajo; en la PC, uno al lado del otro.
import { useEffect, useMemo, useRef, useState } from 'react';
import { abrevColor, colorDe, nombreColor } from '../dominio/colores';
import { cajaDe } from '../dominio/geometria';
import { num, verPin } from '../dominio/textos';
import type { Circuito, Evento } from '../dominio/tipos';
import { encender, useAuto, useVigentes } from '../estado/selectores';
import { anotar, contarError, nav, ponerNombre, useEnsamblado, useTienda, useVista } from '../estado/tienda';
import type { AutoAbierto, Capa as DatosCapa } from '../estado/tipos';
import { ZonasLamina, useZonas } from './Circuito';
import { DibujoCircuito } from './DibujoCircuito';
import { Lienzo, type MandoLienzo } from './Lienzo';
import { Capa } from './comunes/Capa';
import { Chip, Estado, Partes, plural } from './comunes/datos';
import { useImagen } from './comunes/Imagen';

/** Qué cables ya revisó él en esta versión del paquete, y qué dijo. */
function revisados(notas: Evento[], auto: AutoAbierto): Map<string, 'bien' | 'mal'> {
  const m = new Map<string, 'bien' | 'mal'>();
  for (const e of notas) {
    if (!e.sobre?.cable || e.paquete?.id !== auto.fila.id || e.paquete.version !== auto.fila.version) continue;
    if (e.tipo === 'confirmacion') m.set(e.sobre.cable, 'bien');
    if (e.tipo === 'correccion') m.set(e.sobre.cable, 'mal');
  }
  return m;
}

export function Revision({ capa }: { capa: Extract<DatosCapa, { tipo: 'revision' }> }) {
  const auto = useAuto()!, vista = useVista(), notas = useVigentes(), lugar = useEnsamblado(), nombre = useTienda((s) => s.ajustes.nombre);
  const circuito: Circuito | undefined = (capa.cable ? auto.cables.get(capa.cable)?.circuito : undefined) ?? auto.datos.circuitos.find((c) => c.id === vista.circuito) ?? auto.datos.circuitos[0];
  const marcas = useMemo(() => revisados(notas, auto), [notas, auto]);
  const [cuales, setCuales] = useState<'dudosos' | 'todos'>('dudosos'), [quien, setQuien] = useState('');
  // Cuál se mira y cuáles se saltaron viajan en la pantalla: así siguen ahí al volver de «Está mal».
  const saltados = useMemo(() => capa.saltados ?? [], [capa.saltados]);
  const pendientes = useMemo(() => (circuito?.cables ?? []).filter((c) => !marcas.has(c.id) && !saltados.includes(c.id)
    && (cuales === 'todos' || [c.conexion, colorDe(c, lugar)].some((d) => d.estado !== 'medido' && d.estado !== 'con_fuente'))), [circuito, marcas, saltados, cuales, lugar]);
  const cable = circuito?.cables.find((c) => c.id === capa.cable) ?? pendientes[0];
  const lamina = auto.datos.laminas.find((l) => l.zonas.some((z) => z.circuito === circuito?.id)) ?? auto.datos.laminas[0];
  if (!circuito) return <Capa titulo="Revisar"><p>Este carro todavía no tiene circuitos.</p></Capa>;

  const seguir = (saltar = saltados) => nav.cambiar({ circuito: circuito.id, capa: { tipo: 'revision', saltados: saltar } });

  if (!nombre) {
    return (
      <Capa titulo="Revisar contra el diagrama" bajada={circuito.titulo}>
        <form className="formulario" onSubmit={(e) => { e.preventDefault(); if (quien.trim()) void ponerNombre(quien); }}>
          <label className="campo-con-nombre"><b>¿Cómo te llamas?</b><span className="gris">Un dato confirmado lleva el nombre de quien lo confirmó.</span><input className="campo" value={quien} onChange={(e) => setQuien(e.target.value)} autoComplete="given-name" /></label>
          <button className="btn lleno ancho">Empezar</button>
        </form>
      </Capa>
    );
  }
  if (!cable) {
    return (
      <Capa titulo="Revisar contra el diagrama" bajada={circuito.titulo}>
        <p>{cuales === 'dudosos' ? 'No queda ningún cable dudoso por revisar en este circuito.' : 'Ya revisaste todos los cables de este circuito.'}</p>
        <p className="gris con-aire">Revisados: {plural([...marcas.values()].filter((v) => v === 'bien').length, 'coincide', 'coinciden')}, {plural([...marcas.values()].filter((v) => v === 'mal').length, 'está mal', 'están mal')}. Exporta las notas para que el próximo paquete los traiga corregidos.</p>
        <div className="botonera">
          {!!saltados.length && <button className="btn" onClick={() => seguir([])}>Volver a los que salté ({saltados.length})</button>}
          {cuales === 'dudosos' && <button className="btn" onClick={() => setCuales('todos')}>Revisar también los confirmados</button>}
          <button className="btn lleno" onClick={() => nav.ir({ capa: { tipo: 'exportar' } })}>Exportar</button>
        </div>
      </Capa>
    );
  }

  const color = colorDe(cable, lugar), cod = (id: string) => auto.piezas.get(id)?.codigo ?? id;
  const sobre = { circuito: circuito.id, cable: cable.id };
  const coincide = async () => {
    try {
      await anotar({ tipo: 'confirmacion', texto: `${nombre} lo comparó con el diagrama y coincide.`, sobre, propuesta: { campo: 'confirmado', valor: { por: nombre, contra: 'diagrama', conexion: true, color: Boolean(color.base) } } });
      seguir();
    } catch (e) { await contarError(e, 'No se pudo guardar.'); }
  };
  return (
    <Capa titulo="Revisar contra el diagrama" clase="revision" bajada={pendientes.length ? `Faltan ${pendientes.length} de ${circuito.cables.length}` : circuito.titulo}>
      <div className="dos">
        {lamina ? <LaminaRevision lamina={lamina} piezas={[cable.de.componente, cable.a.componente]} /> : <div className="sin-lamina"><p>Este carro no tiene la lámina cargada. Compara con el diagrama en papel.</p></div>}
        <CircuitoRevision auto={auto} circuito={circuito} cable={cable.id} lugar={lugar} marcas={marcas} />
      </div>
      <div className="abajo">
        <Partes que="Qué cables revisar" valor={cuales} opciones={[['dudosos', 'Los dudosos'], ['todos', 'Todos']]} elegir={(v) => { setCuales(v); seguir(); }} />
        <p className="cual"><Chip color={color} /><b>{nombreColor(color)}</b>{color.base && <span className="gris"> {abrevColor(color)}</span>}, de <b>{cod(cable.de.componente)}</b> pin {verPin(cable.de.pin)} a <b>{cod(cable.a.componente)}</b> pin {verPin(cable.a.pin)}{typeof cable.seccion_mm2?.valor === 'number' && `, ${num(cable.seccion_mm2.valor)} mm²`}</p>
        <Estado de={cable.conexion.estado === 'con_fuente' || cable.conexion.estado === 'medido' ? color : cable.conexion} />
        <div className="fila"><button className="btn lleno ancho" onClick={() => void coincide()}>Coincide</button><button className="btn ancho" onClick={() => { seguir(); nav.ir({ capa: { tipo: 'nota', clase: 'correccion', sobre } }); }}>Está mal</button><button className="btn" onClick={() => seguir([...saltados, cable.id])}>Saltar</button></div>
      </div>
    </Capa>
  );
}

function LaminaRevision({ lamina, piezas }: { lamina: AutoAbierto['datos']['laminas'][number]; piezas: string[] }) {
  const mando = useRef<MandoLienzo>(null), url = useImagen({ ruta: lamina.imagen }), zonas = useZonas(lamina), clave = piezas.join();
  const mias = useMemo(() => zonas.filter((z) => z.componente && clave.split(',').includes(z.componente)), [zonas, clave]);
  useEffect(() => {
    const marco = document.querySelector('.revision .lienzo.papel');
    if (!mias.length || !marco) { mando.current?.encuadrar(); return; }
    const c = cajaDe(mias.flatMap((z) => [[z.x * lamina.ancho, z.y * lamina.alto], [(z.x + z.w) * lamina.ancho, (z.y + z.h) * lamina.alto]] as [number, number][]));
    mando.current?.encuadrar();
    mando.current?.acercar(4);
    mando.current?.mostrar(c, marco.clientHeight);
  }, [mias, lamina, url]);
  return <Lienzo mando={mando} ancho={lamina.ancho} alto={lamina.alto} maximo={3} etiqueta="Diagrama original" clase="papel">{url && <img className="lamina" src={url} width={lamina.ancho} height={lamina.alto} alt="" draggable={false} />}<ZonasLamina lamina={lamina} zonas={mias} /></Lienzo>;
}

function CircuitoRevision({ auto, circuito, cable, lugar, marcas }: { auto: AutoAbierto; circuito: Circuito; cable: string; lugar: string | null; marcas: Map<string, 'bien' | 'mal'> }) {
  const mando = useRef<MandoLienzo>(null), { dibujo } = circuito;
  // Aquí se compara un solo cable: se enciende ese, no todo el recorrido.
  const encendido = useMemo(() => {
    const k = circuito.cables.find((c) => c.id === cable)!, r = encender(auto, circuito, { tipo: 'cable', id: cable });
    return { cables: new Set([cable]), piezas: new Set([k.de.componente, k.a.componente]), ...(r && 'sentido' in r ? { sentido: r.sentido } : {}) };
  }, [auto, circuito, cable]);
  useEffect(() => {
    const marco = document.querySelector('.revision .lienzo:not(.papel)'), k = circuito.cables.find((c) => c.id === cable)!;
    const cajas = dibujo.piezas.filter((p) => [k.de.componente, k.a.componente].includes(p.componente) && p.ancho < dibujo.ancho * 0.6).flatMap((p) => [[p.x, p.y], [p.x + p.ancho, p.y + p.alto]] as [number, number][]);
    const ruta = dibujo.rutas.find((r) => r.cable === cable)?.puntos ?? [];
    mando.current?.encuadrar();
    mando.current?.acercar(4);
    mando.current?.mostrar(cajaDe([...cajas, ...ruta]), marco?.clientHeight ?? 200);
  }, [cable, circuito, dibujo]);
  return <Lienzo mando={mando} ancho={dibujo.ancho} alto={dibujo.alto} lejos={0.4} etiqueta="Circuito cargado"><DibujoCircuito circuito={circuito} piezas={auto.piezas} ensamblado={lugar} encendido={encendido} marcas={marcas} /></Lienzo>;
}
