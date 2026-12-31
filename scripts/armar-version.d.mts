export function armarVersion(d: { version: string; novedades: string[]; archivos: { nombre: string; datos: Uint8Array }[]; descarga: string; pagina: string; fecha: string }): {
  version: string; fecha: string; novedades: string[]; pagina: string; apk?: { url: string; tamano: number; sha256: string }; exe?: { url: string; tamano: number; sha256: string };
};
