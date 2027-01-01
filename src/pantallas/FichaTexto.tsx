// Algo escrito en la lámina: qué quiere decir, dónde más está y, si es una pista, en qué hoja sigue.
import { useState, type ReactNode } from 'react';
import { leerCodigo } from '../dominio/codigos';
import { nombreColor } from '../dominio/colores';
import { palabras } from '../dominio/buscar';
import type { HalladoEnLamina } from '../dominio/enLaminas';
import { tituloCorto } from '../dominio/laminas';
import { letreroDe, letrerosDe } from '../dominio/letreros';
import { amperesDe, leerManual, lectorDe, type Lector } from '../dominio/manual';
import { borneEscrito, leerBorne, leerDesignacion } from '../dominio/nomenclatura';
import { fuenteDeLosPines, pinDeComputadora } from '../dominio/pinesComputadora';
import { enEspanol } from '../dominio/portugues';
import { enTablas, loQueProtege, type EnTabla } from '../dominio/tablas';
import { enMinuscula, num, recortar } from '../dominio/textos';
import { colorImpreso, coloresDesde, dondeSigue, leyendaDe, textosDe, type TextoPx } from '../dominio/textosLamina';
import type { Coord, Lamina, Pieza } from '../dominio/tipos';
import { deUnTexto, lineaDelTexto, puntoDe, useBuscado, type LineaVista } from '../estado/lineas';
import { useAuto } from '../estado/selectores';
import { nav } from '../estado/tienda';
import type { AutoAbierto } from '../estado/tipos';
import { useZonas } from './Circuito';
import { Chip, Estado, Plegado, plural } from './comunes/datos';
import { FilaPieza } from './comunes/FilaPieza';
import { FilaPin } from './comunes/FilaPin';
import { Icono } from './comunes/Icono';
import { urlDeImagen, useImagen } from './comunes/Imagen';
import { Anotar, Cabeza } from './comunes/partesFicha';

const igual = (a: string, b: string): boolean => a.replace(/\s/g, '').toUpperCase() === b.replace(/\s/g, '').toUpperCase();
const medio = (t: TextoPx): number => t.x + t.ancho / 2;

/** La pieza cargada en este carro que lleva ese código. «J220/12» también es J220. */
export function piezaDelTexto(auto: AutoAbierto, t: string, leer: Lector = leerDesignacion): Pieza | undefined {
  const codigo = leer(t)?.codigo ?? t;
  return auto.datos.componentes.find((p) => igual(p.codigo, codigo));
}

/**
 * Qué es, en una línea: lo que dice la leyenda del propio diagrama, y si no, cómo lo nombra Volkswagen.
 * La leyenda suele estar en alemán, portugués o inglés. En ese caso trae también lo que ese código suele ser, en español.
 */
export function queEs(t: string, laminas: Lamina[], leer: Lector = leerDesignacion): { que: string; leyenda: boolean; suele?: string; si?: string } | null {
  const d = leer(t);
  if (!d) return null;
  // Las hojas de otro manual no traen leyenda: lo que trae son tablas, y van aparte.
  if (leer === leerManual) return { que: d.que, leyenda: false, ...(d.si ? { si: d.si } : {}) };
  for (const l of laminas) {
    const dice = leyendaDe(d.codigo, textosDe(l));
    if (!dice) continue;
    if (d.que.startsWith('Conector')) return { que: d.pin ? `${d.que}. ${dice}` : dice, leyenda: true };
    const suele = leerDesignacion(d.codigo)!.que, ya = palabras(dice);
    return { que: dice, leyenda: true, ...(palabras(suele).every((p) => ya.includes(p)) ? {} : { suele: enMinuscula(suele) }) };
  }
  return { que: d.que, leyenda: false };
}

/** Las hojas donde sigue un número de pista, contando esta. */
export function dondeSiguen(numero: string, x: number, lamina: Lamina, laminas: Lamina[]): { lamina: Lamina; texto: TextoPx }[] {
  if (!/^\d{1,3}$/.test(numero)) return [];
  return laminas.flatMap((l) => { const t = dondeSigue(Number(numero), x, textosDe(lamina), textosDe(l)); return t && !(l.id === lamina.id && Math.abs(medio(t) - x) < t.alto * 2) ? [{ lamina: l, texto: t }] : []; });
}

/** Un resultado del buscador que está escrito en una lámina. */
export function FilaEnLamina({ h }: { h: HalladoEnLamina }) {
  const { laminas } = useAuto()!.datos, dice = queEs(h.t, laminas, lectorDe(h.lamina, laminas)), es = !dice && h.lamina.idioma === 'pt' ? enEspanol(h.t) : null, que = dice?.que ?? es, corto = h.t.length < 12 && !es;
  return (
    <button className="hallazgo" onClick={() => irATexto(h.lamina, h.n)}>
      {corto && <span className="cod">{h.t}</span>}<span>{(que || !corto) && <b>{recortar(que ?? h.t, 90)}</b>}{dice?.suele && <span className="bloque">Suele ser: {dice.suele}</span>}<span className="gris bloque">{es && h.t.length < 60 && <>«{h.t}». </>}{tituloCorto(h.lamina, laminas)}{h.veces > 1 && `, ${h.veces} veces`}</span></span>
    </button>
  );
}

export const irATexto = (l: Lamina, n: number): void => nav.irAPestana('circuito', { modo: 'lamina', lamina: l.id, elegido: { tipo: 'texto', lamina: l.id, n } });
export const irALinea = (l: Lamina, v: LineaVista): void => nav.irAPestana('circuito', { modo: 'lamina', lamina: l.id, elegido: { tipo: 'linea', lamina: l.id, ...puntoDe(v) } });

/** Pasa a la otra hoja con el cable ya encendido. Si ahí no se encuentra, muestra el número. */
export async function seguirEnPista(auto: AutoAbierto, l: Lamina, t: TextoPx): Promise<void> {
  const url = await urlDeImagen(l.imagen, auto.fila.clave), v = url ? await lineaDelTexto(url, l, l.zonas, t).catch(() => null) : null;
  if (v) irALinea(l, v); else irATexto(l, t.n);
}

/** Un botón que lleva a una hoja con el cable de ese texto ya encendido. */
export function IrAlCable({ en, texto, lleno, children }: { en: Lamina; texto: TextoPx; lleno?: boolean; children: ReactNode }) {
  const auto = useAuto()!, [va, setVa] = useState(false);
  return <button className={`btn ancho izq ${lleno ? 'lleno' : ''}`} disabled={va} onClick={() => { setVa(true); void seguirEnPista(auto, en, texto).finally(() => setVa(false)); }}><span>{va ? 'Buscando el cable…' : children}</span><Icono de="seguir" /></button>;
}
/** El cable de un pin de la computadora: primero el botón, y apenas la app lo encuentra en la hoja, también su color. */
export function CableDelPin({ lamina, n }: { lamina: Lamina; n: number }) {
  const { laminas } = useAuto()!.datos, t = textosDe(lamina)[n]!, url = useImagen({ ruta: lamina.imagen }), zonas = useZonas(lamina), v = useBuscado(url, `${lamina.id} ${n}`, (u) => deUnTexto(u, lamina, zonas, t));
  const cable = v && !v.borde ? v : null, color = cable && colorDeLaLinea(cable, lamina, [medio(t), t.y + t.alto / 2]);
  return <button className="btn lleno ancho izq" onClick={() => (cable ? irALinea(lamina, cable) : irATexto(lamina, n))}><span>{color ? <><Chip color={color} />Ver su cable, {nombreColor(color)}</> : 'Ver su cable'}<span className="bloque">{tituloCorto(lamina, laminas)}</span></span><Icono de="seguir" /></button>;
}
/** «Sigue en la pista 19: hoja 3», para pasar de una hoja a la otra sin perder el cable. */
export function Sigue({ pista, lamina, en, texto }: { pista: string; lamina: Lamina; en: Lamina; texto: TextoPx }) {
  const { laminas } = useAuto()!.datos;
  return <IrAlCable en={en} texto={texto}>Sigue en la pista {pista}: <b>{en.id === lamina.id ? 'esta misma hoja' : tituloCorto(en, laminas)}</b></IrAlCable>;
}

export function FichaTexto({ lamina, n }: { lamina: Lamina; n: number }) {
  const auto = useAuto()!, { laminas } = auto.datos, t = textosDe(lamina)[n];
  if (!t) return null;
  return lectorDe(lamina, laminas) === leerManual ? <TextoDeManual lamina={lamina} t={t} /> : <TextoDeVw lamina={lamina} t={t} />;
}

/** El otro lugar de la misma hoja donde dice lo mismo, y las otras hojas. */
function DondeMas({ lamina, iguales, este, otras }: { lamina: Lamina; iguales: number[]; este: number; otras: { l: Lamina; hay: number[] }[] }) {
  const cual = iguales.indexOf(este), { laminas } = useAuto()!.datos;
  return <>
    {iguales.length > 1 && <button className="btn ancho izq" onClick={() => nav.cambiar({ elegido: { tipo: 'texto', lamina: lamina.id, n: iguales[(cual + 1) % iguales.length]! } })}><span>En esta lámina, el {cual + 1} de {iguales.length}. <b>Ver el siguiente</b></span><Icono de="seguir" /></button>}
    {otras.map(({ l, hay }) => <button key={l.id} className="btn ancho izq" onClick={() => irATexto(l, hay[0]!)}><span>{tituloCorto(l, laminas)} <span className="gris">{plural(hay.length, 'vez', 'veces')}</span></span><Icono de="seguir" /></button>)}
  </>;
}

function TextoDeVw({ lamina, t }: { lamina: Lamina; t: TextoPx }) {
  const auto = useAuto()!, { laminas } = auto.datos, textos = textosDe(lamina);
  const pieza = piezaDelTexto(auto, t.t), que = queEs(t.t, [lamina, ...laminas]), color = colorImpreso(t.t, lamina.idioma), borne = leerBorne(t.t);
  const iguales = textos.filter((x) => igual(x.t, t.t)).map((x) => x.n), siguen = dondeSiguen(t.t, medio(t), lamina, laminas);
  const otras = laminas.flatMap((l) => { const hay = l.id === lamina.id ? [] : textosDe(l).filter((x) => igual(x.t, t.t)).map((x) => x.n); return hay.length ? [{ l, hay }] : []; });
  return <>
    <Cabeza titulo={`Dice «${t.t}»`}><p className="gris">{tituloCorto(lamina, laminas)}</p></Cabeza>
    {pieza ? <FilaPieza pieza={pieza} abrir={nav.elegir} /> : que && <p className="que-es"><b>{que.que}</b><span className="gris bloque">{que.leyenda ? <>Lo dice la leyenda del diagrama.{que.suele && <> En Volkswagen, {t.t.split('/')[0]!.trim()} suele ser: <b>{que.suele}</b>.</>}</> : 'Así la nombra Volkswagen. Si la leyenda de tu diagrama dice otra cosa, vale la leyenda.'}</span></p>}
    {color?.base && <p className="cable"><Chip color={color} /><span>Cable {nombreColor(color)} <span className="gris">según el diagrama</span></span></p>}
    {borne && <p className="que-es">Si es un borne: <b>{borne.charAt(0).toLowerCase() + borne.slice(1)}</b>.</p>}
    {siguen.map(({ lamina: l, texto }) => <Sigue key={l.id} pista={t.t} lamina={lamina} en={l} texto={texto} />)}
    <h3>{iguales.length + otras.length > 1 ? 'Dónde más está' : 'Está solo aquí'}</h3>
    <DondeMas lamina={lamina} iguales={iguales} este={t.n} otras={otras} />
    <p className="gris con-aire">Los textos los leyó la app. Compáralos con la hoja antes de usarlos.</p>
    <Anotar sobre={{ lamina: lamina.id }} cable />
  </>;
}

/** Lo que dice una tabla del carro. Lleva a ese renglón de la hoja. */
export function FilaDeTabla({ f }: { f: EnTabla }) {
  const { laminas } = useAuto()!.datos;
  return <button className="btn ancho izq" onClick={() => irATexto(f.lamina, f.n)}><span><b>{enEspanol(f.dice) ?? f.dice}</b><span className="gris bloque">{f.amperes && `De ${num(f.amperes)} A. `}{tituloCorto(f.lamina, laminas)}</span></span><Icono de="seguir" /></button>;
}

/** Qué alimenta un fusible o prende un relé, según las tablas del carro. Con dos cajas de fusibles, el mismo número puede ser otra cosa. */
export function QueProtege({ lamina, codigo, texto, fusible }: { lamina: Lamina; codigo: string; texto: string; fusible: boolean }) {
  const { laminas } = useAuto()!.datos, suyas = loQueProtege(codigo, amperesDe(texto), lamina, laminas), todas = enTablas(codigo, laminas), otras = todas.filter((f, i) => !suyas.some((g) => igual(g.dice, f.dice)) && todas.findIndex((g) => igual(g.dice, f.dice)) === i);
  if (!todas.length) return null;
  const fila = (f: EnTabla) => <FilaDeTabla key={`${f.lamina.id} ${f.n}`} f={f} />;
  return <>
    <h3>{fusible ? 'Qué protege' : 'Para qué es'}</h3>
    {suyas.length > 1 && <p>Hay más de una tabla con ese número. Mira cuál es la caja de tu carro.</p>}
    {!suyas.length && <p>Las tablas de este carro dicen otra cosa de ese número. Puede ser el de otra caja.</p>}
    {suyas.map(fila)}
    {suyas.length && otras.length ? <Plegado titulo="Otras tablas, con el mismo número">{otras.map(fila)}</Plegado> : otras.map(fila)}
  </>;
}

/** Un texto de una hoja en portugués, con sus propios códigos. */
function TextoDeManual({ lamina, t }: { lamina: Lamina; t: TextoPx }) {
  const auto = useAuto()!, { laminas } = auto.datos, letrero = letreroDe(lamina, t), d = leerManual(t.t), borne = borneEscrito(t.t), color = colorImpreso(t.t, lamina.idioma), es = d || borne || color ? null : enEspanol(letrero.t);
  const fusible = d?.que.startsWith('Fusible'), rele = d?.que.startsWith('Relé'), deFalla = leerCodigo(t.t), pieza = piezaDelTexto(auto, t.t, leerManual), pin = d ? pinDeComputadora(t.t, auto.datos.componentes) : null, fuente = pin && fuenteDeLosPines(pin.pieza);
  const url = useImagen({ ruta: lamina.imagen }), zonas = useZonas(lamina);
  // El cable que llega a este código, o la pieza que tiene este nombre adentro.
  const lugar = useBuscado(url, `${lamina.id} ${t.n}`, (u) => deUnTexto(u, lamina, zonas, t)), caja = lugar?.borde ? lugar : null, cable = lugar?.borde ? null : lugar, deCable = cable && colorDeLaLinea(cable, lamina, [t.x + t.ancho / 2, t.y + t.alto / 2]);
  // «F07», «F7» y «F07 10A» son el mismo fusible. Un pin «A12» de otro recuadro, en cambio, es de otra pieza.
  const suyo = (x: string) => igual(x, letrero.t) || Boolean(d && leerManual(x)?.codigo === d.codigo && leerManual(x)?.pin === d.pin);
  const iguales = letrerosDe(lamina).filter((k) => suyo(k.t)).map((k) => k.partes[0]!.n), otras = color ? [] : laminas.flatMap((l) => { const hay = l.id === lamina.id ? [] : letrerosDe(l).filter((k) => suyo(k.t)).map((k) => k.partes[0]!.n); return hay.length ? [{ l, hay }] : []; });
  const dondeMas = <DondeMas lamina={lamina} iguales={iguales} este={letrero.partes[0]!.n} otras={otras} />, cuantas = iguales.length + otras.length;
  return <>
    <Cabeza izq={d || borne ? <span className="cod">{t.t}</span> : undefined} titulo={d?.que ?? borne?.que ?? (color ? `Cable ${nombreColor(color)}` : es ?? `Dice «${recortar(letrero.t, 120)}»`)}>
      <p className="gris">{es && <>En la hoja dice «{recortar(letrero.t, 160)}».<br /></>}{tituloCorto(lamina, laminas)}</p>
    </Cabeza>
    {pieza && <FilaPieza pieza={pieza} abrir={nav.elegir} />}
    {d?.si && <p>{d.si}</p>}
    {cable && <button className="btn lleno ancho" onClick={() => irALinea(lamina, cable)}>{deCable ? <><Chip color={deCable} />Ver su cable, {nombreColor(deCable)}</> : 'Ver el cable que sale de aquí'}</button>}
    {caja && <button className="btn lleno ancho" onClick={() => irALinea(lamina, caja)}>Ver la pieza y sus cables</button>}
    {(fusible || rele) && <QueProtege lamina={lamina} codigo={d!.codigo} texto={t.t} fusible={Boolean(fusible)} />}
    {pin && <><p className="que-es">Si este recuadro es la computadora del motor, ese pin es:</p><FilaPin pin={pin.pin} pieza={pin.pieza} abrir={nav.elegir} /><Estado de={{ estado: 'sin_verificar', ...(fuente ? { fuentes: [fuente] } : {}) }} /></>}
    {deFalla && <button className="btn ancho izq" onClick={() => nav.ir({ capa: { tipo: 'buscador', texto: deFalla.codigo } })}><span>Es un código del escáner. <b>Ver qué quiere decir</b></span><Icono de="seguir" /></button>}
    {cuantas > 1 && (d?.pin ? <Plegado titulo="Dónde más está escrito"><p className="gris">En otro recuadro es el pin de otra pieza.</p>{dondeMas}</Plegado> : <><h3>Dónde más está</h3>{dondeMas}</>)}
    <p className="gris con-aire">{es ? 'La hoja la leyó la app, y también la tradujo. Compárala con el dibujo antes de usarla.' : 'Los textos los leyó la app. Compáralos con la hoja antes de usarlos.'}</p>
    <Anotar sobre={{ lamina: lamina.id }} cable />
  </>;
}

/** El color escrito al lado de una línea, lo más cerca posible de un punto de ella. */
export const colorDeLaLinea = (v: LineaVista, lamina: Lamina, desde: Coord = v.desde) => coloresDesde(v, desde, textosDe(lamina), lamina.idioma)[0] ?? null;
