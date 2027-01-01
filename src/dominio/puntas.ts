// Qué hay en la punta de un cable de la lámina: de qué pieza es, por qué pin entra y qué más dice ahí.
//
// Solo junta lo que está escrito cerca. Si no queda claro qué letrero es el de la pieza, no le pone ninguno: el mecánico mira la hoja.
import type { Caja } from './geometria';
import { altoDeLetra, letreroDe, letrerosDe, type Letrero } from './letreros';
import type { Final } from './lineas';
import type { Lector } from './manual';
import { borneEscrito, leerBorne } from './nomenclatura';
import { esDeCable, textosDe, type TextoPx } from './textosLamina';
import type { Lamina } from './tipos';

export interface Punta {
  /** El nombre de la pieza, entero. */
  nombre?: Letrero;
  /** Lo que identifica esa punta: el pin («A12», «04»), el borne («+30») o el fusible («F34 05A»). */
  codigo?: TextoPx;
  /** Lo demás que dice en la misma fila: «+5V», «CAN Alto». */
  otros: TextoPx[];
}

const hueco = (a: Caja, b: Caja): number => Math.hypot(Math.max(a.x - b.x - b.ancho, 0, b.x - a.x - a.ancho), Math.max(a.y - b.y - b.alto, 0, b.y - a.y - a.alto));
const entre = (v: number, a: number, largo: number): boolean => v > a && v < a + largo;
const centroEn = (k: Caja, c: Caja): boolean => entre(k.x + k.ancho / 2, c.x, c.ancho) && entre(k.y + k.alto / 2, c.y, c.alto);
const letra = (k: Letrero): number => Math.max(...k.partes.map(altoDeLetra));
/** «Testando:», «Como testar…» y «Pino 23» están al lado de las piezas, pero no son su nombre. */
const NO_NOMBRA = /[:?]$|^(test|como |usando |com |pino |alimentad|ligado |somente |tabela|dica|obs|nota\b|fig)/i;
const esNombre = (k: { t: string }, leer: Lector): boolean => /[a-zà-ÿ]{3}|^U\.?C\b/i.test(k.t) && k.t.length < 90 && !NO_NOMBRA.test(k.t) && !esDeCable(k.t) && !leer(k.t) && !borneEscrito(k.t);
/** «CAN», «LIN», «Linha K»: lo que lleva un cable. Si la pieza tiene otro letrero, ese es su nombre. */
const SENAL = /^(CAN|LIN|K-?line|linha [a-z]\b)/i;
/** «04», «58b», «A12», «+30»: lo que va en la punta de un cable y no es el nombre de la pieza. */
export const esPin = (t: string, leer: Lector): boolean => /^\d{1,3}[a-zA-Z]?$/.test(t) || Boolean(leer(t) ?? borneEscrito(t));

/** «A07 Conector de Diagnóstico»: cuando se leyó la hoja, el pin quedó pegado a lo que tiene al lado. */
const PEGADO = /^((?:T\d{1,3}[a-z]?\s?\/\s?)?[A-Z]?\d{1,3}(?:\/\d{1,3})?)\s+(?!pin|ohm|bar\b|volt|amp|[mck]m\b|kg|nm\b|grau|paraf|furo|rpm|seg|min|vez)(?=[a-zà-ÿ]{4})/i;
function despegar(k: Letrero, leer: Lector): { nombre: Letrero; pin?: TextoPx } {
  const pin = PEGADO.exec(k.t)?.[1], t = k.partes[0]!;
  return pin && esPin(pin, leer) ? { nombre: { ...k, t: k.t.slice(pin.length).trim() }, pin: soloElPin(t, pin) } : { nombre: k };
}
const soloElPin = (t: TextoPx, pin: string): TextoPx => ({ ...t, t: pin, ...(t.v ? { alto: (t.alto * pin.length) / t.t.length } : { ancho: (t.ancho * pin.length) / t.t.length }) });

/** Adentro de una misma pieza, los renglones que están uno debajo del otro son un solo nombre, diga lo que diga cada uno. */
function apilar(letreros: Letrero[]): Letrero[] {
  const grupos: Letrero[] = [], deCostado = (k: Letrero) => k.partes[0]!.v;
  // De costado, los renglones van uno a la derecha del otro.
  for (const k of [...letreros].sort((p, q) => (deCostado(p) && deCostado(q) ? p.x - q.x : p.y - q.y))) {
    const g = letra(k), v = deCostado(k), i = grupos.findIndex((o) => {
      const [salto, comun] = v ? [k.x - o.x - o.ancho, Math.min(k.y + k.alto, o.y + o.alto) - Math.max(k.y, o.y)] : [k.y - o.y - o.alto, Math.min(k.x + k.ancho, o.x + o.ancho) - Math.max(k.x, o.x)];
      return v === deCostado(o) && salto < g * 1.1 && salto > -g && comun > 0 && letra(o) < g * 1.5 && g < letra(o) * 1.5;
    });
    if (i < 0) { grupos.push(k); continue; }
    const o = grupos[i]!, x = Math.min(o.x, k.x), y = Math.min(o.y, k.y);
    grupos[i] = { t: `${o.t} ${k.t}`, partes: [...o.partes, ...k.partes], x, y, ancho: Math.max(o.x + o.ancho, k.x + k.ancho) - x, alto: Math.max(o.y + o.alto, k.y + k.alto) - y };
  }
  return grupos;
}

/**
 * El nombre de una pieza: el letrero que tiene adentro. Si es chica y no tiene, el que está en su misma fila o, si no, el que tiene
 * pegado arriba o abajo. Al lado de una grande hay de todo, y nada de eso es su nombre.
 */
export function nombreDeLaCaja(c: Caja, lamina: Lamina, leer: Lector): Letrero | undefined {
  const k = letreroDeLaCaja(c, lamina, leer);
  return k && despegar(k, leer).nombre;
}

function letreroDeLaCaja(c: Caja, lamina: Lamina, leer: Lector): Letrero | undefined {
  const todos = letrerosDe(lamina).filter((k) => esNombre(k, leer)), escritos = todos.filter((k) => centroEn(k, c)), sinSenales = escritos.filter((k) => !SENAL.test(k.t)), adentro = apilar(sinSenales.length ? sinSenales : escritos);
  // Lo que está pegado a un pin dice qué hace ese pin («CAN H T32/14»), no cómo se llama la pieza. Salvo que sea lo único que hay.
  const pines = adentro.length > 1 ? textosDe(lamina).filter((t) => esPin(t.t, leer) && centroEn(t, c)) : [], sueltos = adentro.filter((k) => !pines.some((t) => entre(t.y + t.alto / 2, k.y, k.alto) && hueco(t, k) < t.alto * 1.5)), dentro = sueltos.length ? sueltos : adentro;
  if (dentro.length === 1) return dentro[0];
  if (dentro.length) {
    // Varios: el que está escrito más grande, si se nota.
    const [a, b] = dentro.sort((p, q) => letra(q) - letra(p)) as [Letrero, Letrero];
    return letra(a) > letra(b) * 1.2 ? a : undefined;
  }
  const deLado = todos.filter((k) => k.partes[0]!.v && hueco(k, c) < letra(k) * 1.6 && entre(k.y + k.alto / 2, c.y, c.alto) && c.alto < k.alto * 3);
  if (deLado.length === 1) return deLado[0];
  const cerca = todos.filter((k) => { const g = letra(k); return !k.partes[0]!.v && Math.max(c.ancho, c.alto) < g * 16 && hueco(k, c) < g * 1.6; }), cx = c.x + c.ancho / 2, cy = c.y + c.alto / 2;
  const enFila = cerca.filter((k) => entre(cy, k.y, k.alto)), pegados = enFila.length ? enFila : cerca.filter((k) => entre(cx, k.x, k.ancho)).sort((p, q) => hueco(p, c) - hueco(q, c));
  return pegados.length === 1 || (pegados.length > 1 && hueco(pegados[0]!, c) < hueco(pegados[1]!, c) * 0.5) ? pegados[0] : undefined;
}

/**
 * El código que es la pieza: un fusible, un relé, un «+30», o lo único que entra en un recuadro chico. Un número solo no alcanza: si de
 * los dos pines de un inyector se leyó uno, ese no es el nombre del inyector ni el pin del otro lado.
 */
function codigoSolo(c: Caja, textos: TextoPx[], leer: Lector): TextoPx | undefined {
  const [t, otro] = textos.filter((x) => centroEn(x, c) && esPin(x.t, leer));
  return t && !otro && (borneEscrito(t.t) || /^(Fusible|Relé)/.test(leer(t.t)?.que ?? '') || Math.max(c.ancho - t.ancho, c.alto - t.alto) < (t.v ? t.ancho : t.alto) * 3) ? t : undefined;
}

/** Si un texto es lo que nombra a una pieza: su letrero, o el código que tiene solo adentro, como un fusible. */
export function nombraA(t: TextoPx, c: Caja, lamina: Lamina, leer: Lector): boolean {
  return Boolean(nombreDeLaCaja(c, lamina, leer)?.partes.includes(t)) || codigoSolo(c, textosDe(lamina), leer) === t;
}

/** Si un número de adentro de una pieza está del lado por el que entra el cable, en su misma fila y no muy lejos. */
function deEseLado(t: TextoPx, f: { x: number; y: number }, c: Caja): boolean {
  const g = t.v ? t.ancho : t.alto, x = t.x + t.ancho / 2, y = t.y + t.alto / 2, [deX, deY] = [Math.min(f.x - c.x, c.x + c.ancho - f.x), Math.min(f.y - c.y, c.y + c.alto - f.y)];
  const [largo, medio, pos, punta, fila] = deX < deY ? [c.ancho, c.x + c.ancho / 2, x, f.x, Math.abs(y - f.y)] : [c.alto, c.y + c.alto / 2, y, f.y, Math.abs(x - f.x)];
  return fila < g * 0.6 && pos < medio === punta < medio && Math.abs(pos - punta) < Math.min(g * 6, largo / 2);
}

export function puntaDe(f: Pick<Final, 'x' | 'y' | 'caja' | 'texto'>, lamina: Lamina, leer: Lector): Punta {
  const textos = textosDe(lamina), c = f.caja, enJusto = f.texto;
  // Lo que está escrito justo donde termina es el nombre de adónde va.
  const justo = enJusto && textos.find((t) => Math.abs(t.x - enJusto.x) < 2 && Math.abs(t.y - enJusto.y) < 2), suelto = justo && letreroDe(lamina, justo), entero = c ? letreroDeLaCaja(c, lamina, leer) : suelto && esNombre(suelto, leer) ? suelto : undefined, { nombre, pin } = entero ? despegar(entero, leer) : {};
  // En la misma fila que la punta, o en la misma columna si el cable llega de arriba. Lo que está más arriba o más abajo es de otro cable.
  const alLado = textos.flatMap((t) => {
    const g = t.v ? t.ancho : t.alto, dx = Math.max(t.x - f.x, 0, f.x - t.x - t.ancho), dy = Math.max(t.y - f.y, 0, f.y - t.y - t.alto), d = Math.hypot(dx, dy);
    return !esDeCable(t.t) && !nombre?.partes.includes(t) && (dy < g * 0.4 ? dx < g * 8 : dx < g * 0.4 ? dy < g * 1.7 : d < g * 1.2) && (!c || hueco(t, c) < g * 0.5 || d < g * 1.5) ? [{ t, d, g }] : [];
  }).sort((p, q) => p.d - q.d);
  // Si la pieza entera es un código, es ese. Si no, vale el que está pegado a la punta o, más adentro, el de ese mismo lado y esa misma fila.
  const suyo = c && Math.max(c.ancho, c.alto) < 400 ? codigoSolo(c, textos, leer) : undefined, pegado = alLado.find(({ t, d, g }) => (d < g * 2.2 || (c && Math.max(c.ancho, c.alto) < g * 3 && hueco(t, c) < g)) && esPin(t.t, leer))?.t;
  const codigo = suyo ?? pegado ?? (c && textos.filter((t) => centroEn(t, c) && esPin(t.t, leer) && deEseLado(t, f, c)).sort((p, q) => hueco(p, { ...f, ancho: 0, alto: 0 }) - hueco(q, { ...f, ancho: 0, alto: 0 }))[0]);
  return { ...(nombre ? { nombre } : {}), ...(codigo ?? pin ? { codigo: codigo ?? pin } : {}), otros: alLado.filter(({ t }) => t !== codigo && !esPin(t.t, leer) && !/[a-zà-ÿ]{9}/i.test(t.t)).slice(0, 2).map(({ t }) => t) };
}

/**
 * Lo que sigue pegado a un fusible, del lado que no es el del cable: «F24 05A», «F163 110A», «+30». Entre uno y otro no queda lugar para
 * dibujar el cable, pero están en serie.
 */
export function enSerie(t: TextoPx, haciaLaDerecha: boolean, lamina: Lamina, leer: Lector): TextoPx[] {
  const codigos = textosDe(lamina).filter((x) => !x.v && Math.abs(x.y + x.alto / 2 - t.y - t.alto / 2) < t.alto * 0.7 && (borneEscrito(x.t) ?? /^(Fusible|Relé)/.test(leer(x.t)?.que ?? ''))), serie: TextoPx[] = [];
  for (let de = t; serie.length < 5;) {
    const sigue = codigos.filter((x) => x !== de && (haciaLaDerecha ? x.x > de.x + de.ancho / 2 && x.x - de.x - de.ancho < t.alto * 3 : x.x < de.x && de.x - x.x - x.ancho < t.alto * 3)).sort((p, q) => Math.abs(p.x - de.x) - Math.abs(q.x - de.x))[0];
    if (!sigue) break;
    serie.push(de = sigue);
  }
  return serie;
}

/** El código de una punta, en palabras. En el borde de una pieza con nombre, «F08» es el pin 8 de su conector F y no un fusible. */
export function dichoEnPunta({ nombre, codigo }: Pick<Punta, 'nombre' | 'codigo'>, leer: Lector): string | null {
  if (!codigo) return null;
  const t = codigo.t.trim(), escrito = borneEscrito(t);
  if (escrito) return `${escrito.que} (borne ${escrito.borne})`;
  const fr = nombre && /^([FR])\s?0*(\d{1,2})$/.exec(t), d = leer(t);
  if (fr) return `Pin ${fr[2]} del conector ${fr[1]}`;
  if (d) return d.que;
  const borne = nombre && /rel[eé]/i.test(nombre.t) && leerBorne(t);
  return `Pin ${t.replace(/^0+(?=\w)/, '')}${borne ? `: ${borne.charAt(0).toLowerCase()}${borne.slice(1)}` : ''}`;
}

/** Si en esa punta hay un pin que no se leyó: la pieza tiene otros, y en esta no dice nada. */
export function pinSinLeer(f: Pick<Final, 'caja'>, p: Punta, lamina: Lamina, leer: Lector): boolean {
  return Boolean(f.caja && p.nombre && !p.codigo && !p.otros.length && pinesDeLaCaja(f.caja, lamina, leer).some(({ t }) => !nombraA(t, f.caja!, lamina, leer)));
}

/** Los pines de una pieza de la hoja: los códigos pegados a su borde, del lado de adentro o del de afuera. */
export function pinesDeLaCaja(c: Caja, lamina: Lamina, leer: Lector): { t: TextoPx; lado: 'izquierda' | 'derecha' | 'arriba' | 'abajo' }[] {
  return textosDe(lamina).flatMap((entero) => {
    const pegado = PEGADO.exec(entero.t)?.[1], t = pegado ? soloElPin(entero, pegado) : entero;
    if (!esPin(t.t, leer) || hueco(t, c) > t.alto * 0.5) return [];
    const x = t.x + t.ancho / 2, y = t.y + t.alto / 2, lados = [['izquierda', Math.abs(x - c.x) - t.ancho / 2], ['derecha', Math.abs(c.x + c.ancho - x) - t.ancho / 2], ['arriba', Math.abs(y - c.y) - t.alto / 2], ['abajo', Math.abs(c.y + c.alto - y) - t.alto / 2]] as const;
    const [lado, d] = [...lados].sort((p, q) => p[1] - q[1])[0]!;
    return d < t.alto * 1.5 ? [{ t, lado }] : [];
  });
}
