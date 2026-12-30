#!/usr/bin/env node
// Comprueba que un APK esté firmado con la clave de siempre.
//
//   node scripts/comparar-huella.mjs <archivo.apk>
//
// Compara la huella de la firma con la de huella-firma.txt y falla si no es la misma, si falta alguna o si el APK
// tiene más de un firmante. Si se publicara un APK con otra clave, habría que desinstalar la app y se perderían las notas.

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const RAIZ = join(import.meta.dirname, '..');

/** Las huellas SHA-256 que informa `apksigner verify --print-certs`, sin repetir. */
export const huellasDe = (salida) => [...new Set([...salida.matchAll(/certificate SHA-256 digest:\s*([0-9a-f:]+)/gi)].map((m) => m[1].replaceAll(':', '').toLowerCase()))];

export function comparar(salidaDeApksigner, esperada) {
  const buena = (esperada ?? '').trim().replaceAll(':', '').toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(buena)) throw new Error('Falta huella-firma.txt o está mal. La escribe herramientas/crear-clave.mjs.');
  const huellas = huellasDe(salidaDeApksigner);
  if (!huellas.length) throw new Error('No encontré la firma del APK. ¿Está firmado?');
  if (huellas.length > 1) throw new Error('El APK tiene más de una firma.');
  if (huellas[0] !== buena) throw new Error(`La clave NO es la de siempre.\n  esperada: ${buena}\n  del APK:  ${huellas[0]}\nNo publiques este APK: obligaría a desinstalar la app y se perderían las notas.`);
  return buena;
}

/** El apksigner más nuevo que haya en el SDK de Android. */
export function buscarApksigner() {
  const base = join(process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT ?? '', 'build-tools');
  const versiones = existsSync(base) ? readdirSync(base).sort((a, b) => b.localeCompare(a, 'en', { numeric: true })) : [];
  return versiones.map((v) => join(base, v, process.platform === 'win32' ? 'apksigner.bat' : 'apksigner')).find(existsSync) ?? 'apksigner';
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const [apk] = process.argv.slice(2);
  if (!apk) { console.error('Uso: node scripts/comparar-huella.mjs <archivo.apk>'); process.exit(2); }
  const r = spawnSync(buscarApksigner(), ['verify', '--print-certs', apk], { encoding: 'utf8', shell: process.platform === 'win32' });
  if (r.status !== 0) { console.error(`✘ El APK no pasa la verificación de Android.\n${r.stderr || r.error}`); process.exit(1); }
  const archivo = join(RAIZ, 'huella-firma.txt');
  try { console.log(`✔ Firmado con la clave de siempre (${comparar(r.stdout, existsSync(archivo) ? readFileSync(archivo, 'utf8') : '').slice(0, 16)}…).`); }
  catch (e) { console.error(`✘ ${e.message}`); process.exit(1); }
}
