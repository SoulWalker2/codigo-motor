// El teléfono acostado: es como se mira un dibujo ancho, y sobra ancho pero falta alto.
import { expect, test, type Page } from '@playwright/test';
import { PAUSA, abrir, abrirAuto, pestana, tocarPieza } from './ayudas';

const ACOSTADO = { width: 780, height: 360 }, PARADO = { width: 390, height: 844 };
const caja = async (page: Page, donde: string) => (await page.locator(donde).first().boundingBox())!;
type Caja = Awaited<ReturnType<typeof caja>>;
const adentro = (a: Caja, b: Caja) => a.x >= b.x - 1 && a.y >= b.y - 1 && a.x + a.width <= b.x + b.width + 1 && a.y + a.height <= b.y + b.height + 1;
const seTocan = (a: Caja, b: Caja) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

test.beforeEach(async ({ page }) => { await page.setViewportSize(ACOSTADO); await abrir(page); await abrirAuto(page); });

test('el circuito usa el alto que hay, y ningún botón lo tapa', async ({ page }) => {
  const dibujo = await caja(page, '.dibujo'), vista = await caja(page, '.lienzo');
  expect(dibujo.height).toBeGreaterThan(vista.height * 0.8);
  expect(adentro(dibujo, vista)).toBe(true);
  for (const b of await page.locator('.sobre button').all()) expect(seTocan((await b.boundingBox())!, dibujo), await b.innerText()).toBe(false);
});

test('parado, si los botones no entran en un renglón, el dibujo baja', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.getByLabel('Ver todo').click();
  await page.waitForTimeout(PAUSA);
  const [uno, otro] = [await caja(page, '.sobre.arriba .partes >> nth=0'), await caja(page, '.sobre.arriba .partes >> nth=1')];
  expect(otro.y).toBeGreaterThan(uno.y + uno.height); // quedaron en dos renglones
  const dibujo = await caja(page, '.dibujo');
  for (const b of await page.locator('.sobre button, .sobre .pista').all()) expect(seTocan((await b.boundingBox())!, dibujo), await b.innerText()).toBe(false);
});

test('la ficha va al costado, lo elegido queda a la vista, y al girar el teléfono también', async ({ page }) => {
  const seVe = async () => {
    const [pieza, vista, ficha] = [await caja(page, '[data-pieza="s1"]'), await caja(page, '.lienzo'), await caja(page, '.ficha')];
    return adentro(pieza, vista) && !seTocan(pieza, ficha);
  };
  await tocarPieza(page, 's1');
  expect((await caja(page, '.ficha')).x).toBeGreaterThan(300);
  expect(await seVe()).toBe(true);
  await page.setViewportSize(PARADO);
  await expect.poll(seVe).toBe(true);
  expect((await caja(page, '.ficha')).x).toBe(0);
  await page.setViewportSize(ACOSTADO);
  await expect.poll(seVe).toBe(true);
  await page.getByLabel('Cerrar ficha').click();
  await page.waitForTimeout(PAUSA);
  const dibujo = await caja(page, '.dibujo');
  expect(adentro(dibujo, await caja(page, '.lienzo'))).toBe(true);
});

test('con el teclado abierto se ve lo que se escribe', async ({ page }) => {
  await tocarPieza(page, 's1');
  const campo = page.locator('[data-prueba="s1-alimentacion"] .campo');
  await campo.click();
  await page.setViewportSize({ width: 780, height: 150 }); // lo que deja libre el teclado
  await expect(campo).toBeInViewport({ ratio: 1 });
  await page.keyboard.type('3,1');
  await expect(page.locator('[data-prueba="s1-alimentacion"]').getByRole('button', { name: 'Guardar' })).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Enter');
  await page.setViewportSize(ACOSTADO);
  await expect(page.locator('.veredicto')).toBeInViewport({ ratio: 0.99 });
});

test('las otras pantallas también entran', async ({ page }) => {
  await pestana(page, 'Computadora');
  await page.locator('.pin').nth(4).click();
  await expect(page.locator('.pin[aria-pressed="true"]')).toBeInViewport({ ratio: 0.5 });
  await pestana(page, 'Circuito');
  await page.getByRole('button', { name: 'Lámina', exact: true }).click();
  await page.getByRole('button', { name: 'Marcar pieza' }).click();
  const marco = await caja(page, '.marcador .lienzo');
  expect(marco.height).toBeGreaterThan(200);
  expect(marco.y + marco.height).toBeLessThanOrEqual(ACOSTADO.height);
});
