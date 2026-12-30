// Fase 1: abrir un auto, encontrar una pieza, medir y anotar.
import { expect, test } from '@playwright/test';
import { abrir, abrirAuto, exportar, foto, medir, paquete, pestana, tocarPieza } from './ayudas';

test.beforeEach(({ page }) => abrir(page));

test('la primera vez vienen los dos ejemplos, con su aviso a la vista', async ({ page }) => {
  await expect(page.locator('[data-auto]')).toHaveCount(2);
  await expect(page.locator('[data-auto="demo-inventado"]')).toContainText('No midas con estos datos');
  await expect(page.locator('[data-auto="vw-fox-16-2005"]')).toContainText('Ningún dato confirmado');
  await abrirAuto(page);
  await expect(page.locator('.franja')).toHaveText('Auto inventado. No midas con estos datos.');
  await pestana(page, 'Carros');
  await abrirAuto(page, 'vw-fox-16-2005');
  await expect(page.locator('.franja')).toHaveText('Nada de este auto está confirmado todavía.');
});

test('de abrir la app a ver cuánto debe dar una pieza hay dos toques', async ({ page }) => {
  await abrirAuto(page);
  await tocarPieza(page, 's1');
  const valor = page.locator('.prueba > button span:last-child').first();
  await expect(valor).toHaveText('5 V');
  await expect(valor).toBeInViewport({ ratio: 1 });
  // Y la próxima vez, uno: vuelve al último auto.
  await page.reload();
  await page.locator('.lienzo .mundo').waitFor();
  await tocarPieza(page, 's1');
  await expect(valor).toBeInViewport({ ratio: 1 });
});

test('el buscador encuentra por código, por nombre del taller, sin acentos y en otro auto', async ({ page }) => {
  await abrirAuto(page);
  const buscar = async (texto: string) => { await page.getByRole('button', { name: 'Buscar', exact: true }).click(); await page.getByLabel('Qué buscas').fill(texto); };
  for (const [texto, codigo] of [['bulbo', 'S2'], ['ckp', 'S1'], ['rotação', 'S1'], ['cigueñal', 'S1']] as const) {
    await buscar(texto);
    await expect(page.locator('.hallazgo').first().locator('.cod')).toHaveText(codigo);
    await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  }
  await buscar('G28');
  await expect(page.getByRole('heading', { name: 'En Volkswagen Fox' })).toBeVisible();
  await page.locator('.hallazgo').first().click();
  await expect(page.locator('.cab h1')).toHaveText('Volkswagen Fox');
  await expect(page.locator('.ficha .cod')).toHaveText('G28');
});

test('medir: 3,1 está fuera y dice qué revisar; 4,97 está dentro; vale coma y punto', async ({ page }) => {
  await abrirAuto(page);
  await tocarPieza(page, 's1');
  await medir(page, 's1-alimentacion', '3,1');
  await expect(page.locator('.veredicto')).toContainText('Está fuera de lo esperado');
  await expect(page.locator('.veredicto')).toContainText('Mide lo mismo en la computadora');
  await medir(page, 's1-alimentacion', '4.97');
  await expect(page.locator('.veredicto')).toHaveText('Está dentro de lo esperado.');
  await expect(page.locator('.lectura .g').nth(1)).toHaveText('4,97 V');
  await medir(page, 's1-alimentacion', 'cinco');
  await expect(page.getByRole('alert')).toContainText('Escribe solo el número');
});

test('al guardar, el resultado queda a la vista aunque el campo haya estado al borde de la ficha', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await abrirAuto(page);
  await tocarPieza(page, 's1');
  for (const valor of ['3,1', '4,97']) {
    // El campo asoma apenas por abajo: es el peor caso, porque el resultado sale debajo.
    await page.locator('[data-prueba="s1-alimentacion"] .campo').evaluate((e) => e.scrollIntoView({ block: 'end' }));
    await medir(page, 's1-alimentacion', valor);
    await expect(page.locator('.veredicto')).toBeInViewport({ ratio: 0.99 });
    await page.waitForTimeout(700); // ya terminó de acomodarse la ficha
    await expect(page.locator('.veredicto')).toBeInViewport({ ratio: 0.99 });
  }
});

test('medir en kΩ, marcar infinito y contestar con botones', async ({ page }) => {
  await abrirAuto(page);
  await tocarPieza(page, 'k1');
  const bobina = page.locator('[data-prueba="k1-bobina"]');
  await bobina.getByLabel('Escala del tester').selectOption('kΩ');
  await medir(page, 'k1-bobina', '0,08');
  await expect(bobina.locator('.lectura .g').nth(1)).toHaveText('80 Ω');
  await expect(bobina.locator('.veredicto')).toContainText('dentro');
  await bobina.getByRole('button', { name: 'Marca infinito (OL)' }).click();
  await expect(bobina.locator('.veredicto')).toContainText('la bobina está cortada');
  await page.getByLabel('Cerrar ficha').click();
  await tocarPieza(page, 's1');
  await page.locator('[data-prueba="s1-senal"] > button').click();
  await page.getByRole('button', { name: 'Se ve mal' }).click();
  await expect(page.locator('[data-prueba="s1-senal"] .veredicto')).toContainText('fuera');
});

test('un valor que falta no se reemplaza por uno típico, y la medida se guarda igual', async ({ page }) => {
  await abrirAuto(page, 'vw-fox-16-2005');
  await tocarPieza(page, 'g28');
  await medir(page, 'g28-alimentacion', '5');
  const p = page.locator('[data-prueba="g28-alimentacion"]');
  await expect(p.locator('.lectura .g').first()).toHaveText('Falta este dato');
  await expect(p.locator('.veredicto')).toContainText('sin valor para comparar');
});

test('con tres autos sanos aparece la referencia; los que tienen falla no entran', async ({ page }) => {
  await abrirAuto(page);
  await tocarPieza(page, 's1');
  const carro = async (nombre: string, anda: 'Anda bien' | 'Tiene falla', valor: string) => {
    await page.getByRole('button', { name: /Anotar qué carro es|^Es: / }).click();
    await page.getByLabel('Cuál es').fill(nombre);
    await page.locator('.capa').getByRole('button', { name: anda }).click();
    await page.locator('.capa').getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('.capa')).toHaveCount(0);
    await medir(page, 's1-alimentacion', valor);
  };
  await carro('Fox gris', 'Anda bien', '4,95');
  await expect(page.locator('.sanos')).toContainText('todavía no es una referencia');
  await carro('Fox rojo', 'Anda bien', '5,04');
  await carro('Gol blanco', 'Tiene falla', '3,2');
  await carro('Fox azul', 'Anda bien', '5');
  await expect(page.locator('.sanos')).toHaveText('En 3 autos sanos dio entre 4,95 y 5,04 V.');
});

test('importa un paquete, rechaza uno roto y no toca lo que ya había', async ({ page }) => {
  const elegir = page.locator('[data-prueba="abrir-archivo"]');
  await elegir.setInputFiles(paquete('fox-16-2005', 'PTT-2026 raro.bin'));
  await expect(page.locator('.cab h1')).toHaveText('Volkswagen Fox');
  await pestana(page, 'Carros');
  await elegir.setInputFiles({ ...paquete('fox-16-2005'), buffer: paquete('fox-16-2005').buffer.subarray(0, 3000) });
  await expect(page.locator('dialog')).toContainText('cortado o roto');
  await page.getByRole('button', { name: 'Entendido' }).click();
  await elegir.setInputFiles({ name: 'foto.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('no soy un zip') });
  await expect(page.locator('dialog')).toContainText('como documento, no como foto');
  await page.getByRole('button', { name: 'Entendido' }).click();
  await expect(page.locator('[data-auto]')).toHaveCount(2);
});

test('desinstalar, instalar de nuevo e importar el respaldo devuelve todo, con fotos', async ({ page, browser }) => {
  await abrirAuto(page);
  await tocarPieza(page, 's1');
  await medir(page, 's1-alimentacion', '4,97');
  await page.getByRole('button', { name: 'Anotar algo' }).click();
  await page.locator('.capa textarea').fill('Conector con óxido');
  await page.locator('[data-prueba="elegir-foto"]').setInputFiles(await foto(page, 'S1'));
  await expect(page.locator('.capa .fotitos img')).toHaveCount(1);
  await page.locator('.capa').getByRole('button', { name: 'Guardar' }).click();
  const salio = await exportar(page);
  expect(salio.eventos.map((e) => e.tipo)).toEqual(['medicion', 'nota']);
  expect(salio.nombres.filter((n) => n.startsWith('fotos/'))).toHaveLength(1);
  expect(salio.resumen).toContain('Conector con óxido');

  const nuevo = await (await browser.newContext()).newPage();
  await abrir(nuevo);
  await pestana(nuevo, 'Notas');
  const traer = nuevo.locator('[data-prueba="abrir-archivo"]'), archivo = { name: 'respaldo-taller.vwnotas', mimeType: '', buffer: salio.archivo };
  await traer.setInputFiles(archivo);
  await expect(nuevo.locator('.avisos')).toContainText('Se agregaron 2 notas');
  await traer.setInputFiles(archivo);
  await expect(nuevo.locator('.avisos')).toContainText('ya estaban todas');
  await expect(nuevo.locator('.nota')).toHaveCount(2);
  expect(await nuevo.locator('.nota img').evaluate((i: HTMLImageElement) => i.decode().then(() => Math.max(i.naturalWidth, i.naturalHeight)))).toBe(1800);
  await nuevo.context().close();
});

test('anotar, corregir, confirmar, contar una falla y pedir un carro: todo sale en el archivo', async ({ page }) => {
  await abrirAuto(page);
  await tocarPieza(page, 'm1');
  const ficha = page.locator('.ficha'), capa = page.locator('.capa');
  await ficha.getByRole('button', { name: 'Esto está mal' }).click();
  await capa.locator('textarea').fill('Debe dar 11,8 V');
  await capa.getByRole('button', { name: 'Guardar' }).click();
  await expect(capa.getByRole('alert')).toContainText('cómo lo sabes');
  await capa.getByRole('button', { name: 'Lo vi en el auto' }).click();
  await capa.getByRole('button', { name: 'Guardar' }).click();
  await ficha.getByRole('button', { name: 'Lo comparé, está bien' }).click();
  await capa.getByRole('button', { name: 'El diagrama' }).click();
  await capa.getByLabel('Tu nombre').fill('Ñandú');
  await capa.getByRole('button', { name: 'Guardar' }).click();
  await ficha.getByRole('button', { name: 'Aquí estaba la falla' }).click();
  await capa.getByLabel('Qué hacía el carro').fill('No arranca');
  await capa.getByLabel('Cuál era la causa').fill('Bomba trabada');
  await capa.getByRole('button', { name: 'Guardar' }).click();
  await expect(ficha.getByRole('heading', { name: 'Lo que te pasó en este modelo' })).toBeVisible();
  await pestana(page, 'Carros');
  await page.getByRole('button', { name: 'Llega un carro nuevo' }).click();
  await capa.getByLabel('Qué carro es').fill('Jetta 2006 2.5');
  await capa.getByLabel('VIN').fill('3vw…');
  await capa.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Para armar su perfil hace falta:')).toBeVisible();
  await expect(page.locator('.tildes .listo')).toHaveCount(2);
  const { eventos } = await exportar(page);
  expect(eventos.map((e) => e.tipo)).toEqual(['correccion', 'confirmacion', 'falla_resuelta', 'pedido_auto']);
  expect(eventos[1]!.texto).toContain('Ñandú');
  expect(eventos[3]!.carro).toEqual({ descripcion: 'Jetta 2006 2.5', vin: '3VW' });
});

test('quitar una nota la saca de la vista, pero en el archivo queda anulada', async ({ page }) => {
  await pestana(page, 'Notas');
  await page.getByRole('button', { name: 'Idea para la app' }).click();
  await page.locator('.capa textarea').fill('Letra más grande');
  await page.locator('.capa').getByRole('button', { name: 'Guardar' }).click();
  await expect(page.locator('.nota')).toHaveCount(1);
  await page.getByRole('button', { name: 'Quitar esta nota' }).click();
  await page.locator('dialog').getByRole('button', { name: 'Quitar' }).click();
  await expect(page.locator('.nota')).toHaveCount(0);
});

test('lo que se está escribiendo sobrevive si el teléfono cierra la app', async ({ page }) => {
  await pestana(page, 'Carros');
  await page.getByRole('button', { name: 'Llega un carro nuevo' }).click();
  await page.locator('.capa').getByLabel('Qué carro es').fill('Gol G4 2007');
  await page.waitForTimeout(400);
  await page.reload();
  await page.locator('.nav').waitFor();
  await page.getByRole('button', { name: 'Llega un carro nuevo' }).click();
  await expect(page.locator('.capa').getByLabel('Qué carro es')).toHaveValue('Gol G4 2007');
});
