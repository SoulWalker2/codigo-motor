#!/usr/bin/env node
// Escribe version.json, que es lo que lee la app para avisar que hay una versión nueva.
//
//   node scripts/armar-version.mjs <carpeta con el apk y el exe> <dirección de la descarga> <página> <salida>
//
// La dirección es la de la versión en GitHub, por ejemplo https://github.com/CUENTA/punta-a-punta/releases/download/v0.0.2

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const RAIZ = join(import.meta.dirname, '..');

export function armarVersion({ version, novedades, archivos, descarga, pagina, fecha }) {
  const de = (extension) => {
    const a = archivos.find((x) => x.nombre.endsWith(extension));
    return a && { url: `${descarga}/${encodeURIComponent(a.nombre)}`, tamano: a.datos.length, sha256: createHash('sha256').update(a.datos).digest('hex') };
  };
  const apk = de('.apk'), exe = de('.exe');
  return { version, fecha, novedades, pagina, ...(apk ? { apk } : {}), ...(exe ? { exe } : {}) };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const [carpeta, descarga, pagina, salida] = process.argv.slice(2);
  if (!salida) { console.error('Uso: node scripts/armar-version.mjs <carpeta> <dirección de la descarga> <página> <salida>'); process.exit(2); }
  const leer = (f) => JSON.parse(readFileSync(join(RAIZ, f), 'utf8')), { version } = leer('package.json');
  const archivos = existsSync(carpeta) ? readdirSync(carpeta, { recursive: true }).filter((f) => /\.(apk|exe)$/.test(f)).map((f) => ({ nombre: basename(f), datos: readFileSync(join(carpeta, f)) })) : [];
  const v = armarVersion({ version, novedades: leer('novedades.json')[version] ?? [], archivos, descarga, pagina, fecha: new Date().toISOString().slice(0, 10) });
  writeFileSync(salida, `${JSON.stringify(v, null, 2)}\n`);
  console.log(`✔ ${salida}: ${version}${v.apk ? ', APK' : ''}${v.exe ? ', .exe' : ''}`);
}
