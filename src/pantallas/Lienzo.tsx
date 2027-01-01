// Mover y ampliar un dibujo con el dedo, la rueda o los botones.
//
// Solo cambia una transformación: el dibujo no se vuelve a armar. Por eso una lámina grande se mueve sin tirones.
import { useCallback, useEffect, useEffectEvent, useImperativeHandle, useLayoutEffect, useRef, type ReactNode, type Ref } from 'react';
import { alElegido, encuadres, type Camara } from '../dominio/encuadre';
import type { Caja } from '../dominio/geometria';
import type { Coord } from '../dominio/tipos';

/** Cómo quedó puesto: para leer, todo, o como lo dejó la persona. En los dos primeros, si cambia el lugar libre, se acomoda solo. */
type Puesto = 'leer' | 'todo' | 'suyo';
/** Una cámara guardada para volver después. `lugar`: de qué tamaño era la pantalla y qué se sabía del dibujo. */
export interface CamaraGuardada extends Camara { puesto: Puesto; lugar: string }
export interface Margen { arriba: number; abajo: number; izquierda: number; derecha: number }
/** Cómo mostrar lo elegido. `minima`: con menos no se lee, y manda siempre. `buena`: hasta ahí se acerca, si entra. `foco`: la parte que importa, si no entra. */
export interface ComoMostrar { minima?: number; buena?: number; foco?: Coord }
export interface MandoLienzo {
  encuadrar(): void;
  /** Todo lo dibujado. Si ya estaba todo, vuelve al tamaño de leer. */
  verTodo(): void;
  acercar(factor: number): void;
  /** Lleva una parte del dibujo a la franja libre de arriba, sin cambiar el tamaño salvo que no entre, o que con esa escala no se lea. */
  mostrar(caja: Caja, altoLibre: number, como?: ComoMostrar): void;
  /** Igual, pero acercándose todo lo que se pueda sin que se salga. */
  enfocar(caja: Caja): void;
  /** Si toda esa parte está a la vista. Antes, si la persona no movió nada, lo encuadra en el lugar que haya. */
  seVe(caja: Caja): boolean;
  camara(): CamaraGuardada;
  volverA(c: CamaraGuardada): void;
}

interface Props {
  ancho: number;
  alto: number;
  children: ReactNode;
  mando?: Ref<MandoLienzo>;
  /** x e y en unidades del dibujo; escala, cuántos píxeles mide cada unidad. */
  alTocar?: (x: number, y: number, escala: number) => void;
  /** Arrastrar con un dedo dibuja un rectángulo en vez de mover (para marcar una zona). */
  alMarcar?: ((caja: Caja, terminado: boolean) => void) | undefined;
  /** Cuánto lugar dejar de cada lado para los botones. Se pregunta cada vez, porque cambia con la letra, los datos y el giro del teléfono. */
  margen?: () => Margen;
  maximo?: number;
  /** Con esta escala o menos, se esconden los detalles. */
  lejos?: number;
  /** Pasa a lo de adentro cuánto mide un píxel de pantalla en unidades del dibujo, en `--z`. */
  conEscala?: boolean;
  /** Dónde está lo dibujado, si no ocupa toda la hoja, y cuánto miden sus letras. Con eso se encuadra al abrir. */
  dibujo?: Caja | null | undefined;
  letra?: number | undefined;
  etiqueta: string;
  clase?: string;
}

const MINIMO_MOVIDO = 8;
/** Al soltar en pleno movimiento, el dibujo sigue un poco, como cualquier hoja larga: a los tantos milisegundos va a un tercio. */
const FRENA = 325, EMPUJE = 0.25, QUIETO = 50;
const SIN_BOTONES = (): Margen => ({ arriba: 8, abajo: 8, izquierda: 8, derecha: 8 });

export function Lienzo({ ancho, alto, children, mando, alTocar, alMarcar, margen = SIN_BOTONES, maximo = 4, lejos = 0, conEscala = false, dibujo, letra, etiqueta, clase = '' }: Props) {
  const marco = useRef<HTMLDivElement>(null), mundo = useRef<HTMLDivElement>(null);
  const cam = useRef<Camara>({ x: 0, y: 0, z: 1 });
  const puesto = useRef<Puesto>('leer');
  const cuadro = useRef(0), quieto = useRef<ReturnType<typeof setTimeout>>(undefined);

  const medidas = useCallback(() => {
    const m = marco.current!, w = m.clientWidth, h = m.clientHeight, { arriba, abajo, izquierda, derecha } = margen();
    const entera = Math.min(Math.max(40, w - izquierda - derecha) / ancho, Math.max(40, h - arriba - abajo) / alto);
    return { w, h, entera, min: Math.min(entera * 0.8, 1), max: Math.max(maximo, entera) };
  }, [ancho, alto, maximo, margen]);

  const pintar = useCallback(() => {
    cuadro.current = 0;
    const { x, y, z } = cam.current, el = mundo.current;
    if (!el) return;
    el.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${z})`;
    el.classList.toggle('lejos', z < lejos);
    // Mientras se mueve va por la placa de video; al parar se vuelve a dibujar nítido.
    el.classList.add('moviendo');
    clearTimeout(quieto.current);
    // Lo que se dibuja encima de una lámina tiene que verse igual de grueso de cerca y de lejos. `--z` se cambia recién al parar, menos la primera vez.
    const escalar = () => { if (conEscala) el.style.setProperty('--z', String(1 / cam.current.z)); };
    if (!el.style.getPropertyValue('--z')) escalar();
    quieto.current = setTimeout(() => { el.classList.remove('moviendo'); escalar(); }, 160);
  }, [lejos, conEscala]);

  const poner = useCallback((c: Camara) => {
    const { w, h, min, max } = medidas(), z = Math.max(min, Math.min(max, c.z));
    // Siempre queda a la vista por lo menos un pedazo del dibujo.
    const borde = Math.min(80, w / 4);
    cam.current = { z, x: Math.max(borde - ancho * z, Math.min(w - borde, c.x)), y: Math.max(borde - alto * z, Math.min(h - borde, c.y)) };
    if (!cuadro.current) cuadro.current = requestAnimationFrame(pintar);
  }, [medidas, pintar, ancho, alto]);

  /** El lugar libre entre los botones, y las dos maneras de mostrar ahí el dibujo. */
  const maneras = useCallback(() => {
    const { w, h } = medidas(), { arriba, abajo, izquierda, derecha } = margen();
    return encuadres({ x: izquierda, y: arriba, ancho: Math.max(40, w - izquierda - derecha), alto: Math.max(40, h - arriba - abajo) }, dibujo ?? { x: 0, y: 0, ancho, alto }, { letra, tope: 1.15 });
  }, [medidas, margen, dibujo, letra, ancho, alto]);
  const encuadrar = useCallback((como: Puesto = 'leer') => {
    const { todo, leer } = maneras();
    puesto.current = como;
    poner(como === 'todo' || !letra ? todo : leer);
  }, [maneras, poner, letra]);
  const lugar = useCallback(() => { const { w, h } = medidas(); return [w, h, letra, dibujo?.x, dibujo?.y, dibujo?.ancho, dibujo?.alto].join(' '); }, [medidas, letra, dibujo]);

  const ampliar = useCallback((f: number, px: number, py: number) => {
    const c = cam.current, { min, max } = medidas(), z = Math.max(min, Math.min(max, c.z * f));
    poner({ z, x: px - (px - c.x) * z / c.z, y: py - (py - c.y) * z / c.z });
  }, [medidas, poner]);

  useImperativeHandle(mando, () => ({
    encuadrar: () => encuadrar(),
    verTodo: () => encuadrar(puesto.current === 'todo' ? 'leer' : 'todo'),
    acercar(f) { const { w, h } = medidas(); puesto.current = 'suyo'; ampliar(f, w / 2, h / 2); },
    seVe(caja) {
      if (puesto.current !== 'suyo') encuadrar(puesto.current);
      const { w, h } = medidas(), { x, y, z } = cam.current;
      return caja.x * z + x >= 0 && caja.y * z + y >= 0 && (caja.x + caja.ancho) * z + x <= w && (caja.y + caja.alto) * z + y <= h;
    },
    enfocar(caja) {
      const { w, h, max } = medidas(), z = Math.min(max, w * 0.7 / Math.max(caja.ancho, 1), h * 0.7 / Math.max(caja.alto, 1));
      puesto.current = 'suyo';
      poner({ z, x: w / 2 - (caja.x + caja.ancho / 2) * z, y: h / 2 - (caja.y + caja.alto / 2) * z });
    },
    camara: () => ({ ...cam.current, puesto: puesto.current, lugar: lugar() }),
    // Vuelve justo a donde estaba, aunque ahora haya menos botones encima. Si mientras tanto giró el teléfono, se encuadra de nuevo.
    volverA(c) { puesto.current = c.puesto; if (c.puesto === 'suyo' || c.lugar === lugar()) poner(c); else encuadrar(c.puesto); },
    mostrar(caja, altoLibre, como) {
      // Acostado, los botones van en una columna a la derecha: lo elegido no queda debajo de ellos.
      const { w } = medidas(), c = alElegido(cam.current, { ancho: Math.max(w / 2, w - margen().derecha + 8), alto: altoLibre }, caja, como), d = dibujo ?? { x: 0, ancho };
      puesto.current = 'suyo';
      // Si el dibujo entra entero a lo ancho, no se corre de costado.
      poner(d.ancho * c.z > w ? c : { ...c, x: (w - d.ancho * c.z) / 2 - d.x * c.z });
    },
  }), [encuadrar, ampliar, medidas, poner, lugar, margen, ancho, dibujo]);

  useLayoutEffect(() => {
    const acomodar = () => { if (puesto.current === 'suyo') poner(cam.current); else encuadrar(puesto.current); };
    acomodar();
    const o = new ResizeObserver(acomodar);
    o.observe(marco.current!);
    return () => { o.disconnect(); cancelAnimationFrame(cuadro.current); cuadro.current = 0; clearTimeout(quieto.current); };
  }, [encuadrar, poner]);

  // Los dedos. Se escuchan a mano para poder frenar el desplazamiento de la página con la rueda.
  const tocar = useEffectEvent((x: number, y: number) => alTocar?.(x, y, cam.current.z)), marca = useEffectEvent(() => alMarcar);
  useEffect(() => {
    const m = marco.current!, dedos = new Map<number, [number, number]>();
    let movido = 0, separados = 0, inicio: [number, number] | null = null, camino: [t: number, x: number, y: number][] = [], sigue = 0;
    /** Lo que traía el dedo al soltar, en píxeles por milisegundo. Si se quedó quieto antes, nada. */
    const empuje = (t: number): [number, number] => {
      const fin = camino.at(-1), antes = fin && camino.find(([x]) => x >= fin[0] - 100)!;
      return !fin || t - fin[0] > QUIETO || fin[0] === antes![0] ? [0, 0] : [(fin[1] - antes![1]) / (fin[0] - antes![0]), (fin[2] - antes![2]) / (fin[0] - antes![0])];
    };
    const soltar = ([vx, vy]: [number, number]) => {
      if (Math.hypot(vx, vy) < EMPUJE || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      let antes = performance.now();
      const paso = (t: number) => {
        const dt = Math.min(64, Math.max(0, t - antes)), queda = Math.exp(-dt / FRENA), { x, y, z } = cam.current;
        antes = t;
        poner({ z, x: x + vx * FRENA * (1 - queda), y: y + vy * FRENA * (1 - queda) });
        vx *= queda; vy *= queda;
        // Contra el borde, o ya casi quieto, termina.
        sigue = Math.hypot(vx, vy) < 0.02 || (dt > 0 && cam.current.x === x && cam.current.y === y) ? 0 : requestAnimationFrame(paso);
      };
      sigue = requestAnimationFrame(paso);
    };
    const enDibujo = (e: PointerEvent): [number, number] => {
      const r = m.getBoundingClientRect(), c = cam.current;
      return [(e.clientX - r.left - c.x) / c.z, (e.clientY - r.top - c.y) / c.z];
    };
    const caja = (a: [number, number], b: [number, number]): Caja => ({ x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), ancho: Math.abs(a[0] - b[0]), alto: Math.abs(a[1] - b[1]) });
    const abajo_ = (e: PointerEvent) => {
      if (e.button > 0) return;
      m.setPointerCapture(e.pointerId);
      dedos.set(e.pointerId, [e.clientX, e.clientY]);
      // Apoyar el dedo lo frena, como a una hoja que se está moviendo: ese toque no elige nada.
      const venia = sigue !== 0;
      cancelAnimationFrame(sigue); sigue = 0;
      camino = [];
      if (dedos.size === 1) { movido = venia ? MINIMO_MOVIDO + 1 : 0; inicio = enDibujo(e); }
      else { const [a, b] = [...dedos.values()] as [[number, number], [number, number]]; separados = Math.hypot(a[0] - b[0], a[1] - b[1]); movido = 99; inicio = null; }
    };
    const mover = (e: PointerEvent) => {
      const q = dedos.get(e.pointerId);
      if (!q) return;
      const dx = e.clientX - q[0], dy = e.clientY - q[1];
      dedos.set(e.pointerId, [e.clientX, e.clientY]);
      if (dedos.size === 1) {
        movido += Math.hypot(dx, dy);
        if (movido <= MINIMO_MOVIDO) return;
        const marcar = marca();
        if (marcar) { if (inicio) marcar(caja(inicio, enDibujo(e)), false); return; }
        puesto.current = 'suyo';
        camino.push([e.timeStamp, e.clientX, e.clientY]);
        poner({ ...cam.current, x: cam.current.x + dx, y: cam.current.y + dy });
      } else {
        camino = [];
        const [a, b] = [...dedos.values()] as [[number, number], [number, number]], n = Math.hypot(a[0] - b[0], a[1] - b[1]), r = m.getBoundingClientRect();
        puesto.current = 'suyo';
        ampliar(n / (separados || n), (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top);
        poner({ ...cam.current, x: cam.current.x + dx / 2, y: cam.current.y + dy / 2 });
        separados = n;
      }
    };
    const arriba_ = (e: PointerEvent) => {
      if (!dedos.delete(e.pointerId) || dedos.size) return;
      if (movido > MINIMO_MOVIDO) { const marcar = marca(); if (marcar) { if (inicio) marcar(caja(inicio, enDibujo(e)), true); } else if (e.pointerType !== 'mouse') soltar(empuje(e.timeStamp)); return; }
      tocar(...enDibujo(e));
    };
    const cancelar = (e: PointerEvent) => { dedos.delete(e.pointerId); };
    const rueda = (e: WheelEvent) => {
      e.preventDefault();
      cancelAnimationFrame(sigue); sigue = 0;
      const r = m.getBoundingClientRect();
      puesto.current = 'suyo';
      ampliar(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.004), e.clientX - r.left, e.clientY - r.top);
    };
    m.addEventListener('pointerdown', abajo_); m.addEventListener('pointermove', mover);
    m.addEventListener('pointerup', arriba_); m.addEventListener('pointercancel', cancelar);
    m.addEventListener('wheel', rueda, { passive: false });
    // Después de levantar el dedo, el teléfono manda además un «clic» a lo que haya en ese lugar. Para entonces ahí ya está la ficha,
    // que se acaba de abrir, y tocaría algo de ella sin que nadie lo haya pedido.
    const sinClic = (e: TouchEvent) => { if (e.cancelable) e.preventDefault(); };
    // Y con el dedo apoyado un rato, que no ofrezca guardar la imagen.
    const sinMenu = (e: MouseEvent) => { if ((e as PointerEvent).pointerType !== 'mouse') e.preventDefault(); };
    m.addEventListener('touchend', sinClic, { passive: false }); m.addEventListener('contextmenu', sinMenu);
    return () => {
      cancelAnimationFrame(sigue);
      m.removeEventListener('touchend', sinClic); m.removeEventListener('contextmenu', sinMenu);
      m.removeEventListener('pointerdown', abajo_); m.removeEventListener('pointermove', mover);
      m.removeEventListener('pointerup', arriba_); m.removeEventListener('pointercancel', cancelar);
      m.removeEventListener('wheel', rueda);
    };
  }, [ampliar, poner]);

  return (
    <div ref={marco} className={`lienzo ${clase}`} role="img" aria-label={etiqueta}>
      <div ref={mundo} className="mundo" style={{ width: ancho, height: alto }}>{children}</div>
    </div>
  );
}
