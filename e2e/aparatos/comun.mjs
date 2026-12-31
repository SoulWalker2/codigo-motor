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

/**
 * Abre el PDF de prueba, agrega sus dos hojas a un carro nuevo, toca un cable y lo sigue a la otra hoja.
 * Pasa por todo lo que puede faltar en un aparato: el trabajador de pdf.js, las letras que el PDF no trae y el guardado de imágenes.
 */
export async function seguirEnUnPdf(page, pdf) {
  const { X } = await import('../pdf-de-prueba.ts');
  await pestana(page, 'Carros');
  await page.getByRole('button', { name: /Abrir un diagrama/ }).click();
  await page.locator('[data-prueba="elegir-diagrama"]').setInputFiles({ name: 'manual.pdf', mimeType: 'application/pdf', buffer: pdf });
  for (const n of [2, 3]) await page.getByRole('button', { name: `Hoja ${n}` }).click();
  await page.getByRole('button', { name: 'Seguir con 2 hojas' }).click();
  await page.locator('select.campo').selectOption('otro');
  await page.getByPlaceholder(/Gol G4/).fill('Gol de prueba');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await page.locator('.lienzo .lamina').first().waitFor({ timeout: 90_000 });
  await page.locator('.ocupado').waitFor({ state: 'detached' });
  await esperar(1500);
  const m = await page.locator('.lienzo .mundo').boundingBox();
  await page.mouse.click(m.x + m.width * X(4) / 842, m.y + m.height * 200 / 595);
  const ficha = page.locator('.ficha');
  await ficha.getByText('rojo con raya negra').waitFor();
  const titulo = await ficha.locator('h2').innerText();
  exigir(titulo.includes('J220'), `La primera hoja dice: ${titulo}`);
  await ficha.getByRole('button', { name: /Sigue en la pista 19/ }).click();
  await hasta('pasa a la otra hoja con el cable encendido', async () => (await ficha.locator('h2').innerText()).includes('J17'), 60);
}

export const pestana = (page, nombre) => page.locator('.nav').getByRole('button', { name: nombre, exact: true }).click();
export async function versionQueDice(page) {
  await pestana(page, 'Carros');
  await page.getByRole('button', { name: 'Ajustes y copia de seguridad' }).click();
  const t = await page.locator('.capa').innerText();
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  return /Versión (\d+\.\d+\.\d+)/.exec(t)?.[1];
}
