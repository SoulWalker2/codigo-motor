// Lee una lámina en otro hilo, para que la pantalla no se trabe mientras tanto: una hoja altísima lleva más de un segundo.
// Primero avisa dónde está el dibujo, que hace falta para encuadrarla, y después manda las líneas.
import { dondeHayDibujo, ANCHO_CHICA } from '../dominio/encuadre';
import type { Caja } from '../dominio/geometria';
import { leerTrazos, type Rotulo, type Trazos } from '../dominio/lineas';

export interface PedidoLamina { id: number; url: string; ancho: number; alto: number; rotulos: Rotulo[] }
export type RespuestaLamina = { id: number } & ({ dibujo: Caja | null } | { trazos: Trazos } | { error: string });

// Este archivo corre en un trabajador, no en la página: los tipos de la página no conocen sus funciones.
const aqui = globalThis as unknown as { onmessage: ((e: MessageEvent<PedidoLamina>) => void) | null; postMessage(r: RespuestaLamina, pasar?: Transferable[]): void };
/** El último pedido. Si mientras lee una hoja se pide otra, la anterior ya no hace falta. */
let actual = 0;

aqui.onmessage = ({ data: p }) => { actual = p.id; leer(p).catch((e: unknown) => aqui.postMessage({ id: p.id, error: String(e) })); };

const lienzo = (w: number, h: number) => { const c = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true })!; c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); return c; };

async function leer({ id, url, ancho, alto, rotulos }: PedidoLamina): Promise<void> {
  // Un dibujo SVG no se puede abrir acá: falla, y lo lee la página.
  const imagen = await createImageBitmap(await (await fetch(url)).blob());
  const w = Math.min(ANCHO_CHICA, imagen.width), h = Math.max(1, Math.round(imagen.height * w / imagen.width)), chica = lienzo(w, h);
  chica.drawImage(imagen, 0, 0, w, h);
  aqui.postMessage({ id, dibujo: dondeHayDibujo(chica.getImageData(0, 0, w, h).data, w, h) });
  const c = lienzo(ancho, alto);
  c.drawImage(imagen, 0, 0, ancho, alto);
  imagen.close();
  let desde = performance.now();
  // Cada tanto se fija si ya se pidió otra hoja.
  const pausa = async () => { if (performance.now() - desde < 60) return; await new Promise((r) => setTimeout(r)); desde = performance.now(); if (actual !== id) throw new Error('otra hoja'); };
  const trazos = await leerTrazos((y, filas) => c.getImageData(0, y, ancho, filas).data, ancho, alto, pausa, rotulos);
  aqui.postMessage({ id, trazos }, [trazos.tinta.buffer]);
}
