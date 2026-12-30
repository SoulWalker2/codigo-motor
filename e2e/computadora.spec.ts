// Fase 4: reconocer la computadora, ver sus pines y cargar una propia.
import { expect, test } from '@playwright/test';
import { PAUSA, abrir, abrirAuto, exportar, foto, pestana } from './ayudas';

test.beforeEach(async ({ page }) => { await abrir(page); await abrirAuto(page); await pestana(page, 'Computadora'); });

test('con media etiqueta borrada muestra todas las que coinciden y él elige', async ({ page }) => {
  const f = page.locator('[data-etiqueta]'), buscar = async (t: string) => { await f.getByRole('textbox').fill(t); await f.getByRole('button', { name: 'Buscar' }).click(); };
  await buscar('0009?6000X?');
  await expect(f.locator('.hallazgo')).toHaveCount(2);
  await expect(f).toContainText('pueden no ser intercambiables');
  await buscar('000 906-000 xy');
  await expect(f.locator('.hallazgo')).toHaveCount(1);
  await buscar('999999');
  await expect(f).toContainText('Ninguna coincide');
});

test('de un pin a su cable en el circuito, y de vuelta', async ({ page }) => {
  await page.locator('.pin').nth(4).click();
  await expect(page.locator('.ficha .aviso.peligro')).toContainText('No le metas 12 V');
  await page.getByRole('button', { name: 'Verlo en el circuito' }).click();
  await expect(page.locator('.ficha h2')).toHaveText('Cable verde');
  await page.locator('.camino button', { hasText: 'Computadora del motor' }).click();
  await page.getByRole('button', { name: 'Ver todos sus pines' }).click();
  await expect(page.locator('.pin')).toHaveCount(12);
});

test('por dentro: una pieza chica se elige por cercanía y contesta las tres preguntas', async ({ page }) => {
  await page.getByRole('button', { name: 'Por dentro' }).click();
  await page.locator('.placa img').waitFor();
  const r = (await page.locator('.placa').boundingBox())!;
  await page.mouse.click(r.x + r.width * 0.375, r.y + r.height * 0.71); // al lado del diodo, no encima
  await expect(page.locator('.ficha h2')).toHaveText('Diodo de protección');
  await expect(page.locator('.tres b')).toHaveText(['sí', 'sí', 'no']);
  await page.waitForTimeout(PAUSA);
  const [placa, ficha] = [(await page.locator('.placa button[aria-pressed="true"]').boundingBox())!, (await page.locator('.ficha').boundingBox())!];
  expect(placa.y + placa.height).toBeLessThanOrEqual(ficha.y);
});

test('en 3D: gira, se toca un pin, y con la tapa abierta se toca una pieza de la placa', async ({ page }) => {
  test.setTimeout(120_000);
  await page.getByRole('button', { name: 'Girar' }).click();
  const tres = page.locator('.tres-d.lista'), foto = () => tres.screenshot(), tocar = async (x: number, y: number) => { const r = (await tres.boundingBox())!; await page.touchscreen.tap(r.x + r.width * x, r.y + r.height * y); };
  // Sin placa de video, como en las máquinas de GitHub, lo dibuja el procesador y puede tardar.
  await expect(tres.locator('canvas')).toBeVisible({ timeout: 45_000 });
  await page.waitForTimeout(300);
  const antes = await foto(), r = (await tres.boundingBox())!;
  await page.mouse.move(r.x + 150, r.y + 150); await page.mouse.down(); await page.mouse.move(r.x + 230, r.y + 130, { steps: 5 }); await page.mouse.up();
  await page.waitForTimeout(500);
  expect((await foto()).equals(antes)).toBe(false);
  await expect(page.locator('.ficha')).toHaveCount(0); // arrastrar no es tocar

  await page.getByRole('button', { name: 'Frente' }).click();
  await page.waitForTimeout(700);
  await tocar(0.4, 0.47);
  await expect(page.locator('.ficha > header .cod')).toHaveText('2');
  await expect(page.locator('.ficha h2')).toHaveText('Control del relé de la bomba');
  await page.getByLabel('Cerrar ficha').click();

  await page.getByRole('button', { name: 'Abrir la tapa' }).click();
  await page.getByRole('button', { name: 'Arriba' }).click();
  await page.waitForTimeout(800);
  await tocar(0.51, 0.48);
  await expect(page.locator('.ficha h2')).toHaveText('Procesador');
  await page.goBack();
  await expect(page.locator('.ficha')).toHaveCount(0);
});

test('si el aparato no puede con el 3D, queda la caja simple y gira igual', async ({ page }) => {
  await page.addInitScript(() => { const de = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, tipo: string, ...resto: unknown[]) { return /webgl/.test(tipo) ? null : (de as (...a: unknown[]) => unknown).call(this, tipo, ...resto); } as typeof de; });
  await page.reload();
  await pestana(page, 'Computadora');
  await page.getByRole('button', { name: 'Girar' }).click();
  const caja = page.locator('.caja3d'), giro = () => caja.evaluate((e) => (e as HTMLElement).style.transform);
  await page.getByRole('button', { name: 'Frente' }).click();
  await expect.poll(giro).toBe('rotateX(0deg) rotateY(0deg)');
  const r = (await page.locator('.escena').boundingBox())!;
  await page.mouse.move(r.x + 150, r.y + 150); await page.mouse.down(); await page.mouse.move(r.x + 210, r.y + 130, { steps: 4 }); await page.mouse.up();
  expect(await giro()).toBe('rotateX(10deg) rotateY(30deg)');
});

test('carga una computadora suya desde el teléfono, la ve enseguida y sale en el archivo', async ({ page }) => {
  await page.getByRole('button', { name: 'Cargar una computadora' }).click();
  const capa = page.locator('.capa'), poner = async (i: number, t: string) => { await capa.locator('[data-prueba="elegir-foto"]').nth(i).setInputFiles(await foto(page, t, 1200, 800)); };
  await capa.getByLabel('Números').fill('032 906 032 AA, 0 261 207 415');
  await capa.getByLabel('Marca').fill('Bosch');
  await capa.getByLabel('Modelo').fill('ME7.5.10');
  await poner(0, 'etiqueta');
  await expect(capa.getByAltText('Etiqueta')).toBeVisible();
  for (const [i, cara] of ['Frente', 'Atrás', 'Arriba', 'Abajo', 'Izquierda', 'Derecha'].entries()) { await poner(i + 1, cara); await expect(capa.getByAltText(cara, { exact: true })).toBeVisible(); }
  await capa.getByLabel('ancho en milímetros').fill('180'); await capa.getByLabel('alto en milímetros').fill('40'); await capa.getByLabel('fondo en milímetros').fill('140');
  await poner(7, 'placa');
  await capa.getByRole('button', { name: /Marcar piezas/ }).click();
  await capa.locator('.lamina').waitFor();
  const m = (await capa.locator('.marcador .lienzo').boundingBox())!;
  await page.mouse.move(m.x + 80, m.y + 160); await page.mouse.down(); await page.mouse.move(m.x + 150, m.y + 220, { steps: 5 }); await page.mouse.up();
  await capa.getByLabel('Lo que tiene escrito').fill('95160');
  await capa.getByLabel('Qué es').fill('Memoria');
  await capa.getByRole('button', { name: 'Agregar esta pieza' }).click();
  await capa.getByRole('button', { name: 'Listo' }).click();

  // La app se cierra a mitad de camino: al volver, sigue todo.
  await page.waitForTimeout(400);
  await page.reload();
  await page.locator('.lienzo .mundo').waitFor();
  await pestana(page, 'Computadora');
  await page.getByRole('button', { name: 'Cargar una computadora' }).click();
  await expect(capa.getByLabel('Marca')).toHaveValue('Bosch');
  await expect(capa.getByRole('button', { name: 'Marcar piezas (1)' })).toBeVisible();
  await capa.getByRole('button', { name: 'Guardar' }).click();

  const mia = page.locator('.tarjeta', { hasText: 'Cargada por ti' });
  await expect(mia).toContainText('032 906 032 AA');
  await expect(mia.locator('.caja3d img')).toHaveCount(6);
  await expect(mia.locator('.placa button')).toHaveCount(1);
  const { eventos, nombres } = await exportar(page);
  expect(nombres.filter((n) => n.startsWith('fotos/'))).toHaveLength(8);
  expect(eventos[0]!.fotos).toHaveLength(8);
  expect(eventos[0]!.propuesta).toMatchObject({ campo: 'ecu', valor: { marca: 'Bosch', numeros: ['032906032AA', '0261207415'], medidas_mm: { ancho: 180, alto: 40, fondo: 140 }, placa: [{ cara: 'A', piezas: [{ marcado: '95160', que_es: 'Memoria' }] }] } });
});
