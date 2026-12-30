// La vista previa: la app entera en una sola página, para mostrarla con un enlace antes de instalar nada.
// Solo cambia cómo sale el archivo de notas, porque ahí el navegador no deja descargar directamente.
import { ErrorArchivo } from '../datos/zip';
import { crearWeb } from './web';
import type { Plataforma } from './tipos';

interface Descargas { save(p: { filename: string; data: Uint8Array }): Promise<unknown> }

export function crearMuestra(): Plataforma {
  return {
    ...crearWeb(),
    async entregar({ nombre, datos }) {
      const { claude } = window as { claude?: { use(que: string): Promise<unknown> } };
      const d = await Promise.race([claude?.use('downloads') as Promise<Descargas | null> | undefined, new Promise<null>((r) => setTimeout(r, 4000, null))]);
      if (!d) throw new ErrorArchivo('Desde esta vista previa no se puede bajar el archivo. En la app instalada sí. Mientras, copia el texto y pégalo en WhatsApp.');
      try { await d.save({ filename: `${nombre}.zip`, data: datos }); return 'guardado'; }
      catch (e) { if ((e as { code?: string }).code === 'declined') return 'cancelado'; throw e; }
    },
  };
}
