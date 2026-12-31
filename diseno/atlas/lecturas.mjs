// Abre todas las pruebas de los dos autos de ejemplo, guarda una medida en cada una y saca la foto de la lectura. Avisa si un texto se sale.
// node lecturas.mjs [letras] [claro|oscuro]
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { servir } from '../../scripts/servir.mjs';
import { FINALES, css, prender } from './css.mjs';
const cuales = process.argv[2] ?? FINALES, tema = process.argv[3] ?? 'claro', MEDIDAS = { f1: ['13,9'], k1: ['12345,67', '9,2'], m1: ['11,48'], s1: ['-5,02', '0,8'], s2: ['2612'] };
mkdirSync('salida/lecturas', { recursive: true });
const { puerto, cerrar } = await servir('../../dist'), b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
/** Los números partidos en dos renglones y lo que se sale de su celda o de la esfera. */
const salidos = (n) => [...n.querySelectorAll('.g, .gris, .arco text')].flatMap((e) => {
  const renglones = new Set([...e.childNodes].filter((x) => x.nodeType === 3).flatMap((x) => { const q = document.createRange(); q.selectNodeContents(x); return [...q.getClientRects()].map((c) => Math.round(c.top)); })).size;
  if (e.matches('.g:not(.texto)') && renglones > 1) return [`${e.textContent} sale partido en ${renglones} renglones`];
  const r = document.createRange(); r.selectNodeContents(e); const c = r.getBoundingClientRect(), celda = e.closest('.lectura > div, svg').getBoundingClientRect(), redonda = getComputedStyle(e.closest('.lectura > div') ?? e).borderRadius === '50%';
  if (redonda) { const cx = celda.x + celda.width / 2, cy = celda.y + celda.height / 2, radio = celda.width / 2 - 12; const lejos = Math.max(...[...r.getClientRects()].flatMap((k) => [[k.left, k.top + 3], [k.right, k.top + 3], [k.left, k.bottom - 3], [k.right, k.bottom - 3]]).map(([x, y]) => Math.hypot(x - cx, y - cy))); return lejos > radio + 1 ? [`${e.textContent} se sale ${Math.round(lejos - radio)} px del reloj`] : []; }
  return c.left < celda.left - 1 || c.right > celda.right + 1 ? [`${e.textContent} se sale de su lugar`] : [];
});
let avisos = 0;
for (const l of cuales) for (const [auto, piezas] of [['demo-inventado', ['f1', 'k1', 'm1', 's1', 's2']], ['vw-fox-16-2005', ['g28']]]) {
  const c = await b.newContext({ viewport: { width: 360, height: 1400 }, deviceScaleFactor: 2, locale: 'es-AR', colorScheme: tema === 'oscuro' ? 'dark' : 'light', hasTouch: true, isMobile: true }), p = await c.newPage();
  await p.addInitScript(prender, [l, css(l), FINALES]); await p.goto(`http://localhost:${puerto}`); await p.locator(`[data-auto="${auto}"] .btn.lleno`).click(); await p.locator('.lienzo .mundo').waitFor(); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
  for (const pieza of piezas) {
    const q = await p.locator(`[data-pieza="${pieza}"]`).first().boundingBox(); await p.mouse.click(q.x + q.width / 2, q.y + q.height / 2); await p.locator('.ficha').waitFor();
    const n = await p.locator('.prueba').count();
    for (let i = 0; i < n; i++) {
      const prueba = p.locator('.prueba').nth(i);
      if (!(await prueba.evaluate((e) => e.classList.contains('abierta')))) await prueba.locator('> button').click();
      const lectura = prueba.locator('.lectura'); await lectura.waitFor();
      const foto = async (nombre) => { await p.waitForTimeout(700); const mal = await lectura.evaluate(salidos); mal.forEach((m) => { avisos++; console.log(`✘ ${l} ${pieza} ${i} ${nombre}: ${m}`); }); await lectura.scrollIntoViewIfNeeded(); await lectura.screenshot({ path: `salida/lecturas/${l}-${pieza}-${i}-${nombre}.png` }); };
      await foto('antes');
      const campo = prueba.locator('.con-unidad input').first();
      if (await campo.count()) { await campo.fill(MEDIDAS[pieza]?.[i] ?? '7,77'); await prueba.locator('.btn.lleno').first().click(); await foto('despues'); }
      else if (await prueba.locator('.btn').count()) { await prueba.locator('.btn').first().click(); await foto('despues'); }
    }
    await p.getByRole('button', { name: 'Cerrar ficha' }).click(); await p.waitForTimeout(250);
  }
  await c.close();
}
console.log(avisos ? `${avisos} avisos` : 'ningún texto se sale'); await b.close(); await cerrar();
