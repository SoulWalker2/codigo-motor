// Seguir una línea en la imagen de un diagrama, como lo haría un dedo: derecho en los cruces, doblando en las esquinas
// y abriéndose solo donde hay un punto. No sabe de autos ni de cables: mira la tinta.
//
// Se arma en dos pasos. `leerTrazos` busca en la imagen todas las rectas, una sola vez. `seguirLinea` va de recta en recta
// desde donde se tocó. Ante la duda se detiene: seguir de más uniría dos cables distintos, y eso es peor que quedarse corto.
import type { Caja } from './geometria';
import type { Coord } from './tipos';

/** Una recta de la imagen. `u` corre a lo largo de ella y el centro puede ir un poco inclinado, como en una hoja mal apoyada. */
export interface Recta { h: boolean; a: number; b: number; c: number; m: number; g: number }
export interface Trazos {
  ancho: number; alto: number;
  tinta: Uint8Array;
  rectas: Recta[];
  /** Rectángulos cerrados: el borde de una pieza. */
  cajas: Caja[];
  /** Grueso típico de una línea, y el largo desde el que algo cuenta como línea. */
  grueso: number; minimo: number;
}

export type Llegada = 'zona' | 'caja' | 'linea' | 'larga' | 'simbolo' | 'fin';
export interface Final { x: number; y: number; que: Llegada; zona?: string; caja?: Caja }
export interface Seguida {
  /** El punto de la línea que quedó más cerca del dedo. */
  desde: Coord;
  tramos: { de: Coord; a: Coord; salto?: boolean }[];
  finales: Final[];
  /** Otra línea la toca sin un punto. Puede estar unida o no: que lo mire una persona. */
  dudas: Coord[];
  /** Lo que se tocó es el borde de una pieza, no un cable. */
  borde?: Caja;
}
export interface ZonaPx extends Caja { id: string }

const centro = (r: Recta, u: number): number => r.c + r.m * (u - r.a);
const en = (r: Recta, u: number): Coord => (r.h ? [u, centro(r, u)] : [centro(r, u), u]);
const largo = (r: Recta): number => r.b - r.a;

// ---------------------------------------------------------------- 1. Leer la imagen

/** Lado de los cuadros con los que se mide cuán claro es el papel en cada parte de la hoja. */
const CUADRO = 32;

/**
 * `franja` da los píxeles (rojo, verde, azul, opaco) de unas filas. Se lee de a franjas, con una pausa entre una y otra,
 * para no trabar la pantalla ni llenar la memoria con una lámina grande.
 */
export async function leerTrazos(franja: (y: number, alto: number) => Uint8ClampedArray, ancho: number, alto: number, pausa: () => Promise<void> = async () => {}): Promise<Trazos> {
  const tinta = new Uint8Array(ancho * alto), columnas = Math.ceil(ancho / CUADRO);
  const cuenta = new Uint32Array(columnas * 256), papel = new Float32Array(columnas);
  for (let y0 = 0; y0 < alto; y0 += CUADRO) {
    const filas = Math.min(CUADRO, alto - y0), px = franja(y0, filas);
    // El canal más oscuro: así el amarillo sobre blanco también es tinta.
    cuenta.fill(0);
    for (let y = 0, i = 0, o = y0 * ancho; y < filas; y++) for (let x = 0; x < ancho; x++, i += 4, o++) {
      const g = Math.min(px[i]!, px[i + 1]!, px[i + 2]!);
      tinta[o] = g;
      cuenta[(x >> 5) * 256 + g]!++;
    }
    for (let k = 0; k < columnas; k++) {
      // El papel es lo claro que más hay: el valor que supera un cuarto de los píxeles del cuadro.
      let falta = filas * Math.min(CUADRO, ancho - k * CUADRO) * 0.25, g = 255;
      while (g > 0 && (falta -= cuenta[k * 256 + g]!) > 0) g--;
      papel[k] = g * 0.74;
    }
    for (let y = 0, o = y0 * ancho; y < filas; y++) for (let x = 0; x < ancho; x++, o++) tinta[o] = tinta[o]! < papel[x >> 5]! ? 1 : 0;
    if ((y0 / CUADRO) % 4 === 3) await pausa();
  }
  const lado = Math.max(ancho, alto), minimo = Math.max(10, Math.round(lado / 250)), hueco = lado > 1500 ? 2 : 1, maximo = Math.max(7, lado / 220);
  const rectas = [...juntar(await corridas(tinta, ancho, alto, true, minimo, hueco, pausa), true, maximo), ...juntar(await corridas(tinta, ancho, alto, false, minimo, hueco, pausa), false, maximo)];
  const porGrueso = rectas.filter((r) => largo(r) > minimo * 3).sort((p, q) => p.g - q.g), total = porGrueso.reduce((s, r) => s + largo(r), 0);
  let suma = 0;
  const grueso = porGrueso.find((r) => (suma += largo(r)) >= total / 2)?.g ?? 2;
  // Si la hoja está torcida, lo está toda: de una recta corta no se puede sacar la inclinación, y se usa la de las largas.
  for (const h of [true, false]) {
    const largas = rectas.filter((r) => r.h === h && largo(r) > lado / 12).sort((p, q) => p.m - q.m), m = largas[largas.length >> 1]?.m ?? 0;
    for (const r of rectas) if (r.h === h && largo(r) < lado / 30) { r.c += (r.m - m) * largo(r) / 2; r.m = m; }
  }
  const juntas = unirDobles(rectas, Math.max(3, grueso));
  return { ancho, alto, tinta, rectas: juntas, cajas: buscarCajas(juntas, minimo, grueso, ancho, alto), grueso, minimo };
}

/** Todas las hileras seguidas de tinta de una fila (o columna) que ya son largas: [línea, desde, hasta, línea, desde, hasta…]. */
async function corridas(tinta: Uint8Array, ancho: number, alto: number, h: boolean, minimo: number, hueco: number, pausa: () => Promise<void>): Promise<number[]> {
  const salida: number[] = [];
  if (h) {
    for (let y = 0; y < alto; y++) {
      let desde = -1, ultimo = -9;
      for (let x = 0, o = y * ancho; x <= ancho; x++, o++) {
        if (x < ancho && tinta[o]) { if (desde < 0) desde = x; ultimo = x; }
        else if (desde >= 0 && (x - ultimo > hueco || x === ancho)) { if (ultimo + 1 - desde >= minimo) salida.push(y, desde, ultimo + 1); desde = -1; }
      }
      if (y % 256 === 255) await pausa();
    }
    return salida;
  }
  // De arriba abajo, pero leyendo por filas, que es como está en la memoria.
  const desde = new Int32Array(ancho).fill(-1), ultimo = new Int32Array(ancho);
  for (let y = 0; y <= alto; y++) {
    for (let x = 0, o = y * ancho; x < ancho; x++, o++) {
      if (y < alto && tinta[o]) { if (desde[x]! < 0) desde[x] = y; ultimo[x] = y; }
      else if (desde[x]! >= 0 && (y - ultimo[x]! > hueco || y === alto)) { if (ultimo[x]! + 1 - desde[x]! >= minimo) salida.push(x, desde[x]!, ultimo[x]! + 1); desde[x] = -1; }
    }
    if (y % 256 === 255) await pausa();
  }
  const orden = Array.from({ length: salida.length / 3 }, (_, i) => i * 3).sort((i, j) => salida[i]! - salida[j]! || salida[i + 1]! - salida[j + 1]!);
  return orden.flatMap((i) => [salida[i]!, salida[i + 1]!, salida[i + 2]!]);
}

/** Las hileras pegadas de filas vecinas son la misma línea, con su grueso y su inclinación. Lo muy grueso no es una línea. */
function juntar(c: number[], h: boolean, maximo: number): Recta[] {
  const n = c.length / 3, jefe = Int32Array.from({ length: n }, (_, i) => i);
  const raiz = (i: number): number => { while (jefe[i] !== i) { jefe[i] = jefe[jefe[i]!]!; i = jefe[i]!; } return i; };
  for (let ini = 0, antes = 0, antesFin = 0; ini < n;) {
    const linea = c[ini * 3]!;
    let fin = ini;
    while (fin < n && c[fin * 3] === linea) fin++;
    if (antesFin > antes && c[antes * 3] === linea - 1) for (let i = ini, j = antes; i < fin && j < antesFin;) {
      if (c[i * 3 + 1]! < c[j * 3 + 2]! && c[j * 3 + 1]! < c[i * 3 + 2]!) jefe[raiz(i)] = raiz(j);
      if (c[i * 3 + 2]! < c[j * 3 + 2]!) i++; else j++;
    }
    antes = ini; antesFin = fin; ini = fin;
  }
  interface Suma { a: number; b: number; s: number; su: number; sv: number; suu: number; suv: number; mayor: number; gordo: number }
  const grupos = new Map<number, Suma>();
  for (let i = 0; i < n; i++) {
    const v = c[i * 3]! + 0.5, a = c[i * 3 + 1]!, b = c[i * 3 + 2]!, u = (a + b) / 2, s = b - a, r = raiz(i);
    const g = grupos.get(r);
    if (!g) grupos.set(r, { a, b, s, su: s * u, sv: s * v, suu: s * u * u + s ** 3 / 12, suv: s * u * v, mayor: s, gordo: 0 });
    else { g.a = Math.min(g.a, a); g.b = Math.max(g.b, b); g.s += s; g.su += s * u; g.sv += s * v; g.suu += s * u * u + s ** 3 / 12; g.suv += s * u * v; g.mayor = Math.max(g.mayor, s); }
  }
  // El grueso se mide con las hileras largas: un punto o una letra pegada no engordan la línea.
  for (let i = 0; i < n; i++) { const s = c[i * 3 + 2]! - c[i * 3 + 1]!, g = grupos.get(raiz(i))!; if (s > g.mayor * 0.35) g.gordo += s; }
  const salida: Recta[] = [];
  for (const { a, b, s, su, sv, suu, suv, gordo } of grupos.values()) {
    const g = gordo / (b - a);
    if (g > maximo) continue;
    const m = Math.max(-0.2, Math.min(0.2, (suv - su * sv / s) / (suu - su * su / s)));
    salida.push({ h, a, b, c: sv / s + m * (a - su / s), m, g });
  }
  return salida;
}

/** Un cable dibujado con dos bordes y el centro blanco es una línea, no dos. */
function unirDobles(rectas: Recta[], junto: number): Recta[] {
  const orden = [...rectas].sort((p, q) => Number(p.h) - Number(q.h) || p.c - q.c), fuera = new Set<Recta>();
  for (let i = 0; i < orden.length; i++) {
    const p = orden[i]!;
    if (fuera.has(p)) continue;
    for (let j = i + 1; j < orden.length && orden[j]!.h === p.h && orden[j]!.c - p.c < 20; j++) {
      const q = orden[j]!, medio = (Math.max(p.a, q.a) + Math.min(p.b, q.b)) / 2, comun = Math.min(p.b, q.b) - Math.max(p.a, q.a);
      if (fuera.has(q) || comun < 0.8 * Math.max(largo(p), largo(q)) || Math.abs(centro(q, medio) - centro(p, medio)) - (p.g + q.g) / 2 > junto) continue;
      const afuera = Math.abs(centro(q, medio) - centro(p, medio)) + (p.g + q.g) / 2;
      Object.assign(p, { c: (centro(p, p.a) + centro(q, p.a)) / 2, a: p.a, b: Math.max(p.b, q.b), g: afuera });
      fuera.add(q);
    }
  }
  return orden.filter((r) => !fuera.has(r));
}

/** Cuatro rectas que se tocan justo en las puntas: el borde de una pieza. Con esquinas redondeadas también vale. */
function buscarCajas(rectas: Recta[], minimo: number, grueso: number, ancho: number, alto: number): Caja[] {
  const cerca = Math.max(8, grueso * 5), casillas = new Map<number, [Recta, 'a' | 'b'][]>(), clave = (x: number, y: number) => Math.floor(x / 32) * 4096 + Math.floor(y / 32);
  for (const r of rectas) if (!r.h) for (const p of ['a', 'b'] as const) { const [x, y] = en(r, r[p]), k = clave(x, y); casillas.set(k, [...(casillas.get(k) ?? []), [r, p]]); }
  const paradas = (x: number, y: number, punta: 'a' | 'b'): Recta[] => [-1, 0, 1].flatMap((i) => [-1, 0, 1].flatMap((j) => casillas.get(clave(x + i * 32, y + j * 32)) ?? []))
    .filter(([r, p]) => p === punta && Math.hypot(en(r, r[p])[0] - x, en(r, r[p])[1] - y) <= cerca).map(([r]) => r);
  // Más chico que esto puede ser una letra.
  const acostadas = rectas.filter((r) => r.h), cajas: Caja[] = [], chico = Math.max(minimo * 2.5, Math.max(ancho, alto) / 90);
  for (const arriba of acostadas) {
    if (largo(arriba) < chico) continue;
    const izq = paradas(...en(arriba, arriba.a), 'a'), der = paradas(...en(arriba, arriba.b), 'a');
    if (!izq.length || !der.length) continue;
    const abajo = acostadas.find((r) => r.c > arriba.c + chico && Math.abs(r.a - arriba.a) <= cerca * 2 && Math.abs(r.b - arriba.b) <= cerca * 2
      && izq.some((i) => Math.hypot(centro(i, i.b) - r.a, i.b - r.c) <= cerca) && der.some((d) => Math.hypot(centro(d, d.b) - r.b, d.b - centro(r, r.b)) <= cerca));
    // Una barra puede ir de lado a lado. Si además es alta, es el marco de la hoja.
    if (!abajo || (abajo.c - arriba.c > alto * 0.6 && largo(arriba) > ancho * 0.6)) continue;
    const x = Math.min(arriba.a, abajo.a), y = arriba.c;
    cajas.push({ x, y, ancho: Math.max(arriba.b, abajo.b) - x, alto: abajo.c - y });
  }
  return cajas;
}

// ---------------------------------------------------------------- 2. Seguir

/** Con más rectas que esto no es un cable: algo se unió de más. */
const DEMASIADAS = 60;

/** Dónde corta a una recta un rectángulo, o null si no pasa por él. */
function cruza(r: Recta, k: Caja, holgura: number): [number, number] | null {
  const [u0, u1, v0, v1] = r.h ? [k.x, k.x + k.ancho, k.y, k.y + k.alto] : [k.y, k.y + k.alto, k.x, k.x + k.ancho];
  const v = centro(r, Math.max(r.a, Math.min(r.b, (u0 + u1) / 2)));
  return v > v0 - holgura && v < v1 + holgura && r.b > u0 && r.a < u1 ? [u0, u1] : null;
}
const lejosDe = (k: Caja, x: number, y: number): number => Math.hypot(Math.max(k.x - x, 0, x - k.x - k.ancho), Math.max(k.y - y, 0, y - k.y - k.alto));

export function seguirLinea(t: Trazos, marcadas: ZonaPx[], x: number, y: number, radio: number): Seguida | null {
  const { rectas, cajas, tinta, ancho, alto, grueso, minimo } = t, lado = Math.max(ancho, alto);
  // Alto de una letra y largo del hueco que deja el texto de un cable. Más grande que eso ya es un símbolo.
  const letra = Math.max(12, lado / 100), corte = Math.max(24, grueso * 30, lado / 22);
  const hay = (px: number, py: number): boolean => { const i = Math.round(px - 0.5), j = Math.round(py - 0.5); return i >= 0 && j >= 0 && i < ancho && j < alto && tinta[j * ancho + i] === 1; };
  const enZona = (p: Coord, holgura = 0) => zonas.find((z) => lejosDe(z, ...p) <= holgura);

  const zonas = marcadas.map((z) => aSuBorde(z, cajas));

  // La más cercana al dedo, sin contar lo que está adentro de una pieza ya marcada.
  let tocada: Recta | null = null, donde = 0, dist = radio;
  for (const r of rectas) {
    if (largo(r) < minimo * 1.5 || deLetras(r)) continue;
    // Si el dedo cayó en el texto de un cable, gana el cable y no el palito de una letra.
    const u = Math.max(r.a, Math.min(r.b, r.h ? x : y)), p = en(r, u), d = Math.hypot(p[0] - x, p[1] - y) + (largo(r) < letra * 1.2 ? letra * 0.8 : 0);
    if (d < dist && !enZona(p)) { tocada = r; donde = u; dist = d; }
  }
  if (!tocada) return null;
  const suya = cajas.find((k) => esBorde(tocada, k, grueso));
  if (suya) return { desde: en(tocada, donde), tramos: [], finales: [], dudas: [], borde: suya };

  /**
   * Un punto de unión es un redondel lleno: tapa las cuatro esquinas del cruce. Sin punto quedan blancas, apenas redondeadas si la hoja
   * está escaneada. Se mide cuánta tinta hay en diagonal desde el centro, más allá del grueso de las líneas. El límite sale de medir
   * 5.000 cruces en diagramas de prueba: sin punto nunca pasó de 0,44 veces el grueso, y con punto nunca bajó de 0,53.
   * Alrededor del punto solo puede haber líneas: si hay más tinta, es una letra que cayó encima.
   */
  const conPunto = (p: Coord, uno: Recta, otro: Recta): boolean => {
    const g = Math.max(uno.g, otro.g), alcanza = 0.4 + g * 0.3, tope = g * 2.5 + 4;
    let mejor = 0, radio = 0, medio = p;
    for (const ox of [0, -1, 1]) for (const oy of [0, -1, 1]) {
      let suma = 0, menor = tope, mayor = 0;
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        let d = 0;
        while (d < tope && hay(p[0] + ox + sx * d, p[1] + oy + sy * d)) d += 0.5;
        const pasa = d - 0.5 - g / 2;
        suma += pasa; menor = Math.min(menor, pasa); mayor = Math.max(mayor, d);
      }
      if (mayor < tope && menor >= alcanza / 2 && suma / 4 > mejor) { mejor = suma / 4; radio = mayor * Math.SQRT2; medio = [p[0] + ox, p[1] + oy]; }
    }
    if (mejor < alcanza) return false;
    const R = radio + g / 2 + 2;
    let afuera = 0;
    for (let i = 0; i < 48; i++) {
      const x = Math.cos(i / 24 * Math.PI) * R, y = Math.sin(i / 24 * Math.PI) * R;
      if (Math.min(Math.abs(x), Math.abs(y)) > g / 2 + 2 && hay(medio[0] + x, medio[1] + y)) afuera++;
    }
    return afuera <= 3;
  };
  /** Una recta que termina en un punto de unión se pasa del cruce lo que mide el punto. Hasta ahí sigue siendo su punta. */
  const alcance = (g: number): number => Math.max(g, grueso) * 2 + 3;
  /** Cómo se encuentran dos rectas perpendiculares: en qué parte de cada una. */
  const encuentro = (r: Recta, o: Recta): { p: Coord; u: number; w: number; enR: 'punta' | 'medio'; enO: 'punta' | 'medio' } | null => {
    const u = o.c + o.m * (r.c - o.a), w = centro(r, u), roce = (r.g + o.g) / 2 + 2;
    if (u < r.a - roce || u > r.b + roce || w < o.a - roce || w > o.b + roce) return null;
    const punta = (s: Recta, q: number, g: number) => (Math.min(q - s.a, s.b - q) < alcance(g) ? 'punta' : 'medio');
    return { p: r.h ? [u, w] : [w, u], u, w, enR: punta(r, u, o.g), enO: punta(o, w, r.g) };
  };
  const perpendiculares = (r: Recta) => rectas.flatMap((o) => { if (o.h === r.h) return []; const e = encuentro(r, o); return e ? [{ o, ...e }] : []; });
  /** Una línea muy larga con muchas uniones es una barra: positivo, contacto o masa. Seguir por ahí encendería media hoja. */
  const esBarra = (r: Recta): boolean => largo(r) > (r.h ? ancho : alto) * 0.4 && perpendiculares(r).filter((e) => e.enR === 'medio' && conPunto(e.p, r, e.o)).length > 3;

  /** Las puntas por las que ya se pasó a otra recta: no hay que volver a mirarlas desde el otro lado. */
  const pasadas = new Map<Recta, number[]>(), pasar = (o: Recta, q: number) => pasadas.set(o, [...(pasadas.get(o) ?? []), q]);
  const vistas = new Set<Recta>(), cola: { r: Recta; u: number }[] = [{ r: tocada, u: donde }], salida: Seguida = { desde: en(tocada, donde), tramos: [], finales: [], dudas: [] };
  const llega = (p: Coord, que: Llegada, caja?: Caja): void => {
    // Si ahí hay una pieza marcada, es a ella que llega, aunque su marca no calce justo con el dibujo.
    const zona = zonas.find((z) => lejosDe(z, ...p) <= Math.max(8, grueso * 3) || (caja && encimadas(z, caja)));
    if (salida.finales.some((f) => Math.hypot(f.x - p[0], f.y - p[1]) < minimo && (f.zona ?? f.que) === (zona?.id ?? que))) return;
    salida.finales.push(zona ? { x: p[0], y: p[1], que: 'zona', zona: zona.id } : { x: p[0], y: p[1], que, ...(caja ? { caja } : {}) });
  };

  while (cola.length && vistas.size < DEMASIADAS) {
    const { r, u } = cola.shift()!;
    if (vistas.has(r)) continue;
    vistas.add(r);
    // Hasta dónde se puede ir de cada lado: las piezas marcadas y los bordes de las que no.
    let desde = r.a, hasta = r.b, finA: (() => void) | null = null, finB: (() => void) | null = null;
    const tope = (k: Caja, poner: (p: Coord) => void) => {
      const c = cruza(r, k, 1);
      if (!c) return;
      for (const q of c) {
        if (q > u && q < hasta) { hasta = q; finB = () => poner(en(r, q)); }
        if (q <= u && q > desde) { desde = q; finA = () => poner(en(r, q)); }
      }
    };
    for (const z of zonas) tope(z, (p) => llega(p, 'zona'));
    for (const k of cajas) if (!esBorde(r, k, grueso)) tope(k, (p) => llega(p, 'caja', k));

    const otras = perpendiculares(r).filter((e) => e.u >= desde - grueso * 2 && e.u <= hasta + grueso * 2 && !enZona(e.p));
    for (const e of otras) {
      if (vistas.has(e.o) || e.enR === 'punta') continue;
      if (conPunto(e.p, r, e.o)) { if (esBarra(e.o)) llega(e.p, 'larga'); else cola.push({ r: e.o, u: e.w }); }
      else if (e.enO === 'punta' && largo(e.o) > minimo * 2 && !cajas.some((k) => esBorde(e.o, k, grueso))) salida.dudas.push(e.p);
    }
    if (finA) (finA as () => void)(); else punta(r, 'a', otras);
    if (finB) (finB as () => void)(); else punta(r, 'b', otras);
    salida.tramos.push({ de: en(r, desde), a: en(r, hasta) });
  }
  return salida;

  /** Se terminó la recta: ¿dobla, llega a algo, se corta por un texto o termina de verdad? */
  function punta(r: Recta, cual: 'a' | 'b', otras: ReturnType<typeof perpendiculares>): void {
    if (pasadas.get(r)?.includes(r[cual])) return;
    const p = en(r, r[cual]), sentido = cual === 'a' ? -1 : 1;
    if (enZona(p, Math.max(6, grueso * 2))) { llega(p, 'zona'); return; }
    const aqui = otras.filter((e) => e.enR === 'punta' && Math.abs(e.u - r[cual]) <= alcance(e.o.g) && esLinea(e.o, r));
    const seguidas = aqui.filter((e) => e.enO === 'punta' || conPunto(e.p, r, e.o));
    if (seguidas.length) {
      for (const e of seguidas) { if (e.enO === 'medio' && esBarra(e.o)) llega(e.p, 'larga'); else cola.push({ r: e.o, u: e.w }); }
      return;
    }
    const contra = aqui[0];
    if (contra) { const k = cajas.find((c) => esBorde(contra.o, c, grueso)); llega(p, k ? 'caja' : 'linea', k); return; }

    // Esquina redondeada o en diagonal: se sigue la tinta un poco, a ver qué otra punta aparece.
    const adelante = (x: number, y: number) => ((r.h ? x : y) - r[cual]) * sentido > -grueso * 2;
    const m = mancha(p, Math.ceil(Math.max(letra * 1.5, grueso * 6)), adelante), cerca = Math.max(10, grueso * 5);
    const salen = rectas.flatMap((o): [Recta, number][] => (o === r || largo(o) < minimo * 2 || deLetras(o) ? [] : ([o.a, o.b] as const).filter((q) => { const c = en(o, q); return Math.hypot(c[0] - p[0], c[1] - p[1]) < cerca && m.tiene(c); }).map((q) => [o, q])));
    if (salen.length === 1) {
      const [o, q] = salen[0]!;
      salida.tramos.push({ de: p, a: en(o, q) });
      pasar(o, q);
      cola.push({ r: o, u: q });
      return;
    }
    if (salen.length || !esLetra(m, r.h)) { llega(p, 'simbolo'); return; }

    // Un corte en la línea, casi siempre por el texto del cable: ¿sigue derecho más adelante?
    let mejor: { o: Recta; q: number; d: number } | null = null;
    for (const o of rectas) {
      if (o === r || o.h !== r.h || vistas.has(o) || largo(o) < minimo * 2 || Math.max(o.g, r.g) > 2 * Math.min(o.g, r.g) + 1) continue;
      const q = cual === 'a' ? o.b : o.a, d = (q - r[cual]) * sentido;
      if (d <= 0 || d > corte || (mejor && d >= mejor.d) || Math.abs(centro(o, q) - centro(r, q)) > Math.max(2, grueso) || deLetras(o)) continue;
      mejor = { o, q, d };
    }
    if (mejor && soloLetras(r, r[cual], mejor.q)) { salida.tramos.push({ de: p, a: en(mejor.o, mejor.q), salto: true }); pasar(mejor.o, mejor.q); cola.push({ r: mejor.o, u: mejor.q }); return; }
    llega(p, 'fin');
  }

  /**
   * Una recta corta puede ser el palito de una letra, o varias letras pegadas por el escaneo. Es parte de la línea si es más larga que un
   * texto chico, si no tiene letras alrededor, o si del otro lado también se une a algo.
   */
  function esLinea(o: Recta, desde: Recta): boolean {
    return (largo(o) >= minimo * 2 && !deLetras(o)) || perpendiculares(o).some((e) => e.o !== desde && largo(e.o) >= minimo * 2 && !deLetras(e.o) && (e.enO === 'punta' || conPunto(e.p, o, e.o)) && e.enR === 'punta');
  }

  /** Una recta corta con más tinta pegada a lo largo no es un cable: son letras. Si la tinta está siempre a la misma distancia es otro cable, al lado. */
  function deLetras(o: Recta): boolean {
    if (largo(o) >= letra * 2.5) return false;
    let total = 0, con = 0;
    const lejos = new Map<number, number>();
    for (let u = o.a + 1; u < o.b; u += 2) {
      total++;
      cerca: for (const s of [-1, 1]) for (let v = Math.ceil(o.g / 2 + 2); v < letra * 0.6; v++) { const w = centro(o, u) + s * v; if (o.h ? hay(u, w) : hay(w, u)) { con++; lejos.set(s * v, (lejos.get(s * v) ?? 0) + 1); break cerca; } }
    }
    const parejo = Math.max(0, ...[...lejos].map(([v, n]) => n + (lejos.get(v + 1) ?? 0)));
    return con > total * 0.6 && parejo < con * 0.8;
  }

  /** En el hueco entre dos puntas, ¿hay solo texto? Una línea que cruza o un símbolo más grande que una letra quieren decir que ahí hay algo. */
  function soloLetras(r: Recta, q0: number, q1: number): boolean {
    const [m0, m1] = [Math.min(q0, q1), Math.max(q0, q1)], v = centro(r, (m0 + m1) / 2), medio = letra * 0.6;
    for (let u = m0 + 2; u < m1 - 2; u += 3) for (let w = v - medio; w <= v + medio; w += 3) {
      const c: Coord = r.h ? [u, w] : [w, u];
      if (enZona(c)) return false;
      if (hay(...c) && !esLetra(mancha(c, Math.ceil(letra * 1.5), (x, y) => { const z = r.h ? x : y; return z > m0 + 1 && z < m1 - 1; }), r.h)) return false;
    }
    return true;
  }

  interface Mancha { ancho: number; alto: number; tiene(q: Coord): boolean }
  /** Una letra o varias pegadas: escritas para el mismo lado que la línea, o cruzadas, como «ro/sw» en un cable parado. Cruzado y fino es otra línea. */
  function esLetra(m: Mancha, h: boolean): boolean {
    const [alLargo, alAncho] = h ? [m.ancho, m.alto] : [m.alto, m.ancho];
    return alAncho <= letra && (alLargo <= letra * 2 || alAncho <= letra * 0.6) || alLargo <= letra * 1.1 && alLargo > Math.max(grueso * 2, letra * 0.3);
  }

  /** La tinta pegada a un punto, sin salirse de un cuadro alrededor ni de lo que `vale`. */
  function mancha(p: Coord, R: number, vale: (x: number, y: number) => boolean): Mancha {
    const lado = R * 2 + 1, x0 = Math.round(p[0]) - R, y0 = Math.round(p[1]) - R, visto = new Uint8Array(lado * lado), pila: number[] = [];
    let [izq, der, arr, aba] = [lado, -1, lado, -1];
    const entra = (i: number, j: number) => {
      if (i < 0 || j < 0 || i >= lado || j >= lado || visto[j * lado + i] || !hay(x0 + i + 0.5, y0 + j + 0.5) || !vale(x0 + i + 0.5, y0 + j + 0.5)) return;
      visto[j * lado + i] = 1; pila.push(j * lado + i);
      izq = Math.min(izq, i); der = Math.max(der, i); arr = Math.min(arr, j); aba = Math.max(aba, j);
    };
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) entra(R + i, R + j);
    while (pila.length) { const k = pila.pop()!, i = k % lado, j = Math.floor(k / lado); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (a || b) entra(i + a, j + b); }
    return {
      ancho: Math.max(0, der - izq + 1), alto: Math.max(0, aba - arr + 1),
      tiene(q) { const a = Math.round(q[0]) - x0, b = Math.round(q[1]) - y0; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (a + i >= 0 && b + j >= 0 && a + i < lado && b + j < lado && visto[(b + j) * lado + a + i]) return true; return false; },
    };
  }
}

/** Las líneas de la imagen que van de una pieza marcada a otra. Para comparar un cable con el diagrama sin tener que buscarlo. */
export function lineasEntre(t: Trazos, marcadas: ZonaPx[], una: string, otra: string): Seguida[] {
  const salida = new Map<string, Seguida>(), paso = t.grueso * 2 + 4;
  for (const z of marcadas.filter((m) => m.id === una)) {
    const k = aSuBorde(z, t.cajas);
    for (const r of t.rectas) {
      const c = largo(r) >= t.minimo * 1.5 && cruza(r, k, 1) || (Math.abs(r.a - (r.h ? k.x + k.ancho : k.y + k.alto)) < paso || Math.abs(r.b - (r.h ? k.x : k.y)) < paso) && cruza({ ...r, a: r.a - paso, b: r.b + paso }, k, 1);
      if (c) for (const u of [c[0] - paso, c[1] + paso]) {
        if (u <= r.a || u >= r.b) continue;
        const s = seguirLinea(t, marcadas, ...en(r, u), paso);
        if (s?.finales.some((f) => f.zona === otra)) salida.set(s.tramos.map((q) => Math.round(q.de[0] + q.a[0]) + Math.round(q.de[1] + q.a[1]) * 1e5).sort((p, q) => p - q).join(), s);
      }
    }
  }
  return [...salida.values()];
}

/** Las marcas se hacen a dedo y pueden pisar un cable de al lado. Si adentro está dibujado el borde de la pieza, vale ese borde. */
function aSuBorde(z: ZonaPx, cajas: Caja[]): ZonaPx {
  const k = cajas.find((c) => encimadas(z, c) && c.ancho * c.alto > z.ancho * z.alto * 0.4 && c.ancho * c.alto < z.ancho * z.alto * 1.6);
  return k ? { ...k, id: z.id } : z;
}

/** Si una recta es uno de los cuatro lados de una caja. */
function esBorde(r: Recta, k: Caja, grueso: number): boolean {
  const cerca = Math.max(4, grueso * 1.5), medio = centro(r, (r.a + r.b) / 2);
  const [v0, v1, u0, u1] = r.h ? [k.y, k.y + k.alto, k.x, k.x + k.ancho] : [k.x, k.x + k.ancho, k.y, k.y + k.alto];
  return (Math.abs(medio - v0) <= cerca || Math.abs(medio - v1) <= cerca) && r.a >= u0 - cerca * 2 && r.b <= u1 + cerca * 2 && largo(r) > (u1 - u0) * 0.5;
}

/** Si la marca de una pieza y una caja del dibujo son la misma cosa: se pisan en más de la mitad de la más chica. */
function encimadas(p: Caja, q: Caja): boolean {
  const w = Math.min(p.x + p.ancho, q.x + q.ancho) - Math.max(p.x, q.x), h = Math.min(p.y + p.alto, q.y + q.alto) - Math.max(p.y, q.y);
  return w > 0 && h > 0 && w * h > 0.5 * Math.min(p.ancho * p.alto, q.ancho * q.alto);
}
