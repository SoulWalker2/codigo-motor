// Lo que comparten las pruebas en aparatos: pasos con nombre, un resumen y lo que se hace igual en el teléfono y en la PC.
import { appendFileSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { unzipSync } from 'fflate';
import { validarNotas } from '../../datos/validar.mjs';

export const CAPTURAS = join(import.meta.dirname, '../../salida/aparatos');
mkdirSync(CAPTURAS, { recursive: true });

export const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
export function exigir(cumple, mensaje) { if (!cumple) throw new Error(mensaje); }

/** Repite hasta que salga bien o se acabe el tiempo. */
export async function hasta(que, hacer, segundos = 60) {
  const fin = Date.now() + segundos * 1000;
  for (let ultimo = ''; ; await esperar(700)) {
    try { const r = await hacer(); if (r) return r; } catch (e) { ultimo = `: ${e.message.split('\n')[0]}`; }
    if (Date.now() > fin) throw new Error(`No pasó en ${segundos} s: ${que}${ultimo}`);
  }
}

const filas = [];
/** Un paso con nombre. Si falla, se anota y se sigue, salvo que sea imprescindible para los demás. */
export async function paso(nombre, hacer, { imprescindible = false, alFallar } = {}) {
  const t = Date.now();
  try { const nota = await hacer(); filas.push([true, nombre, nota ?? '']); console.log(`✔ ${nombre}${nota ? ` (${nota})` : ''} ${((Date.now() - t) / 1000).toFixed(1)} s`); }
  catch (e) {
    filas.push([false, nombre, e.message.split('\n')[0]]); console.log(`✘ ${nombre}\n  ${e.message}`);
    await alFallar?.().catch(() => {});
    if (imprescindible) terminar('Se cortó aquí: sin esto no se puede seguir.');
  }
}

export function terminar(nota = '') {
  const mal = filas.filter(([bien]) => !bien).length;
  const tabla = ['| | Paso | Nota |', '|---|---|---|', ...filas.map(([b, n, d]) => `| ${b ? '✔' : '✘'} | ${n} | ${String(d).replaceAll('|', '\\|')} |`), '', nota].join('\n');
  writeFileSync(join(CAPTURAS, 'resultado.md'), tabla);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${tabla}\n`);
  console.log(`\n${filas.length - mal} de ${filas.length} pasos bien. ${nota}`);
  process.exit(mal ? 1 : 0);
}

/** Abre un .vwnotas y devuelve sus notas, ya revisadas con el validador de la PC. */
export function abrirNotas(archivo) {
  const carpeta = mkdtempSync(join(tmpdir(), 'notas-'));
  for (const [r, d] of Object.entries(unzipSync(new Uint8Array(archivo)))) { mkdirSync(dirname(join(carpeta, r)), { recursive: true }); writeFileSync(join(carpeta, r), d); }
  const { errores, eventos } = validarNotas(join(carpeta, 'eventos.jsonl'));
  exigir(!errores.length, `El archivo no pasa el validador: ${errores.join('; ')}`);
  return eventos;
}

export const pestana = (page, nombre) => page.locator('.nav').getByRole('button', { name: nombre, exact: true }).click();
export async function versionQueDice(page) {
  await pestana(page, 'Carros');
  await page.getByRole('button', { name: 'Ajustes y copia de seguridad' }).click();
  const t = await page.locator('.capa').innerText();
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  return /Versión (\d+\.\d+\.\d+)/.exec(t)?.[1];
}
