/// <reference types="vite/client" />

declare module 'virtual:esquemas' {
  type Validador = ((datos: unknown) => boolean) & { errors?: { keyword: string; instancePath: string; message?: string; params?: Record<string, unknown> }[] | null };
  export const evento: Validador, manifest: Validador, auto: Validador, fuentes: Validador, componentes: Validador;
  export const circuito: Validador, lamina: Validador, ecu: Validador;
}

declare module 'pdfjs-dist/legacy/build/pdf.worker.min.mjs';

declare module 'virtual:pdf' {
  const Trabajador: new () => Worker;
  export default Trabajador;
}

declare module 'virtual:lector' {
  /** null en la vista previa, que es un solo archivo. */
  const Trabajador: (new () => Worker) | null;
  export default Trabajador;
}

declare module 'virtual:ejemplos' {
  const paquetes: string[];
  export default paquetes;
}

/** El número de versión de package.json. */
declare const __VERSION__: string;
/** De dónde se lee version.json. Vacío si esta copia no sale de GitHub. */
declare const __URL_VERSION__: string;
/** «prueba» en las copias que no llevan la firma definitiva. */
declare const __CANAL__: string;
