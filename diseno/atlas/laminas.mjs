// Junta los pedazos en láminas: una tira por estilo y una hoja por cada cosa que se puede mezclar. node laminas.mjs [letras] ['hojas']
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH }), img = (r) => `data:image/png;base64,${readFileSync(r).toString('base64')}`;
const NOMBRES = { a: 'Taller', b: 'Tablero', c: 'Tester', d: 'Plano', e: 'Resaltador', f: 'Señal', g: 'Chapa', h: 'Suave' }, ls = [...'abcdefgh'], cuales = process.argv[2] ?? 'abcdefgh', final = /^\d+$/.test(cuales);
const letra = `@font-face{font-family:Archivo;font-weight:100 900;font-stretch:62% 125%;src:url(data:font/woff2;base64,${readFileSync('node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2').toString('base64')})}`;
const p = await b.newPage({ deviceScaleFactor: 1.5 });
if (process.argv[3] !== 'hojas') for (const l of cuales) {
  await p.setViewportSize({ width: 5 * 390 + 4 * 26, height: 844 });
  await p.setContent(`<style>*{margin:0}body{display:flex;gap:26px;background:transparent}img{width:390px;height:844px;border-radius:26px;display:block;box-shadow:inset 0 0 0 1px #0002}</style>` + ['carros', 'circuito', 'cable', ...(final ? ['fuera', 'pin5'] : ['medir', 'pines'])].map((f) => `<img src="${img(`salida/pantallas/${l}-${f}.png`)}">`).join(''));
  await p.waitForTimeout(150); await p.screenshot({ path: `salida/tira-${l}.png`, omitBackground: true });
}
if (!final) for (const v of ['codigo', 'botones', 'lectura', 'cable', 'pines', 'barra', 'titulo']) {
  const cols = v === 'cable' ? 4 : 2, w = v === 'cable' ? 206 : 390;
  await p.setViewportSize({ width: cols * w + (cols + 1) * 16, height: 200 });
  await p.setContent(`<style>${letra}*{margin:0;box-sizing:border-box}body{background:#fff;padding:16px;display:grid;grid-template-columns:repeat(${cols},${w}px);gap:${v === 'cable' ? 18 : 24}px 16px;font:850 ${v === 'cable' ? 34 : 44}px/1 Archivo;color:#14181b}figure{display:grid;gap:${v === 'cable' ? 8 : 10}px;align-content:start}figcaption{display:flex;align-items:baseline;gap:.3em}figcaption span{font-size:.6em;font-weight:600;color:#3f494f}img{width:100%;display:block;border-radius:8px;outline:1px solid #0000001f;outline-offset:-1px}</style>` + ls.map((l) => `<figure><figcaption>${l.toUpperCase()} <span>${NOMBRES[l]}</span></figcaption><img src="${img(`salida/recortes/${l}-${v}.png`)}"></figure>`).join(''));
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150); await p.screenshot({ path: `salida/hoja-${v}.png`, fullPage: true });
}
await b.close();
