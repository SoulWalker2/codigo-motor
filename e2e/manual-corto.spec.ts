// Un carro del que se tiene poco: dos láminas de nombre largo, o solo los pines de la computadora.
import { expect, test, type Page } from '@playwright/test';
import { abrir, pestana } from './ayudas';
import { ANCHO, manualDePrueba, type Cual } from './manual-de-prueba';

const abrirCarro = async (page: Page, cual: Cual) => { await abrir(page); await page.locator('[data-prueba="abrir-archivo"]').setInputFiles(await manualDePrueba(page, cual)); };
/** En cuántos renglones quedó un texto. Una palabra cortada por la mitad suma uno. */
const renglones = (page: Page, que: string) => page.locator(que).evaluate((n) => { const r = document.createRange(); r.selectNodeContents(n); return new Set([...r.getClientRects()].map((c) => Math.round(c.top))).size; });

test('dos láminas que empiezan igual no se confunden: el nombre se lee entero y se pasa de una a otra', async ({ page }) => {
  await abrirCarro(page, 'corto');
  await expect(page.locator('.lienzo .lamina')).toBeVisible();
  const elegir = page.getByRole('button', { name: /^Elegir lámina/ }), nombre = page.locator('.entre-laminas .elegir b');
  await expect(elegir).toHaveText('ABS: esquema eléctrico del ESP, modelos A y B');
  expect(await nombre.evaluate((b) => b.scrollHeight <= b.clientHeight + 1)).toBe(true);
  await expect(page.locator('.cab p')).toHaveText('Para Auto inventado, desde 2010');
  await page.getByLabel('Lámina siguiente').click();
  await expect(elegir).toHaveText('ABS: esquema eléctrico del ESP, modelos C y D');
  await elegir.click();
  // Son dos: no hace falta un buscador.
  await expect(page.getByRole('dialog').locator('.de-lamina')).toHaveCount(2);
  await expect(page.getByLabel('Qué lámina buscas')).toHaveCount(0);
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Agregar un diagrama' })).toBeVisible();
  await page.locator('[data-lamina="abs-1"]').click();
  await expect(elegir).toHaveText('ABS: esquema eléctrico del ESP, modelos A y B');
});

test('sin el esquema de la inyección, el pin dice por qué no se ve su cable', async ({ page }) => {
  await abrirCarro(page, 'corto');
  await expect(page.locator('.lienzo .lamina')).toBeVisible();
  await pestana(page, 'Computadora');
  await page.getByLabel('Buscar un pin o una señal').fill('b42');
  await page.locator('.pin-suelto').first().click();
  await expect(page.locator('.ficha')).toContainText('Este carro no trae el esquema de la inyección. Por eso no se ve su cable.');
});

test('un carro que solo trae los pines abre en la computadora', async ({ page }) => {
  await abrirCarro(page, 'pines');
  await expect(page.getByLabel('Buscar un pin o una señal')).toBeVisible();
  await expect(page.locator('.nav [aria-current]')).toHaveText('Computadora');
  await pestana(page, 'Circuito');
  await expect(page.getByText('Este carro todavía no tiene diagramas')).toBeVisible();
});

test('acostado, el nombre de la lámina no queda cortado en una palabra larga', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 360 });
  await abrirCarro(page, 'entero');
  await page.getByLabel('Qué lámina buscas').fill('limpia');
  await page.getByRole('button', { name: 'Limpiaparabrisas' }).click();
  await expect(page.locator('.entre-laminas .elegir b')).toHaveText('Limpiaparabrisas');
  expect(await renglones(page, '.entre-laminas .elegir b')).toBe(1);
  // Y no tapa el dibujo: en esa hoja, lo que está más a la izquierda empieza en 260.
  const nombre = (await page.locator('.entre-laminas .elegir').boundingBox())!, hoja = (await page.locator('.lienzo .mundo').boundingBox())!;
  expect(hoja.x + hoja.width * 260 / ANCHO).toBeGreaterThanOrEqual(nombre.x + nombre.width);
});
