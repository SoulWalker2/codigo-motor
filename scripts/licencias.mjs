// Los programas y las letras libres que van dentro de la app, con su licencia. Queda al lado de la app como licencias.txt
// y se lee desde Ajustes, sin internet: es lo que piden esas licencias a quien los reparte.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const RAIZ = join(import.meta.dirname, '..'), RAYA = '-'.repeat(72);
const leer = (ruta) => readFileSync(join(RAIZ, ruta), 'utf8');

/** Lo que baja npm para usar la app, sin lo que solo hace falta para armarla. */
function deNpm() {
  return Object.entries(JSON.parse(leer('package-lock.json')).packages).filter(([ruta, p]) => ruta.startsWith('node_modules/') && !p.dev && !p.devOptional && !p.optional && existsSync(join(RAIZ, ruta))).map(([ruta, p]) => {
    const texto = readdirSync(join(RAIZ, ruta)).find((f) => /^(\w+-)?(licen[cs]e|copying)(\.|$|-)/i.test(f));
    return { nombre: ruta.slice('node_modules/'.length), version: p.version, licencia: p.license, texto: texto ? leer(join(ruta, texto)).trim() : '' };
  });
}

/** Lo que va compilado adentro del programa de Windows. */
const deRust = () => (existsSync(join(RAIZ, 'src-tauri/Cargo.lock')) ? [...leer('src-tauri/Cargo.lock').matchAll(/name = "([^"]+)"\nversion = "([^"]+)"\nsource/g)].map(([, n, v]) => `${n} ${v}`) : []);

export function licencias() {
  const npm = deNpm(), crates = deRust();
  // Muchas licencias son iguales palabra por palabra: cada texto va una sola vez, con todos los que lo usan.
  const textos = Map.groupBy(npm.filter((p) => p.texto), (p) => p.texto);
  return `Código Motor usa programas y letras libres. Gracias a quienes los hicieron.
Aquí están sus nombres y sus licencias, en el idioma en que las escribieron.

${npm.map((p) => `${p.nombre} ${p.version} (${p.licencia})`).join('\n')}

En el teléfono van además AndroidX (Apache-2.0) y el lector de textos y códigos de ML Kit, de Google,
con las condiciones de https://developers.google.com/ml-kit/terms

En la PC van además estos programas en Rust. La licencia de cada uno está en https://crates.io/crates/ y su nombre:
${crates.join(', ')}

${[...textos].map(([texto, quienes]) => `${RAYA}\n${quienes.map((p) => p.nombre).join(', ')}\n${RAYA}\n\n${texto}`).join('\n\n')}
`;
}
