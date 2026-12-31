import { useEffect, useState, type ImgHTMLAttributes } from 'react';
import { imagenes, useTienda } from '../../estado/tienda';

/** La dirección temporal de una imagen: de un paquete, o de las fotos que sacó él. */
export const urlDeImagen = (ruta: string, clave: string): Promise<string | null> => (ruta.startsWith('fotos/') ? imagenes.foto(ruta) : imagenes.paquete(clave, ruta));

/** La misma, para mostrarla. null mientras carga; '' si no está. */
export function useImagen(de: { ruta: string; foto?: boolean } | null): string | null {
  const clave = useTienda((s) => s.auto?.fila.clave);
  const ruta = de?.ruta, foto = de?.foto || ruta?.startsWith('fotos/');
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let vivo = true;
    setUrl(null);
    if (!ruta || (!foto && !clave)) return;
    void (foto ? imagenes.foto(ruta) : imagenes.paquete(clave!, ruta)).then((u) => { if (vivo) setUrl(u ?? ''); });
    return () => { vivo = false; };
  }, [ruta, foto, clave]);
  return url;
}

/** Los dibujos de los paquetes van siempre dentro de <img>: así un SVG no puede ejecutar nada. */
export function Imagen({ ruta, alt, ...resto }: { ruta: string; alt: string } & Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'>) {
  const url = useImagen({ ruta });
  if (url === '') return <span className="sin-imagen">Falta esta imagen</span>;
  return url ? <img src={url} alt={alt} draggable={false} {...resto} /> : <span className="sin-imagen" aria-hidden="true" />;
}
