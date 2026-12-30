// De una foto o una hoja dibujada a la imagen que se guarda. La foto de un papel se endereza y se le quitan las sombras.
import type { TextoLamina } from '../dominio/textosLamina';
import { deCuatro, medidaDerecha, type Cuatro } from '../dominio/papel';

export interface Hoja { datos: Blob; ancho: number; alto: number; textos: TextoLamina[] }

const PIXELES = 9e6;
const lienzo = (ancho: number, alto: number) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(ancho)); c.height = Math.max(1, Math.round(alto));
  return { c, x: c.getContext('2d', { willReadFrequently: true })! };
};
const aBlob = (c: HTMLCanvasElement, tipo: string, calidad?: number) => new Promise<Blob | null>((r) => c.toBlob(r, tipo, calidad));

/** Un dibujo pesa poco en PNG y queda nítido. Un escaneo, no: ese va en JPEG. Vacía el canvas para devolver la memoria. */
export async function hojaDeCanvas(c: HTMLCanvasElement, que: 'dibujo' | 'foto'): Promise<Hoja> {
  const png = que === 'dibujo' ? await aBlob(c, 'image/png') : null, jpg = !png || png.size > 2.5e6 ? await aBlob(c, 'image/jpeg', 0.86) : null;
  const datos = png && jpg ? (jpg.size < png.size ? jpg : png) : png ?? jpg, { width: ancho, height: alto } = c;
  c.width = 0;
  if (!datos) throw new Error('No se pudo guardar la imagen: puede que falte memoria. Cierra otras apps y prueba otra vez.');
  return { datos, ancho, alto, textos: [] };
}

export interface Foto { url: string; ancho: number; alto: number; imagen: ImageBitmap }

/** Abre la foto como la sacó el teléfono, ya girada para el lado que corresponde. */
export async function abrirFoto(original: Blob): Promise<Foto> {
  try {
    const imagen = await createImageBitmap(original, { imageOrientation: 'from-image' }), f = Math.min(1, 1400 / Math.max(imagen.width, imagen.height)), { c, x } = lienzo(imagen.width * f, imagen.height * f);
    x.drawImage(imagen, 0, 0, c.width, c.height);
    return { url: c.toDataURL('image/jpeg', 0.8), ancho: imagen.width, alto: imagen.height, imagen };
  } catch { throw new Error('Esa imagen no se puede abrir. Prueba con otra, o saca la foto desde aquí.'); }
}

/**
 * Recorta por las cuatro esquinas y deja la hoja derecha, como si se la mirara de frente. Después aclara el papel parte por parte,
 * para que una sombra no tape las líneas. `limpiar` va en falso con una captura de pantalla, que ya viene pareja.
 */
export async function enderezar(f: Foto, esquinas: Cuatro, limpiar: boolean): Promise<Hoja> {
  const m = medidaDerecha(esquinas), k = Math.min(1, Math.sqrt(PIXELES / (m.ancho * m.alto))), ancho = Math.round(m.ancho * k), alto = Math.round(m.alto * k);
  const origen = lienzo(f.ancho, f.alto), W = origen.c.width, H = origen.c.height;
  origen.x.drawImage(f.imagen, 0, 0);
  const de = origen.x.getImageData(0, 0, W, H).data, papel = limpiar ? papelDe(f.imagen, W, H) : null;
  origen.c.width = 0;
  const final = lienzo(ancho, alto), donde = deCuatro(esquinas, ancho, alto), FILAS = 64;
  for (let y0 = 0; y0 < alto; y0 += FILAS) {
    const filas = Math.min(FILAS, alto - y0), sale = final.x.createImageData(ancho, filas), px = sale.data;
    for (let y = 0, o = 0; y < filas; y++) for (let x = 0; x < ancho; x++, o += 4) {
      const [u, v] = donde(x + 0.5, y0 + y + 0.5), sx = Math.max(0, Math.min(W - 1.001, u - 0.5)), sy = Math.max(0, Math.min(H - 1.001, v - 0.5));
      const ix = sx | 0, iy = sy | 0, fx = sx - ix, fy = sy - iy, i = (iy * W + ix) * 4, j = i + W * 4, q = papel ? 246 / papel(sx, sy) : 1;
      for (let n = 0; n < 3; n++) px[o + n] = ((de[i + n]! * (1 - fx) + de[i + n + 4]! * fx) * (1 - fy) + (de[j + n]! * (1 - fx) + de[j + n + 4]! * fx) * fy) * q;
      px[o + 3] = 255;
    }
    final.x.putImageData(sale, 0, y0);
    if ((y0 / FILAS) % 4 === 3) await new Promise((r) => setTimeout(r));
  }
  return hojaDeCanvas(final.c, 'foto');
}

/** Cuán claro es el papel en cada parte de la foto: lo más claro de los alrededores, suavizado. */
function papelDe(imagen: ImageBitmap, W: number, H: number): (x: number, y: number) => number {
  const paso = Math.max(W, H) / 96, w = Math.max(2, Math.ceil(W / paso)), h = Math.max(2, Math.ceil(H / paso)), { c, x: g } = lienzo(w * 4, h * 4);
  g.drawImage(imagen, 0, 0, c.width, c.height);
  const px = g.getImageData(0, 0, c.width, c.height).data;
  let claro = new Float32Array(w * h);
  for (let y = 0; y < h * 4; y++) for (let x = 0; x < w * 4; x++) { const i = (y * w * 4 + x) * 4, l = Math.max(px[i]!, px[i + 1]!, px[i + 2]!), o = (y >> 2) * w + (x >> 2); if (l > claro[o]!) claro[o] = l; }
  const vecinos = (hacer: (v: number[]) => number) => { const s = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v: number[] = []; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (x + a >= 0 && x + a < w && y + b >= 0 && y + b < h) v.push(claro[(y + b) * w + x + a]!); s[y * w + x] = hacer(v); } claro = s; };
  // Un cuadro lleno de tinta toma el papel del de al lado.
  vecinos((v) => v.sort((p, q) => q - p)[Math.min(2, v.length - 1)]!);
  for (let i = 0; i < 2; i++) vecinos((v) => v.reduce((s, n) => s + n, 0) / v.length);
  return (x, y) => {
    const u = Math.max(0, Math.min(w - 1.001, x / W * w - 0.5)), v = Math.max(0, Math.min(h - 1.001, y / H * h - 0.5)), i = v | 0, j = u | 0, fy = v - i, fx = u - j, o = i * w + j;
    // Nunca aclara más del triple: si no, un rincón negro se volvería puro ruido.
    return Math.max(82, (claro[o]! * (1 - fx) + claro[o + 1]! * fx) * (1 - fy) + (claro[o + w]! * (1 - fx) + claro[o + w + 1]! * fx) * fy);
  };
}
