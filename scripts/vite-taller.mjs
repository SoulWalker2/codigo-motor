// Dos módulos que se arman al compilar, para que la app no dependa de internet ni de archivos sueltos:
//
//   virtual:esquemas   los validadores de datos/esquema/, ya convertidos en funciones. La app usa las mismas
//                      reglas que validar.mjs y no necesita «eval», que la política de seguridad prohíbe.
//   virtual:ejemplos   los dos autos de ejemplo, como archivos .vwpack en base64.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import Ajv from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import standalone from 'ajv/dist/standalone/index.js';
import { empaquetar } from './empaquetar.mjs';

const RAIZ = join(import.meta.dirname, '..');
const ESQUEMAS = join(RAIZ, 'datos/esquema'), EJEMPLOS = join(RAIZ, 'datos/ejemplos');
const leer = (f) => JSON.parse(readFileSync(join(ESQUEMAS, f), 'utf8'));

export function codigoEsquemas() {
  const ajv = new Ajv({ allErrors: true, strict: false, code: { source: true, esm: true } });
  addFormats(ajv);
  ajv.addSchema(leer('paquete-1.schema.json'), 'paquete');
  ajv.addSchema(leer('notas-1.schema.json'), 'evento');
  const partes = { evento: 'evento' };
  for (const d of ['manifest', 'auto', 'fuentes', 'componentes', 'circuito', 'lamina', 'ecu']) partes[d] = `paquete#/$defs/${d}`;
  const codigo = (standalone.default ?? standalone)(ajv, partes)
    .replaceAll('require("ajv-formats/dist/formats").fullFormats', '__formatos')
    .replaceAll('require("ajv/dist/runtime/ucs2length").default', '((s) => { let n = 0; for (const _ of s) n++; return n; })');
  if (codigo.includes('require(')) throw new Error('El esquema usa algo nuevo de Ajv: agrégalo en scripts/vite-taller.mjs');
  return `import { fullFormats as __formatos } from "ajv-formats/dist/formats.js";\n${codigo}`;
}

export const codigoEjemplos = () => `export default ${JSON.stringify(['demo-inventado', 'fox-16-2005']
  .map((nombre) => Buffer.from(empaquetar(join(EJEMPLOS, nombre))).toString('base64')))};`;

export default function taller() {
  const modulos = { 'virtual:esquemas': codigoEsquemas, 'virtual:ejemplos': codigoEjemplos };
  return {
    name: 'taller',
    resolveId: (id) => (id in modulos ? `\0${id}` : undefined),
    load: (id) => modulos[id.slice(1)]?.(),
  };
}
