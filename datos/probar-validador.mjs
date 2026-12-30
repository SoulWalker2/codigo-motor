// Rompe a proposito el paquete de prueba y comprueba que el validador lo nota.
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { validarPaquete } from "./validar.mjs";
import { CASOS_ROTOS as casos } from "./casos-rotos.mjs";

const base = join(dirname(fileURLToPath(import.meta.url)), "ejemplos/demo-inventado");
let fallos = 0;
const limpio = validarPaquete(base);
if (limpio.errores.length) { fallos++; console.log("✘ el paquete sano da errores:", limpio.errores); }
for (const [nombre, archivo, romper, espera] of casos) {
  const tmp = mkdtempSync(join(tmpdir(), "paq-"));
  cpSync(base, tmp, { recursive: true });
  const ruta = join(tmp, archivo), datos = JSON.parse(readFileSync(ruta, "utf8"));
  romper(datos);
  writeFileSync(ruta, JSON.stringify(datos));
  const { errores } = validarPaquete(tmp);
  const bien = errores.some((e) => espera.test(e));
  console.log(`${bien ? "✔" : "✘"} detecta: ${nombre}`);
  if (!bien) { fallos++; console.log("   salió:", errores); }
  rmSync(tmp, { recursive: true });
}
console.log(fallos ? `\n${fallos} fallos.` : `\n${casos.length} de ${casos.length} detectados.`);
process.exit(fallos ? 1 : 0);
