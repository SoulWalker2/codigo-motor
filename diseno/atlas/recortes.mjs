// Pedazos de las pantallas de verdad, para comparar cada cosa entre estilos: botones, lectura, barra de abajo…
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { servir } from '../../scripts/servir.mjs';
import { letras } from './letras.mjs';
mkdirSync('salida/recortes', { recursive: true });
const { puerto, cerrar } = await servir('../../dist');
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--enable-unsafe-swiftshader'] });
for (const l of process.argv[2] ?? 'abcdefgh') {
  const css = l === 'a' ? '' : letras(l) + readFileSync('estilos/comun.css', 'utf8') + readFileSync(`estilos/${l}.css`, 'utf8');
  const c = await b.newContext({ deviceScaleFactor: 2.5, locale: 'es-AR', colorScheme: 'bd'.includes(l) ? 'dark' : 'light', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), p = await c.newPage();
  await p.addInitScript(([l, css]) => { document.addEventListener('DOMContentLoaded', () => { document.documentElement.dataset.estilo = l; const s = document.createElement('style'); s.textContent = css; document.body.append(s); }); }, [l, css]);
  await p.goto(`http://localhost:${puerto}`); await p.locator('[data-auto="demo-inventado"]').waitFor(); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
  const caja = (que, n = 0) => p.locator(que).nth(n).boundingBox();
  const recorta = async (nombre, { x, y, width, height }) => p.screenshot({ path: `salida/recortes/${l}-${nombre}.png`, clip: { x: Math.max(0, x), y: Math.max(0, y), width: Math.min(width, 390 - Math.max(0, x)), height } });
  const uno = await caja('.tarjeta .btn.lleno'), dos = await caja('.tarjeta .btn.lleno + .btn');
  await recorta('botones', { x: 16, y: uno.y - 12, width: 358, height: dos.y + dos.height - uno.y + 26 });
  const nav = await caja('.nav'); await recorta('barra', { x: 0, y: nav.y - 14, width: 390, height: nav.height + 14 });
  await p.locator('[data-auto="demo-inventado"] .btn.lleno').click(); await p.locator('.lienzo .mundo').waitFor(); await p.waitForTimeout(500);
  const cab = await caja('.cab'); await recorta('titulo', { x: 0, y: 0, width: 390, height: cab.height + 34 });
  const g = await p.locator('[data-cable="c8"] .base').first().evaluate((n) => { const m = n.getScreenCTM(), q = n.getPointAtLength(n.getTotalLength() * .5); return [q.x * m.a + m.e, q.y * m.d + m.f]; });
  await p.mouse.click(...g); await p.locator('.ficha').waitFor(); await p.waitForTimeout(700);
  const lienzo = await caja('.lienzo'), ficha = await caja('.ficha'); await recorta('cable', { x: 170, y: ficha.y - 206, width: 206, height: 206 });
  await p.getByRole('button', { name: 'Cerrar ficha' }).click(); await p.waitForTimeout(300);
  const s = await caja('[data-pieza="s1"]'); await p.mouse.click(s.x + s.width / 2, s.y + s.height / 2); await p.locator('.ficha').waitFor(); await p.waitForTimeout(400);
  await p.getByLabel('Lo que marcó el tester, en V').fill('4,97'); await p.locator('.prueba.abierta .btn.lleno').first().click(); await p.waitForTimeout(700);
  const h = await caja('.ficha > header'); await recorta('codigo', { x: 0, y: h.y, width: 330, height: h.height });
  await p.locator('.ficha').evaluate((n) => { const x = n.querySelector('.prueba.abierta .lectura'); n.scrollTop += x.getBoundingClientRect().top - n.getBoundingClientRect().top - 130; }); await p.waitForTimeout(3300);
  const m = await caja('.lectura'); await recorta('lectura', { x: 18, y: m.y - 8, width: 354, height: m.height + 16 });
  await p.getByRole('button', { name: 'Cerrar ficha' }).click(); await p.locator('.nav').getByRole('button', { name: 'Computadora', exact: true }).click(); await p.waitForTimeout(400);
  const k = await caja('.conector'); await recorta('pines', { x: 8, y: k.y - 8, width: 374, height: k.height + 16 });
  await c.close(); console.log('✔', l);
}
await b.close(); await cerrar();
