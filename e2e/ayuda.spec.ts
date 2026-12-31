// Los botones «?»: al tocarlos, se abre una explicación en palabras simples.
import { expect, test } from '@playwright/test';
import { abrir, abrirAuto, tocarPieza } from './ayudas';

test.beforeEach(({ page }) => abrir(page));

test('el «?» de una magnitud abre su explicación', async ({ page }) => {
  await abrirAuto(page);
  await tocarPieza(page, 's1');
  // La primera prueba viene abierta; su línea del tester lleva un «?».
  const ayuda = page.locator('.tester .ayuda').first();
  await expect(ayuda).toBeVisible();
  await ayuda.click();
  const panel = page.locator('.capa [role=dialog]');
  await expect(panel).toBeVisible();
  await expect(panel.locator('h2')).toContainText('Tensión');
  await expect(panel).toContainText('tester');
  // Se cierra y vuelve el foco sin romper la ficha.
  await page.locator('.capa [aria-label="Cerrar"]').click();
  await expect(page.locator('.capa')).toHaveCount(0);
  await expect(page.locator('.ficha')).toBeVisible();
});

test('el «?» del estado explica qué tan confiable es el dato', async ({ page }) => {
  await abrirAuto(page);
  await tocarPieza(page, 's1');
  const ayuda = page.locator('.estado .ayuda').first();
  await expect(ayuda).toBeVisible();
  await ayuda.click();
  await expect(page.locator('.capa [role=dialog] h2')).toBeVisible();
});
