#!/usr/bin/env node
// Frena la subida al repositorio público si hay algo privado.
//
//   node herramientas/revisar-publico.mjs
//
// Mira lo que git va a guardar y los commits que todavía no se subieron, también
// los archivos que se agregaron y después se borraron: siguen en el historial.
// .githooks/pre-push lo corre solo antes de cada push (con --push).

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const RUTAS = [
  [/^datos-privados(\/|$)/, 'es del repositorio privado'],
  [/(^|\/)audios?-del-mecanico/i, 'son los audios del mecánico'],
  [/\.(vwpack|vwnotas)$/i, 'es un paquete o unas notas reales'],
  [/^(?!datos\/ejemplos\/notas-exportadas\/)(.*\/)?eventos\.jsonl$/i, 'son notas reales'],
  [/\.(ogg|opus|mp3|m4a|aac|amr|wav|flac)$/i, 'es un audio'],
  [/\.(pdf|djvu|docx?|xlsx?|pptx?)$/i, 'es un documento: puede ser un diagrama con derechos de autor'],
  [/\.(jks|keystore|p12|pfx|pem|key)$/i, 'es una clave'],
  [/(^|\/)\.env(\.|$)/i, 'puede tener claves'],
  [/\.(zip|7z|rar|apk|aab|exe|msi)$/i, 'es un comprimido o un instalador'],
];
const IMAGEN = /\.(jpe?g|png|webp|gif|avif|heic|heif|tiff?|bmp|svg)$/i;
const IMAGEN_PERMITIDA = /^(public|src|assets|resources|android|src-tauri|diseno|tests?|e2e|datos\/ejemplos\/demo-inventado)\//;
// Los textos privados llevan esta frase en la primera línea, así se reconocen aunque cambien de nombre.
const TEXTOS = [
  ['PRIVADO: no publica[r]', 'es un texto marcado como privado'],
  ['-----BEGIN [A-Z ]*PRIVATE KEY-----', 'tiene una clave privada adentro'],
  ['gh[pousr]_[A-Za-z0-9]{36}', 'tiene un token de GitHub adentro'],
  ['github_pat_[A-Za-z0-9_]{40}', 'tiene un token de GitHub adentro'],
  ['sk-ant-[A-Za-z0-9_-]{20}', 'tiene una clave de Anthropic adentro'],
  ['AIza[0-9A-Za-z_-]{35}', 'tiene una clave de Google adentro'],
];

function git(...args) {
  const r = spawnSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.error) { console.error('No encuentro git.'); process.exit(2); }
  return r;
}
const lista = (texto) => texto.split(/[\0\n]+/).filter(Boolean);
const motivo = (ruta) => RUTAS.find(([re]) => re.test(ruta))?.[1]
  ?? (IMAGEN.test(ruta) && !IMAGEN_PERMITIDA.test(ruta) ? 'es una imagen fuera de las carpetas de la app: ¿es de un diagrama real?' : null);

const raiz = git('rev-parse', '--show-toplevel');
if (raiz.status !== 0) { console.error('Esto no es una carpeta de git.'); process.exit(2); }
process.chdir(raiz.stdout.trim());

const alSubir = process.argv.includes('--push');
let puntas;
if (alSubir) {
  // git manda por la entrada: rama local, commit local, rama remota, commit remoto
  puntas = readFileSync(0, 'utf8').split('\n').map((l) => l.split(' ')[1]).filter((c) => c && !/^0+$/.test(c));
} else {
  puntas = git('rev-parse', '--verify', '-q', 'HEAD').status === 0 ? ['HEAD'] : [];
}

const problemas = new Map();
const anotar = (ruta, por) => { if (por && !problemas.has(ruta)) problemas.set(ruta, por); };

const ahora = new Set(lista(git('ls-files', '-z').stdout));
const pendientes = puntas.length
  ? lista(git('log', '-m', '-z', '--name-only', '--format=', '--diff-filter=ACMRT', ...puntas, '--not', '--remotes').stdout) : [];
if (!alSubir) for (const r of ahora) anotar(r, motivo(r));
for (const r of pendientes) anotar(r, motivo(r) && motivo(r) + (ahora.has(r) ? '' : ' (lo borraste, pero sigue en el historial)'));

for (const [patron, por] of TEXTOS) {
  if (!alSubir) for (const r of lista(git('grep', '--cached', '-I', '-l', '-z', '-E', '-e', patron).stdout)) anotar(r, por);
  if (puntas.length) for (const r of lista(git('log', '-m', '-z', '--name-only', '--format=', `-G${patron}`, ...puntas, '--not', '--remotes').stdout)) anotar(r, por);
}

if (problemas.size) {
  console.error(`✘ No lo subas. Hay ${problemas.size} ${problemas.size === 1 ? 'archivo que no debe' : 'archivos que no deben'} estar en el repositorio público:\n`);
  for (const [ruta, por] of problemas) console.error(`  ${ruta}\n     ${por}`);
  console.error('\nSácalo también de los commits que no se subieron. Si es una falsa alarma, pregúntale a la persona antes de cambiar este guion.');
  process.exit(1);
}
console.log(`✔ Nada privado en lo que se va a publicar (${new Set([...(alSubir ? [] : ahora), ...pendientes]).size} archivos revisados).`);
