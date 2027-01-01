// Los módulos que se arman al compilar, para que la app no dependa de internet ni de archivos sueltos:
//
//   virtual:esquemas   los validadores de datos/esquema/, ya convertidos en funciones. La app usa las mismas
//                      reglas que validar.mjs y no necesita «eval», que la política de seguridad prohíbe.
//   virtual:ejemplos   los dos autos de ejemplo, como archivos .vwpack en base64.
//   virtual:pdf        la parte de pdf.js que trabaja aparte. En la carpeta «pdf» quedan las letras de siempre y lo que
//                      descomprime los escaneos viejos, que pdf.js busca al lado de la app.
//   virtual:lector     lo que lee las líneas de una lámina, también aparte.

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import Ajv from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import standalone from 'ajv/dist/standalone/index.js';
import { empaquetar } from './empaquetar.mjs';
import { licencias } from './licencias.mjs';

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

const PDF = join(RAIZ, 'node_modules/pdfjs-dist'), AL_LADO = [['wasm', /_fallback\.js$|^LICENSE_(JBIG2|OPENJPEG|PDFJS_JBIG2|PDFJS_OPENJPEG)$/], ['standard_fonts', /./]];

/** Lo que trabaja aparte, en su propio archivo. En la vista previa todo va en uno solo: no hay. */
const aparte = (archivo, unaPagina) => () => (unaPagina ? 'export default null;' : `export { default } from ${JSON.stringify(`${join(RAIZ, archivo)}?worker`)};`);

export default function taller({ unaPagina = false } = {}) {
  const modulos = { 'virtual:esquemas': codigoEsquemas, 'virtual:ejemplos': codigoEjemplos, 'virtual:pdf': aparte('src/datos/pdf-aparte.ts', unaPagina), 'virtual:lector': aparte('src/datos/lamina-aparte.ts', unaPagina) };
  return {
    name: 'taller',
    resolveId: (id) => (id in modulos ? `\0${id}` : undefined),
    load: (id) => modulos[id.slice(1)]?.(),
    generateBundle() {
      if (unaPagina) return;
      this.emitFile({ type: 'asset', fileName: 'licencias.txt', source: licencias() });
      for (const [carpeta, cuales] of AL_LADO) for (const f of readdirSync(join(PDF, carpeta))) if (cuales.test(f)) this.emitFile({ type: 'asset', fileName: `pdf/${carpeta}/${f}`, source: readFileSync(join(PDF, carpeta, f)) });
    },
  };
}
