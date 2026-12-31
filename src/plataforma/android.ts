// El teléfono: APK hecho con Capacitor.
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { KeepAwake } from '@capacitor-community/keep-awake';
import { BarcodeScanner } from '@capacitor-mlkit/barcode-scanning';
import { TextRecognition } from '@capacitor-mlkit/text-recognition';
import { crearWeb } from './web';
import type { Plataforma } from './tipos';

const TROZO = 3 * 256 * 1024; // múltiplo de 3, para que cada parte sea base64 entero

function base64(d: Uint8Array): string {
  let s = '';
  for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode(...d.subarray(i, i + 0x8000));
  return btoa(s);
}

/** Escribe por partes: pasar un archivo grande de una sola vez puede dejar sin memoria al teléfono. */
async function escribir(path: string, directory: Directory, datos: Uint8Array): Promise<string> {
  const { uri } = await Filesystem.writeFile({ path, directory, data: base64(datos.subarray(0, TROZO)), recursive: true });
  for (let i = TROZO; i < datos.length; i += TROZO) await Filesystem.appendFile({ path, directory, data: base64(datos.subarray(i, i + TROZO)) });
  const { size } = await Filesystem.stat({ path, directory });
  if (size !== datos.length) throw new Error(`Se escribieron ${size} de ${datos.length} bytes`);
  return uri;
}

/** Lo que lee imágenes en el teléfono las quiere como archivo: se deja uno por un momento y se borra. */
async function conArchivo<T>(imagen: Blob, hacer: (uri: string) => Promise<T>): Promise<T> {
  const path = `leer/${crypto.randomUUID()}.${imagen.type === 'image/png' ? 'png' : 'jpg'}`;
  try { return await hacer(await escribir(path, Directory.Cache, new Uint8Array(await imagen.arrayBuffer()))); }
  finally { await Filesystem.deleteFile({ path, directory: Directory.Cache }).catch(() => {}); }
}

export function crearAndroid(): Plataforma {
  return {
    ...crearWeb(),
    nombre: 'android',
    equipo: 'telefono',
    async entregar({ nombre, datos, titulo }) {
      await Filesystem.rmdir({ path: 'compartir', directory: Directory.Cache, recursive: true }).catch(() => {});
      const uri = await escribir(`compartir/${nombre}`, Directory.Cache, datos);
      try { await Share.share({ title: titulo, dialogTitle: titulo, files: [uri] }); return 'compartido'; }
      catch (e) { if (/cancel/i.test(String((e as Error).message))) return 'cancelado'; throw e; }
    },
    async respaldar(nombre, datos, mia) {
      // Desde Android 11, el archivo de una instalación anterior no se ve, pero tampoco se deja pisar: falla al escribir. En los de antes se ve.
      const hay = (path: string) => Filesystem.stat({ path, directory: Directory.Documents }).then(() => true, () => false);
      let ultimo: unknown = new Error('En Documentos hay demasiadas copias viejas. Borra las que no necesites.');
      for (const n of [...(mia ? [mia] : []), nombre, ...[2, 3, 4, 5, 6, 7, 8, 9].map((i) => nombre.replace(/(\.\w+)$/, `-${i}$1`))]) {
        if (n !== mia && await hay(n)) continue;
        try { await escribir(n, Directory.Documents, datos); return n; } catch (e) { ultimo = e; }
      }
      throw ultimo;
    },
    async abrirEnlace(url) { await Browser.open({ url }); },
    async mantenerEncendida(si) { await (si ? KeepAwake.keepAwake() : KeepAwake.allowSleep()).catch(() => {}); },
    alSalir(hacer) { void App.addListener('pause', hacer); },
    alVolver(hacer) { void App.addListener('backButton', () => { if (!hacer()) void App.minimizeApp(); }); },
    alRecibir(hacer) {
      // También avisa del archivo con el que se abrió la app: Capacitor lo guarda hasta que alguien escucha. El nombre viene después del «#».
      void App.addListener('appUrlOpen', ({ url }) => {
        const [lugar, nombre] = url.split('#');
        if (lugar?.startsWith('content://')) hacer(async () => {
          const r = await fetch(Capacitor.convertFileSrc(lugar));
          if (!r.ok) throw new Error('La otra app no dejó leer el archivo. Guárdalo en el teléfono y ábrelo desde Carros.');
          return new File([await r.blob()], decodeURIComponent(nombre ?? 'archivo'));
        });
      });
    },
    async vestirBarras(oscuro) { await SystemBars.setStyle({ style: oscuro ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {}); },
    async escanear(alLeer, alFallar) {
      const { camera } = await BarcodeScanner.requestPermissions();
      if (camera !== 'granted' && camera !== 'limited') throw new Error('Falta el permiso de la cámara. Actívalo en los ajustes del teléfono, en Aplicaciones.');
      const leidos = await BarcodeScanner.addListener('barcodesScanned', ({ barcodes }) => {
        const texto = barcodes.map((b) => b.rawValue ?? b.displayValue).find(Boolean);
        if (texto) alLeer(texto);
      });
      const errores = await BarcodeScanner.addListener('scanError', (e) => alFallar(e.message));
      const detener = async () => {
        await Promise.allSettled([leidos.remove(), errores.remove(), BarcodeScanner.stopScan()]);
      };
      try { await BarcodeScanner.startScan(); } catch (e) { await detener(); throw e; }
      return { detener, linterna: () => BarcodeScanner.toggleTorch().catch(() => {}) };
    },
    async leerTextos(hoja) {
      return conArchivo(hoja, async (path) => {
        const { blocks } = await TextRecognition.processImage({ path });
        // Palabra por palabra: en un diagrama, lo que está en el mismo renglón casi nunca es una sola frase.
        return blocks.flatMap((b) => b.lines.flatMap((l) => l.elements)).flatMap(({ text: t, boundingBox: c, cornerPoints: p }) => {
          const v = Boolean(p?.[0] && p[1] && Math.abs(p[1].y - p[0].y) > Math.abs(p[1].x - p[0].x));
          return c ? [{ t, x: c.left, y: c.top, ancho: c.right - c.left, alto: c.bottom - c.top, v }] : [];
        });
      });
    },
    async leerEtiqueta(foto) {
      return conArchivo(foto, async (uri) => {
        const [texto, codigos] = await Promise.allSettled([TextRecognition.processImage({ path: uri }), BarcodeScanner.readBarcodesFromImage({ path: uri })]);
        if (texto.status === 'rejected' && codigos.status === 'rejected') throw texto.reason;
        return {
          renglones: texto.status === 'fulfilled' ? texto.value.blocks.flatMap((b) => b.lines.map((l) => l.text)) : [],
          codigos: codigos.status === 'fulfilled' ? codigos.value.barcodes.map((b) => b.rawValue ?? b.displayValue).filter(Boolean) : [],
        };
      });
    },
  };
}
