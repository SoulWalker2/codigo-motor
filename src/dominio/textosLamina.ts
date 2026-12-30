// Lo que dice un diagrama y en qué lugar. Sale del PDF, o de leer la foto en el teléfono: son textos sueltos, tal como están impresos.
//
// Nada de esto está confirmado: lo leyó un programa. Sirve para encontrar una pieza y para saber qué dice al lado de un cable.
import tabla from '../../datos/colores.json';
import type { Caja } from './geometria';
import { codigosPorNombre, leerDesignacion } from './nomenclatura';
import { sinAcentos } from './textos';
import type { Color, ColorIec, Coord, Idioma, Lamina } from './tipos';

/** Un texto y su rectángulo, en partes de la imagen (0 a 1). `v`: está escrito de costado. */
export interface TextoLamina { t: string; x: number; y: number; w: number; h: number; v?: 1 }
/** El mismo, en píxeles de la imagen. `n` es su lugar en la lista de la lámina. */
export interface TextoPx extends Caja { t: string; n: number; v: boolean }

/** Una hoja grande trae unos cientos. Más que esto es un texto corrido, y no sirve para buscar. */
const MAXIMO = 3000, LARGO = 120;

const pegado = (t: string): string => t.toUpperCase().replace(/[^A-Z0-9]/g, '');
const letra = (t: Pick<TextoPx, 'ancho' | 'alto' | 'v'>): number => (t.v ? t.ancho : t.alto);

// ---------------------------------------------------------------- Armar la lista

/**
 * Junta los pedazos que son un mismo texto: hay PDF que traen «J» y «220» por separado.
 * Devuelve los rectángulos en partes de la imagen y redondeados, porque van adentro de una nota y tienen que pesar poco.
 */
export function armarTextos(sueltos: Omit<TextoPx, 'n'>[], ancho: number, alto: number): TextoLamina[] {
  // De costado se lee de abajo hacia arriba: se lo trata igual que a uno derecho, mirando la hoja girada.
  const derecho = (t: Omit<TextoPx, 'n'>) => (t.v ? { t: t.t, a: -t.y - t.alto, b: -t.y, c: t.x + t.ancho / 2, g: t.ancho } : { t: t.t, a: t.x, b: t.x + t.ancho, c: t.y + t.alto / 2, g: t.alto });
  const salida: TextoLamina[] = [], r = (n: number) => Math.round(Math.max(0, Math.min(1, n)) * 1e4) / 1e4;
  for (const v of [false, true]) {
    const filas = sueltos.filter((t) => t.v === v && t.t.trim()).map(derecho).sort((p, q) => p.a - q.a), abiertos: typeof filas = [];
    for (const t of filas) {
      const antes = abiertos.find((o) => Math.abs(o.c - t.c) < Math.min(o.g, t.g) * 0.4 && Math.max(o.g, t.g) < Math.min(o.g, t.g) * 1.5 && t.a - o.b < o.g * 0.4 && t.a - o.b > -o.g * 0.3);
      if (antes) { antes.t += t.a - antes.b > antes.g * 0.16 ? ` ${t.t}` : t.t; antes.b = Math.max(antes.b, t.b); } else abiertos.push({ ...t });
    }
    for (const { t, a, b, c, g } of abiertos) {
      const limpio = t.trim().replace(/\s+/g, ' ').slice(0, LARGO);
      const [x, y, w, h] = v ? [c - g / 2, -b, g, b - a] : [a, c - g / 2, b - a, g];
      if (limpio && w > 0 && h > 0) salida.push({ t: limpio, x: r(x / ancho), y: r(y / alto), w: r(w / ancho), h: r(h / alto), ...(v ? { v: 1 as const } : {}) });
    }
  }
  return salida.sort((p, q) => p.y - q.y || p.x - q.x).slice(0, MAXIMO);
}

const enPixeles = new WeakMap<object, TextoPx[]>();
/** Los textos de una lámina, en sus píxeles. */
export function textosDe(l: Lamina): TextoPx[] {
  if (!l.textos) return [];
  let t = enPixeles.get(l.textos);
  if (!t) enPixeles.set(l.textos, t = l.textos.map((x, n) => ({ t: x.t, n, x: x.x * l.ancho, y: x.y * l.alto, ancho: x.w * l.ancho, alto: x.h * l.alto, v: Boolean(x.v) })));
  return t;
}

// ---------------------------------------------------------------- Encontrar

/** Los que dicen justo eso; si no hay, los que empiezan así. «t80/12», «T80 / 12» y «T8012» son lo mismo. */
export function buscarTextos(texto: string, textos: TextoPx[]): TextoPx[] {
  const b = pegado(texto);
  if (!b) return [];
  const justo = textos.filter((x) => pegado(x.t) === b);
  return justo.length || b.length < 2 ? justo : textos.filter((x) => pegado(x.t).startsWith(b));
}

export interface HalladoEnLamina { lamina: Lamina; t: string; n: number; veces: number }
/**
 * Lo que se busca, en todas las láminas: por lo que dice la hoja, y por el nombre de la pieza aunque la hoja solo traiga su código.
 * Una fila por cada texto distinto de cada lámina.
 */
export function buscarEnLaminas(texto: string, laminas: Lamina[]): HalladoEnLamina[] {
  const q = texto.trim(), partes = sinAcentos(q).split(/\s+/), codigos = codigosPorNombre(q);
  if (pegado(q).length < 2) return [];
  return laminas.flatMap((lamina) => {
    const textos = textosDe(lamina), filas = new Map<string, HalladoEnLamina>();
    const hay = [...codigos.flatMap((c) => textos.filter((t) => leerDesignacion(t.t)?.codigo === c)), ...buscarTextos(q, textos), ...(q.length > 3 ? textos.filter((t) => { const s = sinAcentos(t.t); return partes.every((p) => s.includes(p)); }) : [])];
    for (const t of new Set(hay)) { const f = filas.get(t.t); if (f) f.veces++; else filas.set(t.t, { lamina, t: t.t, n: t.n, veces: 1 }); }
    return [...filas.values()];
  });
}

const distancia = (c: Caja, x: number, y: number): number => Math.hypot(Math.max(c.x - x, 0, x - c.x - c.ancho), Math.max(c.y - y, 0, y - c.y - c.alto));

/** El texto que está debajo del dedo. */
export function textoEn(textos: TextoPx[], x: number, y: number): TextoPx | null {
  return textos.filter((t) => distancia(t, x, y) < letra(t) * 0.25).sort((p, q) => p.ancho * p.alto - q.ancho * q.alto)[0] ?? null;
}

/** «0,5», «ro/sw 0,5», «2.5 br»: el grueso y el color de un cable, no el nombre de una pieza. */
export const esDeCable = (t: string): boolean => /^(\d{1,2}[.,]\d{1,2})?\s*([a-z]{2}(\s*\/\s*[a-z]{2})?)?\s*(\d{1,2}[.,]\d{1,2})?$/.test(t.trim());

/**
 * Lo que está escrito sobre una línea, en el orden en que se pasa: al lado y para el mismo lado que ella, o en el lugar donde
 * la corta. El grueso y el color también valen si están pegados a un costado, como en los diagramas de Volkswagen.
 */
export function textosDeLaLinea(v: { tramos: { de: Coord; a: Coord; salto?: boolean }[]; grueso: number }, textos: TextoPx[]): TextoPx[] {
  const orden = new Map<TextoPx, number>();
  v.tramos.forEach(({ de, a, salto }, i) => {
    const h = Math.abs(a[0] - de[0]) >= Math.abs(a[1] - de[1]), k = h ? 0 : 1, u0 = Math.min(de[k], a[k]), u1 = Math.max(de[k], a[k]), al = a[k] >= de[k];
    for (const t of textos) {
      if (orden.has(t)) continue;
      const g = letra(t), [cu, cv, medio] = h ? [t.x + t.ancho / 2, t.y + t.alto / 2, t.alto / 2] : [t.y + t.alto / 2, t.x + t.ancho / 2, t.ancho / 2];
      if (cu < u0 - (salto ? g : 0) || cu > u1 + (salto ? g : 0)) continue;
      const linea = (de[1 - k as 0 | 1] + a[1 - k as 0 | 1]) / 2, hueco = Math.abs(cv - linea) - medio;
      if (hueco < (salto ? g * 0.3 : t.v !== h || esDeCable(t.t) ? g * 0.75 + v.grueso : -Infinity)) orden.set(t, i + (al ? cu - u0 : u1 - cu) / (u1 - u0 + 1));
    }
  });
  return [...orden].sort((p, q) => p[1] - q[1]).map(([t]) => t);
}

/**
 * Lo que dice donde termina una línea: primero el código que está adentro de la pieza, después lo que está pegado a la punta.
 * El nombre de una pieza chica suele ir al lado. Al lado de una grande están los pines de otros cables: esos no.
 */
export function textosDeLaPunta(p: { x: number; y: number; caja?: Caja }, textos: TextoPx[]): TextoPx[] {
  const c = p.caja;
  return textos.flatMap((t) => {
    const g = letra(t), alaPunta = distancia(t, p.x, p.y), aLaCaja = c ? distancia(c, t.x + t.ancho / 2, t.y + t.alto / 2) - Math.min(t.ancho, t.alto * 4) / 2 : Infinity, chica = c && Math.max(c.ancho, c.alto) < g * 14;
    const adentro = c && t.x > c.x && t.y > c.y && t.x + t.ancho < c.x + c.ancho && t.y + t.alto < c.y + c.alto;
    if (esDeCable(t.t) || t.t.length > 23 || !(adentro || alaPunta < g * 1.7 || (chica && aLaCaja < g * 1.2))) return [];
    return [{ t, d: (leerDesignacion(t.t) ? 0 : g * 20) + (adentro ? 0 : g * 3) + Math.min(alaPunta, g * 15) * (adentro ? 0.1 : 1) }];
  }).sort((a, b) => a.d - b.d).slice(0, 3).map((x) => x.t);
}

/** Lo que dice la leyenda de la hoja sobre un código: «J220 – Motronic control unit». */
export function leyendaDe(codigo: string, textos: TextoPx[]): string | null {
  const mismo = new RegExp(`^${codigo.replace(/[^\w]/g, '\\$&')}\\s*[-–—:|.]*\\s+(\\S.{4,})$`);
  for (const t of textos) { const m = mismo.exec(t.t); if (m) return m[1]!.replace(/[,;]$/, ''); }
  // La leyenda como tabla: el código en una columna y el nombre en la de al lado.
  for (const c of textos) if (!c.v && c.t === codigo) {
    const al = textos.filter((t) => !t.v && t.x > c.x + c.ancho && t.x - c.x - c.ancho < c.alto * 6 && Math.abs(t.y + t.alto / 2 - c.y - c.alto / 2) < c.alto * 0.5).sort((p, q) => p.x - q.x)[0], dice = al?.t.replace(/^[-–—:|.\s]+/, '');
    if (dice && /[a-zà-ÿ]{4,}/i.test(dice) && dice.length > 5) return dice.replace(/[,;]$/, '');
  }
  return null;
}

// ---------------------------------------------------------------- Pistas: el número de abajo, para pasar de una hoja a otra

/** La regla de pistas de la hoja: varios números seguidos en una misma fila. De cada número, qué texto es. */
export function pistasDe(textos: TextoPx[]): Map<number, TextoPx> {
  const numeros = textos.filter((t) => !t.v && /^\d{1,3}$/.test(t.t)).sort((p, q) => p.x - q.x);
  let mejor: TextoPx[] = [];
  for (const base of numeros) {
    const fila = numeros.filter((t) => t.x >= base.x && Math.abs(t.y + t.alto / 2 - base.y - base.alto / 2) < base.alto * 0.6);
    let seguidos = 1;
    while (seguidos < fila.length && Number(fila[seguidos]!.t) === Number(fila[seguidos - 1]!.t) + 1) seguidos++;
    // Si hay dos filas iguales de largas, la regla es la de más abajo.
    if (seguidos > mejor.length || (seguidos === mejor.length && seguidos > 1 && base.y > mejor[0]!.y)) mejor = fila.slice(0, seguidos);
  }
  return new Map(mejor.length < 5 ? [] : mejor.map((t) => [Number(t.t), t]));
}

/** «Sigue en la 57»: el lugar de la otra hoja donde está escrito desde qué pista viene. Si no lo dice, la pista misma. */
export function dondeSigue(pista: number, desdeX: number, aqui: TextoPx[], otra: TextoPx[]): TextoPx | null {
  const llega = pistasDe(otra), alla = llega.get(pista);
  if (!alla) return null;
  const mias = [...pistasDe(aqui)], medio = (t: TextoPx) => t.x + t.ancho / 2;
  const vengo = mias.sort((p, q) => Math.abs(medio(p[1]) - desdeX) - Math.abs(medio(q[1]) - desdeX))[0]?.[0], paso = Math.abs(medio(alla) - medio(llega.get(pista + 1) ?? llega.get(pista - 1)!));
  return otra.find((t) => t.t === String(vengo) && t !== alla && Math.abs(medio(t) - medio(alla)) < paso * 0.6) ?? alla;
}

// ---------------------------------------------------------------- Colores impresos

const TABLAS: Partial<Record<Idioma, Map<string, ColorIec>>> = {};
for (const i of ['de', 'pt', 'en'] as const) TABLAS[i] = new Map((tabla.colores as { iec: ColorIec; de: string[]; pt: string[]; en: string[] }[]).flatMap((c) => c[i].map((n) => [n.toLowerCase(), c.iec] as const)));

/** «ro/sw 0,5» en un diagrama alemán: rojo con raya negra. Sin saber el idioma no se traduce: BR es marrón en alemán y blanco en portugués. */
export function colorImpreso(t: string, idioma: Idioma | undefined): Pick<Color, 'base' | 'raya' | 'texto_fuente'> | null {
  const mapa = idioma && TABLAS[idioma], m = /(?:^|\s)([a-zà-ú]{2,3})(?:\s*[/-]\s*([a-zà-ú]{2,3}))?(?=$|[\s\d,.])/i.exec(t.trim());
  if (!mapa || !m) return null;
  const base = mapa.get(m[1]!.toLowerCase()), raya = m[2] ? mapa.get(m[2].toLowerCase()) : null;
  return base && raya !== undefined ? { base, raya, texto_fuente: m[0].trim() } : null;
}

const SENAS: [Idioma, RegExp][] = [['de', /\b(sw|ro|ws|gn|ge|bl|br|gr|li)(\/(sw|ro|ws|gn|ge|bl|br|gr|li))?\b/g], ['pt', /\b(PR|VM|AZ|AM|VD|MR|CZ|BR|LR)(\/(PR|VM|AZ|AM|VD|MR|CZ|BR|LR))?\b/g], ['en', /\b(BLK|RED|WHT|GRN|YEL|BLU|BRN|ORN|GRY)\b/g]];
/** En qué idioma parecen estar los colores. Solo contesta si hay varios y no se confunde con otro. */
export function idiomaDe(texto: string): Idioma | undefined {
  const [a, b] = SENAS.map(([i, r]) => [i, texto.match(r)?.length ?? 0] as const).sort((p, q) => q[1] - p[1]) as [readonly [Idioma, number], readonly [Idioma, number]];
  return a[1] >= 4 && a[1] > b[1] * 3 ? a[0] : undefined;
}
