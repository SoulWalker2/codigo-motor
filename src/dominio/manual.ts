// Otros manuales de diagramas, en portugués: piezas pintadas de color, los cables con el nombre entero del color y códigos propios.
//
// Ahí «F34 05A» es el fusible 34 y «B42» el pin 42 del conector B. En un diagrama de Volkswagen, «F34» es un interruptor y «B42» una
// unión de cables: leer uno con las reglas del otro confunde. Por eso primero se mira de cuál es la hoja, por lo que trae escrito.
import tabla from '../../datos/colores.json';
import { distancia } from './etiqueta';
import { leerDesignacion, queEsBorne, type Designacion } from './nomenclatura';
import { sinAcentos } from './textos';
import type { ColorIec, Lamina } from './tipos';

// ---------------------------------------------------------------- Colores con el nombre entero

const ENTEROS: Record<string, ColorIec> = { marrom: 'BN', preto: 'BK', preta: 'BK', vermelho: 'RD', vermelha: 'RD', branco: 'WH', branca: 'WH', verde: 'GN', azul: 'BU', amarelo: 'YE', amarela: 'YE', cinza: 'GY', laranja: 'OG', lilas: 'VT', violeta: 'VT', roxo: 'VT', roxa: 'VT', rosa: 'PK' };
/** Se parecen a un color y no lo son: el asiento, la vuelta, «a tabela». */
const NO_SON = new Set(['banco', 'bancos', 'volta', 'perto', 'reto', 'perde', 'tabela', 'atabela', 'cinta', 'cinto']);

/** El nombre de un color, aunque se haya leído con una letra mal: «Vermelh», «Verdc». `mal`: cuántas. */
function nombrado(parte: string): { iec: ColorIec; mal: number } | null {
  const p = sinAcentos(parte).replace(/[^a-z]/g, '');
  if (ENTEROS[p]) return { iec: ENTEROS[p], mal: 0 };
  if (p.length < 4 || p.length > 11 || NO_SON.has(p)) return null;
  let mejor: { iec: ColorIec; mal: number } | null = null;
  for (const [n, iec] of Object.entries(ENTEROS)) { const mal = distancia(p, n); if (mal <= (n.length > 6 ? 2 : 1) && mal < (mejor?.mal ?? 9)) mejor = { iec, mal }; }
  return mejor;
}

const CORTOS = new Map((tabla.colores as { iec: ColorIec; pt: string[] }[]).flatMap((c) => c.pt.map((n) => [n.toLowerCase(), c.iec] as const)));
// «Pt» es negro en muchos diagramas brasileños, igual que «Pr».
CORTOS.set('pt', 'BK');

// «PretolRoxo», «Cinza'azul», «Marrom branco»: los dos nombres bien leídos, y la barra no.
const NOMBRE = `(${Object.keys(ENTEROS).join('|')})`, SIN_BARRA = new RegExp(`^[^a-z]{0,2}${NOMBRE}.{0,3}?${NOMBRE}[^a-z]{0,2}$`);

const leidos = new Map<string, { base: ColorIec; raya: ColorIec | null } | null>();
/** «Marrom/Vermelho», «Preto-Azul», «Vm/Pt»: el color de un cable escrito en portugués. Un pedazo dudoso solo vale si el otro está claro. */
export function colorEnPortugues(texto: string): { base: ColorIec; raya: ColorIec | null } | null {
  const t = texto.trim().replace(/^(?:\d+[.,]\d+\s?)?mm²?\s?(?=[A-Z])/, ''), ya = leidos.get(t);
  if (ya !== undefined) return ya;
  const partes = t.length > 26 ? [] : t.split(/\s*[/\\|-]\s*/), dos = t.length < 27 && SIN_BARRA.exec(sinAcentos(t));
  let r: { base: ColorIec; raya: ColorIec | null } | null = dos ? { base: ENTEROS[dos[1]!]!, raya: ENTEROS[dos[2]!]! } : null;
  if (!r && (partes.length === 1 || partes.length === 2)) {
    const n = partes.map(nombrado), mal = n.reduce((s, x) => s + (x?.mal ?? 9), 0);
    if (partes.length === 1 ? mal === 0 || (mal === 1 && t.length > 4 && !/\d/.test(t)) : mal <= 2) r = { base: n[0]!.iec, raya: n[1]?.iec ?? null };
    // Abreviados, con la primera en mayúscula o todo en mayúsculas. Sueltos pueden ser cualquier sigla: solo valen de a dos.
    else if (partes.length === 2 && partes.every((p) => /^[A-Z][A-Za-z]$/.test(p))) { const [b, y] = partes.map((p) => CORTOS.get(p.toLowerCase())); if (b && y) r = { base: b, raya: y }; }
  }
  leidos.set(t, r);
  return r;
}

// ---------------------------------------------------------------- Códigos

// Un fusible con su amperaje: «F34 05A», «F05 7,5A», «SC27 15A», «F13 (10A)», «Fa06 80A», «F01 10A (56)».
const CON_AMPERES = /^((?:Max\s?F|M[Ff]|[FS][A-Za-z]{0,2})\s?\d{1,3}[a-j]?)\s?-?\s?\(?(\d{1,3}(?:[.,]\d)?)\s?A\)?(?:\s?\([\w+]{1,4}\))?$/;
// Sin amperaje, pero con una letra de más o tres cifras: tampoco se confunde con otra cosa.
const FUSIBLE = /^(?:S[A-Ea-e]\s?\d{1,2}|(?:Max\s?|M)[Ff]\s?\d{1,2}|F[abcs][A-Za-z]?\s?\d{1,3}|[FS]\d{3}|F\d{1,2}[a-j])$/;

const pin = (n: string): string => n.replace(/^0+(?=\w)/, '');
const nombreFusible = (codigo: string): string => `Fusible ${/^F\d+$/.test(codigo) ? codigo.slice(1) : codigo}`;
/** «F07», «F 7» y «F7» son el mismo. */
const limpio = (t: string): string => t.replace(/\s/g, '').replace(/^([A-Za-z]+)0+(?=\d)/, '$1');
const EN_EL_BORDE = 'Se lee así cuando está escrito en el borde de un recuadro.';

/** El amperaje escrito junto a un fusible: «F07 10A» es 10. */
export const amperesDe = (t: string): number | null => Number(CON_AMPERES.exec(t.trim())?.[2]?.replace(',', '.')) || null;

/** Un código de estas hojas. Cuando puede ser dos cosas, lo dice: un dato a medias es peor que una aclaración. */
export function leerManual(texto: string): Designacion | null {
  const t = texto.trim();
  let m = CON_AMPERES.exec(t);
  if (m) {
    const codigo = limpio(m[1]!), a = Number(m[2]!.replace(',', '.'));
    // El espacio que no se corta: un «10» al final de un renglón y la «A» en el otro no se entienden.
    return { que: `${nombreFusible(codigo)}${a > 0 && a <= 250 ? `, de ${String(a).replace('.', ',')}\u00a0A` : ''}`, codigo };
  }
  if (FUSIBLE.test(t)) return { que: nombreFusible(limpio(t)), codigo: limpio(t) };
  if ((m = /^F\s?(\d{1,2})$/.exec(t))) return { que: `Fusible ${pin(m[1]!)}`, codigo: limpio(t), si: `Si está en el borde de un recuadro, es el pin ${pin(m[1]!)} del conector F.` };
  if ((m = /^R\s?(\d{1,2})$/.exec(t))) return { que: `Relé ${pin(m[1]!)}`, codigo: limpio(t), si: `Si está en el borde de un recuadro, es el pin ${pin(m[1]!)} del conector R.` };

  const conBorne = (que: string, codigo: string, n: string, b: string): Designacion => { const dice = queEsBorne(b); return { que: `${que}, borne ${b}`, codigo, pin: pin(n), ...(dice ? { si: `El borne ${b} es: ${dice}.` } : {}) }; };
  if ((m = /^T(\d{1,3})\s?\/\s?(\d{1,3})\s?\/\s?(\d{1,2}[a-z]?|[A-Z]{1,2})$/.exec(t))) return conBorne(`Pin ${pin(m[2]!)} de un conector de ${pin(m[1]!)}`, `T${m[1]}`, m[2]!, m[3]!);
  if ((m = /^T(\d{1,3})\s?\/\s?([A-Z])(\d{1,3})$/.exec(t))) return { que: `Pin ${pin(m[3]!)} del conector ${m[2]}, de ${pin(m[1]!)} pines`, codigo: `T${m[1]}${m[2]}`, pin: pin(m[3]!) };
  if ((m = /^T(\d{1,3})([A-Za-z]{0,2})\s?\/\s?(\d{1,3}[a-z]?)$/.exec(t))) return { que: `Pin ${pin(m[3]!)} del conector ${m[2] ? `T${m[1]}${m[2]}, ` : ''}de ${pin(m[1]!)} pines`, codigo: `T${m[1]}${m[2]}`, pin: pin(m[3]!) };
  if ((m = /^T([a-z])\s?\/\s?(\d{1,3})$/.exec(t))) return { que: `Pin ${pin(m[2]!)} del conector T${m[1]}`, codigo: `T${m[1]}`, pin: pin(m[2]!) };
  if ((m = /^T(\d{1,3})([a-z]?)$/.exec(t))) return { que: `Conector ${m[2] ? `${t}, ` : ''}de ${pin(m[1]!)} pines`, codigo: t };

  if ((m = /^([A-Z])(\d{1,2})\s?\/\s?(\d{1,2})\s?\/\s?(\d{1,2}[a-z]?|[A-Z]{1,2})$/.exec(t)) && Number(m[3]) <= Number(m[2])) return conBorne(`Pin ${pin(m[3]!)} del conector ${m[1]}, de ${pin(m[2]!)} pines`, `${m[1]}${m[2]}`, m[3]!, m[4]!);
  if ((m = /^([A-Z])(\d{1,2})[a-z]?\s?\/\s?(\d{1,2})([a-z]?)$/.exec(t))) {
    const [, l, a, b, z] = m as unknown as [string, string, string, string, string];
    // «E12/03»: el conector tiene 12 pines y este es el 3. Con el segundo más grande no puede ser: ahí es el borne.
    if (!z && Number(b) <= Number(a)) return { que: `Pin ${pin(b)} del conector ${l}, de ${pin(a)} pines`, codigo: `${l}${a}`, pin: pin(b) };
    return queEsBorne(b + z) ? conBorne(`Pin ${pin(a)} del conector ${l}`, l, a, b + z) : null;
  }
  if ((m = /^([A-Z])(\d{1,2})\s?\/\s?([A-Z]{1,2})$/.exec(t))) return conBorne(`Pin ${pin(m[2]!)} del conector ${m[1]}`, m[1]!, m[2]!, m[3]!);
  if ((m = /^([A-Z])\s?[-/]?\s?(\d{1,3})$/.exec(t))) {
    const [, l, n] = m as unknown as [string, string, string];
    if (l === 'S') return null;
    // Con tres cifras, solo los conectores grandes de una computadora. Lo demás es un código de Volkswagen: «K118».
    if (n.length > 2 && !(l <= 'D' && Number(n) < 200)) return leerDesignacion(t);
    return { que: `Pin ${pin(n)} del conector ${l}`, codigo: `${l}${pin(n)}`, pin: pin(n), si: EN_EL_BORDE };
  }
  if ((m = /^([A-Z]\d{1,3}) e ([A-Z]\d{1,3})$/.exec(t))) return { que: `Los pines ${m[1]} y ${m[2]}`, codigo: t };
  return null;
}

// ---------------------------------------------------------------- De cuál es la hoja

const senas = new WeakMap<Lamina, number>();
/** Cuántas cosas trae que un diagrama de Volkswagen no usa. Con tres alcanza. */
function senasDe(l: Lamina): number {
  let n = senas.get(l);
  if (n === undefined) {
    n = 0;
    for (const { t } of l.textos ?? []) if (CON_AMPERES.test(t.trim()) || (t.length > 4 && colorEnPortugues(t) && /[a-z]{4}/i.test(t))) { if (++n === 3) break; }
    senas.set(l, n);
  }
  return n;
}

/**
 * Si una hoja usa los códigos de otro manual. Las del paquete se miran juntas: la que solo trae una tabla se lee como sus hermanas.
 * La que agregó el mecánico puede ser de cualquier lado, y se decide por ella sola.
 */
export function esDeOtroManual(lamina: Lamina, laminas: Lamina[]): boolean {
  if (lamina.idioma !== 'pt') return false;
  let n = senasDe(lamina);
  if (!lamina.propia) for (const l of laminas) { if (n >= 3) break; if (l !== lamina && !l.propia && l.idioma === 'pt') n += senasDe(l); }
  return n >= 3;
}

export type Lector = (texto: string) => Designacion | null;
/** Cómo se leen los códigos de esta hoja. */
export const lectorDe = (lamina: Lamina, laminas: Lamina[]): Lector => (esDeOtroManual(lamina, laminas) ? leerManual : leerDesignacion);
