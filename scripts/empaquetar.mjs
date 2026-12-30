#!/usr/bin/env node
// Convierte la carpeta de un auto en el archivo que abre la app.
//
//   node scripts/empaquetar.mjs <carpeta del paquete> [carpeta de salida]
//
// Primero lo revisa con el validador: un paquete con errores no se arma.
// Se llama <id>-<versión>.vwpack y es un zip. Las imágenes van sin comprimir, porque ya lo están.

import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { zipSync } from 'fflate';

const YA_COMPRIMIDO = /\.(webp|jpe?g|png|avif)$/i;
const FECHA_FIJA = new Date(2000, 0, 1); // el mismo contenido da siempre el mismo archivo

function archivos(carpeta) {
  const salida = [];
  const ir = (dir) => {
    for (const f of readdirSync(dir).sort()) {
      if (f.startsWith('.')) continue;
      const ruta = join(dir, f);
      if (statSync(ruta).isDirectory()) ir(ruta);
      else salida.push(relative(carpeta, ruta).split(sep).join('/'));
    }
  };
  ir(carpeta);
  return salida;
}

export function empaquetar(carpeta) {
  const partes = {};
  for (const ruta of archivos(carpeta)) partes[ruta] = [new Uint8Array(readFileSync(join(carpeta, ruta))), { level: YA_COMPRIMIDO.test(ruta) ? 0 : 9, mtime: FECHA_FIJA }];
  return zipSync(partes);
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const [carpeta, salida = '.'] = process.argv.slice(2);
  if (!carpeta) { console.error('Uso: node scripts/empaquetar.mjs <carpeta del paquete> [carpeta de salida]'); process.exit(2); }
  const { validarPaquete } = await import('../datos/validar.mjs');
  const { errores, resumen } = validarPaquete(carpeta);
  if (errores.length) { console.error(`✘ No lo armo: tiene ${errores.length} errores.\n  - ${errores.join('\n  - ')}`); process.exit(1); }
  const { id, version } = JSON.parse(readFileSync(join(carpeta, 'manifest.json'), 'utf8'));
  mkdirSync(salida, { recursive: true });
  const destino = join(salida, `${id}-${version}.vwpack`), datos = empaquetar(carpeta);
  writeFileSync(destino, datos);
  console.log(`✔ ${destino} (${Math.ceil(datos.length / 1024)} kB): ${resumen}`);
}
