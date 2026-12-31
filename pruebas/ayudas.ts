import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { Contenido, Pieza } from '../src/dominio/tipos';
import type { Red } from '../src/dominio/recorrido';

export const EJEMPLOS = join(import.meta.dirname, '../datos/ejemplos');

const json = (ruta: string) => JSON.parse(readFileSync(ruta, 'utf8'));
const carpeta = (ruta: string) => existsSync(ruta) ? readdirSync(ruta).filter((f) => f.endsWith('.json')).sort().map((f) => json(join(ruta, f))) : [];

/** Lee un paquete de ejemplo directamente de su carpeta. */
export function ejemplo(nombre: string): Contenido {
  const base = join(EJEMPLOS, nombre);
  return {
    manifest: json(join(base, 'manifest.json')), auto: json(join(base, 'auto.json')),
    fuentes: json(join(base, 'fuentes.json')).fuentes, componentes: json(join(base, 'componentes.json')).componentes,
    circuitos: carpeta(join(base, 'circuitos')), laminas: carpeta(join(base, 'laminas')), ecus: carpeta(join(base, 'ecus')),
  };
}

export const redDe = (d: Contenido, circuito = 0): Red => ({
  piezas: new Map(d.componentes.map((p): [string, Pieza] => [p.id, p])),
  cables: d.circuitos[circuito]!.cables,
});

/** Todos los archivos de una carpeta, con rutas relativas y barras derechas. */
export function archivosDe(base: string): Map<string, Uint8Array> {
  const salida = new Map<string, Uint8Array>();
  const ir = (dir: string) => {
    for (const f of readdirSync(dir)) {
      const ruta = join(dir, f);
      if (statSync(ruta).isDirectory()) ir(ruta);
      else salida.set(relative(base, ruta).replaceAll('\\', '/'), new Uint8Array(readFileSync(ruta)));
    }
  };
  ir(base);
  return salida;
}
