#!/usr/bin/env node
// Saca de una hoja de un PDF lo que dice y en qué lugar, como lo pide `textos` en una lámina. Es lo mismo que hace la app.
//
//   node herramientas/textos-pdf.mjs manual.pdf 12               escribe la lista
//   node herramientas/textos-pdf.mjs manual.pdf 12 lamina.json   la agrega a esa lámina, que tiene que ser la misma hoja entera
//
// Si no sale nada, el PDF es un escaneo: ahí hay que leerlo mirando.
import { readFileSync, writeFileSync } from 'node:fs';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { armarTextos, enLaHoja } from '../src/dominio/armarTextos.ts';

const [archivo, hoja, lamina] = process.argv.slice(2);
if (!archivo || !(Number(hoja) > 0)) { console.error('Uso: node herramientas/textos-pdf.mjs <archivo.pdf> <hoja> [lamina.json]'); process.exit(2); }
const pedido = pdfjs.getDocument({ data: new Uint8Array(readFileSync(archivo)), verbosity: 0 }), pdf = await pedido.promise;
const pagina = await pdf.getPage(Number(hoja)), vista = pagina.getViewport({ scale: 1 }), { items } = await pagina.getTextContent();
const textos = armarTextos(items.filter((i) => i.str?.trim()).map((i) => enLaHoja(i.str, pdfjs.Util.transform(vista.transform, i.transform), i.width)), vista.width, vista.height);
await pedido.destroy();
if (lamina) {
  writeFileSync(lamina, `${JSON.stringify({ ...JSON.parse(readFileSync(lamina, 'utf8')), textos }, null, 2)}\n`);
  console.log(`${textos.length} textos en ${lamina}`);
} else console.log(JSON.stringify(textos, null, 1));
if (!textos.length) { console.error('Esta hoja no trae texto: es un escaneo.'); process.exitCode = 1; }
