// Que se lea y se pueda usar: contraste, tamaños, nombres para el lector de pantalla. Lo revisa axe, de Deque, pantalla por pantalla.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { PAUSA, abrir, abrirAuto, foto, pestana, tocarCable, tocarPieza } from './ayudas';
import { EN, abrirManual, tocarHoja } from './manual-de-prueba';
import { X, pdfDePrueba } from './pdf-de-prueba';

/** Revisa la pantalla que se ve y anota lo que encuentre. */
const revisor = (page: Page, problemas: string[]) => async (donde: string) => {
  await page.waitForTimeout(PAUSA);
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
  for (const v of violations) problemas.push(`${donde}: ${v.id}, ${v.nodes.length} veces. ${v.nodes[0]?.html.slice(0, 140)}`);
};

for (const tema of ['clara', 'oscura']) test(`con la pantalla ${tema}, ninguna pantalla tiene algo que no se lea o no se pueda usar`, async ({ page }) => {
  test.setTimeout(150_000);
  const problemas: string[] = [], revisar = revisor(page, problemas);
  const cerrarFicha = () => page.getByLabel('Cerrar ficha').click(), cerrar = () => page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  const buscar = async (texto: string) => { await page.getByRole('button', { name: 'Buscar', exact: true }).click(); await page.getByLabel('Qué buscas').fill(texto); };

  await abrir(page);
  if (tema === 'oscura') await page.getByLabel('Pasar a pantalla oscura').click();
  await revisar('carros');
  await page.getByRole('button', { name: 'Ajustes y copia de seguridad' }).click(); await revisar('ajustes'); await cerrar();
  await page.getByRole('button', { name: 'Llega un carro nuevo' }).click(); await revisar('pedir un carro'); await cerrar();

  await abrirAuto(page); await revisar('circuito');
  await tocarPieza(page, 's1'); await revisar('ficha de pieza');
  await page.locator('.ficha > header h2').click(); await page.waitForTimeout(400); await revisar('ficha agrandada'); await cerrarFicha();
  await tocarCable(page, 'c1'); await revisar('ficha de cable'); await cerrarFicha();
  await page.getByRole('button', { name: 'Buscar un corte' }).click(); await revisar('buscar un corte'); await cerrar();
  await page.getByRole('button', { name: 'Lámina', exact: true }).click(); await page.locator('.lamina').waitFor(); await revisar('lámina');

  await buscar('bomba'); await revisar('buscador'); await cerrar();
  await buscar('P0321'); await revisar('código del escáner'); await cerrar();
  await buscar('P1570'); await revisar('código que no está'); await cerrar();

  await pestana(page, 'Computadora'); await revisar('pines');
  await page.locator('.pin').nth(4).click(); await revisar('ficha de pin'); await cerrarFicha();
  await page.getByRole('button', { name: 'Por dentro' }).click(); await page.locator('.placa img').waitFor(); await revisar('placa');
  await page.getByRole('button', { name: 'Girar' }).click(); await revisar('girar');
  await pestana(page, 'Notas'); await revisar('notas');

  await pestana(page, 'Carros'); await page.getByRole('button', { name: /Abrir un diagrama/ }).click(); await revisar('agregar un diagrama');
  await page.locator('[data-prueba="elegir-diagrama"]').setInputFiles({ name: 'foto.jpg', mimeType: 'image/jpeg', buffer: (await foto(page, 'papel')).buffer }); await page.locator('.esquinas img').waitFor(); await revisar('enderezar una foto'); await cerrar();
  await page.getByRole('button', { name: /Abrir un diagrama/ }).click();
  await page.locator('[data-prueba="elegir-diagrama"]').setInputFiles({ name: 'manual.pdf', mimeType: 'application/pdf', buffer: pdfDePrueba() }); await page.locator('.hojas img').nth(2).waitFor(); await page.getByRole('button', { name: 'Hoja 2' }).click(); await revisar('elegir hojas');
  await page.getByRole('button', { name: 'Seguir con 1 hoja' }).click(); await revisar('nombre del diagrama');
  await page.getByRole('button', { name: 'Guardar' }).click(); await expect(page.locator('.cab p')).toHaveText('manual'); await page.waitForTimeout(600); await revisar('diagrama propio');
  const m = (await page.locator('.lienzo .mundo').boundingBox())!;
  await page.touchscreen.tap(m.x + m.width * X(1) / 842, m.y + m.height * 200 / 595); await page.locator('.ficha').waitFor(); await revisar('ficha de línea con textos'); await cerrarFicha();
  await buscar('sensor de giro'); await revisar('buscar en las láminas'); await page.locator('.hallazgo').filter({ hasText: 'manual' }).click(); await page.locator('.ficha').waitFor(); await revisar('ficha de texto');
  expect(problemas).toEqual([]);
});

for (const tema of ['clara', 'oscura']) test(`con la pantalla ${tema}, lo mismo en un carro con el manual entero`, async ({ page }) => {
  test.setTimeout(120_000);
  const problemas: string[] = [], revisar = revisor(page, problemas), ficha = page.locator('.ficha');
  await abrir(page);
  if (tema === 'oscura') await page.getByLabel('Pasar a pantalla oscura').click();
  await abrirManual(page); await revisar('lista de láminas');
  await page.getByLabel('Qué lámina buscas').fill('embrague'); await revisar('ninguna lámina se llama así');
  await page.getByLabel('Qué lámina buscas').fill(''); await page.locator('[data-lamina="inyeccion"]').click(); await expect(page.locator('.lienzo .lamina')).toBeVisible(); await revisar('una lámina de muchas');
  await tocarHoja(page, EN.inyector1); await ficha.locator('.hallazgo').nth(1).waitFor(); await revisar('pieza con sus cables');
  await ficha.locator('.hallazgo').nth(1).click(); await revisar('cable de la hoja');
  await ficha.getByRole('button', { name: 'Ver el pin B42' }).click(); await revisar('pin sin conector');
  await page.getByLabel('Cerrar ficha').click(); await page.waitForTimeout(PAUSA);
  await tocarHoja(page, EN.fusible); await ficha.waitFor(); await revisar('fusible de la hoja'); await page.getByLabel('Cerrar ficha').click();
  await page.getByRole('button', { name: /^Elegir lámina/ }).click(); await revisar('lista por encima'); await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await pestana(page, 'Computadora'); await revisar('pines sin conector');
  await page.locator('.pin-suelto').nth(11).click(); await revisar('ficha de un pin sin conector');
  expect(problemas).toEqual([]);
});

test('con el teclado: la pantalla de atrás no se puede usar, y al cerrar se vuelve al botón que la abrió', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await abrir(page);
  const buscar = page.getByRole('button', { name: 'Buscar', exact: true });
  await page.keyboard.press('Tab');
  await expect(buscar).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Qué buscas')).toBeFocused();
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement === document.body || Boolean(document.activeElement?.closest('.capa')))).toBe(true);
  }
  await page.getByLabel('Qué buscas').focus();
  await page.keyboard.press('Escape');
  await expect(page.locator('.capa')).toHaveCount(0);
  await expect(buscar).toBeFocused();
});
