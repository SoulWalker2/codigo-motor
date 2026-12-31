// Lo propio del teléfono y de la PC, con el sistema reemplazado por uno de mentira.
// Los aparatos de verdad se prueban en e2e/aparatos/.
import { beforeEach, describe, expect, test, vi } from 'vitest';

const disco = new Map<string, Uint8Array>(), ajenos = new Set<string>();
const sinBase64 = (s: string) => new Uint8Array(Buffer.from(s, 'base64'));
const falla = (m: string) => Promise.reject(new Error(m));

vi.mock('@capacitor/core', () => ({ SystemBars: { setStyle: vi.fn(async () => {}) }, SystemBarsStyle: { Dark: 'DARK', Light: 'LIGHT' } }));
vi.mock('@capacitor/app', () => ({ App: { addListener: vi.fn(async () => {}), minimizeApp: vi.fn(async () => {}) } }));
vi.mock('@capacitor/browser', () => ({ Browser: { open: vi.fn(async () => {}) } }));
vi.mock('@capacitor-community/keep-awake', () => ({ KeepAwake: { keepAwake: vi.fn(async () => {}), allowSleep: vi.fn(async () => {}) } }));
vi.mock('@capacitor/share', () => ({ Share: { share: vi.fn(async () => ({})) } }));
vi.mock('@capacitor/filesystem', () => {
  const clave = (o: { directory: string; path: string }) => `${o.directory}/${o.path}`;
  return {
    Directory: { Cache: 'CACHE', Documents: 'DOCUMENTS' },
    Filesystem: {
      writeFile: vi.fn(async (o) => { if (ajenos.has(clave(o))) return falla('EACCES'); disco.set(clave(o), sinBase64(o.data)); return { uri: `file:///${clave(o)}` }; }),
      appendFile: vi.fn(async (o) => { disco.set(clave(o), new Uint8Array(Buffer.concat([disco.get(clave(o))!, sinBase64(o.data)]))); }),
      stat: vi.fn(async (o) => ({ size: disco.get(clave(o))!.length })),
      deleteFile: vi.fn(async (o) => { disco.delete(clave(o)); }),
      rmdir: vi.fn(async (o) => { for (const k of disco.keys()) if (k.startsWith(`${clave(o)}/`)) disco.delete(k); }),
    },
  };
});
vi.mock('@capacitor-mlkit/barcode-scanning', () => ({ BarcodeScanner: {
  requestPermissions: vi.fn(async () => ({ camera: 'granted' })), addListener: vi.fn(async () => ({ remove: vi.fn(async () => {}) })),
  startScan: vi.fn(async () => {}), stopScan: vi.fn(async () => {}), toggleTorch: vi.fn(async () => {}), readBarcodesFromImage: vi.fn(async () => ({ barcodes: [{ rawValue: '000906000XY' }] })),
} }));
vi.mock('@capacitor-mlkit/text-recognition', () => ({ TextRecognition: { processImage: vi.fn(async () => ({ blocks: [{ lines: [{ text: '000 906 000 XY' }, { text: 'INVENTADA' }] }] })) } }));
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => true) }));

vi.stubGlobal('document', { addEventListener() {}, visibilityState: 'visible', querySelector: () => null });
const { crearAndroid } = await import('../src/plataforma/android');
const { crearWindows } = await import('../src/plataforma/windows');
const { Share } = await import('@capacitor/share');
const { BarcodeScanner } = await import('@capacitor-mlkit/barcode-scanning');
const { TextRecognition } = await import('@capacitor-mlkit/text-recognition');
const { invoke } = await import('@tauri-apps/api/core');

beforeEach(() => { disco.clear(); ajenos.clear(); vi.clearAllMocks(); });
const muchos = (n: number) => Uint8Array.from({ length: n }, (_, i) => (i * 31 + (i >> 8)) % 256);

describe('teléfono', () => {
  test('un archivo grande se escribe por partes y queda igual', async () => {
    const datos = muchos(2_000_003);
    expect(await crearAndroid().respaldar!('respaldo-taller.vwnotas', datos)).toBe('respaldo-taller.vwnotas');
    expect(Buffer.compare(disco.get('DOCUMENTS/respaldo-taller.vwnotas')!, datos)).toBe(0);
  });

  test('si la copia es de otra instalación, no la pisa: escribe otra al lado, y después reemplaza esa', async () => {
    const respaldar = crearAndroid().respaldar!, nombre = 'respaldo-taller.vwnotas', dos = 'respaldo-taller-2.vwnotas';
    // Desde Android 11 la ajena no se ve y falla al escribir. En los de antes se ve, y se podría pisar.
    for (const preparar of [() => ajenos.add(`DOCUMENTS/${nombre}`), () => disco.set(`DOCUMENTS/${nombre}`, muchos(7))]) {
      disco.clear(); ajenos.clear(); preparar();
      const ajena = disco.get(`DOCUMENTS/${nombre}`);
      expect(await respaldar(nombre, muchos(10))).toBe(dos);
      expect(await respaldar(nombre, muchos(20), dos)).toBe(dos);
      expect(disco.get(`DOCUMENTS/${dos}`)).toHaveLength(20);
      expect(disco.get(`DOCUMENTS/${nombre}`)).toBe(ajena);
      expect(disco.has('DOCUMENTS/respaldo-taller-3.vwnotas')).toBe(false);
    }
  });

  test('si no queda ningún nombre, lo dice', async () => {
    const respaldar = crearAndroid().respaldar!, nombres = ['', ...[2, 3, 4, 5, 6, 7, 8, 9].map((i) => `-${i}`)].map((n) => `DOCUMENTS/respaldo-taller${n}.vwnotas`);
    for (const n of nombres) disco.set(n, muchos(1));
    await expect(respaldar('respaldo-taller.vwnotas', muchos(10))).rejects.toThrow('demasiadas copias viejas');
    disco.clear(); for (const n of nombres) ajenos.add(n);
    await expect(respaldar('respaldo-taller.vwnotas', muchos(10))).rejects.toThrow('EACCES');
  });

  test('compartir: manda un solo archivo, y cancelar no es un error', async () => {
    const p = crearAndroid(), a = { nombre: 'notas.vwnotas', datos: muchos(50), titulo: 'Notas' };
    disco.set('CACHE/compartir/viejo.vwnotas', muchos(5));
    expect(await p.entregar(a)).toBe('compartido');
    expect(vi.mocked(Share.share).mock.calls[0]![0]).toMatchObject({ files: ['file:///CACHE/compartir/notas.vwnotas'] });
    expect([...disco.keys()]).toEqual(['CACHE/compartir/notas.vwnotas']);
    vi.mocked(Share.share).mockRejectedValueOnce(new Error('Share canceled'));
    expect(await p.entregar(a)).toBe('cancelado');
    vi.mocked(Share.share).mockRejectedValueOnce(new Error('se rompió'));
    await expect(p.entregar(a)).rejects.toThrow('se rompió');
  });

  test('la etiqueta: alcanza con que ande uno de los dos lectores, y la foto no queda guardada', async () => {
    const p = crearAndroid(), foto = new Blob([muchos(100) as Uint8Array<ArrayBuffer>]);
    expect(await p.leerEtiqueta!(foto)).toEqual({ renglones: ['000 906 000 XY', 'INVENTADA'], codigos: ['000906000XY'] });
    vi.mocked(TextRecognition.processImage).mockRejectedValueOnce(new Error('sin texto'));
    expect(await p.leerEtiqueta!(foto)).toEqual({ renglones: [], codigos: ['000906000XY'] });
    vi.mocked(TextRecognition.processImage).mockRejectedValueOnce(new Error('sin texto'));
    vi.mocked(BarcodeScanner.readBarcodesFromImage).mockRejectedValueOnce(new Error('sin código'));
    await expect(p.leerEtiqueta!(foto)).rejects.toThrow('sin texto');
    expect(disco.size).toBe(0);
  });

  test('la cámara: sin permiso lo dice, y si no arranca suelta todo', async () => {
    const p = crearAndroid();
    vi.mocked(BarcodeScanner.requestPermissions).mockResolvedValueOnce({ camera: 'denied' } as never);
    await expect(p.escanear!(() => {}, () => {})).rejects.toThrow('Falta el permiso de la cámara');
    vi.mocked(BarcodeScanner.startScan).mockRejectedValueOnce(new Error('ocupada'));
    await expect(p.escanear!(() => {}, () => {})).rejects.toThrow('ocupada');
    expect(BarcodeScanner.stopScan).toHaveBeenCalledOnce();
  });
});

test('PC: el nombre viaja con sus acentos y cerrar el cuadro no es un error', async () => {
  const p = crearWindows(), datos = muchos(10);
  expect(await p.entregar({ nombre: 'notas del ñandú.vwnotas', datos, titulo: '' })).toBe('guardado');
  expect(invoke).toHaveBeenCalledWith('guardar_como', datos, { headers: { nombre: 'notas%20del%20%C3%B1and%C3%BA.vwnotas' } });
  vi.mocked(invoke).mockResolvedValueOnce(false);
  expect(await p.entregar({ nombre: 'x.vwnotas', datos, titulo: '' })).toBe('cancelado');
  expect(p.copiaCada).toBe(1);
});

test('PC: solo dice «mia» cuando la copia ya la escribió esta instalación', async () => {
  const respaldar = crearWindows().respaldar!, datos = muchos(10);
  vi.mocked(invoke).mockResolvedValueOnce('respaldo-taller-2.vwnotas');
  expect(await respaldar('respaldo-taller.vwnotas', datos)).toBe('respaldo-taller-2.vwnotas');
  expect(invoke).toHaveBeenLastCalledWith('respaldar', datos, { headers: { nombre: 'respaldo-taller.vwnotas' } });
  await respaldar('respaldo-taller.vwnotas', datos, 'respaldo-taller-2.vwnotas');
  expect(invoke).toHaveBeenLastCalledWith('respaldar', datos, { headers: { nombre: 'respaldo-taller-2.vwnotas', mia: 'si' } });
});
