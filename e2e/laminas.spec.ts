// Un carro con el manual entero: encontrar una lámina entre muchas, tocar sus piezas y sus cables, y buscar los pines de su computadora.
import { expect, test, type Page } from '@playwright/test';
import { PAUSA, abrir, pestana } from './ayudas';
import { ANCHO, EN, abrirManual, tocarHoja } from './manual-de-prueba';

test.beforeEach(async ({ page }) => { await abrir(page); await abrirManual(page); });

const ficha = (page: Page) => page.locator('.ficha'), titulo = (page: Page) => ficha(page).getByRole('heading', { level: 2 });
/** Abre la hoja de inyección y espera a que esté encuadrada. */
async function abrirHoja(page: Page) {
  await page.locator('[data-lamina="inyeccion"]').click();
  await expect(page.locator('.lienzo .lamina')).toBeVisible();
  await page.waitForTimeout(PAUSA);
}
/** Dónde está el dibujo y de qué tamaño se ve. */
const camara = async (page: Page) => { const m = (await page.locator('.lienzo .mundo').boundingBox())!; return { x: m.x, y: m.y, z: m.width / ANCHO }; };

test('la lista junta las láminas por sistema, y se buscan con las palabras de cada uno', async ({ page }) => {
  await expect(page.getByRole('heading', { name: '11 láminas' })).toBeVisible();
  await expect(page.locator('.de-laminas h3')).toHaveText(['Inyección', 'Motor', 'ABS', 'Electricidad y lo demás']);
  await expect(page.locator('.de-laminas').first()).toContainText('Para Auto inventado, desde 2010');
  const campo = page.getByLabel('Qué lámina buscas'), filas = page.locator('.de-lamina');
  await campo.fill('claxon');
  await expect(filas).toHaveText(['Bocina']);
  await campo.fill('vidrios');
  await expect(filas.getByRole('group').getByRole('button')).toHaveText(['1', '2']);
  // Lo que no está en ningún título puede estar escrito adentro de una.
  await campo.fill('injetor');
  await expect(page.getByText('Ninguna lámina se llama así.')).toBeVisible();
  await page.getByRole('button', { name: 'Buscar «injetor» adentro de las láminas' }).click();
  await expect(page.getByLabel('Qué buscas')).toHaveValue('injetor');
  await expect(page.locator('.hallazgo').filter({ hasText: 'Injetor 1' })).toBeVisible();
});

test('de una lámina se pasa a la otra, se vuelve a la lista y todo queda a mano', async ({ page }) => {
  await abrirHoja(page);
  await expect(page.locator('.cab p')).toHaveText('Para Auto inventado, desde 2010');
  const elegir = page.getByRole('button', { name: /^Elegir lámina\. Esta es/ });
  await expect(elegir).toHaveText('Inyección: esquema eléctrico');
  await expect(page.getByLabel('Lámina anterior')).toBeDisabled();
  await page.getByLabel('Lámina siguiente').click();
  await expect(elegir).toHaveText('Inyección: pines de la computadora');
  await elegir.click();
  await expect(page.getByRole('dialog').locator('[aria-current="true"]')).toHaveText('Pines de la computadora');
  await page.getByRole('dialog').getByRole('button', { name: 'Parte 2 de 2' }).click();
  await expect(elegir).toHaveText('Vidrios eléctricosParte 2 de 2');
  for (const b of await page.locator('.entre-laminas button').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  // «Atrás» vuelve a la lista de una vez, aunque se hayan mirado varias.
  await page.goBack();
  await expect(page.getByLabel('Qué lámina buscas')).toBeVisible();
});

test('al tocar una pieza se encienden sus cables, y la ficha dice a dónde va cada uno', async ({ page }) => {
  await abrirHoja(page);
  await tocarHoja(page, EN.inyector1);
  await expect(titulo(page)).toHaveText('Inyector 1');
  const cables = ficha(page).locator('.hallazgo');
  await expect(cables).toHaveCount(2);
  await expect(cables.nth(0)).toHaveText(/^2Cable sin color escritova a inyector 2 \(2\) y va a fusible 34, de 10\sA/i);
  await expect(cables.nth(1)).toHaveText(/^1Violeta con raya blancava a computadora.* \(B-42\)/i);
  await expect(page.locator('.linea .banda')).toHaveAttribute('d', /^M.+M.+/);
  // Del segundo no se leyó un número: lo dice, y no le pone el del otro lado.
  await page.getByLabel('Cerrar ficha').click(); await page.waitForTimeout(PAUSA);
  await tocarHoja(page, EN.inyector2);
  await expect(titulo(page)).toHaveText('Inyector 2');
  await expect(ficha(page).locator('.hallazgo').filter({ hasText: 'Verde con raya violeta' })).toContainText('El número de este pin no se leyó: míralo en la hoja');
});

test('de la pieza al cable y del cable al pin: el cable sigue encendido y el dibujo no se mueve', async ({ page }) => {
  await abrirHoja(page);
  const antes = await camara(page);
  await tocarHoja(page, EN.inyector1);
  await ficha(page).locator('.hallazgo').filter({ hasText: 'Violeta con raya blanca' }).click();
  await expect(titulo(page)).toHaveText('Cable violeta con raya blanca');
  await expect(ficha(page)).toContainText('En la computadora, el B42 es: Inyector 1, pin 1. Sin verificar.');
  await page.waitForTimeout(PAUSA);
  const cerca = await camara(page), luz = await page.locator('.linea .banda').getAttribute('d');
  expect(cerca.z).toBeGreaterThan(antes.z * 1.5);
  await ficha(page).getByRole('button', { name: 'Ver el pin B42' }).click();
  await expect(ficha(page).locator('.cod').first()).toHaveText('B42');
  await expect(titulo(page)).toHaveText('Inyector 1, pin 1');
  await page.waitForTimeout(PAUSA);
  expect(await camara(page)).toEqual(cerca);
  await expect(page.locator('.linea .banda')).toHaveAttribute('d', luz!);
  await page.getByLabel('Cerrar ficha').click(); await page.waitForTimeout(PAUSA);
  expect(await camara(page)).toEqual(antes);
});

test('los pines de la computadora: se busca por lo que hace, y de ahí a su cable en la hoja', async ({ page }) => {
  await pestana(page, 'Computadora');
  await expect(page.getByRole('heading', { name: 'Computadora del motor' })).toBeVisible();
  await expect(page.locator('.vista')).toContainText('Tiene líneas de 5 V. No les metas 12 V');
  const campo = page.getByLabel('Buscar un pin o una señal'), pines = page.locator('.pin-suelto');
  // De entrada se ve el comienzo de cada conector. El resto, si se pide.
  await expect(pines).toHaveCount(40);
  await page.getByRole('button', { name: 'Ver los 60 del conector B' }).click();
  await expect(pines).toHaveCount(80);
  await campo.fill('tobera');
  await expect(pines.locator('.cod')).toHaveText(['B24', 'B42']);
  await campo.fill('a-12');
  await expect(pines).toHaveCount(1);
  await pines.click();
  await expect(titulo(page)).toHaveText('Sensor de giro, señal');
  await ficha(page).getByRole('button', { name: /Ver su cable, blanco con raya negra/ }).click();
  await expect(titulo(page)).toHaveText('Cable blanco con raya negra');
  await expect(ficha(page)).toContainText('Sensor de giro');
});

test('«Ver todo» va y vuelve entre la hoja entera y el tamaño de antes', async ({ page }) => {
  await abrirHoja(page);
  const entera = await camara(page);
  await page.getByLabel('Acercar').click(); await page.getByLabel('Acercar').click(); await page.waitForTimeout(PAUSA);
  expect((await camara(page)).z).toBeGreaterThan(entera.z * 1.5);
  await page.getByLabel('Ver todo').click(); await page.waitForTimeout(PAUSA);
  expect((await camara(page)).z).toBeCloseTo(entera.z, 3);
});

/** Un dedo de verdad, con su velocidad: el mouse no desliza. La hora de cada movimiento va escrita, así da igual lo ocupada que esté la máquina. */
async function deslizar(page: Page, [x, y]: [number, number], dx: number, { ms = 90, espera = 0 } = {}) {
  const cdp = await page.context().newCDPSession(page), empieza = Date.now();
  const dedo = (type: 'touchStart' | 'touchMove' | 'touchEnd', cx: number, t: number) => cdp.send('Input.dispatchTouchEvent', { type, timestamp: (empieza + t) / 1000, touchPoints: type === 'touchEnd' ? [] : [{ x: cx, y }] });
  await dedo('touchStart', x, 0);
  for (let i = 1; i <= 6; i++) await dedo('touchMove', x + dx * i / 6, ms * i / 6);
  await dedo('touchEnd', x + dx, ms + espera);
  await cdp.detach();
}
/** Espera a que el dibujo deje de moverse solo. Entre una medida y la otra pasan siempre dos cuadros: si no, recién soltado parecería quieto. */
async function yaQuieto(page: Page) {
  for (let antes = await camara(page); ;) {
    await page.evaluate(() => new Promise((listo) => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(listo)), 150)));
    const c = await camara(page);
    if (c.x === antes.x && c.y === antes.y) return c;
    antes = c;
  }
}
test('al soltar en movimiento el dibujo sigue un poco; si el dedo se quedó quieto, no', async ({ page }) => {
  await abrirHoja(page);
  for (let i = 0; i < 3; i++) await page.getByLabel('Acercar').click();
  await page.waitForTimeout(PAUSA);
  const { x } = await camara(page);
  await deslizar(page, [200, 400], 90, { espera: 250 });
  const despacio = (await yaQuieto(page)).x - x;
  expect(despacio).toBeGreaterThan(60); expect(despacio).toBeLessThan(95);
  await deslizar(page, [290, 400], -90);
  expect(x + despacio - (await yaQuieto(page)).x).toBeGreaterThan(110);
  // Ese deslizamiento no eligió nada.
  await expect(ficha(page)).toHaveCount(0);
});
test('a quien pidió menos movimiento, el dibujo se le detiene con el dedo', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await abrirHoja(page);
  for (let i = 0; i < 3; i++) await page.getByLabel('Acercar').click();
  await page.waitForTimeout(PAUSA);
  const { x } = await camara(page);
  await deslizar(page, [290, 400], -90);
  const corrido = x - (await yaQuieto(page)).x;
  expect(corrido).toBeGreaterThan(60); expect(corrido).toBeLessThan(95);
});
