// La computadora en 3D, dentro de la app: carga las fotos, arma la escena y le pasa lo que se toca.
// Este archivo y three.js se cargan recién al entrar a «Girar».
import { useEffect, useRef, useState } from 'react';
import type { Cara } from '../dominio/tipos';
import { urlDeImagen } from './comunes/Imagen';
import { armarEscena, type Datos3D, type Escena3D, type Pieza3D, type Tocado3D } from './escena3d';

const VISTAS: [Cara, string][] = [['frente', 'Frente'], ['arriba', 'Arriba'], ['atras', 'Atrás'], ['abajo', 'Abajo'], ['izquierda', 'Izquierda'], ['derecha', 'Derecha']];
/** Una foto más grande que esto no se ve mejor en la pantalla y llena la memoria de la placa de video. */
const LADO = 1600;

/** Cualquier imagen, también un dibujo sin tamaño propio, pasada a píxeles. */
async function aPixeles(url: string | null): Promise<HTMLCanvasElement | null> {
  if (!url) return null;
  const img = new Image();
  img.src = url;
  await img.decode();
  const w = img.naturalWidth || 300, h = img.naturalHeight || 200, k = LADO / Math.max(w, h), c = Object.assign(document.createElement('canvas'), { width: Math.round(w * k), height: Math.round(h * k) });
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

export interface PropsModelo {
  nombre: string;
  etiqueta: string[];
  medidas: Datos3D['medidas'];
  conectores: Datos3D['conectores'];
  fotos: Partial<Record<Cara, string>>;
  placa: { imagen: string; piezas: Pieza3D[] } | null;
  /** El paquete del que salen las imágenes. */
  clave: string;
  elegido: Tocado3D | null;
  alTocar: (t: Tocado3D) => void;
  /** Este aparato no puede mostrar 3D: hay que usar la caja simple. */
  alFallar: () => void;
}

export default function Modelo3D({ nombre, etiqueta, medidas, conectores, fotos, placa, clave, elegido, alTocar, alFallar }: PropsModelo) {
  const lugar = useRef<HTMLDivElement>(null), escena = useRef<Escena3D | null>(null), [lista, setLista] = useState(false), [abierta, setAbierta] = useState(false), avisos = useRef({ alTocar, alFallar });
  avisos.current = { alTocar, alFallar };
  const marca = JSON.stringify(elegido);
  // Con lo que se arma: si cambia, se arma de nuevo.
  const receta = JSON.stringify([etiqueta, medidas, conectores.map((k) => [k.id, k.filas]), fotos, placa, clave]);
  useEffect(() => {
    let vivo = true;
    const el = lugar.current!, seCayo = (e: Event) => { e.preventDefault(); if (vivo) avisos.current.alFallar(); };
    void (async () => {
      const [enCaras, dePlaca] = await Promise.all([
        Promise.all(Object.entries(fotos).map(async ([cara, ruta]) => [cara, await urlDeImagen(ruta, clave).then(aPixeles).catch(() => null)] as const)),
        placa ? urlDeImagen(placa.imagen, clave).then(aPixeles).catch(() => null) : null,
        // Los números se dibujan una sola vez: la letra ya tiene que estar cargada.
        document.fonts.load('600 40px "Barlow Condensed"').catch(() => null),
      ]);
      if (!vivo) return;
      const nueva = armarEscena(el, { etiqueta, medidas, conectores, fotos: Object.fromEntries(enCaras.filter(([, c]) => c)) as Datos3D['fotos'], placa: placa && dePlaca ? { imagen: dePlaca, piezas: placa.piezas } : null }, (t) => avisos.current.alTocar(t), matchMedia('(prefers-reduced-motion: reduce)').matches);
      escena.current = nueva;
      el.querySelector('canvas')?.addEventListener('webglcontextlost', seCayo);
      nueva.marcar(JSON.parse(marca) as Tocado3D | null);
      setLista(true);
    })().catch((e) => { console.error('3D:', e); if (vivo) avisos.current.alFallar(); });
    return () => { vivo = false; escena.current?.soltar(); escena.current = null; setLista(false); setAbierta(false); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [receta]);
  useEffect(() => { escena.current?.marcar(JSON.parse(marca) as Tocado3D | null); }, [marca]);
  // Lo elegido en la placa se ve solo con la tapa abierta.
  useEffect(() => { if (elegido?.tipo === 'placa' && lista && !abierta) { setAbierta(true); escena.current?.abrir(true); } }, [elegido?.tipo, lista, abierta]);

  const conPines = conectores.length > 0 && !fotos.frente;
  return (
    <div className="grupo">
      <div className={`escena tres-d ${lista ? 'lista' : ''}`} ref={lugar} role="img" aria-label={`${nombre} en 3D, para girar con el dedo. Los pines y la placa también están en las otras dos pestañas.`}>{!lista && <p className="gris">Armando la computadora…</p>}</div>
      {placa && <button className="btn ancho" aria-pressed={abierta} onClick={() => { setAbierta(!abierta); escena.current?.abrir(!abierta); }}>{abierta ? 'Cerrar la tapa' : 'Abrir la tapa'}</button>}
      <div className="caras" role="group" aria-label="Ir a una cara">{VISTAS.map(([cara, texto]) => <button key={cara} className="btn chico" onClick={() => escena.current?.ir(cara)}>{texto}</button>)}</div>
      <p className="gris">Arrastra para girarla y separa dos dedos para acercarte.{conPines && ' Toca un pin para ver qué es.'}{Object.keys(fotos).length ? '' : ' Todavía no tiene fotos: es un dibujo con sus medidas.'}</p>
    </div>
  );
}
