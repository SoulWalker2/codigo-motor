// El teléfono: APK hecho con Capacitor.
import { SystemBars, SystemBarsStyle } from '@capacitor/core';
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
    async respaldar(nombre, datos) {
      // Si se reinstaló la app, el archivo viejo pertenece a la instalación anterior y Android no deja pisarlo:
      // se escribe otro al lado y el viejo queda.
      let ultimo: unknown;
      for (const n of [nombre, ...[2, 3, 4, 5].map((i) => nombre.replace(/(\.\w+)$/, `-${i}$1`))]) {
        try { await escribir(n, Directory.Documents, datos); return `Documentos, ${n}`; } catch (e) { ultimo = e; }
      }
      throw ultimo;
    },
    async abrirEnlace(url) { await Browser.open({ url }); },
    async mantenerEncendida(si) { await (si ? KeepAwake.keepAwake() : KeepAwake.allowSleep()).catch(() => {}); },
    alSalir(hacer) { void App.addListener('pause', hacer); },
    alVolver(hacer) { void App.addListener('backButton', () => { if (!hacer()) void App.minimizeApp(); }); },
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
    async leerEtiqueta(foto) {
      const path = `etiqueta/${Date.now()}.jpg`;
      const uri = await escribir(path, Directory.Cache, new Uint8Array(await foto.arrayBuffer()));
      try {
        const [texto, codigos] = await Promise.allSettled([TextRecognition.processImage({ path: uri }), BarcodeScanner.readBarcodesFromImage({ path: uri })]);
        if (texto.status === 'rejected' && codigos.status === 'rejected') throw texto.reason;
        return {
          renglones: texto.status === 'fulfilled' ? texto.value.blocks.flatMap((b) => b.lines.map((l) => l.text)) : [],
          codigos: codigos.status === 'fulfilled' ? codigos.value.barcodes.map((b) => b.rawValue ?? b.displayValue).filter(Boolean) : [],
        };
      } finally { await Filesystem.deleteFile({ path, directory: Directory.Cache }).catch(() => {}); }
    },
  };
}
