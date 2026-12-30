#!/usr/bin/env node
// Crea la clave que firma el APK y la carga en GitHub.
//
//   node herramientas/crear-clave.mjs
//
// La corre la PERSONA en una terminal, porque pide una contraseña que Claude no
// tiene que ver. Guarda la clave en la carpeta «claves-punta-a-punta» de tu
// usuario, fuera del proyecto. Si ya hay una, no la cambia: la vuelve a cargar.

import { spawnSync } from 'node:child_process';
import { X509Certificate } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CARPETA = join(homedir(), 'claves-punta-a-punta');
const CLAVE = join(CARPETA, 'punta-a-punta.p12');
const HUELLA = join(RAIZ, 'huella-firma.txt');
const ALIAS = 'punta';

function salir(texto) { console.error(`\n✘ ${texto}`); process.exit(1); }

// La contraseña viaja en una variable de entorno, nunca en la línea del comando.
function corre(programa, args, { entrada, secreto } = {}) {
  return spawnSync(programa, args, {
    cwd: RAIZ, encoding: 'utf8', input: entrada, windowsHide: true,
    env: secreto ? { ...process.env, PP_CLAVE: secreto } : process.env,
  });
}
const existe = (programa) => !corre(programa, ['-help']).error;

function buscarKeytool() {
  const casa = process.env.JAVA_HOME;
  return ['keytool', ...(casa ? [join(casa, 'bin', 'keytool')] : [])].find(existe);
}
function buscarOpenssl() {
  // En Windows viene adentro de Git, pero no está en el PATH.
  const git = corre('git', ['--exec-path']).stdout?.trim();
  const base = git ? resolve(git, '..', '..', '..') : null;
  return ['openssl', ...(base ? [join(base, 'usr', 'bin', 'openssl'), join(base, 'mingw64', 'bin', 'openssl')] : [])].find(existe);
}

function preguntar(texto, { oculto = false } = {}) {
  return new Promise((listo) => {
    process.stdout.write(texto);
    const t = process.stdin;
    let s = '';
    const cerrar = () => { t.off('data', leer); t.setRawMode(false); t.pause(); process.stdout.write('\n'); };
    const leer = (datos) => {
      // Las flechas y otras teclas especiales llegan como varios caracteres: se descartan.
      for (const c of datos.replace(/\u001b(?:\[[0-9;?]*[@-~]|O.)?/g, '')) {
        if (c === '\r' || c === '\n') { cerrar(); listo(s); return; }
        if (c === '\u0003') { cerrar(); salir('Cancelado. No se cambió nada.'); }
        if (c === '\u007f' || c === '\b') { if (s && !oculto) process.stdout.write('\b \b'); s = s.slice(0, -1); }
        else if (c >= ' ') { s += c; if (!oculto) process.stdout.write(c); }
      }
    };
    t.setRawMode(true); t.setEncoding('utf8'); t.resume(); t.on('data', leer);
  });
}

function crearClave(keytool, openssl, secreto) {
  const nueva = `${CLAVE}.nueva`;
  rmSync(nueva, { force: true });
  let r;
  if (keytool) {
    r = corre(keytool, ['-genkeypair', '-keystore', nueva, '-storetype', 'PKCS12', '-alias', ALIAS, '-keyalg', 'RSA', '-keysize', '4096',
      '-validity', '10000', '-dname', 'CN=Punta a Punta', '-storepass:env', 'PP_CLAVE', '-keypass:env', 'PP_CLAVE'], { secreto });
  } else {
    const tmp = mkdtempSync(join(CARPETA, 'tmp-'));
    try {
      const k = join(tmp, 'k.pem'), c = join(tmp, 'c.pem');
      r = corre(openssl, ['req', '-x509', '-newkey', 'rsa:4096', '-sha256', '-days', '10000', '-subj', '/CN=Punta a Punta',
        '-keyout', k, '-out', c, '-passout', 'env:PP_CLAVE'], { secreto });
      if (r.status === 0) r = corre(openssl, ['pkcs12', '-export', '-inkey', k, '-in', c, '-name', ALIAS, '-out', nueva,
        '-passin', 'env:PP_CLAVE', '-passout', 'env:PP_CLAVE'], { secreto });
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  }
  if (r.status !== 0 || !existsSync(nueva)) salir(`No se pudo crear la clave.\n${(r.stderr || r.stdout || '').trim()}`);
  chmodSync(nueva, 0o600);
  renameSync(nueva, CLAVE);
}

function leerHuella(keytool, openssl, secreto) {
  const r = keytool
    ? corre(keytool, ['-exportcert', '-rfc', '-keystore', CLAVE, '-storetype', 'PKCS12', '-alias', ALIAS, '-storepass:env', 'PP_CLAVE'], { secreto })
    : corre(openssl, ['pkcs12', '-in', CLAVE, '-nokeys', '-passin', 'env:PP_CLAVE'], { secreto });
  const pem = (r.stdout || '').match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/)?.[0];
  return pem ? new X509Certificate(pem).fingerprint256.replaceAll(':', '').toLowerCase() : null;
}

// ---------------------------------------------------------------------------

if (!process.stdin.isTTY) salir('Este guion lo corre la persona en una terminal, porque pide una contraseña.');
const keytool = buscarKeytool();
const openssl = keytool ? null : buscarOpenssl();
if (!keytool && !openssl) salir('Hace falta Java o Git. En Windows: winget install -e --id Git.Git');

const origen = corre('git', ['remote', 'get-url', 'origin']).stdout?.trim() ?? '';
const repo = origen.match(/github\.com[/:]([^/]+\/[^/]+?)(?:\.git)?\/?$/)?.[1];
if (repo?.endsWith('-datos')) salir('Esta es la carpeta de los datos. Córrelo en la carpeta de la app.');

let secreto;
if (existsSync(CLAVE)) {
  console.log(`Ya hay una clave en ${CLAVE}. No la cambio.`);
  secreto = await preguntar('Escribe su contraseña (no se ve mientras escribes): ', { oculto: true });
} else {
  console.log('Vas a crear la clave que firma la app. Inventa una contraseña y guárdala: sin ella no se puede actualizar la app.');
  secreto = await preguntar('Contraseña nueva (no se ve mientras escribes): ', { oculto: true });
  if (!/^[\x21-\x7e]{8,64}$/.test(secreto)) salir('Tiene que tener entre 8 y 64 caracteres, sin espacios, acentos ni eñes. Vuelve a empezar.');
  if (secreto !== await preguntar('Escríbela otra vez: ', { oculto: true })) salir('No son iguales. Vuelve a empezar.');
  mkdirSync(CARPETA, { recursive: true, mode: 0o700 });
  console.log('Creando la clave…');
  crearClave(keytool, openssl, secreto);
}

const huella = leerHuella(keytool, openssl, secreto);
if (!huella) salir('Esa contraseña no abre la clave.');
if (existsSync(HUELLA)) {
  if (readFileSync(HUELLA, 'utf8').trim() !== huella) {
    salir('Esta clave NO es la que firmó las versiones anteriores. No la cargué. Busca la clave original en tu copia.');
  }
} else {
  writeFileSync(HUELLA, `${huella}\n`);
}

const secretos = {
  ANDROID_KEYSTORE_BASE64: readFileSync(CLAVE).toString('base64'),
  ANDROID_KEYSTORE_PASSWORD: secreto,
  ANDROID_KEY_ALIAS: ALIAS,
  ANDROID_KEY_PASSWORD: secreto,
};
if (repo && corre('gh', ['auth', 'status']).status === 0) {
  if ((await preguntar(`¿Cargo la clave en ${repo}? (s/n): `)).trim().toLowerCase() !== 's') salir('No cargué nada en GitHub. La clave quedó creada.');
  for (const [nombre, valor] of Object.entries(secretos)) {
    const r = corre('gh', ['secret', 'set', nombre, '--repo', repo], { entrada: valor });
    if (r.status !== 0) salir(`GitHub no aceptó ${nombre}: ${(r.stderr || '').trim()}\nVuelve a correr este guion: usa la misma clave.`);
    console.log(`  ✔ ${nombre}`);
  }
} else {
  const texto = join(CARPETA, 'ANDROID_KEYSTORE_BASE64.txt');
  writeFileSync(texto, secretos.ANDROID_KEYSTORE_BASE64, { mode: 0o600 });
  console.log(`\nNo pude entrar a GitHub desde aquí. Cárgalos tú en la página del repositorio:
Settings, Secrets and variables, Actions, New repository secret. Son cuatro:
  ANDROID_KEYSTORE_BASE64    el contenido de ${texto}
  ANDROID_KEYSTORE_PASSWORD  tu contraseña
  ANDROID_KEY_ALIAS          ${ALIAS}
  ANDROID_KEY_PASSWORD       tu contraseña, otra vez

Pásale a Claude esta huella, que no es secreta:
  ${huella}`);
}

console.log(`
✔ Listo. Ahora haz dos copias, porque si esto se pierde hay que desinstalar la app:
  1. La carpeta ${CARPETA} en un pendrive.
  2. La contraseña en tu gestor de contraseñas.
Dile a Claude: «La clave ya está». No le pases la contraseña.`);
