#!/usr/bin/env node
// Saca una captura de cada pantalla, en teléfono claro y oscuro, acostado y en PC, para mirarlas todas juntas.
//
//   npm run build && node herramientas/capturas.mjs [carpeta]      (si no se dice otra, salida/capturas)
//
// En la nube, CHROME_PATH dice qué navegador usar.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { ALTO, ANCHO, EN, abrirManual } from '../e2e/manual-de-prueba.ts';
import { X, pdfDePrueba } from '../e2e/pdf-de-prueba.ts';
import { servir } from '../scripts/servir.mjs';

const RAIZ = join(import.meta.dirname, '..'), carpeta = process.argv[2] ?? join(RAIZ, 'salida/capturas');
const APARATOS = {
  'telefono-claro': { viewport: { width: 390, height: 844 }, tactil: true },
  'telefono-oscuro': { viewport: { width: 390, height: 844 }, tactil: true, colorScheme: 'dark' },
  acostado: { viewport: { width: 800, height: 360 }, tactil: true },
  pc: { viewport: { width: 1366, height: 768 }, tactil: false },
};
mkdirSync(carpeta, { recursive: true });
const { puerto, cerrar } = await servir(join(RAIZ, 'dist'));
const navegador = await chromium.launch({ args: ['--enable-unsafe-swiftshader'], ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });

for (const [aparato, { tactil, ...opciones }] of Object.entries(APARATOS)) {
  const contexto = await navegador.newContext({ ...opciones, deviceScaleFactor: 2, hasTouch: tactil, isMobile: tactil, locale: 'es-AR' }), page = await contexto.newPage();
  page.on('pageerror', (e) => console.error(`✘ ${aparato}: ${e.message}`));
  let n = 0;
  const foto = async (nombre) => { await page.waitForTimeout(450); await page.screenshot({ path: join(carpeta, `${aparato}-${String(++n).padStart(2, '0')}-${nombre}.png`) }); };
  const boton = (name, exact = true) => page.getByRole('button', { name, exact }).first(), pestana = (name) => page.locator('.nav').getByRole('button', { name, exact: true }).click();
  const centro = async (que) => { const c = await page.locator(que).first().boundingBox(); await page.mouse.click(c.x + c.width / 2, c.y + c.height / 2); };

  await page.goto(`http://localhost:${puerto}`);
  await page.locator('[data-auto="demo-inventado"]').waitFor(); await foto('carros');
  await page.locator('[data-auto="demo-inventado"] .btn.lleno').click(); await page.locator('.lienzo .mundo').waitFor(); await foto('circuito');
  await centro('[data-pieza="s1"]'); await foto('ficha-de-pieza'); await boton('Cerrar ficha').click();
  await boton('Buscar').click(); await page.getByLabel('Qué buscas').fill('P0321'); await foto('codigo-del-escaner'); await boton('Cerrar').click();
  await boton('Buscar un corte').click(); await foto('buscar-un-corte'); await boton('Cerrar').click();
  await boton('Lámina').click(); await page.locator('.lamina').waitFor(); await foto('lamina');
  await pestana('Computadora'); await foto('pines'); await boton('Girar').click(); await page.waitForTimeout(1200); await foto('girar');
  await pestana('Notas'); await foto('notas');
  await pestana('Carros'); await boton(/Abrir un diagrama/, false).click();
  await page.locator('[data-prueba="elegir-diagrama"]').setInputFiles({ name: 'manual.pdf', mimeType: 'application/pdf', buffer: pdfDePrueba() });
  await page.locator('.hojas img').nth(2).waitFor(); await boton('Hoja 2').click(); await boton('Hoja 3').click(); await foto('elegir-hojas');
  await boton('Seguir con 2 hojas').click(); await page.getByLabel('Qué muestra').fill('Inyección'); await foto('nombre-del-diagrama');
  await boton('Guardar').click(); await page.locator('.ocupado').waitFor({ state: 'detached' }); await page.waitForTimeout(900); await foto('diagrama-propio');
  const m = await page.locator('.lienzo .mundo').boundingBox();
  await page.mouse.click(m.x + m.width * X(4) / 842, m.y + m.height * 200 / 595); await page.locator('.ficha').waitFor(); await foto('linea-seguida');
  await boton('Cerrar ficha').click(); await pestana('Carros');
  // El carro con el manual entero: muchas láminas, piezas pintadas y una computadora sin conector dibujado.
  const tocar = async ([x, y]) => { const h = await page.locator('.lienzo .mundo').boundingBox(); await page.mouse.click(h.x + h.width * x / ANCHO, h.y + h.height * y / ALTO); await page.waitForTimeout(700); };
  await abrirManual(page); await page.waitForTimeout(5000); await foto('lista-de-laminas');
  await page.locator('[data-lamina="inyeccion"]').click(); await page.locator('.lienzo .lamina').waitFor(); await page.waitForTimeout(600); await foto('una-lamina-de-muchas');
  await tocar(EN.inyector1); await foto('pieza-con-sus-cables');
  await page.locator('.ficha .hallazgo').nth(1).click(); await page.waitForTimeout(500); await foto('cable-de-la-hoja');
  await boton('Ver el pin B42').click(); await foto('pin-desde-su-cable'); await boton('Cerrar ficha').click();
  await boton(/^Elegir lámina/, false).click(); await foto('elegir-lamina'); await boton('Cerrar').click();
  await pestana('Computadora'); await foto('pines-sin-conector');
  await contexto.close();
  console.log(`✔ ${aparato}: ${n} capturas`);
}
await navegador.close();
await cerrar();
console.log(`En ${carpeta}`);
