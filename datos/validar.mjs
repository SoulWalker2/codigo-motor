// Comprueba paquetes de datos y archivos de notas antes de que lleguen a la app.
//   node validar.mjs ejemplos/demo-inventado ejemplos/fox-16-2005
//   node validar.mjs ejemplos/notas-exportadas
// Sale con codigo 1 si hay errores. Las reglas estan en reglas.mjs, que es lo mismo que usa la app.
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, dirname, basename } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import Ajv from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { crearReglas } from "./reglas.mjs";

const AQUI = dirname(fileURLToPath(import.meta.url));
const leer = (ruta) => JSON.parse(readFileSync(ruta, "utf8"));
const ajv = new Ajv({ allErrors: true, strict: false });
addFormats(ajv);
ajv.addSchema(leer(join(AQUI, "esquema/paquete-1.schema.json")), "paquete");
const validadores = { evento: ajv.compile(leer(join(AQUI, "esquema/notas-1.schema.json"))) };
for (const def of ["manifest", "auto", "fuentes", "componentes", "circuito", "lamina", "ecu"]) validadores[def] = ajv.getSchema(`paquete#/$defs/${def}`);
const reglas = crearReglas({ validadores, colores: leer(join(AQUI, "colores.json")).colores });

export function validarPaquete(carpeta) {
  return reglas.revisarPaquete({
    existe: (ruta) => existsSync(join(carpeta, ruta)),
    leer: (ruta) => leer(join(carpeta, ruta)),
    listar: (nombre) => existsSync(join(carpeta, nombre)) ? readdirSync(join(carpeta, nombre)) : [],
  });
}
export const validarNotas = (ruta) => reglas.revisarNotas(readFileSync(ruta, "utf8"));

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const rutas = process.argv.slice(2);
  if (!rutas.length) { console.log("Uso: node validar.mjs <carpeta del paquete o de notas> [...]"); process.exit(2); }
  let mal = 0;
  for (const r of rutas) {
    const notas = statSync(r).isDirectory() ? join(r, "eventos.jsonl") : r;
    const esNotas = existsSync(notas) && notas.endsWith(".jsonl");
    const res = esNotas ? validarNotas(notas) : validarPaquete(r);
    console.log(`\n${res.errores.length ? "✘" : "✔"} ${basename(r)}: ${res.titulo ? res.titulo + ". " : ""}${res.resumen}`);
    if (res.conteo) console.log(`  Datos: ${Object.entries(res.conteo).map(([k, v]) => `${k.replace("_", " ")} ${v}`).join(" · ")}`);
    if (res.falta?.length) console.log("  Falta: " + res.falta.map((f) => f.que).join("; "));
    for (const e of res.errores) console.log(`  - ${e}`);
    mal += res.errores.length;
  }
  console.log(mal ? `\n${mal} errores.` : "\nTodo en orden.");
  process.exit(mal ? 1 : 0);
}
