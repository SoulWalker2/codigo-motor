// Un cable o una pieza de una hoja en portugués, con las piezas pintadas y el nombre escrito adentro: de dónde a dónde va, en español.
import { useState } from 'react';
import { nombreColor } from '../dominio/colores';
import type { Caja } from '../dominio/geometria';
import { tituloCorto } from '../dominio/laminas';
import type { Final } from '../dominio/lineas';
import { amperesDe, leerManual } from '../dominio/manual';
import { borneEscrito } from '../dominio/nomenclatura';
import { enDuda, nombreDelPin, pinDeComputadora, puedeSerLaComputadora } from '../dominio/pinesComputadora';
import { enEspanol } from '../dominio/portugues';
import { dichoEnPunta, enSerie, nombreDeLaCaja, pinSinLeer, puntaDe } from '../dominio/puntas';
import { loQueProtege } from '../dominio/tablas';
import { enLista, enMinuscula, mayuscula } from '../dominio/textos';
import { coloresDesde, esDeCable, textosDe, textosDeLaLinea, type TextoPx } from '../dominio/textosLamina';
import type { Lamina } from '../dominio/tipos';
import { cablesDeLaCaja, delOtroLado, piezaEn, useBuscado, type CableDePin, type LineaVista } from '../estado/lineas';
import { useAuto } from '../estado/selectores';
import { nav } from '../estado/tienda';
import type { AutoAbierto } from '../estado/tipos';
import { useZonas } from './Circuito';
import { QueProtege, colorDeLaLinea, irALinea, irATexto } from './FichaTexto';
import { Chip, Muestra } from './comunes/datos';
import { CuantoConfiar, LLEGA } from './comunes/partesLinea';
import { Anotar, Cabeza } from './comunes/partesFicha';

const esFusible = (t: TextoPx): boolean => /^(Fusible|Relé)/.test(leerManual(t.t)?.que ?? '');
const laMisma = (a: Caja | undefined, b: Caja): boolean => Boolean(a && Math.abs(a.x - b.x) + Math.abs(a.y - b.y) < 12);

const SIN_LEER = 'El número de este pin no se leyó: míralo en la hoja', NO_SE_LEYO = <span className="cod" aria-hidden="true">?</span>;
/** Lo que hay en una punta, en español: la pieza y su pin, el fusible y lo que protege, el positivo, la masa. */
function enPalabras(f: Final, lamina: Lamina, auto: AutoAbierto) {
  const p = puntaDe(f, lamina, leerManual), es = p.nombre && enEspanol(p.nombre.t), dicho = dichoEnPunta(p, leerManual), fusible = !p.nombre && p.codigo && esFusible(p.codigo) ? leerManual(p.codigo.t)!.codigo : null;
  const protege = fusible ? loQueProtege(fusible, amperesDe(p.codigo!.t), lamina, auto.datos.laminas).map((f) => enEspanol(f.dice) ?? f.dice) : [], pin = p.codigo && !fusible && puedeSerLaComputadora(p.nombre?.t) ? pinDeComputadora(p.codigo.t, auto.datos.componentes) : null;
  const titulo = p.nombre ? es ?? p.nombre.t : dicho ?? (f.que === 'caja' ? 'Una pieza sin nombre en la hoja' : f.que === 'zona' ? auto.piezas.get(f.zona ?? '')?.nombre ?? 'Una pieza marcada' : LLEGA[f.que][0]);
  const serie = fusible ? enSerie(p.codigo!, p.codigo!.x + p.codigo!.ancho / 2 > f.x, lamina, leerManual).map((t) => borneEscrito(t.t)?.que ?? leerManual(t.t)!.que) : [];
  const sinLeer = pinSinLeer(f, p, lamina, leerManual);
  return { ...p, es, titulo, serie, fusible, protege, pin, sinLeer, bajo: sinLeer ? SIN_LEER : p.nombre && dicho ? dicho : f.que === 'caja' || f.que === 'zona' || p.nombre || dicho ? null : LLEGA[f.que][1] };
}

/** El resto del cable, pasando un fusible. */
function PasarElFusible({ f, lamina, url }: { f: Final; lamina: Lamina; url: string }) {
  const zonas = useZonas(lamina), v = useBuscado(url, `${f.x} ${f.y}`, (u) => delOtroLado(u, lamina, zonas, f)), color = v && colorDeLaLinea(v, lamina);
  return v ? <button className="btn chico" onClick={() => irALinea(lamina, v)}>{color && <Chip color={color} />}Seguir del otro lado{color && `, ${nombreColor(color)}`}</button> : null;
}

const PUNTAS = 8;
export function CableDeLaHoja({ lamina, v, url }: { lamina: Lamina; v: LineaVista; url: string | null }) {
  const auto = useAuto()!, zonas = useZonas(lamina), textos = textosDe(lamina), [todas, setTodas] = useState(false), colores = coloresDesde(v, v.desde, textos, lamina.idioma), color = colores[0];
  // Con dos puntas se leen de izquierda a derecha, como en la hoja. Con más, primero las que están cerca de donde se tocó.
  const finales = v.finales.length === 2 ? [...v.finales].sort((a, b) => (Math.abs(a.x - b.x) > 20 ? a.x - b.x : a.y - b.y)) : v.finales, puntas = finales.map((f) => ({ f, d: enPalabras(f, lamina, auto), suyo: colores.length > 1 ? coloresDesde(v, [f.x, f.y], textos, lamina.idioma)[0] : null }));
  // El color escrito en el medio no es un corte: se sabe que el cable sigue del otro lado.
  const saltos = v.tramos.filter((t) => t.salto && !textosDeLaLinea({ tramos: [t], grueso: v.grueso }, textos).some((x) => esDeCable(x.t))).length, otros = textosDeLaLinea(v, textos).filter((t) => !esDeCable(t.t) && !puntas.some(({ d }) => d.codigo?.n === t.n || d.nombre?.partes.includes(t)) && t.t.length > 1);
  return <>
    <Cabeza izq={color ? <Muestra color={color} /> : undefined} titulo={color ? `Cable ${nombreColor(color)}` : 'Cable sin color escrito'}>
      <p className="gris">{color?.texto_fuente && <>En la hoja dice «{color.texto_fuente}».<br /></>}{tituloCorto(lamina, auto.datos.laminas)}</p>
    </Cabeza>
    {colores.length > 1 && <p>La hoja le escribe {colores.length} colores. Cada punta lleva el que tiene más cerca: puede cambiar en un conector.</p>}
    <h3>{puntas.length > 1 ? 'De punta a punta' : 'A dónde llega'}</h3>
    {puntas.slice(0, todas ? undefined : PUNTAS).map(({ f, d, suyo }, i) => {
      const adentro = <>{d.codigo ? <span className="cod">{d.codigo.t}</span> : d.sinLeer && NO_SE_LEYO}<span>
        <b>{d.titulo}</b>
        {d.bajo && <span className="bloque">{d.bajo}</span>}
        {suyo && <span className="bloque"><Chip color={suyo} />{nombreColor(suyo)}</span>}
        {d.protege.length === 1 ? <span className="bloque">Protege: {d.protege[0]}</span> : !!d.protege.length && <span className="bloque">Según la caja de fusibles, protege: {d.protege.slice(0, 2).join('; o ')}{d.protege.length > 2 && '; u otra cosa'}</span>}
        {!!d.serie.length && <span className="bloque">Del otro lado: {enLista(d.serie.map(enMinuscula))}</span>}
        {d.pin && <span className="bloque">{d.nombre ? 'En la computadora' : 'Si es la computadora'}, el {d.pin.pin.n} es: {nombreDelPin(d.pin.pin)}. {enDuda(d.pin.pin) ? 'Está en duda' : 'Sin verificar'}.</span>}
        {d.es && <span className="gris bloque">Dice «{d.nombre!.t}»</span>}
        {!!d.otros.length && <span className="gris bloque">Al lado dice {enLista(d.otros.map((o) => `«${o.t}»`))}</span>}
      </span></>, texto = d.nombre?.partes[0] ?? d.codigo;
      return (
        <div key={i} className="llegada">
          {f.caja && url ? <button className="hallazgo" onClick={() => nav.elegir({ tipo: 'linea', lamina: lamina.id, ...piezaEn(url, zonas, f.caja!) })}>{adentro}</button>
            : texto ? <button className="hallazgo" onClick={() => irATexto(lamina, texto.n)}>{adentro}</button> : <p className="hallazgo">{adentro}</p>}
          {d.fusible && f.caja && url && <PasarElFusible f={f} lamina={lamina} url={url} />}
          {d.pin && <button className="btn chico" onClick={() => nav.elegir({ tipo: 'pin', ecu: d.pin!.pieza.id, conector: '', n: d.pin!.pin.n })}>Ver el pin {d.pin.pin.n}</button>}
        </div>
      );
    })}
    {!todas && puntas.length > PUNTAS && <button className="btn ancho con-aire" onClick={() => setTodas(true)}>Ver las {puntas.length} puntas</button>}
    {!!otros.length && <><h3>Lo que dice al lado</h3><div className="textos">{otros.slice(0, 6).map((t) => <button key={t.n} className="btn chico" onClick={() => irATexto(lamina, t.n)}>{t.t}</button>)}</div></>}
    <CuantoConfiar saltos={saltos} dudas={v.dudas.length} />
    <Anotar sobre={{ lamina: lamina.id }} cable />
  </>;
}

/** «va a inyector 1 (02) y a fusible 24», con lo que tiene nombre primero. */
function aDonde(v: LineaVista, caja: Caja, lamina: Lamina, auto: AutoAbierto): string {
  const otras = v.finales.filter((f) => !laMisma(f.caja, caja)).map((f) => enPalabras(f, lamina, auto)).sort((a, b) => Number(!a.nombre) - Number(!b.nombre) || Number(!a.codigo) - Number(!b.codigo));
  const dicen = [...new Set(otras.map((o) => (/^(Va|Llega|Aquí)/.test(o.titulo) ? enMinuscula(o.titulo) : `va a ${enMinuscula(o.titulo)}${o.nombre && o.codigo ? ` (${o.codigo.t})` : ''}`)))], mas = dicen.length - 3;
  return mas > 1 ? `${dicen.slice(0, 3).join(', ')} y a ${mas} lugares más` : enLista(dicen);
}

const DE_ENTRADA = 12;
/** Una pieza de la hoja: su nombre y los cables que salen de cada pin. */
export function PiezaDeLaHoja({ lamina, caja, url }: { lamina: Lamina; caja: Caja; url: string | null }) {
  const auto = useAuto()!, zonas = useZonas(lamina), [todos, setTodos] = useState(false), nombre = nombreDeLaCaja(caja, lamina, leerManual), es = nombre && enEspanol(nombre.t), textos = textosDe(lamina);
  const cables = useBuscado(url, `${caja.x} ${caja.y} ${caja.ancho}`, (u) => cablesDeLaCaja(u, lamina, zonas, caja));
  // Un recuadro con un solo texto adentro es eso: un fusible, un relé o un borne.
  const suyos = textos.filter((t) => t.x > caja.x - 4 && t.y > caja.y - 4 && t.x + t.ancho < caja.x + caja.ancho + 4 && t.y + t.alto < caja.y + caja.alto + 4), solo = suyos.length === 1 ? suyos[0]! : null, borne = solo && borneEscrito(solo.t), fusible = solo && esFusible(solo) ? leerManual(solo.t) : null;
  const serie = solo && (fusible || borne) ? [false, true].flatMap((der) => enSerie(solo, der, lamina, leerManual)) : [], colorDe = ({ pin, v }: CableDePin) => { const f = v.finales.filter((x) => laMisma(x.caja, caja)).sort((a, b) => (pin ? Math.hypot(a.x - pin.x, a.y - pin.y) - Math.hypot(b.x - pin.x, b.y - pin.y) : 0))[0]; return colorDeLaLinea(v, lamina, f && [f.x, f.y]); };
  const conNumero = Boolean(cables?.some((c) => c.pin));
  return <>
    <Cabeza izq={fusible || borne ? <span className="cod">{solo!.t}</span> : undefined} titulo={fusible?.que ?? borne?.que ?? (nombre ? es ?? nombre.t : 'Una pieza sin nombre en la hoja')}><p className="gris">{es && <>En la hoja dice «{nombre!.t}».<br /></>}{tituloCorto(lamina, auto.datos.laminas)}</p></Cabeza>
    {fusible && <QueProtege lamina={lamina} codigo={fusible.codigo} texto={solo!.t} fusible={fusible.que.startsWith('Fusible')} />}
    {!!serie.length && <p>Está en serie con {enLista(serie.map((t) => { const b = borneEscrito(t.t); return b ? `el ${t.t} (${enMinuscula(b.que)})` : `el ${enMinuscula(leerManual(t.t)!.que)}`; }))}.</p>}
    {cables === undefined ? <p role="status">Siguiendo sus cables…</p> : cables?.length ? <>
      <h3>Sus cables</h3>
      {cables.slice(0, todos ? undefined : DE_ENTRADA).map((c, i) => {
        const color = colorDe(c), va = aDonde(c.v, caja, lamina, auto), dePin = c.pin && !fusible && puedeSerLaComputadora(nombre?.t) ? pinDeComputadora(c.pin.t, auto.datos.componentes) : null;
        return (
          <button key={i} className="hallazgo" onClick={() => irALinea(lamina, c.v)}>
            {c.pin ? <span className="cod">{c.pin.t}</span> : conNumero && NO_SE_LEYO}
            <span>{color ? <b><Chip color={color} />{mayuscula(nombreColor(color))}</b> : <b>Cable sin color escrito</b>}{va && <span className="bloque">{va}</span>}{!c.pin && conNumero && <span className="gris bloque">{SIN_LEER}.</span>}{dePin && <span className="gris bloque">Si es la computadora: {nombreDelPin(dePin.pin)}. {enDuda(dePin.pin) ? 'Está en duda' : 'Sin verificar'}.</span>}</span>
          </button>
        );
      })}
      {!todos && cables.length > DE_ENTRADA && <button className="btn ancho" onClick={() => setTodos(true)}>Ver los {cables.length}</button>}
      <p className="gris con-aire">Los siguió la app sola sobre el dibujo. Repásalos con el dedo antes de medir.</p>
    </> : !serie.length && <p>No se ve ningún cable que salga de aquí.</p>}
    <Anotar sobre={{ lamina: lamina.id }} cable />
  </>;
}
