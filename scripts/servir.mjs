#!/usr/bin/env node
// Sirve una carpeta ya compilada, para probarla en el navegador de esta máquina.
//
//   node scripts/servir.mjs [carpeta] [puerto] [ruta]
//
// Con ruta («/punta-a-punta/») imita a GitHub Pages, donde la app no está en la raíz.

import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };

/** `carpeta` puede ser una función, para cambiar de versión sin cambiar de dirección. */
export function servir(carpeta, puerto = 0, ruta = '/') {
  const cual = typeof carpeta === 'function' ? carpeta : () => carpeta;
  const servidor = createServer((pedido, respuesta) => {
    const raiz = resolve(cual()), url = decodeURIComponent(new URL(pedido.url, 'http://x').pathname);
    let archivo = url.startsWith(ruta) ? normalize(join(raiz, url.slice(ruta.length))) : '';
    if (archivo && existsSync(archivo) && statSync(archivo).isDirectory()) archivo = join(archivo, 'index.html');
    if (!archivo || !(archivo + sep).startsWith(raiz + sep) || !existsSync(archivo)) { respuesta.writeHead(404).end('No está'); return; }
    respuesta.writeHead(200, { 'content-type': TIPOS[extname(archivo)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
    createReadStream(archivo).pipe(respuesta);
  });
  return new Promise((listo) => servidor.listen(puerto, '127.0.0.1', () => listo({ puerto: servidor.address().port, cerrar: () => new Promise((r) => { servidor.closeAllConnections(); servidor.close(r); }) })));
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const [carpeta = 'dist', puerto = '4173', ruta = '/'] = process.argv.slice(2);
  await servir(carpeta, Number(puerto), ruta);
  console.log(`${carpeta} en http://localhost:${puerto}${ruta}`);
}
