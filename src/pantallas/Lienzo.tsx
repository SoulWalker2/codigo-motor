// Mover y ampliar un dibujo con el dedo, la rueda o los botones.
//
// Solo cambia una transformación: el dibujo no se vuelve a armar. Por eso una lámina grande se mueve sin tirones.
import { useCallback, useEffect, useEffectEvent, useImperativeHandle, useLayoutEffect, useRef, type ReactNode, type Ref } from 'react';
import type { Caja } from '../dominio/geometria';

export interface Camara { x: number; y: number; z: number }
/** Una cámara guardada para volver después. `suya`: la acomodó la persona; si no, se vuelve a encuadrar. */
export interface CamaraGuardada extends Camara { suya: boolean }
export interface Margen { arriba: number; abajo: number; izquierda: number; derecha: number }
export interface MandoLienzo {
  encuadrar(): void;
  acercar(factor: number): void;
  /** Lleva una parte del dibujo a la franja libre de arriba, sin cambiar el tamaño salvo que no entre, o que con esa escala no se lea. */
  mostrar(caja: Caja, altoLibre: number, escalaMinima?: number): void;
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
  etiqueta: string;
  clase?: string;
}

const MINIMO_MOVIDO = 8;
const SIN_BOTONES = (): Margen => ({ arriba: 8, abajo: 8, izquierda: 8, derecha: 8 });

export function Lienzo({ ancho, alto, children, mando, alTocar, alMarcar, margen = SIN_BOTONES, maximo = 4, lejos = 0, conEscala = false, etiqueta, clase = '' }: Props) {
  const marco = useRef<HTMLDivElement>(null), mundo = useRef<HTMLDivElement>(null);
  const cam = useRef<Camara>({ x: 0, y: 0, z: 1 });
  const tocado = useRef(false); // si la persona ya lo acomodó, no se vuelve a encuadrar solo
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

  const encuadrar = useCallback(() => {
    const { w, h, entera } = medidas(), { arriba, abajo, izquierda, derecha } = margen(), z = Math.min(entera, 1.15), libre = h - arriba - abajo;
    tocado.current = false;
    poner({ z, x: izquierda + (w - izquierda - derecha - ancho * z) / 2, y: arriba + Math.max(0, (libre - alto * z) / 2) });
  }, [medidas, poner, ancho, alto, margen]);

  const ampliar = useCallback((f: number, px: number, py: number) => {
    const c = cam.current, { min, max } = medidas(), z = Math.max(min, Math.min(max, c.z * f));
    poner({ z, x: px - (px - c.x) * z / c.z, y: py - (py - c.y) * z / c.z });
  }, [medidas, poner]);

  useImperativeHandle(mando, () => ({
    encuadrar,
    acercar(f) { const { w, h } = medidas(); tocado.current = true; ampliar(f, w / 2, h / 2); },
    seVe(caja) {
      if (!tocado.current) encuadrar();
      const { w, h } = medidas(), { x, y, z } = cam.current;
      return caja.x * z + x >= 0 && caja.y * z + y >= 0 && (caja.x + caja.ancho) * z + x <= w && (caja.y + caja.alto) * z + y <= h;
    },
    enfocar(caja) {
      const { w, h, max } = medidas(), z = Math.min(max, w * 0.7 / Math.max(caja.ancho, 1), h * 0.7 / Math.max(caja.alto, 1));
      tocado.current = true;
      poner({ z, x: w / 2 - (caja.x + caja.ancho / 2) * z, y: h / 2 - (caja.y + caja.alto / 2) * z });
    },
    camara: () => ({ ...cam.current, suya: tocado.current }),
    volverA(c) { if (c.suya) poner(c); else encuadrar(); },
    mostrar(caja, altoLibre, escalaMinima = 0) {
      const { w } = medidas(), c = cam.current, aire = 28;
      const entra = Math.min((w - aire * 2) / Math.max(caja.ancho, 1), (altoLibre - aire * 2) / Math.max(caja.alto, 1));
      const z = Math.max(Math.min(c.z, Math.max(entra, 0.2)), escalaMinima);
      const cx = caja.x + caja.ancho / 2, cy = caja.y + caja.alto / 2;
      tocado.current = true;
      poner({ z, x: ancho * z > w ? w / 2 - cx * z : (w - ancho * z) / 2, y: altoLibre / 2 - cy * z });
    },
  }), [encuadrar, ampliar, medidas, poner, ancho]);

  useLayoutEffect(() => {
    encuadrar();
    const o = new ResizeObserver(() => { if (tocado.current) poner(cam.current); else encuadrar(); });
    o.observe(marco.current!);
    return () => { o.disconnect(); cancelAnimationFrame(cuadro.current); cuadro.current = 0; clearTimeout(quieto.current); };
  }, [encuadrar, poner]);

  // Los dedos. Se escuchan a mano para poder frenar el desplazamiento de la página con la rueda.
  const tocar = useEffectEvent((x: number, y: number) => alTocar?.(x, y, cam.current.z)), marca = useEffectEvent(() => alMarcar);
  useEffect(() => {
    const m = marco.current!, dedos = new Map<number, [number, number]>();
    let movido = 0, separados = 0, inicio: [number, number] | null = null;
    const enDibujo = (e: PointerEvent): [number, number] => {
      const r = m.getBoundingClientRect(), c = cam.current;
      return [(e.clientX - r.left - c.x) / c.z, (e.clientY - r.top - c.y) / c.z];
    };
    const caja = (a: [number, number], b: [number, number]): Caja => ({ x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), ancho: Math.abs(a[0] - b[0]), alto: Math.abs(a[1] - b[1]) });
    const abajo_ = (e: PointerEvent) => {
      if (e.button > 0) return;
      m.setPointerCapture(e.pointerId);
      dedos.set(e.pointerId, [e.clientX, e.clientY]);
      if (dedos.size === 1) { movido = 0; inicio = enDibujo(e); }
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
        tocado.current = true;
        poner({ ...cam.current, x: cam.current.x + dx, y: cam.current.y + dy });
      } else {
        const [a, b] = [...dedos.values()] as [[number, number], [number, number]], n = Math.hypot(a[0] - b[0], a[1] - b[1]), r = m.getBoundingClientRect();
        tocado.current = true;
        ampliar(n / (separados || n), (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top);
        poner({ ...cam.current, x: cam.current.x + dx / 2, y: cam.current.y + dy / 2 });
        separados = n;
      }
    };
    const arriba_ = (e: PointerEvent) => {
      if (!dedos.delete(e.pointerId) || dedos.size) return;
      if (movido > MINIMO_MOVIDO) { if (inicio) marca()?.(caja(inicio, enDibujo(e)), true); return; }
      tocar(...enDibujo(e));
    };
    const cancelar = (e: PointerEvent) => { dedos.delete(e.pointerId); };
    const rueda = (e: WheelEvent) => {
      e.preventDefault();
      const r = m.getBoundingClientRect();
      tocado.current = true;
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
