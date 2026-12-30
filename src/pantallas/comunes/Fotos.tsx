// Sacar o elegir fotos. Usa el selector del sistema, que funciona igual en los tres aparatos.
import { useRef, useState } from 'react';
import { achicar } from '../../datos/fotos';
import { contarError, guardarFoto } from '../../estado/tienda';
import { Icono } from './Icono';
import { Imagen } from './Imagen';

const enTelefono = typeof navigator !== 'undefined' && /android|iphone|ipad|mobile/i.test(navigator.userAgent);

/** Un botón que abre la cámara y otro que abre la galería. En la PC, solo «Elegir foto». */
export function BotonesFoto({ alTener, varias, texto = 'Sacar foto' }: { alTener: (rutas: string[]) => void; varias?: boolean; texto?: string }) {
  const camara = useRef<HTMLInputElement>(null), galeria = useRef<HTMLInputElement>(null);
  const [cargando, setCargando] = useState(false);
  const recibir = async (input: HTMLInputElement) => {
    const archivos = [...(input.files ?? [])];
    input.value = '';
    if (!archivos.length) return;
    setCargando(true);
    try {
      const rutas: string[] = [];
      for (const a of archivos) rutas.push(await guardarFoto(await achicar(a)));
      alTener(rutas);
    } catch (e) { await contarError(e, 'No se pudo guardar la foto.'); } finally { setCargando(false); }
  };
  return (
    <div className="fila">
      {enTelefono && <button type="button" className="btn ancho" disabled={cargando} onClick={() => camara.current?.click()}><Icono de="camara" />{cargando ? 'Guardando…' : texto}</button>}
      <button type="button" className="btn ancho" disabled={cargando} onClick={() => galeria.current?.click()}><Icono de="galeria" />{cargando && !enTelefono ? 'Guardando…' : 'Elegir foto'}</button>
      <input ref={camara} type="file" accept="image/*" capture="environment" hidden onChange={(e) => void recibir(e.currentTarget)} />
      <input ref={galeria} type="file" accept="image/*" multiple={varias} hidden data-prueba="elegir-foto" onChange={(e) => void recibir(e.currentTarget)} />
    </div>
  );
}

/** Las fotos de una nota, chicas. Tocar una la abre grande. */
export function Fotitos({ rutas, quitar }: { rutas: string[]; quitar?: (ruta: string) => void }) {
  const [grande, setGrande] = useState<string | null>(null);
  if (!rutas.length) return null;
  return (
    <div className="fotitos">
      {rutas.map((r, i) => (
        <span key={r}>
          <button type="button" onClick={() => setGrande(r)} aria-label={`Ver la foto ${i + 1} en grande`}><Imagen ruta={r} alt="" /></button>
          {quitar && <button type="button" className="quitar" onClick={() => quitar(r)} aria-label={`Quitar la foto ${i + 1}`}><Icono de="cerrar" grueso={3} /></button>}
        </span>
      ))}
      {grande && <button type="button" className="foto-grande" onClick={() => setGrande(null)} aria-label="Cerrar la foto"><Imagen ruta={grande} alt="Foto de la nota" /></button>}
    </div>
  );
}
