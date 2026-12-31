// Pasa por todas las pantallas de la app con cada estilo, en claro y en oscuro. Saca una foto de cada una y le pide a axe que revise el contraste y el uso.
//   node recorrido.mjs [letras] [claro,oscuro] [sinaxe]      deja salida/recorrido/<letra>-<tema>-NN-<pantalla>.jpg y salida/recorrido/<letra>-<tema>.json
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { AxeBuilder } from '@axe-core/playwright';
import { chromium } from '@playwright/test';
import { X, pdfDePrueba } from '../../e2e/pdf-de-prueba.ts';
import { servir } from '../../scripts/servir.mjs';
import { letras } from './letras.mjs';
mkdirSync('salida/recorrido', { recursive: true });
const cuales = process.argv[2] ?? 'abcdefgh', temas = (process.argv[3] ?? 'claro,oscuro').split(','), sinAxe = process.argv[4] === 'sinaxe';
const { puerto, cerrar } = await servir('../../dist'), b = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--enable-unsafe-swiftshader'] });
async function uno(l, tema) {
  const css = l === 'a' ? '' : letras(l) + readFileSync('estilos/comun.css', 'utf8') + readFileSync(`estilos/${l}.css`, 'utf8');
  const c = await b.newContext({ deviceScaleFactor: 2, locale: 'es-AR', colorScheme: tema === 'oscuro' ? 'dark' : 'light', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), p = await c.newPage(), males = [], listo = [], dudas = [];
  p.setDefaultTimeout(15000); p.on('pageerror', (e) => males.push({ donde: 'error', id: e.message }));
  await p.addInitScript(([l, css]) => { document.addEventListener('DOMContentLoaded', () => { if (l !== 'a') document.documentElement.dataset.estilo = l; const s = document.createElement('style'); s.textContent = css; document.head.append(s); }); }, [l, css]);
  let n = 0;
  const ver = async (donde) => {
    await p.waitForTimeout(330); const nn = String(++n).padStart(2, '0'), f = `salida/recorrido/${l}-${tema}-${nn}-${donde.replaceAll(' ', '-')}.png`; await p.screenshot({ path: f }); listo.push([donde, f]);
    // Lo que se sale de la pantalla hacia el costado, y los botones que cortan su texto.
    const fuera = await p.evaluate(() => { const r = []; if (document.documentElement.scrollWidth > innerWidth + 1) r.push(`la página mide ${document.documentElement.scrollWidth} de ancho`); for (const e of document.querySelectorAll('button,h1,h2,h3,.campo')) { const c = e.getBoundingClientRect(); if (!c.width || !e.checkVisibility()) continue; if (e.scrollWidth > e.clientWidth + 2) r.push(`cortado: ${e.className || e.tagName} «${e.textContent.slice(0, 40)}» ${e.scrollWidth}>${e.clientWidth}`); } const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), chicos = new Map(); for (let t; (t = w.nextNode());) { const e = t.parentElement; if (!t.data.trim() || !e.checkVisibility() || e.closest('svg,.oculto,option')) continue; const px = parseFloat(getComputedStyle(e).fontSize); if (px < 14) chicos.set(`letra de ${px} px: ${e.closest('[class]')?.className ?? e.tagName}`, 1); } r.push(...chicos.keys()); return r; });
    for (const x of fuera) males.push({ donde, id: 'medidas', que: x });
    if (sinAxe) return;
    const { violations, incomplete } = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
    for (const v of violations) for (const k of v.nodes) { const d = k.any[0]?.data; males.push({ donde, id: v.id, que: k.target.join(' '), html: k.html.slice(0, 110), ...(d?.contrastRatio ? { da: d.contrastRatio, pide: d.expectedContrastRatio, letra: d.fgColor, fondo: d.bgColor, talle: d.fontSize } : {}) }); }
    // Donde hay un degradado o un dibujo detrás, axe no sabe calcular el contraste: se mide después sobre la foto.
    const quedan = incomplete.filter((v) => v.id === 'color-contrast').flatMap((v) => v.nodes.map((k) => k.target.at(-1)));
    if (quedan.length) dudas.push(...(await p.evaluate((qs) => qs.flatMap((q) => { let e; try { e = document.querySelector(q); } catch { return []; } if (!e || !e.checkVisibility()) return []; const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), r = []; for (let t; (t = w.nextNode());) { if (t.parentElement !== e || !t.data.trim()) continue; const g = document.createRange(); g.selectNodeContents(t); for (const c of g.getClientRects()) { const m = document.elementFromPoint(c.x + c.width / 2, c.y + c.height / 2); if (c.width > 3 && c.top >= 0 && c.bottom <= innerHeight && m && (e.contains(m) || m.contains(e))) r.push({ que: q, texto: t.data.trim().slice(0, 40), x: c.x, y: c.y, w: c.width, h: c.height, talle: parseFloat(getComputedStyle(e).fontSize), peso: Number(getComputedStyle(e).fontWeight) }); } } return r; }), quedan)).map((d) => ({ donde, foto: f, ...d })));
  };
  const boton = (name, exact = true) => p.getByRole('button', { name, exact }).first(), pestana = (name) => p.locator('.nav').getByRole('button', { name, exact: true }).click(), cerrarHoja = () => boton('Cerrar').click(), cerrarFicha = () => boton('Cerrar ficha').click();
  const buscar = async (t) => { await boton('Buscar').click(); await p.getByLabel('Qué buscas').fill(t); }, centro = async (q) => { const k = await p.locator(q).first().boundingBox(); await p.mouse.click(k.x + k.width / 2, k.y + k.height / 2); await p.locator('.ficha').waitFor(); };
  const cable = async (id) => { const [x, y] = await p.locator(`[data-cable="${id}"] .borde`).first().evaluate((el) => { const pts = el.getAttribute('d').slice(1).split('L').map((t) => t.split(' ').map(Number)); let m = pts[0], g = -1; for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], h = Math.hypot(a[0] - b[0], a[1] - b[1]); if (h > g) { g = h; m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; } } const s = el.getScreenCTM(); return [m[0] * s.a + s.e, m[1] * s.d + s.f]; }); await p.mouse.click(x, y); await p.locator('.ficha').waitFor(); };
  try {
    await p.goto(`http://localhost:${puerto}`); await p.locator('[data-auto="demo-inventado"]').waitFor(); await p.evaluate(() => document.fonts.ready); await ver('carros');
    await boton('Ajustes y copia de seguridad').click(); await ver('ajustes'); await cerrarHoja();
    await boton('Llega un carro nuevo').click(); await ver('pedir un carro'); await cerrarHoja();
    await p.locator('[data-auto="demo-inventado"] .btn.lleno').click(); await p.locator('.lienzo .mundo').waitFor(); await ver('circuito');
    await centro('[data-pieza="s1"]'); await ver('ficha de pieza'); await p.locator('.ficha > header h2').click(); await p.waitForTimeout(400); await ver('ficha agrandada');
    await p.locator('.ficha').evaluate((n) => { n.scrollTop = 520; }); await ver('ficha mas abajo'); await p.locator('.ficha').evaluate((n) => { n.scrollTop = 99999; }); await ver('ficha final'); await cerrarFicha();
    await cable('c1'); await ver('ficha de cable'); await cerrarFicha();
    await boton('Buscar un corte').click(); await ver('buscar un corte'); await cerrarHoja();
    await boton('Lámina').click(); await p.locator('.lamina').waitFor(); await ver('lamina');
    await buscar('bomba'); await ver('buscador'); await cerrarHoja(); await buscar('P0321'); await ver('codigo del escaner'); await cerrarHoja();
    await pestana('Computadora'); await ver('pines'); await p.locator('.pin').nth(4).click(); await ver('ficha de pin'); await cerrarFicha();
    await boton('Por dentro').click(); await p.locator('.placa img').waitFor(); await ver('placa'); await boton('Girar').click(); await p.waitForTimeout(900); await ver('girar');
    await pestana('Notas'); await ver('notas');
    await pestana('Carros'); await boton(/Abrir un diagrama/, false).click(); await ver('agregar un diagrama');
    await p.locator('[data-prueba="elegir-diagrama"]').setInputFiles({ name: 'manual.pdf', mimeType: 'application/pdf', buffer: pdfDePrueba() }); await p.locator('.hojas img').nth(2).waitFor(); await boton('Hoja 2').click(); await ver('elegir hojas');
    await boton('Seguir con 1 hoja').click(); await ver('nombre del diagrama'); await boton('Guardar').click(); await p.locator('.ocupado').waitFor({ state: 'detached' }); await p.waitForTimeout(900); await ver('diagrama propio');
    const m = await p.locator('.lienzo .mundo').boundingBox(); await p.mouse.click(m.x + m.width * X(1) / 842, m.y + m.height * 200 / 595); await p.locator('.ficha').waitFor(); await ver('linea seguida');
  } catch (e) { males.push({ donde: listo.at(-1)?.[0] ?? 'inicio', id: 'se cortó', que: String(e.message).split('\n')[0] }); }
  writeFileSync(`salida/recorrido/${l}-${tema}.json`, JSON.stringify({ males, listo, dudas }, null, 1)); await c.close();
  console.log(`${l} ${tema}: ${listo.length} pantallas, ${males.length} avisos`);
}
const cola = [...cuales].flatMap((l) => temas.map((t) => [l, t]));
await Promise.all(Array.from({ length: 4 }, async () => { while (cola.length) await uno(...cola.shift()); }));
await b.close(); await cerrar();
