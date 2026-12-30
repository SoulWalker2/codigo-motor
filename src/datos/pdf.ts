// Abrir un PDF en el aparato, sin internet, con pdf.js (Mozilla, licencia Apache 2.0). Se carga solo cuando hace falta.
//
// Una hoja sale como imagen, para verla y seguir sus líneas, y con los textos que trae el PDF y en qué lugar están.
import './pdf-parches';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { TextItem } from 'pdfjs-dist/types/src/display/api';
import { armarTextos, type TextoLamina } from '../dominio/textosLamina';
import { hojaDeCanvas, type Hoja } from './papel';
import { ErrorArchivo } from './zip';

/** Una hoja A4 queda de unos 3.600 puntos de ancho: se lee la letra más chica y los cables finos no se pierden. */
const PIXELES = 9e6, LADO = 6000;

export interface Pdf {
  hojas: number;
  /** El título que trae adentro, si sirve de algo. */
  titulo: string;
  /** Todo lo que dice una hoja, en un solo texto. */
  texto(n: number): Promise<string>;
  /** Una vista chica de la hoja, lista para mostrar. */
  chica(n: number, ancho: number): Promise<string>;
  hoja(n: number, giro: number): Promise<Hoja>;
  cerrar(): void;
}

let listo = false;
async function preparar(): Promise<void> {
  if (listo) return;
  // El trabajo pesado va aparte, para no trabar la pantalla. En la vista previa, que es un solo archivo, va todo junto.
  if (import.meta.env.MODE === 'muestra') (globalThis as { pdfjsWorker?: unknown }).pdfjsWorker = await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs');
  else pdfjs.GlobalWorkerOptions.workerPort = new (await import('virtual:pdf')).default();
  listo = true;
}

export async function abrirPdf(datos: Uint8Array): Promise<Pdf> {
  await preparar();
  // Al lado de la app van las letras de siempre y lo que descomprime los escaneos viejos (scripts/vite-taller.mjs).
  const cerca = new URL(import.meta.env.DEV ? '/node_modules/pdfjs-dist/' : 'pdf/', document.baseURI).href;
  const pedido = pdfjs.getDocument({ data: datos, wasmUrl: `${cerca}wasm/`, standardFontDataUrl: `${cerca}standard_fonts/`, useWasm: false, enableXfa: false, verbosity: 0 });
  const doc = await pedido.promise.catch((e: Error) => {
    if (e.name === 'PasswordException') throw new ErrorArchivo('Este PDF tiene contraseña y la app no puede abrirlo. Guárdalo sin contraseña, o saca una foto de la hoja.');
    throw new ErrorArchivo('Este PDF está roto o incompleto. Pide que te lo manden otra vez.', [String(e.message ?? e)]);
  });
  const { info } = await doc.getMetadata().catch(() => ({ info: {} })) as { info: { Title?: string } }, titulo = info.Title?.trim() ?? '';
  const textos = new Map<number, Promise<string>>();
  const deHoja = async (n: number) => (await (await doc.getPage(n)).getTextContent()).items.filter((x): x is TextItem => 'str' in x && Boolean(x.str.trim()));

  const dibujar = async (n: number, giro: number, escala: (ancho: number, alto: number) => number) => {
    const pagina = await doc.getPage(n), rotation = (pagina.rotate + giro) % 360, uno = pagina.getViewport({ scale: 1, rotation });
    const viewport = pagina.getViewport({ scale: escala(uno.width, uno.height), rotation }), canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width); canvas.height = Math.round(viewport.height);
    await pagina.render({ canvas, viewport, background: '#fff', intent: 'print' }).promise;
    pagina.cleanup();
    return { canvas, viewport };
  };

  return {
    hojas: doc.numPages,
    // Muchos programas ponen ahí el nombre del archivo o el suyo: eso no es un título.
    titulo: titulo.length > 3 && titulo.length < 60 && !/\.\w{2,4}$|^(microsoft|untitled|sin t[ií]tulo|print|document)/i.test(titulo) ? titulo : '',
    texto(n) {
      let t = textos.get(n);
      if (!t) textos.set(n, t = deHoja(n).then((x) => x.map((i) => i.str).join(' '), () => ''));
      return t;
    },
    async chica(n, ancho) {
      const { canvas } = await dibujar(n, 0, (w) => ancho / w), url = canvas.toDataURL('image/jpeg', 0.7);
      canvas.width = 0;
      return url;
    },
    async hoja(n, giro) {
      const { canvas, viewport } = await dibujar(n, giro, (w, h) => Math.min(Math.sqrt(PIXELES / (w * h)), LADO / Math.max(w, h)));
      const { width: ancho, height: alto, scale } = viewport, sueltos = (await deHoja(n)).map((i) => enLaHoja(i, viewport.transform, scale));
      return { ...(await hojaDeCanvas(canvas, 'dibujo')), textos: armarTextos(sueltos, ancho, alto) as TextoLamina[] };
    },
    cerrar() { void pedido.destroy(); },
  };
}

/** Dónde queda un texto en la imagen. El PDF dice dónde empieza su renglón y para qué lado va. */
function enLaHoja(i: TextItem, vista: number[], escala: number) {
  const [a, b, c, d, e, f] = pdfjs.Util.transform(vista, i.transform) as [number, number, number, number, number, number];
  const largo = i.width * escala, alto = Math.hypot(c, d) || Math.hypot(a, b), giro = Math.atan2(b, a), ux = Math.cos(giro), uy = Math.sin(giro);
  // Desde el renglón, la letra sube unas tres cuartas partes de su tamaño y baja un poco.
  const puntas = [[0, 0.76], [0, -0.16], [largo, 0.76], [largo, -0.16]].map(([u, v]) => [e + ux * u! + uy * v! * alto, f + uy * u! - ux * v! * alto] as const);
  const xs = puntas.map((p) => p[0]), ys = puntas.map((p) => p[1]), x = Math.min(...xs), y = Math.min(...ys);
  return { t: i.str, x, y, ancho: Math.max(...xs) - x, alto: Math.max(...ys) - y, v: Math.abs(uy) > 0.7 };
}
