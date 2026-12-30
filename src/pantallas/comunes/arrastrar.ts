// La ficha del teléfono se agarra del encabezado: para arriba se agranda, para abajo se achica o se cierra.
//
// Mientras el dedo está apoyado, la ficha es el dedo: ni demora ni animación. Al soltarla termina sola,
// y se puede volver a agarrar a mitad de camino. Un toque en el encabezado hace lo mismo sin arrastrar.
import { useRef, type PointerEvent, type RefObject } from 'react';
import { fichaAlCostado } from './pantalla';

export type Alto = 'media' | 'entera';

/** Qué parte de la pantalla ocupa la ficha a medio abrir. La misma medida está en app.css. */
export const MEDIA = 0.64;
/** Píxeles por milisegundo: con esta velocidad alcanza un gesto corto. */
const RAPIDO = 0.5;
/** Si el dedo se quedó quieto este rato antes de soltar, ya no es un tirón. */
const QUIETO = 80;
const ES_TOQUE = 6;
const TERMINAR: KeyframeAnimationOptions = { duration: 320, easing: 'cubic-bezier(.32, .72, 0, 1)' };

/** Dónde queda la ficha al soltarla. `alto` es lo que se ve de ella; `velocidad`, positiva si baja. */
export function dondeQueda({ alto, media, entera, velocidad }: { alto: number; media: number; entera: number; velocidad: number }): Alto | 'cerrada' {
  const crece = entera > media + 1;
  if (velocidad > RAPIDO) return crece && alto > media ? 'media' : 'cerrada';
  if (velocidad < -RAPIDO) return crece && alto > media * 0.9 ? 'entera' : 'media';
  if (alto < media * 0.6) return 'cerrada';
  return crece && alto > (media + entera) / 2 ? 'entera' : 'media';
}

interface Gesto { y: number; desde: number; media: number; entera: number; movio: boolean; camino: [t: number, y: number][] }

export function useArrastrar(ref: RefObject<HTMLElement | null>, poner: (a: Alto) => void, cerrar: () => void) {
  const gesto = useRef<Gesto | null>(null), terminando = useRef<Animation | null>(null);

  const medir = () => {
    const el = ref.current!, marco = el.offsetParent as HTMLElement;
    const entera = Math.min(marco.clientHeight, el.scrollHeight + el.offsetHeight - el.clientHeight);
    return { media: Math.min(marco.clientHeight * MEDIA, entera), entera, visible: marco.getBoundingClientRect().bottom - el.getBoundingClientRect().top };
  };
  // Más alta que la media crece de verdad, para que se lea más. Más baja no se achica: se va por abajo.
  const forma = (visible: number, media: number) => ({ height: `${Math.max(visible, media)}px`, transform: `translateY(${Math.max(0, media - visible)}px)` });
  const pintar = (visible: number, media: number) => Object.assign(ref.current!.style, { maxHeight: 'none', ...forma(visible, media) });

  const terminar = (en: Alto | 'cerrada') => {
    const el = ref.current!, { media, entera, visible } = medir(), fin = en === 'cerrada' ? 0 : en === 'entera' ? entera : media;
    if (en !== 'cerrada') poner(en);
    pintar(fin, media);
    const listo = () => { terminando.current = null; if (en === 'cerrada') cerrar(); else Object.assign(el.style, { maxHeight: '', height: '', transform: '' }); };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { listo(); return; }
    const a = terminando.current = el.animate([forma(visible, media), forma(fin, media)], TERMINAR);
    a.onfinish = listo;
  };
  const alternar = () => { const { media, entera, visible } = medir(); terminar(entera > media + 1 && visible < (media + entera) / 2 ? 'entera' : 'media'); };

  return {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      const en = e.target as Element, boton = en.closest('button');
      if (e.button > 0 || gesto.current || fichaAlCostado() || !en.closest('.ficha > header') || (boton && !boton.classList.contains('asa'))) return;
      const m = medir();
      // Si estaba terminando un movimiento, se agarra desde donde se ve.
      for (const a of e.currentTarget.getAnimations()) a.cancel();
      if (terminando.current) { terminando.current = null; pintar(m.visible, m.media); }
      gesto.current = { y: e.clientY, desde: m.visible, media: m.media, entera: m.entera, movio: false, camino: [[e.timeStamp, e.clientY]] };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      const g = gesto.current;
      if (!g) return;
      const baja = e.clientY - g.y;
      if (!g.movio && Math.abs(baja) < ES_TOQUE) return;
      g.movio = true;
      g.camino.push([e.timeStamp, e.clientY]);
      const alto = g.desde - baja;
      // Pasado el tope resiste en vez de frenar en seco: así se nota que no hay más.
      pintar(alto > g.entera ? g.entera + (alto - g.entera) * 0.15 : alto, g.media);
    },
    onPointerUp(e: PointerEvent<HTMLElement>) {
      const g = gesto.current;
      gesto.current = null;
      if (!g) return;
      if (!g.movio) { alternar(); return; }
      const ultimo = g.camino.at(-1)!, antes = g.camino.find(([t]) => t >= ultimo[0] - 100)!;
      const velocidad = e.timeStamp - ultimo[0] > QUIETO || ultimo[0] === antes[0] ? 0 : (ultimo[1] - antes[1]) / (ultimo[0] - antes[0]);
      terminar(dondeQueda({ alto: g.desde - (e.clientY - g.y), media: g.media, entera: g.entera, velocidad }));
    },
    /** El sistema se llevó el gesto: no es que la persona la haya soltado. Vuelve a donde estaba. */
    onPointerCancel() { const g = gesto.current; gesto.current = null; if (g) terminar(g.desde > (g.media + g.entera) / 2 && g.entera > g.media + 1 ? 'entera' : 'media'); },
    /** Con el teclado o un lector de pantalla no hay arrastre: el botón de arriba hace lo mismo. */
    onClick(e: React.MouseEvent<HTMLElement>) { if (!e.detail && (e.target as Element).closest('.asa')) alternar(); },
  };
}
