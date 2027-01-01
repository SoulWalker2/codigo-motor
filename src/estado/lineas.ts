// Las líneas de una lámina. La imagen se lee una sola vez, en otro hilo para no trabar la pantalla, y se guarda la última.
import { useEffect, useEffectEvent, useMemo, useState } from 'react';
import type { PedidoLamina, RespuestaLamina } from '../datos/lamina-aparte';
import { juntar } from '../dominio/encuadre';
import type { Caja } from '../dominio/geometria';
import { dondeLlegan, leerTrazos, lineasEntre, seguirLinea, type Final, type Rotulo, type Seguida, type Trazos, type ZonaPx } from '../dominio/lineas';
import { leerManual } from '../dominio/manual';
import { esPin, nombraA, pinesDeLaCaja, puntaDe } from '../dominio/puntas';
import { estaEnTabla } from '../dominio/tablas';
import { coloresDesde, esDeCable, textosDe, type TextoPx } from '../dominio/textosLamina';
import type { Coord, Lamina, Zona } from '../dominio/tipos';

/** Una lámina más grande que esto se lee achicada: para seguir un cable alcanza, y no llena la memoria del teléfono. */
const PIXELES = 12e6;
interface Leida { trazos: Trazos; escala: number }
let ultima: { url: string; pedida: Promise<Leida>; lista?: Leida } | null = null;
/** El recuadro de lo dibujado en cada lámina, en sus medidas. Llega antes que las líneas. */
const dibujos = new Map<string, Caja | null>();
const esperanDibujo = new Set<() => void>();
const ponerDibujo = (url: string, c: Caja | null): void => { if (dibujos.has(url)) return; dibujos.set(url, c); for (const avisa of esperanDibujo) avisa(); };

export function leerLamina(url: string, lamina: Lamina): Promise<Leida> {
  if (ultima?.url === url) return ultima.pedida;
  const esta: NonNullable<typeof ultima> = { url, pedida: leer(url, lamina) };
  ultima = esta;
  esta.pedida.then((l) => { esta.lista = l; }, () => { if (ultima === esta) ultima = null; });
  return esta.pedida;
}

/**
 * Dónde está el dibujo de una lámina. undefined hasta saberlo; null si hay que mostrarla entera. De paso la lee toda por adelantado:
 * así el primer toque contesta enseguida.
 */
export function useDibujo(url: string | null, lamina: Lamina): Caja | null | undefined {
  const [, otraVez] = useState(0);
  useEffect(() => {
    if (!url) return;
    const avisa = () => otraVez((n) => n + 1);
    esperanDibujo.add(avisa);
    leerLamina(url, lamina).catch(() => { /* se muestra igual: lo que no se pudo es seguir sus líneas */ });
    return () => { esperanDibujo.delete(avisa); };
  }, [url, lamina]);
  return url ? dibujos.get(url) : undefined;
}

const aLeer = ({ ancho, alto, ...resto }: Lamina) => {
  const escala = Math.min(1, Math.sqrt(PIXELES / (ancho * alto)));
  // Saber dónde hay letras evita tomarlas por líneas, y un color escrito en el medio de un cable no lo corta.
  const rotulos = textosDe({ ancho, alto, ...resto }).map((t): Rotulo => ({ x: t.x * escala, y: t.y * escala, ancho: t.ancho * escala, alto: t.alto * escala, corta: t.t.trim().length > 2 && esDeCable(t.t) }));
  return { escala, w: Math.round(ancho * escala), h: Math.round(alto * escala), rotulos };
};

let trabajador: Worker | null | undefined, pedidos = 0;
/** En otro hilo. null si el aparato no puede, o si la imagen es de las que solo abre la página. */
async function leerAparte(url: string, lamina: Lamina): Promise<Leida | null> {
  if (trabajador === undefined) {
    trabajador = null;
    if (typeof Worker === 'function' && typeof OffscreenCanvas === 'function') { const Aparte = (await import('virtual:lector')).default; if (Aparte) trabajador = new Aparte(); }
  }
  const t = trabajador;
  if (!t) return null;
  const { escala, w, h, rotulos } = aLeer(lamina), id = ++pedidos;
  return new Promise((listo) => {
    const terminar = (l: Leida | null) => { t.removeEventListener('message', llega); t.removeEventListener('error', falla); listo(l); };
    const llega = ({ data: r }: MessageEvent<RespuestaLamina>) => {
      if (r.id !== id) return;
      // Los textos también cuentan: uno muy claro no se ve en la vista chica.
      if ('dibujo' in r) ponerDibujo(url, r.dibujo && juntar([{ x: r.dibujo.x * lamina.ancho, y: r.dibujo.y * lamina.alto, ancho: r.dibujo.ancho * lamina.ancho, alto: r.dibujo.alto * lamina.alto }, ...textosDe(lamina)]));
      else terminar('trazos' in r ? { trazos: r.trazos, escala } : null);
    };
    // No arrancó: de ahora en adelante lee la página.
    const falla = () => { trabajador = null; terminar(null); };
    t.addEventListener('message', llega); t.addEventListener('error', falla);
    t.postMessage({ id, url, ancho: w, alto: h, rotulos } satisfies PedidoLamina);
  });
}

async function leer(url: string, lamina: Lamina): Promise<Leida> {
  const aparte = await leerAparte(url, lamina).catch(() => null);
  if (aparte) return aparte;
  if (ultima?.url !== url) throw new Error('Ya se pidió otra lámina');
  // Sin saber dónde está el dibujo, se muestra entera.
  ponerDibujo(url, null);
  // En la misma página, de a pedazos para no trabarla.
  const { escala, w, h, rotulos } = aLeer(lamina), img = new Image();
  img.src = url;
  await img.decode();
  const hoja = Object.assign(document.createElement('canvas'), { width: w, height: h }), c = hoja.getContext('2d', { willReadFrequently: true })!;
  c.fillStyle = '#fff';
  c.fillRect(0, 0, w, h);
  c.drawImage(img, 0, 0, w, h);
  try { return { trazos: await leerTrazos((y, filas) => c.getImageData(0, y, w, filas).data, w, h, () => new Promise((r) => setTimeout(r)), rotulos), escala }; } finally { hoja.width = 0; }
}

/** Una línea seguida, ya en las medidas de la lámina y con lo que hay en cada punta. */
export interface LineaVista extends Seguida {
  /** Las piezas a las que llega, sin repetir. */
  piezas: string[];
  /** Otras láminas en las que sigue. */
  siguen: string[];
  /** Las puntas que no llegan a una pieza marcada. */
  sueltas: Final[];
  grueso: number;
}

const enPixeles = (zonas: Zona[], { trazos: t }: Leida): ZonaPx[] => zonas.map((z) => ({ id: z.id, x: z.x * t.ancho, y: z.y * t.alto, ancho: z.w * t.ancho, alto: z.h * t.alto }));

function vestir(s: Seguida, zonas: Zona[], { trazos, escala: e }: Leida): LineaVista {
  const c = ([x, y]: Coord): Coord => [x / e, y / e], caja = (k: Caja): Caja => ({ x: k.x / e, y: k.y / e, ancho: k.ancho / e, alto: k.alto / e });
  const finales = s.finales.map((f): Final => ({ ...f, x: f.x / e, y: f.y / e, ...(f.caja ? { caja: caja(f.caja) } : {}), ...(f.texto ? { texto: caja(f.texto) } : {}) })), deZona = new Map(zonas.map((z) => [z.id, z]));
  const suyas = finales.flatMap((f) => { const z = f.zona && deZona.get(f.zona); return z ? [z] : []; });
  return {
    desde: c(s.desde), tramos: s.tramos.map((t) => ({ ...t, de: c(t.de), a: c(t.a) })), dudas: s.dudas.map(c), finales, ...(s.borde ? { borde: caja(s.borde) } : {}), grueso: trazos.grueso / e,
    piezas: [...new Set(suyas.flatMap((z) => z.componente ?? []))], siguen: [...new Set(suyas.flatMap((z) => z.sigue_en ?? []))], sueltas: finales.filter((f) => !f.zona),
  };
}

/** Lo último que se siguió, por el punto que queda elegido: así la ficha y el dibujo muestran justo ese cable, sin buscarlo otra vez. */
const seguidas = new Map<string, LineaVista>(), clave = (url: string, zonas: Zona[], x: number, y: number): string => `${url} ${Math.round(x * 10)} ${Math.round(y * 10)} ${zonas.map((z) => z.id).join()}`;
/** El punto con el que se elige una línea ya seguida. */
export const puntoDe = (v: LineaVista): { x: number; y: number } => ({ x: Math.round(v.desde[0] * 10) / 10, y: Math.round(v.desde[1] * 10) / 10 });

/** Desde donde se tocó. null si ahí no hay ninguna línea. */
export async function lineaEn(url: string, lamina: Lamina, zonas: Zona[], x: number, y: number, radio: number): Promise<LineaVista | null> {
  const l = await leerLamina(url, lamina), s = seguirLinea(l.trazos, enPixeles(zonas, l), x * l.escala, y * l.escala, radio * l.escala), v = s && vestir(s, zonas, l);
  if (v) {
    const p = puntoDe(v), k = clave(url, zonas, p.x, p.y);
    seguidas.delete(k);
    seguidas.set(k, v);
    if (seguidas.size > 200) seguidas.delete(seguidas.keys().next().value!);
  }
  return v;
}

/** El cable que llega a un número suelto o a un recuadro: se busca a los cuatro costados del texto, y gana el más largo. */
export async function lineaDelTexto(url: string, lamina: Lamina, zonas: Zona[], t: Caja): Promise<LineaVista | null> {
  const g = Math.min(t.ancho, t.alto), cx = t.x + t.ancho / 2, cy = t.y + t.alto / 2, largo = (v: LineaVista) => v.tramos.reduce((s, r) => s + Math.hypot(r.a[0] - r.de[0], r.a[1] - r.de[1]), 0);
  let mejor: LineaVista | null = null;
  for (const d of [1.2, 1.8, 2.5]) for (const [x, y] of [[cx, t.y - g * d], [cx, t.y + t.alto + g * d], [t.x - g * d, cy], [t.x + t.ancho + g * d, cy]] as Coord[]) {
    const v = await lineaEn(url, lamina, zonas, x, y, g * 0.5);
    if (v && !v.borde && v.finales.some((f) => Math.hypot(f.x - cx, f.y - cy) < g * 3 + t.ancho) && (!mejor || largo(v) > largo(mejor))) mejor = v;
  }
  return mejor;
}

const parecidas = (a: Caja, b: Caja): boolean => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.ancho - b.ancho) + Math.abs(a.alto - b.alto) < 12;

/** El cable que sale del otro lado de una pieza chica. Un fusible no es el final: el cable sigue, casi siempre de otro color. */
export async function delOtroLado(url: string, lamina: Lamina, zonas: Zona[], { x, y, caja: c }: Final): Promise<LineaVista | null> {
  if (!c) return null;
  const deLado = Math.min(Math.abs(x - c.x), Math.abs(c.x + c.ancho - x)) <= Math.min(Math.abs(y - c.y), Math.abs(c.y + c.alto - y)), m = 8;
  const p: Coord = deLado ? [Math.abs(x - c.x) < Math.abs(c.x + c.ancho - x) ? c.x + c.ancho + m : c.x - m, c.y + c.alto / 2] : [c.x + c.ancho / 2, Math.abs(y - c.y) < Math.abs(c.y + c.alto - y) ? c.y + c.alto + m : c.y - m];
  const v = await lineaEn(url, lamina, zonas, p[0], p[1], Math.min(c.ancho, c.alto) * 0.6);
  return v && !v.borde && v.finales.some((f) => f.caja && parecidas(f.caja, c) && Math.hypot(f.x - x, f.y - y) > 6) ? v : null;
}

/**
 * Lo que hay que abrir al tocar un texto de una hoja con piezas pintadas: de un color o de un pin, su cable; del nombre de una pieza o
 * de un fusible, la pieza. null si no es nada de eso: queda el texto.
 */
export async function deUnTexto(url: string, lamina: Lamina, zonas: Zona[], t: TextoPx): Promise<LineaVista | null> {
  const x = t.x + t.ancho / 2, y = t.y + t.alto / 2, v = estaEnTabla(lamina, t) ? null : await lineaEn(url, lamina, zonas, x, y, Math.min(t.ancho, t.alto) / 2);
  if (esDeCable(t.t)) return v && !v.borde ? v : lineaDelTexto(url, lamina, zonas, t);
  if (v?.borde && nombraA(t, v.borde, lamina, leerManual)) return v;
  return esPin(t.t, leerManual) ? lineaDelTexto(url, lamina, zonas, t) : null;
}

/** Elegir una pieza de la hoja de la que ya se sabe el borde, sin buscarla otra vez. */
export function piezaEn(url: string, zonas: Zona[], c: Caja): { x: number; y: number } {
  const v: LineaVista = { desde: [c.x + c.ancho / 2, c.y + c.alto / 2], tramos: [], finales: [], dudas: [], borde: c, piezas: [], siguen: [], sueltas: [], grueso: 2 }, p = puntoDe(v);
  seguidas.set(clave(url, zonas, p.x, p.y), v);
  return p;
}

export interface CableDePin { pin?: TextoPx; v: LineaVista }
let ultimaCaja: { k: string; cables: Promise<CableDePin[]> } | null = null;
/** Los cables de una pieza de la hoja, pin por pin. La ficha y el dibujo piden los mismos: se buscan una sola vez. */
export function cablesDeLaCaja(url: string, lamina: Lamina, zonas: Zona[], c: Caja): Promise<CableDePin[]> {
  const k = `${clave(url, zonas, c.x, c.y)} ${Math.round(c.ancho)} ${Math.round(c.alto)}`;
  if (ultimaCaja?.k === k) return ultimaCaja.cables;
  const esta = { k, cables: buscarCables(url, lamina, zonas, c) };
  esta.cables.catch(() => { if (ultimaCaja === esta) ultimaCaja = null; });
  return (ultimaCaja = esta).cables;
}

async function buscarCables(url: string, lamina: Lamina, zonas: Zona[], c: Caja): Promise<CableDePin[]> {
  const salen: (CableDePin & { en: Final })[] = [], pines = pinesDeLaCaja(c, lamina, leerManual).filter(({ t }) => !nombraA(t, c, lamina, leerManual));
  // Por dónde entra a la pieza: su punta de ahí que queda más cerca del punto en que se buscó.
  const entra = (v: LineaVista | null, x: number, y: number) => (v && !v.borde ? v.finales.filter((f) => f.caja && parecidas(f.caja, c)).sort((p, q) => Math.hypot(p.x - x, p.y - y) - Math.hypot(q.x - x, q.y - y))[0] : undefined);
  const esta = (v: LineaVista) => salen.some((s) => s.v.tramos[0]!.de.join() === v.tramos[0]?.de.join() || s.v.finales.every((f) => v.finales.some((g) => Math.hypot(f.x - g.x, f.y - g.y) < 6)));
  let vueltas = 0;
  // Una computadora tiene más de cien: se hace de a pocos para no trabar la pantalla.
  const buscar = async (x: number, y: number, r: number) => { if (++vueltas % 8 === 0) await new Promise((sigue) => setTimeout(sigue)); return lineaEn(url, lamina, zonas, x, y, r); };
  for (const { t, lado } of pines) {
    const m = 8, cx = t.x + t.ancho / 2, cy = t.y + t.alto / 2, [x, y] = ({ izquierda: [Math.min(c.x, t.x) - m, cy], derecha: [Math.max(c.x + c.ancho, t.x + t.ancho) + m, cy], arriba: [cx, Math.min(c.y, t.y) - m], abajo: [cx, Math.max(c.y + c.alto, t.y + t.alto) + m] } as const)[lado];
    const v = await buscar(x, y, t.alto * 0.6);
    if (v && !v.borde && v.tramos.length) salen.push({ pin: t, v, en: entra(v, x, y) ?? { x, y, que: 'caja' } });
  }
  // Los de una sin pines escritos, como un fusible, salen del medio de sus costados.
  if (!pines.length) {
    const cx = c.x + c.ancho / 2, cy = c.y + c.alto / 2, r = Math.min(c.ancho, c.alto) * 0.6;
    for (const [x, y] of [[c.x - 8, cy], [c.x + c.ancho + 8, cy], [cx, c.y - 8], [cx, c.y + c.alto + 8]] as Coord[]) { const v = await buscar(x, y, r), en = entra(v, x, y); if (v && en && !esta(v)) salen.push({ v, en }); }
  }
  // Y los que llegan a un pin que no está en el borde o no se leyó: sin ellos, un inyector parecería tener un solo cable. Uno que no va a
  // ningún lado ni tiene color escrito no se cuenta: puede ser una flecha de las que avisan que el cable sigue.
  const { trazos, escala: e } = await leerLamina(url, lamina), junto = pines.length ? Math.max(...pines.map(({ t }) => Math.min(t.ancho, t.alto))) : 12;
  for (const [px, py] of dondeLlegan(trazos, { x: c.x * e, y: c.y * e, ancho: c.ancho * e, alto: c.alto * e })) {
    const x = px / e, y = py / e;
    if (salen.some((s) => Math.hypot(s.en.x - x, s.en.y - y) < junto * 1.5)) continue;
    const v = await buscar(x, y, trazos.grueso / e), en = entra(v, x, y);
    if (!v || !en || esta(v) || !(v.finales.some((f) => !/^(fin|linea)$/.test(f.que) && !(f.caja && parecidas(f.caja, c))) || coloresDesde(v, v.desde, textosDe(lamina), lamina.idioma).length)) continue;
    const pin = puntaDe(en, lamina, leerManual).codigo;
    salen.push({ v, en, ...(pin && !salen.some((s) => s.pin?.n === pin.n) ? { pin } : {}) });
  }
  // En el orden del dibujo: primero un costado, de arriba abajo, y después el otro.
  const lado = (f: Final) => (Math.abs(f.x - c.x) < 24 ? 0 : Math.abs(f.x - c.x - c.ancho) < 24 ? 1 : 2);
  return salen.sort((a, b) => lado(a.en) - lado(b.en) || a.en.y - b.en.y || a.en.x - b.en.x);
}

/** undefined mientras se lee la imagen. */
function useLeida(url: string | null, lamina: Lamina | undefined): Leida | null | undefined {
  const [leida, setLeida] = useState<{ url: string; l: Leida | null } | null>(null);
  useEffect(() => {
    if (!url || !lamina) return;
    let vivo = true;
    leerLamina(url, lamina).then((l) => { if (vivo) setLeida({ url, l }); }, () => { if (vivo) setLeida({ url, l: null }); });
    return () => { vivo = false; };
  }, [url, lamina]);
  return ultima?.lista && ultima.url === url ? ultima.lista : leida?.url === url ? leida?.l : undefined;
}

/** La línea que pasa por un punto de la lámina. undefined mientras se lee; null si no hay ninguna. */
export function useLinea(url: string | null, lamina: Lamina | undefined, zonas: Zona[], punto: { x: number; y: number } | null): LineaVista | null | undefined {
  const l = useLeida(punto ? url : null, lamina), x = punto?.x, y = punto?.y;
  return useMemo(() => {
    if (x === undefined || y === undefined) return null;
    const ya = url && seguidas.get(clave(url, zonas, x, y));
    if (ya) return ya;
    if (!l) return l;
    // El punto ya está sobre la línea: alcanza con mirar muy cerca.
    const s = seguirLinea(l.trazos, enPixeles(zonas, l), x * l.escala, y * l.escala, l.trazos.grueso * 2 + 4);
    return s && vestir(s, zonas, l);
  }, [l, url, zonas, x, y]);
}

/** Las líneas de la lámina que unen dos piezas marcadas. */
export function useLineasEntre(url: string | null, lamina: Lamina, zonas: Zona[], una: string, otra: string): LineaVista[] | undefined {
  const l = useLeida(url, lamina);
  return useMemo(() => {
    if (!l) return l === null ? [] : undefined;
    const de = zonas.filter((z) => z.componente === una), a = zonas.filter((z) => z.componente === otra), px = enPixeles(zonas, l);
    return de.flatMap((p) => a.flatMap((q) => lineasEntre(l.trazos, px, p.id, q.id))).map((s) => vestir(s, zonas, l));
  }, [l, zonas, una, otra]);
}

/** Lo que se busca en la imagen con la ficha ya abierta. undefined mientras tanto; null si no se pudo leer. */
export function useBuscado<T>(url: string | null, que: string, buscar: (url: string) => Promise<T>): T | null | undefined {
  const [hallado, setHallado] = useState<{ que: string; v: T | null } | null>(null), hacer = useEffectEvent(buscar);
  useEffect(() => {
    if (!url) return;
    let vivo = true;
    hacer(url).then((v) => { if (vivo) setHallado({ que, v }); }, () => { if (vivo) setHallado({ que, v: null }); });
    return () => { vivo = false; };
  }, [url, que]);
  return hallado?.que === que ? hallado.v : undefined;
}
