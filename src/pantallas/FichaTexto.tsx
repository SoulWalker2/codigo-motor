// Algo escrito en la lámina: qué quiere decir, dónde más está y, si es una pista, en qué hoja sigue.
import { useState } from 'react';
import { nombreColor } from '../dominio/colores';
import { palabras } from '../dominio/buscar';
import { leerBorne, leerDesignacion } from '../dominio/nomenclatura';
import { enMinuscula } from '../dominio/textos';
import type { HalladoEnLamina } from '../dominio/enLaminas';
import { colorImpreso, dondeSigue, leyendaDe, textosDe, type TextoPx } from '../dominio/textosLamina';
import type { Lamina, Pieza } from '../dominio/tipos';
import { lineaDelTexto } from '../estado/lineas';
import { useAuto } from '../estado/selectores';
import { nav } from '../estado/tienda';
import type { AutoAbierto } from '../estado/tipos';
import { Chip, plural } from './comunes/datos';
import { FilaPieza } from './comunes/FilaPieza';
import { Icono } from './comunes/Icono';
import { urlDeImagen } from './comunes/Imagen';
import { Anotar, Cabeza } from './comunes/partesFicha';

const igual = (a: string, b: string): boolean => a.replace(/\s/g, '').toUpperCase() === b.replace(/\s/g, '').toUpperCase();
const medio = (t: TextoPx): number => t.x + t.ancho / 2;

/** La pieza cargada en este carro que lleva ese código. «J220/12» también es J220. */
export function piezaDelTexto(auto: AutoAbierto, t: string): Pieza | undefined {
  const codigo = leerDesignacion(t)?.codigo ?? t;
  return auto.datos.componentes.find((p) => igual(p.codigo, codigo));
}

/**
 * Qué es, en una línea: lo que dice la leyenda del propio diagrama, y si no, cómo lo nombra Volkswagen.
 * La leyenda suele estar en alemán, portugués o inglés. En ese caso trae también lo que ese código suele ser, en español.
 */
export function queEs(t: string, laminas: Lamina[]): { que: string; leyenda: boolean; suele?: string } | null {
  const d = leerDesignacion(t);
  if (!d) return null;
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
  const dice = queEs(h.t, useAuto()!.datos.laminas), que = dice?.que, corto = h.t.length < 12;
  return (
    <button className="hallazgo" onClick={() => irATexto(h.lamina, h.n)}>
      {corto && <span className="cod">{h.t}</span>}<span>{(que || !corto) && <b>{que ?? h.t}</b>}{dice?.suele && <span className="bloque">Suele ser: {dice.suele}</span>}<span className="gris bloque">{h.lamina.titulo}{h.veces > 1 && `, ${h.veces} veces`}</span></span>
    </button>
  );
}

export const irATexto = (l: Lamina, n: number): void => nav.irAPestana('circuito', { modo: 'lamina', lamina: l.id, elegido: { tipo: 'texto', lamina: l.id, n } });

/** Pasa a la otra hoja con el cable ya encendido. Si ahí no se encuentra, muestra el número. */
export async function seguirEnPista(auto: AutoAbierto, l: Lamina, t: TextoPx): Promise<void> {
  const url = await urlDeImagen(l.imagen, auto.fila.clave), v = url ? await lineaDelTexto(url, l, l.zonas, t).catch(() => null) : null;
  if (v) nav.irAPestana('circuito', { modo: 'lamina', lamina: l.id, elegido: { tipo: 'linea', lamina: l.id, x: v.desde[0], y: v.desde[1] } }); else irATexto(l, t.n);
}

/** «Sigue en la pista 19: hoja 3», para pasar de una hoja a la otra sin perder el cable. */
export function Sigue({ pista, lamina, en, texto }: { pista: string; lamina: Lamina; en: Lamina; texto: TextoPx }) {
  const auto = useAuto()!, [va, setVa] = useState(false);
  return <button className="btn ancho izq" disabled={va} onClick={() => { setVa(true); void seguirEnPista(auto, en, texto).finally(() => setVa(false)); }}><span>{va ? 'Buscando el cable…' : <>Sigue en la pista {pista}: <b>{en.id === lamina.id ? 'esta misma hoja' : en.titulo}</b></>}</span><Icono de="seguir" /></button>;
}

export function FichaTexto({ lamina, n }: { lamina: Lamina; n: number }) {
  const auto = useAuto()!, { laminas } = auto.datos, textos = textosDe(lamina), t = textos[n];
  if (!t) return null;
  const pieza = piezaDelTexto(auto, t.t), que = queEs(t.t, [lamina, ...laminas]), color = colorImpreso(t.t, lamina.idioma), borne = leerBorne(t.t);
  const iguales = textos.filter((x) => igual(x.t, t.t)), cual = iguales.indexOf(t), siguen = dondeSiguen(t.t, medio(t), lamina, laminas);
  const otras = laminas.flatMap((l) => { const hay = l.id === lamina.id ? [] : textosDe(l).filter((x) => igual(x.t, t.t)); return hay.length ? [{ l, hay }] : []; });
  return <>
    <Cabeza titulo={`Dice «${t.t}»`}><p className="gris">{lamina.titulo}</p></Cabeza>
    {pieza ? <FilaPieza pieza={pieza} abrir={nav.elegir} /> : que && <p className="que-es"><b>{que.que}</b><span className="gris bloque">{que.leyenda ? <>Lo dice la leyenda del diagrama.{que.suele && <> En Volkswagen, {t.t.split('/')[0]!.trim()} suele ser: <b>{que.suele}</b>.</>}</> : 'Así la nombra Volkswagen. Si la leyenda de tu diagrama dice otra cosa, vale la leyenda.'}</span></p>}
    {color?.base && <p className="cable"><Chip color={color} /><span>Cable {nombreColor(color)} <span className="gris">según el diagrama</span></span></p>}
    {borne && <p className="que-es">Si es un borne: <b>{borne.charAt(0).toLowerCase() + borne.slice(1)}</b>.</p>}
    {siguen.map(({ lamina: l, texto }) => <Sigue key={l.id} pista={t.t} lamina={lamina} en={l} texto={texto} />)}
    <h3>{iguales.length + otras.length > 1 ? 'Dónde más está' : 'Está solo aquí'}</h3>
    {iguales.length > 1 && <button className="btn ancho izq" onClick={() => nav.cambiar({ elegido: { tipo: 'texto', lamina: lamina.id, n: iguales[(cual + 1) % iguales.length]!.n } })}><span>En esta lámina, el {cual + 1} de {iguales.length}. <b>Ver el siguiente</b></span><Icono de="seguir" /></button>}
    {otras.map(({ l, hay }) => <button key={l.id} className="btn ancho izq" onClick={() => irATexto(l, hay[0]!.n)}><span>{l.titulo} <span className="gris">{plural(hay.length, 'vez', 'veces')}</span></span><Icono de="seguir" /></button>)}
    <p className="gris con-aire">Los textos los leyó la app. Compáralos con la hoja antes de usarlos.</p>
    <Anotar sobre={{ lamina: lamina.id }} cable />
  </>;
}
