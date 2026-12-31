import { expect, test } from '@playwright/test';
import { abrir, abrirAuto, tocarCable } from './ayudas';

test('en la PC la ficha no tapa el dibujo', async ({ page }) => {
  await abrir(page);
  await abrirAuto(page);
  await tocarCable(page, 'c13');
  const [dibujo, ficha] = [(await page.locator('.dibujo').boundingBox())!, (await page.locator('.ficha').boundingBox())!];
  expect(dibujo.x + dibujo.width).toBeLessThanOrEqual(ficha.x);
  expect(ficha.width).toBeGreaterThanOrEqual(400);
});

test('se maneja con el teclado: buscar, abrir y cerrar', async ({ page }) => {
  await abrir(page);
  await abrirAuto(page);
  await page.keyboard.press('Control+k');
  await page.keyboard.type('bulbo');
  await page.keyboard.press('Enter');
  await expect(page.locator('.ficha .cod')).toHaveText('S2');
  await page.keyboard.press('Escape');
  await expect(page.locator('.ficha')).toHaveCount(0);
});
