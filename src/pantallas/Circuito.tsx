// El dibujo a pantalla completa: el circuito armado desde los datos, o la lámina original.
import { useEffect, useMemo, useRef, useState } from 'react';
import { cajaDe, queToco, zonaCercana, RADIO_DEDO, type Caja } from '../dominio/geometria';
import { letreroDe } from '../dominio/letreros';
import { leerManual, lectorDe } from '../dominio/manual';
import { textoEn, textosDe } from '../dominio/textosLamina';
import type { Circuito as DatosCircuito, Coord, Lamina, Zona } from '../dominio/tipos';
import { encender, useAuto, useVigentes, zonasPropias } from '../estado/selectores';
import { deUnTexto, leerLamina, lineaEn, puntoDe, useLinea, type LineaVista } from '../estado/lineas';
import { agregarDiagrama, avisar, nav, ponerEnsamblado, useEnsamblado, useVista } from '../estado/tienda';
import { DibujoCircuito } from './DibujoCircuito';
import { Lienzo, type CamaraGuardada, type MandoLienzo, type Margen } from './Lienzo';
import { Partes } from './comunes/datos';
import { Icono } from './comunes/Icono';
import { useImagen } from './comunes/Imagen';
import { MEDIA } from './comunes/arrastrar';
import { estaAcostado, fichaAlCostado, useAcostado } from './comunes/pantalla';

/** Lo que ocupan de verdad los botones. Parado van arriba y abajo del dibujo; acostado, a los costados. Escondidos miden 0. */
function lugarDeBotones(): Margen {
  const mide = (que: string, lado: 'offsetHeight' | 'offsetWidth') => { const n = document.querySelector<HTMLElement>(`.sobre${que}`)?.[lado] ?? 0; return n ? n + 18 : 8; };
  return estaAcostado()
    ? { arriba: 8, abajo: 8, izquierda: Math.max(mide('.arriba', 'offsetWidth'), mide('.abajo .izquierda', 'offsetWidth')), derecha: mide('.abajo .redondo', 'offsetWidth') }
    : { arriba: mide('.arriba', 'offsetHeight'), abajo: mide('.abajo', 'offsetHeight'), izquierda: 8, derecha: 8 };
}

/**
 * Al abrir la ficha, lo elegido queda a la vista: en el teléfono la ficha tapa la parte de abajo y el dibujo sube.
 * En la PC el dibujo se queda quieto, salvo que lo elegido haya quedado afuera. Al cerrarla, vuelve a donde estaba.
 */
export function useSeguirElegido(mando: React.RefObject<MandoLienzo | null>, clave: string | null, caja: () => (Caja & { escalaMinima?: number }) | null) {
  const antes = useRef<CamaraGuardada | null>(null), acostado = useAcostado();
  useEffect(() => {
    const m = mando.current;
    if (!m) return;
    if (!clave) { if (antes.current) m.volverA(antes.current); antes.current = null; return; }
    const c = caja();
    // Espera a que la ficha ocupe su lugar para saber cuánto queda libre.
    const t = requestAnimationFrame(() => {
      const ficha = document.querySelector<HTMLElement>('.ficha'), marco = document.querySelector('.vista .lienzo')?.getBoundingClientRect();
      if (!c || !marco) return;
      const alCostado = fichaAlCostado(), guardada = m.camara();
      if (alCostado && !acostado && !c.escalaMinima && m.seVe(c)) return;
      // Si se buscó algo para leerlo de cerca, al cerrar la ficha se queda ahí.
      antes.current = c.escalaMinima ? null : antes.current ?? guardada;
      // Con la ficha agrandada el dibujo no se ve: se acomoda para cuando la bajen a la mitad.
      const cont = ficha?.offsetParent, tope = !ficha || !cont ? 0 : Math.max(ficha.offsetTop, cont.clientHeight * (1 - MEDIA)) + cont.getBoundingClientRect().top;
      m.mostrar(c, alCostado || !tope ? marco.height : Math.max(120, tope - marco.top), c.escalaMinima);
    });
    return () => cancelAnimationFrame(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, acostado]);
}

export function Circuito() {
  const auto = useAuto(), vista = useVista(), lugar = useEnsamblado(), mando = useRef<MandoLienzo>(null);
  if (!auto) return <Vacia titulo="Elige un carro" texto="Abre uno desde Carros para ver su circuito." />;
  const { circuitos, laminas, auto: datos } = auto.datos;
  const circuito = circuitos.find((c) => c.id === vista.circuito) ?? circuitos[0], lamina = laminas.find((l) => l.id === vista.lamina) ?? laminas[0];
  const enLamina = vista.modo === 'lamina' || !circuito;
  if (!circuito && !lamina) return <Vacia titulo="Este carro todavía no tiene diagramas" texto="Agrega el tuyo, en PDF o en foto, y toca sus líneas enseguida. Para tener sus piezas y sus medidas, manda el archivo de las notas: el carro vuelve cargado." agregar />;
  return (
    <section className="vista lienzo-vista">
      <div className="sobre arriba">
        {datos.ensamblado.length > 1 && !enLamina && <Partes que="Dónde se armó" valor={lugar} opciones={datos.ensamblado.map((e) => [e.id, e.pais])} elegir={(id) => void ponerEnsamblado(id)} />}
        {circuito && <Partes que="Qué ver" valor={enLamina ? 'lamina' : 'circuito'} opciones={[['circuito', 'Circuito'], ['lamina', 'Lámina']]} elegir={(modo) => nav.irAPestana('circuito', { modo })} />}
        {(enLamina ? laminas : circuitos).length > 1 && (
          <select className="elegir" aria-label={enLamina ? 'Elegir lámina' : 'Elegir circuito'} value={(enLamina ? lamina : circuito)!.id} onChange={(e) => nav.irAPestana('circuito', enLamina ? { lamina: e.target.value } : { circuito: e.target.value })}>
            {(enLamina ? laminas : circuitos).map((x) => <option key={x.id} value={x.id}>{x.titulo}</option>)}
          </select>
        )}
        {enLamina && lamina && <button className="redondo" onClick={() => agregarDiagrama()} aria-label="Agregar un diagrama"><Icono de="mas" grueso={2.2} /></button>}
      </div>
      {!enLamina ? <VerCircuito key={circuito.id} circuito={circuito} mando={mando} /> : lamina ? <VerLamina key={lamina.id} lamina={lamina} mando={mando} />
        : <div className="hoja sin-lamina"><SinLamina titulo="Todavía no hay ninguna lámina" texto="Es el diagrama original, tal como sale en el manual. Si tienes el de este carro, en PDF o en papel, agrégalo y toca sus líneas." agregar /></div>}
      {(!enLamina || lamina) && <div className="sobre abajo">
        <div className="izquierda">
          {!vista.elegido && <span className="pista">{!enLamina ? 'Toca un cable o una pieza' : lectorDe(lamina!, laminas) === leerManual ? 'Toca un cable o una pieza' : lamina!.propia ? 'Toca una línea o un código' : 'Toca una línea o una pieza marcada'}</span>}
          {enLamina ? auto.piezas.size > 0 && <button className="btn" onClick={() => nav.ir({ capa: { tipo: 'zona', lamina: lamina!.id } })}><Icono de="marcar" />Marcar pieza</button>
            : <button className="btn" onClick={() => nav.ir({ capa: { tipo: 'corte' } })}>Buscar un corte</button>}
        </div>
        <button className="redondo" onClick={() => mando.current?.acercar(1.35)} aria-label="Acercar"><Icono de="mas" grueso={2.6} /></button>
        <button className="redondo" onClick={() => mando.current?.acercar(0.74)} aria-label="Alejar"><Icono de="menos" grueso={2.6} /></button>
        <button className="redondo" onClick={() => mando.current?.encuadrar()} aria-label="Ver todo"><Icono de="todo" grueso={2.2} /></button>
      </div>}
    </section>
  );
}

const SinLamina = ({ titulo, texto, agregar }: { titulo: string; texto: string; agregar?: boolean }) => (
  <div className="tarjeta"><h2>{titulo}</h2><p>{texto}</p>
    {agregar && <button className="btn lleno ancho" onClick={() => agregarDiagrama()}><Icono de="mas" />Agregar un diagrama</button>}
    <button className={`btn ancho ${agregar ? '' : 'lleno'}`} onClick={() => nav.irAPestana('carros')}>Ir a Carros</button></div>
);
const Vacia = (p: Parameters<typeof SinLamina>[0]) => <section className="vista"><div className="hoja"><SinLamina {...p} /></div></section>;

function VerCircuito({ circuito, mando }: { circuito: DatosCircuito; mando: React.RefObject<MandoLienzo | null> }) {
  const auto = useAuto()!, lugar = useEnsamblado(), { elegido } = useVista(), { dibujo } = circuito;
  const clave = JSON.stringify(elegido);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const encendido = useMemo(() => encender(auto, circuito, elegido), [auto, circuito, clave]);
  useSeguirElegido(mando, elegido && clave, () => {
    if (elegido?.tipo === 'cable') { const r = dibujo.rutas.find((x) => x.cable === elegido.id); return r ? cajaDe(r.puntos) : null; }
    const p = elegido?.tipo === 'pieza' && dibujo.piezas.find((x) => x.componente === elegido.id);
    return p ? { x: p.x, y: p.y, ancho: p.ancho, alto: p.alto } : null;
  });
  return (
    <Lienzo mando={mando} ancho={dibujo.ancho} alto={dibujo.alto} margen={lugarDeBotones} lejos={0.62} etiqueta={`Circuito: ${circuito.titulo}. Para usarlo sin ver el dibujo, abre el buscador.`}
      alTocar={(x, y, escala) => { const t = queToco(dibujo, auto.piezas, x, y, escala); if (t) nav.elegir(t); else if (elegido) nav.cerrarFicha(); }}>
      <DibujoCircuito circuito={circuito} piezas={auto.piezas} ensamblado={lugar} encendido={encendido} />
    </Lienzo>
  );
}

/** La imagen original con sus zonas. Las que marcó él se ven enseguida, con otra línea. */
export function ZonasLamina({ lamina, zonas, elegidas = [] }: { lamina: Lamina; zonas: (Zona & { propia?: boolean })[]; elegidas?: string[] }) {
  // El grosor se piensa para una lámina de unos 1000 de lado: en una más grande, crece con ella.
  const g = Math.max(1, Math.max(lamina.ancho, lamina.alto) / 1000);
  return (
    <svg className="zonas" width={lamina.ancho} height={lamina.alto} viewBox={`0 0 ${lamina.ancho} ${lamina.alto}`} aria-hidden="true" style={{ '--g': g } as React.CSSProperties}>
      {zonas.map((z) => <rect key={z.id} data-zona={z.componente ?? z.sigue_en} className={`zona ${z.propia ? 'propia' : ''} ${z.sigue_en ? 'sigue' : ''} ${z.componente && elegidas.includes(z.componente) ? 'elegida' : ''}`} x={z.x * lamina.ancho} y={z.y * lamina.alto} width={z.w * lamina.ancho} height={z.h * lamina.alto} rx={6 * g} />)}
    </svg>
  );
}

export function useZonas(lamina: Lamina): (Zona & { propia?: boolean })[] {
  const notas = useVigentes();
  return useMemo(() => [...lamina.zonas, ...zonasPropias(notas, lamina.id)], [notas, lamina]);
}

/** Lo que se ve de la línea elegida: el resto de la lámina se apaga y ella queda como está impresa, con sus textos al lado. */
export function LineaEncendida({ lamina, url, lineas }: { lamina: Lamina; url: string; lineas: LineaVista[] }) {
  const { luz, banda, saltos } = useMemo(() => {
    const tramos = lineas.flatMap((v) => v.tramos.map((t) => ({ ...t, m: v.grueso * 2 + 3 }))), linea = (t: { de: Coord; a: Coord }) => `M${t.de.map(Math.round).join(' ')}L${t.a.map(Math.round).join(' ')}`;
    // Un rectángulo alrededor de cada tramo, todos dibujados para el mismo lado: así la unión no deja agujeros.
    const caja = ({ de, a, m }: (typeof tramos)[number]) => { const x0 = Math.min(de[0], a[0]) - m, y0 = Math.min(de[1], a[1]) - m, x1 = Math.max(de[0], a[0]) + m, y1 = Math.max(de[1], a[1]) + m; return `M${x0.toFixed(1)} ${y0.toFixed(1)}H${x1.toFixed(1)}V${y1.toFixed(1)}H${x0.toFixed(1)}Z`; };
    return { luz: tramos.map(caja).join(''), banda: tramos.filter((t) => !t.salto).map(linea).join(''), saltos: tramos.filter((t) => t.salto).map(linea).join('') };
  }, [lineas]);
  const medidas = { width: lamina.ancho, height: lamina.alto, viewBox: `0 0 ${lamina.ancho} ${lamina.alto}`, 'aria-hidden': true };
  return <>
    <svg className="linea" {...medidas}><path className="banda" d={banda} style={{ '--luz': `${Math.max(...lineas.map((v) => v.grueso * 4 + 6))}px` } as React.CSSProperties} /></svg>
    <img className="lamina" src={url} width={lamina.ancho} height={lamina.alto} alt="" draggable={false} style={{ clipPath: `path("${luz}")` }} />
    <svg className="linea" {...medidas}>
      {saltos && <path className="salto" d={saltos} />}
      {lineas.flatMap((v) => v.dudas).map(([x, y], i) => <circle key={i} className="duda" cx={x} cy={y} />)}
    </svg>
  </>;
}

function VerLamina({ lamina, mando }: { lamina: Lamina; mando: React.RefObject<MandoLienzo | null> }) {
  const auto = useAuto()!, { elegido } = useVista(), url = useImagen({ ruta: lamina.imagen }), zonas = useZonas(lamina), [buscando, setBuscando] = useState(false);
  const id = elegido?.tipo === 'pieza' ? elegido.id : undefined, punto = elegido?.tipo === 'linea' && elegido.lamina === lamina.id ? elegido : null;
  const linea = useLinea(url, lamina, zonas, punto), encendida = linea?.tramos.length ? linea : null;
  // Se lee por adelantado, cuando la pantalla ya está quieta: el primer toque contesta enseguida.
  useEffect(() => { if (!url) return; const t = setTimeout(() => void leerLamina(url, lamina).catch(() => {}), 700); return () => clearTimeout(t); }, [url, lamina]);
  const textos = textosDe(lamina), dicho = elegido?.tipo === 'texto' && elegido.lamina === lamina.id ? textos[elegido.n] : undefined, entero = dicho ? letreroDe(lamina, dicho).partes : [];
  useSeguirElegido(mando, id ?? (dicho ? `texto ${dicho.n}` : punto && linea ? JSON.stringify(punto) : null), () => {
    if (dicho) return { ...dicho, escalaMinima: 12 / Math.min(dicho.ancho, dicho.alto) };
    if (punto) return linea?.borde ?? (encendida && cajaDe(encendida.tramos.flatMap((t) => [t.de, t.a])));
    const z = zonas.find((x) => x.componente === id);
    return z ? { x: z.x * lamina.ancho, y: z.y * lamina.alto, ancho: z.w * lamina.ancho, alto: z.h * lamina.alto } : null;
  });
  const abrirZona = (z: Zona | null): boolean => {
    if (z?.sigue_en) nav.irAPestana('circuito', { modo: 'lamina', lamina: z.sigue_en });
    else if (z?.componente && auto.piezas.has(z.componente)) nav.elegir({ tipo: 'pieza', id: z.componente });
    else return false;
    return true;
  };
  const tocar = async (x: number, y: number, escala: number) => {
    const radio = RADIO_DEDO / escala, cerca = zonaCercana(zonas, x, y, lamina.ancho, lamina.alto, radio);
    // Adentro de una pieza marcada, es la pieza. Si no, la línea que pase cerca del dedo.
    if (zonaCercana(zonas, x, y, lamina.ancho, lamina.alto, 0.01) && abrirZona(cerca)) return;
    const t = textoEn(textos, x, y), leer = lectorDe(lamina, auto.datos.laminas), deManual = leer === leerManual;
    // Un código («T80/12») se elige él. Lo demás que esté escrito al lado de un cable es del cable.
    if (t && !deManual && leer(t.t)) { nav.elegir({ tipo: 'texto', lamina: lamina.id, n: t.n }); return; }
    const tarda = setTimeout(() => setBuscando(true), 250);
    let v: LineaVista | null = null;
    // Donde las piezas están pintadas y tienen el nombre adentro, lo escrito dice qué se quiso tocar.
    try { if (url) v = t && deManual ? await deUnTexto(url, lamina, zonas, t) : await lineaEn(url, lamina, zonas, x, y, radio); } catch { /* si la imagen no se deja leer, quedan las piezas marcadas */ } finally { clearTimeout(tarda); setBuscando(false); }
    if (v && !(v.borde && abrirZona(cerca))) nav.elegir({ tipo: 'linea', lamina: lamina.id, ...puntoDe(v) });
    else if (!v && t) nav.elegir({ tipo: 'texto', lamina: lamina.id, n: t.n });
    else if (!v && !abrirZona(cerca)) { if (elegido) nav.cerrarFicha(); else avisar('Aquí no hay ninguna línea. Acércate y toca justo encima.'); }
  };
  return <>
    <Lienzo mando={mando} ancho={lamina.ancho} alto={lamina.alto} margen={lugarDeBotones} maximo={3} conEscala etiqueta={`Lámina: ${lamina.titulo}`} clase="papel" alTocar={(x, y, escala) => void tocar(x, y, escala)}>
      {url && <img className={`lamina ${encendida ? 'apagada' : ''}`} src={url} width={lamina.ancho} height={lamina.alto} alt="" draggable={false} decoding="async" />}
      {url && encendida && <LineaEncendida lamina={lamina} url={url} lineas={[encendida]} />}
      <ZonasLamina lamina={lamina} zonas={zonas} elegidas={id ? [id] : linea?.piezas ?? []} />
      {dicho && <svg className="zonas" width={lamina.ancho} height={lamina.alto} viewBox={`0 0 ${lamina.ancho} ${lamina.alto}`} aria-hidden="true">{textos.filter((t) => t.t === dicho.t || entero.includes(t)).map((t) => { const m = Math.min(t.ancho, t.alto) * 0.35; return <rect key={t.n} className={`dicho ${entero.includes(t) ? 'este' : ''}`} x={t.x - m} y={t.y - m} width={t.ancho + m * 2} height={t.alto + m * 2} rx={m} />; })}</svg>}
      {linea?.borde && <svg className="zonas" width={lamina.ancho} height={lamina.alto} viewBox={`0 0 ${lamina.ancho} ${lamina.alto}`} aria-hidden="true"><rect className="zona nueva" x={linea.borde.x} y={linea.borde.y} width={linea.borde.ancho} height={linea.borde.alto} /></svg>}
    </Lienzo>
    {buscando && <p className="buscando" role="status">Siguiendo la línea…</p>}
  </>;
}
