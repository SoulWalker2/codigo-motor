// La web instalable. También es la base de las otras dos: cambian solo lo que hacen distinto.
import type { Archivo, Plataforma } from './tipos';

export function descargar({ nombre, datos }: Archivo): void {
  const url = URL.createObjectURL(new Blob([datos as Uint8Array<ArrayBuffer>], { type: 'application/octet-stream' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nombre });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

interface Candado { release(): Promise<void> }
let candado: Candado | null = null, quiere = false;

async function pedirCandado(): Promise<void> {
  const w = (navigator as { wakeLock?: { request(tipo: 'screen'): Promise<Candado> } }).wakeLock;
  if (!w || !quiere || candado || document.visibilityState !== 'visible') return;
  try { candado = await w.request('screen'); if (!quiere) await soltar(); } catch { /* sin batería o sin permiso: no pasa nada */ }
}
async function soltar(): Promise<void> { const c = candado; candado = null; await c?.release().catch(() => {}); }

export const enTelefono = (): boolean => /android|iphone|ipad|mobile/i.test(navigator.userAgent);

export function crearWeb(): Plataforma {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { candado = null; void pedirCandado(); }
  });
  return {
    nombre: 'web',
    equipo: enTelefono() ? 'telefono' : 'pc',
    async entregar(a) {
      // Los navegadores solo comparten algunos tipos de archivo. Si no dejan, se descarga.
      const archivo = new File([a.datos as Uint8Array<ArrayBuffer>], a.nombre, { type: 'application/octet-stream' });
      if (enTelefono() && navigator.canShare?.({ files: [archivo] })) {
        try { await navigator.share({ files: [archivo], title: a.titulo }); return 'compartido'; }
        catch (e) { if ((e as Error).name === 'AbortError') return 'cancelado'; }
      }
      descargar(a);
      return 'guardado';
    },
    respaldar: null,
    copiaCada: 10,
    async abrirEnlace(url) { window.open(url, '_blank', 'noopener,noreferrer'); },
    async mantenerEncendida(si) { quiere = si; if (si) await pedirCandado(); else await soltar(); },
    alSalir(hacer) {
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') hacer(); });
      window.addEventListener('pagehide', hacer);
    },
    alVolver: null,
    alRecibir(hacer) {
      const trae = (e: DragEvent) => Boolean(e.dataTransfer?.types.includes('Files')), marcar = (si: boolean) => document.documentElement.classList.toggle('soltando', si);
      addEventListener('dragover', (e) => { if (trae(e)) { e.preventDefault(); marcar(true); } });
      addEventListener('dragleave', (e) => { if (!e.relatedTarget) marcar(false); });
      addEventListener('drop', (e) => { marcar(false); const f = e.dataTransfer?.files[0]; if (f) { e.preventDefault(); hacer(async () => f); } });
      // Con la web instalada en una PC, el archivo también puede llegar con doble clic.
      (window as { launchQueue?: { setConsumer(f: (p: { files?: { getFile(): Promise<File> }[] }) => void): void } }).launchQueue?.setConsumer(({ files }) => { const f = files?.[0]; if (f) hacer(() => f.getFile()); });
    },
    async vestirBarras(oscuro) { document.querySelector('meta[name="theme-color"]')?.setAttribute('content', oscuro ? '#192025' : '#FFFFFF'); },
    escanear: null,
    leerEtiqueta: null,
    leerTextos: null,
  };
}
