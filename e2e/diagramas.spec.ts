// Los diagramas que agrega él: un PDF o la foto de un papel, para tocar sus líneas en el momento.
import { expect, test, type Page } from '@playwright/test';
import { PAUSA, abrir, abrirAuto, exportar, pestana } from './ayudas';
import { X, pdfDePrueba } from './pdf-de-prueba';

test.beforeEach(({ page }) => abrir(page));

const elegir = (page: Page, archivo: { name: string; mimeType: string; buffer: Buffer }) => page.locator('[data-prueba="elegir-diagrama"]').setInputFiles(archivo);
const elPdf = () => ({ name: 'Gol_esquemas-eletricos.pdf', mimeType: 'application/pdf', buffer: pdfDePrueba() });
/** Toca en un lugar de la hoja, en los puntos del PDF: 842 de ancho y 595 de alto. */
async function tocar(page: Page, x: number, y: number) {
  await page.locator('.ocupado').waitFor({ state: 'detached' });
  await page.waitForTimeout(PAUSA);
  const m = (await page.locator('.lienzo .mundo').boundingBox())!;
  await page.touchscreen.tap(m.x + m.width * x / 842, m.y + m.height * y / 595);
  await expect(page.locator('.ficha')).toBeVisible();
  await page.waitForTimeout(PAUSA);
}
async function agregarPdf(page: Page, carro = 'Gol G4 2007 1.6', muestra = 'Inyección') {
  await page.getByRole('button', { name: /Abrir un diagrama/ }).click();
  await elegir(page, elPdf());
  await page.getByRole('button', { name: 'Hoja 2' }).click();
  await page.getByRole('button', { name: 'Hoja 3' }).click();
  await page.getByRole('button', { name: 'Seguir con 2 hojas' }).click();
  await page.getByLabel('De qué carro es').selectOption({ label: 'Otro carro' });
  await page.getByLabel(/Qué carro es/).fill(carro);
  await page.getByLabel('Qué muestra').fill(muestra);
  // Hay de sobra para darse cuenta solo de que es alemán.
  await expect(page.getByRole('button', { name: 'Alemán' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.locator('.cab p')).toHaveText(`${muestra}, hoja 2`);
}

test('un PDF: elige las hojas, toca un cable y lo sigue de una hoja a la otra', async ({ page }) => {
  await agregarPdf(page);
  const ficha = page.locator('.ficha');
  await tocar(page, X(4), 200);
  await expect(ficha.getByRole('heading', { level: 2 })).toHaveText('Línea que sale de J220');
  await expect(ficha).toContainText('Motronic control unit, in plenum chamber');
  await expect(ficha).toContainText('También dice T80/12');
  await expect(ficha).toContainText('Cable rojo con raya negra según el diagrama');
  await ficha.getByRole('button', { name: 'Sigue en la pista 19: Inyección, hoja 3' }).click();
  await expect(ficha.getByRole('heading', { level: 2 })).toHaveText('Línea que sale de J17');
  await expect(ficha).toContainText('Fuel pump relay');
  // La leyenda está en inglés: al lado va lo que ese código suele ser, en español.
  await expect(ficha).toContainText(/Suele ser: relé de la bomba/);
  await expect(page.locator('.cab p')).toHaveText('Inyección, hoja 3');
  // Y de vuelta.
  await ficha.getByRole('button', { name: 'Sigue en la pista 5: Inyección, hoja 2' }).click();
  await expect(ficha.getByRole('heading', { level: 2 })).toHaveText('Línea que sale de J220');

  await page.getByLabel('Cerrar ficha').click();
  await tocar(page, X(1), 200);
  await expect(ficha.getByRole('heading', { level: 2 })).toHaveText('Línea de J220 a G28');
  await expect(ficha).toContainText('Cable negro con raya amarilla');
});

test('con un nombre largo, el botón de agregar sigue al lado de la lista', async ({ page }) => {
  await agregarPdf(page, 'Gol G4 2007 1.6', 'Inyección electrónica Motronic y encendido, motor EA111');
  const lista = page.getByLabel('Elegir lámina'), mas = page.getByRole('button', { name: 'Agregar un diagrama' });
  const [a, b] = [(await lista.boundingBox())!, (await mas.boundingBox())!];
  expect(Math.abs(a.y - b.y)).toBeLessThan(2);
  expect(b.x + b.width).toBeLessThanOrEqual(378);
  await page.setViewportSize({ width: 800, height: 360 });
  const acostado = (await lista.boundingBox())!;
  expect(acostado.height).toBeLessThanOrEqual(56);
  expect(acostado.width).toBeLessThanOrEqual(168);
});

test('un código se toca, y desde el buscador se lo encuentra por su nombre', async ({ page }) => {
  await agregarPdf(page);
  const ficha = page.locator('.ficha');
  await tocar(page, X(1) + 36, 382);
  await expect(ficha.getByRole('heading', { level: 2 })).toHaveText('Dice «G28»');
  await expect(ficha).toContainText('Engine speed sender');
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await page.getByLabel('Qué buscas').fill('bomba de gasolina');
  await page.locator('.capa .hallazgo').filter({ hasText: 'J17' }).click();
  await expect(ficha.getByRole('heading', { level: 2 })).toHaveText('Dice «J17»');
  await expect(page.locator('.cab p')).toHaveText('Inyección, hoja 3');
  // Queda de cerca, para poder leerlo, y al cerrar la ficha no se aleja.
  const ancho = async () => (await page.locator('.lienzo .mundo').boundingBox())!.width, antes = await ancho();
  expect(antes).toBeGreaterThan(900);
  await page.getByLabel('Cerrar ficha').click();
  await page.waitForTimeout(PAUSA);
  expect(await ancho()).toBeCloseTo(antes, 0);
});

test('queda guardado, sale en el archivo con su imagen y al quitar la nota se va', async ({ page }) => {
  await agregarPdf(page);
  await page.reload();
  await page.locator('.nav').waitFor();
  await expect(page.locator('.cab h1')).toHaveText('Gol G4 2007 1.6');
  await expect(page.locator('.lienzo .lamina').first()).toBeVisible();

  const { eventos, nombres, resumen } = await exportar(page), [pedido, una, otra] = eventos;
  expect(eventos.map((e) => e.tipo)).toEqual(['pedido_auto', 'nota', 'nota']);
  const valor = una!.propuesta as { campo: string; valor: { imagen: string; ancho: number; idioma: string; pagina: number; textos: { t: string }[] } };
  expect(valor).toMatchObject({ campo: 'lamina', valor: { titulo: 'Inyección, hoja 2', idioma: 'de', pagina: 2, archivo: 'Gol_esquemas-eletricos.pdf' } });
  expect(valor.valor.ancho).toBeGreaterThan(3000);
  expect(valor.valor.textos.map((t) => t.t)).toEqual(expect.arrayContaining(['J220', 'T80/12', 'ro/sw', '0,5', 'G28 – Engine speed sender']));
  expect(nombres).toContain(valor.valor.imagen);
  expect(una!.sobre!.auto).toBe(`pedido-${pedido!.id.slice(0, 8)}`);
  expect(otra!.fotos).toHaveLength(1);
  expect(resumen).toContain('agregó un diagrama. Inyección, hoja 2');

  await pestana(page, 'Carros');
  await expect(page.locator('.tildes .listo')).toHaveText(['Modelo, año y motor', 'El diagrama eléctrico, con la página de los colores']);
  await pestana(page, 'Notas');
  for (let i = 0; i < 2; i++) { await page.locator('.nota').filter({ hasText: 'Agregó un diagrama' }).first().getByRole('button', { name: 'Quitar esta nota' }).click(); await page.locator('dialog').getByRole('button', { name: 'Quitar' }).click(); await page.waitForTimeout(PAUSA); }
  await pestana(page, 'Circuito');
  await expect(page.getByText('Este carro todavía no tiene diagramas')).toBeVisible();
});

test('en otro aparato, el archivo de las notas trae el carro con sus diagramas, y se siguen tocando', async ({ page, browser }) => {
  await agregarPdf(page);
  const { archivo } = await exportar(page);

  const otro = await (await browser.newContext()).newPage();
  await abrir(otro);
  await pestana(otro, 'Notas');
  await otro.locator('[data-prueba="abrir-archivo"]').setInputFiles({ name: 'notas-taller.vwnotas', mimeType: '', buffer: archivo });
  await expect(otro.locator('.avisos')).toContainText('Se agregaron 3 notas');
  await pestana(otro, 'Carros');
  await otro.locator('.tarjeta.pegada').getByRole('button', { name: 'Abrir', exact: true }).click();
  await expect(otro.locator('.cab h1')).toHaveText('Gol G4 2007 1.6');
  await otro.getByLabel('Elegir lámina').selectOption({ label: 'Inyección, hoja 2' });
  await tocar(otro, X(4), 200);
  await expect(otro.locator('.ficha').getByRole('heading', { level: 2 })).toHaveText('Línea que sale de J220');
  await otro.locator('.ficha').getByRole('button', { name: 'Sigue en la pista 19: Inyección, hoja 3' }).click();
  await expect(otro.locator('.cab p')).toHaveText('Inyección, hoja 3');
  await otro.context().close();
});

test('en un manual largo se busca la hoja por lo que dice', async ({ page }) => {
  await page.getByRole('button', { name: /Abrir un diagrama/ }).click();
  await elegir(page, elPdf());
  await expect(page.locator('.hojas button')).toHaveCount(3);
  await page.getByLabel('Buscar en el PDF').fill('fuel pump');
  await expect(page.getByText('Está en 1 hoja.')).toBeVisible();
  await expect(page.locator('.hojas button')).toHaveText(['Hoja 3']);
  await page.getByLabel('Buscar en el PDF').fill('zzz');
  await expect(page.getByText(/No está escrito en ninguna hoja/)).toBeVisible();
});

test('la foto de un papel: se endereza por las esquinas y sus líneas se siguen', async ({ page }) => {
  await abrirAuto(page);
  await page.getByRole('button', { name: 'Lámina', exact: true }).click();
  await page.getByRole('button', { name: 'Agregar un diagrama' }).click();
  // Un papel torcido sobre una mesa oscura, con una sombra: dos piezas y un cable.
  const esquinas = [[200, 150], [1700, 90], [1800, 1250], [120, 1190]] as const, url = await page.evaluate((e) => {
    const c = Object.assign(document.createElement('canvas'), { width: 2000, height: 1400 }), x = c.getContext('2d')!;
    x.fillStyle = '#4a3a2c'; x.fillRect(0, 0, 2000, 1400);
    // Los puntos de la hoja, de 0 a 1, en la foto: alcanza con mezclar las cuatro esquinas.
    const p = (u: number, v: number): [number, number] => [0, 1].map((k) => (e[0]![k]! * (1 - u) + e[1]![k]! * u) * (1 - v) + (e[3]![k]! * (1 - u) + e[2]![k]! * u) * v) as [number, number];
    const camino = (q: [number, number][], cerrar = false) => { x.beginPath(); q.forEach(([u, v], i) => { const [a, b] = p(u, v); if (i) x.lineTo(a, b); else x.moveTo(a, b); }); if (cerrar) x.closePath(); };
    camino([[0, 0], [1, 0], [1, 1], [0, 1]], true); const g = x.createLinearGradient(200, 0, 1800, 0); g.addColorStop(0, '#f4f1e8'); g.addColorStop(1, '#8f8b80'); x.fillStyle = g; x.fill();
    x.strokeStyle = '#1a1a1a'; x.lineWidth = 5;
    for (const q of [[[0.1, 0.1], [0.3, 0.1], [0.3, 0.3], [0.1, 0.3]], [[0.7, 0.6], [0.9, 0.6], [0.9, 0.8], [0.7, 0.8]]] as [number, number][][]) { camino(q, true); x.stroke(); }
    camino([[0.3, 0.2], [0.8, 0.2], [0.8, 0.6]]); x.stroke();
    return c.toDataURL('image/jpeg', 0.9);
  }, esquinas);
  await elegir(page, { name: 'IMG_20261230_101500.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(url.split(',')[1]!, 'base64') });
  const marco = (await page.locator('.esquinas').boundingBox())!;
  for (const [i, [x, y]] of esquinas.entries()) {
    const b = (await page.locator('.esquinas button').nth(i).boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(marco.x + x / 2000 * marco.width, marco.y + y / 1400 * marco.height, { steps: 4 });
    if (!i) await expect(page.locator('.lupa')).toBeVisible();
    await page.mouse.up();
  }
  await page.getByRole('button', { name: 'Seguir', exact: true }).click();
  // El nombre que le puso la cámara no dice nada: se deja vacío.
  await expect(page.getByLabel('Qué muestra')).toHaveValue('');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.locator('.cab p')).toHaveText('Foto del diagrama');
  await tocar(page, 842 * 0.55, 595 * 0.2);
  await expect(page.locator('.linea .banda')).toHaveCount(1);
  await expect(page.locator('.ficha').getByText(/llega a una pieza sin marcar/i)).toHaveCount(2);
  // El papel quedó blanco y parejo, y la línea, derecha.
  const claros = await page.locator('img.lamina').first().evaluate(async (i: HTMLImageElement) => {
    await i.decode();
    const c = Object.assign(document.createElement('canvas'), { width: i.naturalWidth, height: i.naturalHeight }), x = c.getContext('2d')!; x.drawImage(i, 0, 0);
    return [[0.05, 0.5], [0.5, 0.5], [0.95, 0.5]].map(([u, v]) => x.getImageData(u! * c.width, v! * c.height, 1, 1).data[1]!);
  });
  for (const c of claros) expect(c).toBeGreaterThan(215);
});

test('un archivo arrastrado a la ventana se abre, sea un diagrama o un paquete', async ({ page }) => {
  const soltar = async (a: { name: string; buffer: Buffer }) => {
    const dt = await page.evaluateHandle(([nombre, b64]) => { const d = new DataTransfer(); d.items.add(new File([Uint8Array.from(atob(b64!), (c) => c.charCodeAt(0))], nombre!)); return d; }, [a.name, a.buffer.toString('base64')]);
    await page.dispatchEvent('body', 'dragover', { dataTransfer: dt });
    await expect(page.locator('html')).toHaveClass(/soltando/);
    await page.dispatchEvent('body', 'drop', { dataTransfer: dt });
    await expect(page.locator('html')).not.toHaveClass(/soltando/);
  };
  await soltar(elPdf());
  await expect(page.getByRole('heading', { name: '¿Qué hojas quieres?' })).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await soltar({ name: 'cualquiera.bin', buffer: Buffer.from('esto no es nada') });
  await expect(page.locator('dialog')).toBeVisible();
});

test('las licencias de lo que usa la app se leen desde Ajustes', async ({ page }) => {
  await page.getByRole('button', { name: /Ajustes/ }).click();
  await page.getByText('Programas libres que usa la app').click();
  await expect(page.locator('.capa pre')).toContainText('pdfjs-dist');
  await expect(page.locator('.capa pre')).toContainText('SIL OPEN FONT LICENSE');
});

test('abrir un PDF con el botón de los carros también sirve, y uno roto lo dice', async ({ page }) => {
  await page.locator('[data-prueba="abrir-archivo"]').first().setInputFiles(elPdf());
  await expect(page.getByRole('heading', { name: '¿Qué hojas quieres?' })).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await page.locator('[data-prueba="abrir-archivo"]').first().setInputFiles({ name: 'roto.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\nesto no es un pdf') });
  await expect(page.locator('dialog')).toContainText('Este PDF está roto o incompleto');
});
