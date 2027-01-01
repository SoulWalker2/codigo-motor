// Un letrero de la hoja, entero. En los dibujos, el nombre de una pieza va en varios renglones («Painel de», «Instrumentos») y cada
// uno se leyó como un texto aparte: por separado no se entienden, no se pueden traducir y no se encuentran.
import type { Caja } from './geometria';
import { esCosa, esDescripcion, esLado } from './portugues';
import { sinAcentos } from './textos';
import { esDeCable, textosDe, type TextoPx } from './textosLamina';
import type { Lamina } from './tipos';

export interface Letrero extends Caja { t: string; partes: TextoPx[] }

const ENLACE = 'de|do|da|dos|das|em|no|na|nos|nas|para|com|por|pelo|pela|ao|a|e|ou', CUELGA = new RegExp(`\\b(${ENLACE})$`), EMPIEZA = new RegExp(`^(${ENLACE})\\b`);
/**
 * El alto de la letra. El recuadro con el que se leyó un texto puede ser más alto que la letra, sobre todo si tiene una línea cerca: por
 * eso también cuenta cuánto ocupa a lo largo.
 */
export const altoDeLetra = (t: TextoPx): number => { const [alto, largo] = t.v ? [t.ancho, t.alto] : [t.alto, t.ancho]; return Math.min(alto, (largo / t.t.length) * 1.9); };

/** Una palabra de verdad: no un código, un número ni el color de un cable. */
const esFrase = (t: TextoPx): boolean => !t.v && /[a-zà-ÿ]{3}/i.test(t.t) && !/^(?:[A-Z]{1,2}\d|\+|\d)/.test(t.t) && !esDeCable(t.t);

/**
 * Si el renglón de abajo sigue al de arriba. Tienen que estar pegados y alineados, y además el texto lo tiene que decir: uno termina
 * en «de», o el otro empieza con «do», con minúscula, con un paréntesis o con algo que describe, o es el lado («DD»). Dos filas de una
 * tabla no se juntan.
 */
function sigue(a: TextoPx, b: TextoPx): boolean {
  const ga = altoDeLetra(a), gb = altoDeLetra(b), g = Math.min(ga, gb), hueco = (b.y - a.y - a.alto) / g, corrido = Math.min(Math.abs(a.x - b.x), Math.abs(a.x + a.ancho - b.x - b.ancho), Math.abs(a.x + a.ancho / 2 - b.x - b.ancho / 2)) / g;
  if (hueco > 0.7 || hueco < -0.8 || corrido > 1.3 || Math.max(ga, gb) > g * 1.7) return false;
  const arriba = sinAcentos(a.t), abajo = sinAcentos(b.t), primera = /^[a-z]+/.exec(abajo)?.[0] ?? '', ultima = /[a-z]+$/.exec(arriba)?.[0] ?? '';
  if (/[.:;!?]$/.test(arriba)) return false;
  return esLado(b.t) || CUELGA.test(arriba) || EMPIEZA.test(abajo) || arriba.endsWith('-') || /^[a-zà-ÿ(]/.test(b.t) || (esDescripcion(primera) && (!esCosa(primera) || (primera === abajo && esCosa(ultima))));
}

const hechos = new WeakMap<object, Letrero[]>();
/** Todos los de una lámina. En una que no está en portugués, cada texto es un letrero. */
export function letrerosDe(l: Lamina): Letrero[] {
  const textos = textosDe(l);
  if (!l.textos) return [];
  let r = hechos.get(l.textos);
  if (r) return r;
  const abajoDe = new Map<TextoPx, TextoPx>(), conArriba = new Set<TextoPx>();
  if (l.idioma === 'pt') {
    const frases = textos.filter((t) => esFrase(t) || (!t.v && esLado(t.t))).sort((p, q) => p.y - q.y);
    for (const a of frases) {
      if (esLado(a.t)) continue;
      const b = frases.find((t) => t.y > a.y + a.alto * 0.5 && t.y < a.y + a.alto * 2.5 && t.x < a.x + a.ancho && t.x + t.ancho > a.x);
      if (b && !conArriba.has(b) && sigue(a, b)) { abajoDe.set(a, b); conArriba.add(b); }
    }
  }
  r = textos.filter((t) => !conArriba.has(t)).map((t) => {
    const partes = [t];
    for (let s = abajoDe.get(t); s && partes.length < 8; s = abajoDe.get(s)) partes.push(s);
    const x = Math.min(...partes.map((p) => p.x)), y = Math.min(...partes.map((p) => p.y));
    return { t: partes.map((p) => p.t).join(' ').replace(/([a-zà-ÿ])- (?=[a-zà-ÿ])/g, '$1'), partes, x, y, ancho: Math.max(...partes.map((p) => p.x + p.ancho)) - x, alto: Math.max(...partes.map((p) => p.y + p.alto)) - y };
  });
  hechos.set(l.textos, r);
  return r;
}

/** El letrero del que es parte un texto. */
export const letreroDe = (l: Lamina, t: TextoPx): Letrero => letrerosDe(l).find((k) => k.partes.includes(t)) ?? { ...t, partes: [t] };
