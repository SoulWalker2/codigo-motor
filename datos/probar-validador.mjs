// Rompe a proposito el paquete de prueba y comprueba que el validador lo nota.
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { validarPaquete } from "./validar.mjs";

const base = join(dirname(fileURLToPath(import.meta.url)), "ejemplos/demo-inventado");
const casos = [
  ["cable a un pin que no existe", "circuitos/bomba-y-giro.json", (d) => { d.cables[0].a.pin = "z"; }, /no tiene el pin/],
  ["valor sin fuente", "componentes.json", (d) => { d.componentes[3].amperaje = { valor: 15, unidad: "A", estado: "sin_verificar" }; }, /fuentes/],
  ["una IA que se confirma sola", "componentes.json", (d) => { d.componentes[3].amperaje.confirmado_por = "Claude"; }, /tiene que ser una persona/],
  ["resistencia en un sensor Hall", "componentes.json", (d) => { const s = d.componentes.find((c) => c.id === "s1"); s.pruebas[0].magnitud = "resistencia"; }, /sensor Hall/],
  ["línea de 5 V sin advertencia", "componentes.json", (d) => { d.componentes.find((c) => c.id === "s1").advertencias = []; }, /advertencia de peligro/],
  ["BR brasileño leído como marrón", "circuitos/bomba-y-giro.json", (d) => { Object.assign(d.cables[8].color, { base: "BN", texto_fuente: "BR", idioma_fuente: "pt" }); }, /en pt es WH/],
  ["dato faltante con un valor puesto", "circuitos/bomba-y-giro.json", (d) => { d.cables[0].seccion_mm2 = { valor: 2, estado: "no_encontrado" }; }, /must be null/],
  ["dibujo que no llega al pin", "circuitos/bomba-y-giro.json", (d) => { d.dibujo.rutas[1].puntos[0] = [10, 10]; }, /no llega al pin/],
  ["variante de un país que no está", "circuitos/bomba-y-giro.json", (d) => { d.cables[5].variantes[0].ensamblado = ["mx"]; }, /no está en auto\.json/],
  ["valor fuera de su propio rango", "componentes.json", (d) => { d.componentes[3].pruebas[0].esperado.valor = 24; }, /mayor que el máximo/],
];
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
