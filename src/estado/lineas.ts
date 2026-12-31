// Las líneas de una lámina. La imagen se lee una sola vez, en pedazos para no trabar la pantalla, y se guarda la última.
import { useEffect, useMemo, useState } from 'react';
import type { Caja } from '../dominio/geometria';
import { leerTrazos, lineasEntre, seguirLinea, type Final, type Seguida, type Trazos, type ZonaPx } from '../dominio/lineas';
import type { Coord, Lamina, Zona } from '../dominio/tipos';

/** Una lámina más grande que esto se lee achicada: para seguir un cable alcanza, y no llena la memoria del teléfono. */
const PIXELES = 12e6;
interface Leida { trazos: Trazos; escala: number }
let ultima: { url: string; pedida: Promise<Leida>; lista?: Leida } | null = null;

export function leerLamina(url: string, lamina: Lamina): Promise<Leida> {
  if (ultima?.url === url) return ultima.pedida;
  const esta: NonNullable<typeof ultima> = { url, pedida: leer(url, lamina) };
  ultima = esta;
  esta.pedida.then((l) => { esta.lista = l; }, () => { if (ultima === esta) ultima = null; });
  return esta.pedida;
}

async function leer(url: string, { ancho, alto }: Lamina): Promise<Leida> {
  const img = new Image();
  img.src = url;
  await img.decode();
  const escala = Math.min(1, Math.sqrt(PIXELES / (ancho * alto))), w = Math.round(ancho * escala), h = Math.round(alto * escala);
  const hoja = Object.assign(document.createElement('canvas'), { width: w, height: h }), c = hoja.getContext('2d', { willReadFrequently: true })!;
  c.fillStyle = '#fff';
  c.fillRect(0, 0, w, h);
  c.drawImage(img, 0, 0, w, h);
  try { return { trazos: await leerTrazos((y, filas) => c.getImageData(0, y, w, filas).data, w, h, () => new Promise((r) => setTimeout(r))), escala }; } finally { hoja.width = 0; }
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
  const finales = s.finales.map((f): Final => ({ ...f, x: f.x / e, y: f.y / e, ...(f.caja ? { caja: caja(f.caja) } : {}) })), deZona = new Map(zonas.map((z) => [z.id, z]));
  const suyas = finales.flatMap((f) => { const z = f.zona && deZona.get(f.zona); return z ? [z] : []; });
  return {
    desde: c(s.desde), tramos: s.tramos.map((t) => ({ ...t, de: c(t.de), a: c(t.a) })), dudas: s.dudas.map(c), finales, ...(s.borde ? { borde: caja(s.borde) } : {}), grueso: trazos.grueso / e,
    piezas: [...new Set(suyas.flatMap((z) => z.componente ?? []))], siguen: [...new Set(suyas.flatMap((z) => z.sigue_en ?? []))], sueltas: finales.filter((f) => !f.zona),
  };
}

/** Desde donde se tocó. null si ahí no hay ninguna línea. */
export async function lineaEn(url: string, lamina: Lamina, zonas: Zona[], x: number, y: number, radio: number): Promise<LineaVista | null> {
  const l = await leerLamina(url, lamina), s = seguirLinea(l.trazos, enPixeles(zonas, l), x * l.escala, y * l.escala, radio * l.escala);
  return s && vestir(s, zonas, l);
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
    if (!l) return l;
    // El punto ya está sobre la línea: alcanza con mirar muy cerca.
    const s = seguirLinea(l.trazos, enPixeles(zonas, l), x * l.escala, y * l.escala, l.trazos.grueso * 2 + 4);
    return s && vestir(s, zonas, l);
  }, [l, zonas, x, y]);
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
