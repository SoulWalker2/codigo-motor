#!/usr/bin/env node
// ¿El número de package.json es nuevo? Lo corre la compilación de GitHub cuando algo llega a main.
//
// Escribe en la salida, con el formato que espera GitHub:
//   version=0.0.2
//   nueva=true        si todavía no existe la etiqueta v0.0.2
//   android=true      si ya está huella-firma.txt: desde ahí, sin APK firmado no se publica nada

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const RAIZ = join(import.meta.dirname, '..');

export function revisarVersion({ version, etiquetas, novedades }) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`La versión «${version}» no tiene la forma 1.2.3`);
  if (version.split('.').some((n) => Number(n) > 99)) throw new Error('Cada parte de la versión llega hasta 99: de ahí sale el número que Android exige que suba siempre.');
  if (etiquetas.includes(`v${version}`)) return false;
  const numero = (v) => v.split('.').reduce((n, p) => n * 100 + Number(p), 0);
  const mayor = etiquetas.map((e) => /^v(\d+\.\d+\.\d+)$/.exec(e)?.[1]).filter(Boolean).sort((a, b) => numero(b) - numero(a))[0];
  if (mayor && numero(version) < numero(mayor)) throw new Error(`La versión ${version} es más vieja que la ${mayor}, que ya se publicó.`);
  if (!novedades[version]?.length) throw new Error(`Falta contar qué trae la ${version} en novedades.json.`);
  return true;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const leer = (f) => JSON.parse(readFileSync(join(RAIZ, f), 'utf8'));
  const r = spawnSync('git', ['ls-remote', '--tags', '--refs', 'origin'], { cwd: RAIZ, encoding: 'utf8' });
  if (r.status !== 0) { console.error(r.stderr); process.exit(1); }
  const { version } = leer('package.json');
  try {
    const nueva = revisarVersion({ version, etiquetas: r.stdout.split('\n').map((l) => l.split('refs/tags/')[1]).filter(Boolean), novedades: leer('novedades.json') });
    console.log(`version=${version}\nnueva=${nueva}\nandroid=${existsSync(join(RAIZ, 'huella-firma.txt'))}`);
  } catch (e) { console.error(`✘ ${e.message}`); process.exit(1); }
}
