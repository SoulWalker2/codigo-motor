// Saca las pantallas de verdad de la app con cada estilo encima. node fotos.mjs [letras] [pantallas]
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { servir } from '../../scripts/servir.mjs';
import { FINALES, OSCUROS, css, prender } from './css.mjs';
const cuales = process.argv[2] ?? 'abcdefgh', pantallas = (process.argv[3] ?? 'carros,cable,medir,pines,girar,pc').split(',');
mkdirSync('salida/pantallas', { recursive: true });
const { puerto, cerrar } = await servir('../../dist');
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--enable-unsafe-swiftshader'] });
async function abrir(l, opciones) {
  const c = await b.newContext({ deviceScaleFactor: 2, locale: 'es-AR', colorScheme: OSCUROS.includes(l) ? 'dark' : 'light', ...opciones }), p = await c.newPage();
  p.on('pageerror', (e) => console.error(`✘ ${l}: ${e.message}`));
  await p.addInitScript(prender, [l, css(l), FINALES]);
  await p.goto(`http://localhost:${puerto}`); await p.locator('[data-auto="demo-inventado"]').waitFor(); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  const foto = async (nombre) => { await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(550); await p.screenshot({ path: `salida/pantallas/${l}-${nombre}.png` }); };
  const boton = (name, exact = true) => p.getByRole('button', { name, exact }).first();
  const centro = async (que) => { const c = await p.locator(que).first().boundingBox(); await p.mouse.click(c.x + c.width / 2, c.y + c.height / 2); };
  return { c, p, foto, boton, centro, pestana: (name) => p.locator('.nav').getByRole('button', { name, exact: true }).click() };
}
for (const l of cuales) {
  const t = await abrir(l, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  if (pantallas.includes('carros')) await t.foto('carros');
  await t.p.locator('[data-auto="demo-inventado"] .btn.lleno').click(); await t.p.locator('.lienzo .mundo').waitFor(); await t.p.waitForTimeout(400);
  if (pantallas.includes('circuito')) await t.foto('circuito');
  if (pantallas.includes('cable')) {
    const g = await t.p.locator('[data-cable="c8"] .base').first().evaluate((n) => { const m = n.getScreenCTM(), q = n.getPointAtLength(n.getTotalLength() * .5); return [q.x * m.a + m.e, q.y * m.d + m.f]; });
    await t.p.mouse.click(...g); await t.p.locator('.ficha').waitFor(); await t.p.waitForTimeout(500); await t.foto('cable');
    await t.boton('Cerrar ficha').click(); await t.p.waitForTimeout(300);
  }
  if (pantallas.includes('medir')) {
    await t.centro('[data-pieza="s1"]'); await t.p.locator('.ficha').waitFor();
    await t.p.getByLabel('Lo que marcó el tester, en V').fill('4,97'); await t.p.locator('.prueba.abierta .btn.lleno').first().click(); await t.p.waitForTimeout(900);
    await t.p.locator('.ficha').evaluate((n) => { const x = n.querySelector('.prueba.abierta .tester'); n.scrollTop += x.getBoundingClientRect().top - n.getBoundingClientRect().top - 84; }); await t.p.waitForTimeout(3200); await t.foto('medir');
    if (pantallas.includes('fuera')) {
      await t.p.getByLabel('Lo que marcó el tester, en V').fill('3,1'); await t.p.locator('.prueba.abierta .btn.lleno').first().click(); await t.p.waitForTimeout(900);
      await t.p.locator('.ficha > header h2').click(); await t.p.waitForTimeout(500);
      await t.p.locator('.ficha').evaluate((n) => { const x = n.querySelector('.prueba.abierta .puntas'); n.scrollTop += x.getBoundingClientRect().top - n.getBoundingClientRect().top - 88; }); await t.p.waitForTimeout(3200); await t.foto('fuera');
    }
    await t.boton('Cerrar ficha').click(); await t.p.waitForTimeout(300);
  }
  if (pantallas.includes('pines') || pantallas.includes('girar')) {
    await t.pestana('Computadora'); await t.p.waitForTimeout(300); if (pantallas.includes('pines')) await t.foto('pines');
    if (pantallas.includes('pin5')) { await t.p.locator('.pin').nth(4).click(); await t.p.locator('.ficha').waitFor(); await t.p.waitForTimeout(400); await t.foto('pin5'); await t.boton('Cerrar ficha').click(); }
    if (pantallas.includes('girar')) { await t.boton('Girar').click(); await t.p.waitForTimeout(1300); await t.foto('girar'); }
  }
  await t.c.close();
  if (pantallas.includes('pc')) {
    const q = await abrir(l, { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1.5 });
    await q.p.locator('[data-auto="demo-inventado"] .btn.lleno').click(); await q.p.locator('.lienzo .mundo').waitFor(); await q.p.waitForTimeout(500);
    await q.centro('[data-pieza="s1"]'); await q.p.locator('.ficha').waitFor(); await q.foto('pc'); await q.c.close();
  }
  console.log('✔', l);
}
await b.close(); await cerrar();
