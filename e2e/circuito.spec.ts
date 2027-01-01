// Fases 2, 3 y 5: tocar un cable, compararlo con la lámina y encontrar un corte.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { medioDeRuta } from '../src/dominio/geometria';
import type { Circuito, Pieza } from '../src/dominio/tipos';
import { EJEMPLOS, PAUSA, abrir, abrirAuto, exportar, medioDelCable, pestana, tocarCable, tocarPieza } from './ayudas';

const CABLES = Array.from({ length: 14 }, (_, i) => `c${i + 1}`);

test.beforeEach(async ({ page }) => { await abrir(page); await abrirAuto(page); });

test('con el dedo, se acierta el cable que se quiere al menos 9 de 10 veces', async ({ page }) => {
  // Son 56 toques con sus esperas: sola tarda 22 segundos, y con otras pruebas a la vez se pasaba de los 30.
  test.setTimeout(90_000);
  // Un dedo no cae justo: se le agrega un error al azar de unos 5 px, siempre el mismo para poder repetir la prueba.
  let semilla = 42;
  const azar = () => (semilla = (semilla * 48271) % 2147483647) / 2147483647;
  const error = () => (azar() + azar() + azar() + azar() - 2) * 9;
  let bien = 0, total = 0;
  for (let vuelta = 0; vuelta < 4; vuelta++) for (const id of CABLES) {
    const [x, y] = await medioDelCable(page, id);
    await page.mouse.click(x + error(), y + error());
    await page.waitForTimeout(40);
    total++;
    if (await page.locator('.ficha').count() && await page.locator('.ficha').getAttribute('data-elegido') === id) bien++;
    if (await page.locator('.ficha').count()) await page.getByLabel('Cerrar ficha').click();
    await page.waitForTimeout(40);
  }
  console.log(`      acertó ${bien} de ${total}`);
  expect(bien / total).toBeGreaterThanOrEqual(0.9);
});

test('muestra el cable de punta a punta y cada parada se puede tocar', async ({ page }) => {
  await tocarCable(page, 'c2');
  const paradas = page.locator('.camino .nodo button b');
  await expect(paradas).toHaveText(['30', 'F1', 'K1', 'M1']);
  await expect(page.locator('.camino')).toContainText('de 15 A');
  await expect(page.locator('.camino')).toContainText('pasa con el relé activado');
  await expect(page.locator('.camino .aqui')).toHaveText(/el que tocaste/);
  await paradas.nth(3).click();
  await expect(page.locator('.ficha h2')).toHaveText('Bomba de combustible');
  await page.goBack();
  await expect(page.locator('.camino .nodo')).toHaveCount(4);
});

test('en un empalme sigue por una rama y nombra la otra aparte', async ({ page }) => {
  await tocarCable(page, 'c10');
  await expect(page.locator('.camino .nodo button b')).toHaveText(['U1', 'E1', 'S1']);
  await expect(page.locator('.camino')).toContainText('También sale de aquí: cable sin color hacia S2');
  const vivos = await page.locator('.cb.vivo').evaluateAll((g) => g.map((x) => x.getAttribute('data-cable')).sort());
  expect(vivos).toEqual(['c10', 'c11', 'c12']);
});

test('cambiar de Brasil a Argentina cambia c6, c8 y c9, y nada más', async ({ page }) => {
  const colores = () => page.locator('[data-cable]').evaluateAll((g) => Object.fromEntries(g.map((x) => [x.getAttribute('data-cable')!, x.getAttribute('data-color')])));
  const antes = await colores();
  await page.getByRole('button', { name: 'Argentina' }).click();
  await expect(page.locator('[data-cable="c8"]')).toHaveAttribute('data-color', 'VI');
  const despues = await colores();
  expect(Object.keys(antes).filter((k) => antes[k] !== despues[k]).sort()).toEqual(['c6', 'c8', 'c9']);
});

test('con el VIN se elige solo dónde se armó, y se puede corregir a mano', async ({ page }) => {
  await tocarPieza(page, 's1');
  await page.getByRole('button', { name: 'Anotar qué carro es' }).click();
  await page.getByLabel('VIN').fill('8AWZZZ5Z154012345');
  await page.locator('.capa').getByRole('button', { name: 'Guardar' }).click();
  await expect(page.locator('.avisos')).toContainText('se armó en Argentina');
  await page.getByLabel('Cerrar ficha').click();
  await expect(page.getByRole('button', { name: 'Argentina' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Brasil' }).click();
  await expect(page.locator('[data-cable="c8"]')).toHaveAttribute('data-color', 'VE');
});

test('sin contar con el color, cada cable se distingue por su etiqueta y el que falta dice «?»', async ({ page }) => {
  await page.getByLabel('Acercar').click();
  await page.waitForTimeout(PAUSA);
  await expect(page.locator('.lejos')).toHaveCount(0);
  const etiquetas = await page.locator('.etq text').allTextContents();
  expect(etiquetas).toHaveLength(14);
  expect(etiquetas.every(Boolean)).toBe(true);
  expect(etiquetas.filter((t) => t === '?')).toHaveLength(1);
});

test('al abrir la ficha, lo elegido queda a la vista; al cerrarla, el dibujo vuelve a su lugar', async ({ page }) => {
  const caja = async (s: string) => (await page.locator(s).first().boundingBox())!;
  for (const id of ['s2', 'm1', 'f1', 'gnd1']) {
    const antes = await caja(`[data-pieza="${id}"]`);
    await tocarPieza(page, id);
    const [p, ficha, franja] = [await caja(`[data-pieza="${id}"]`), await caja('.ficha'), await caja('.franja')];
    expect(p.y).toBeGreaterThanOrEqual(franja.y + franja.height - 1);
    expect(p.y + p.height).toBeLessThanOrEqual(ficha.y + 1);
    await page.getByLabel('Cerrar ficha').click();
    await page.waitForTimeout(PAUSA);
    expect(Math.abs((await caja(`[data-pieza="${id}"]`)).y - antes.y)).toBeLessThan(2);
  }
});

test('la lámina: tocar una zona abre su ficha, y se puede marcar una pieza nueva', async ({ page }) => {
  await page.getByRole('button', { name: 'Lámina', exact: true }).click();
  await page.locator('.lamina').waitFor();
  await page.waitForTimeout(PAUSA);
  const z = (await page.locator('[data-zona="k1"]').boundingBox())!;
  await page.mouse.click(z.x + z.width / 2, z.y + z.height / 2);
  await expect(page.locator('.ficha .cod')).toHaveText('K1');
  await page.getByLabel('Cerrar ficha').click();
  await page.getByRole('button', { name: 'Marcar pieza' }).click();
  const m = (await page.locator('.marcador .lamina').boundingBox())!;
  await page.mouse.move(m.x + m.width * 0.1, m.y + m.height * 0.03);
  await page.mouse.down();
  await page.mouse.move(m.x + m.width * 0.3, m.y + m.height * 0.07, { steps: 6 });
  await page.mouse.up();
  await page.getByLabel('Buscar la pieza').fill('positivo de bat');
  await page.locator('.capa .hallazgo').first().click();
  await expect(page.locator('.avisos')).toContainText('30 quedó marcada');
  await page.waitForTimeout(PAUSA);
  const mia = (await page.locator('.zona.propia').boundingBox())!;
  await page.mouse.click(mia.x + mia.width / 2, mia.y + mia.height / 2);
  await expect(page.locator('.ficha h2')).toHaveText('Positivo de batería');
  const { eventos } = await exportar(page);
  expect(eventos[0]).toMatchObject({ tipo: 'correccion', sobre: { lamina: 'lam-bomba', componente: 'b30' }, propuesta: { campo: 'zona', valor: { componente: 'b30' } } });
});

test('en la lámina, cada línea se sigue de punta a punta y dice qué cable es', async ({ page }) => {
  const { cables, dibujo } = JSON.parse(readFileSync(join(EJEMPLOS, 'demo-inventado/circuitos/bomba-y-giro.json'), 'utf8')) as Circuito, codigos = new Map((JSON.parse(readFileSync(join(EJEMPLOS, 'demo-inventado/componentes.json'), 'utf8')).componentes as Pieza[]).map((p) => [p.id, p.codigo]));
  const sinMarca = new Set(['b30', 'b15', 'gnd1']);
  await page.getByRole('button', { name: 'Lámina', exact: true }).click();
  await page.locator('.lamina').waitFor();
  await page.waitForTimeout(PAUSA);
  for (const c of cables) {
    // La lámina de ejemplo es el mismo dibujo, corrido 40. Se toca de verdad, con el dedo: el toque no tiene que pasar a la ficha que se abre.
    const [x, y] = medioDeRuta(dibujo.rutas.find((r) => r.cable === c.id)!.puntos), hoja = (await page.locator('.lamina').first().boundingBox())!;
    await page.touchscreen.tap(hoja.x + (x + 40) * hoja.width / 890, hoja.y + (y + 40) * hoja.height / 1150);
    const ficha = page.locator('.ficha[data-elegido="linea"]'), puntas = [c.de.componente, c.a.componente], marcadas = puntas.filter((p) => !sinMarca.has(p));
    await expect(ficha, c.id).toBeVisible();
    expect((await ficha.locator('.hallazgo .cod').allTextContents()).sort(), c.id).toEqual(marcadas.map((p) => codigos.get(p)!).sort());
    await expect(ficha.getByRole('button', { name: 'Decir qué pieza es' }), c.id).toHaveCount(puntas.length - marcadas.length);
    // Entre la computadora y el sensor de giro hay dos cables: ahí muestra los dos, porque el dibujo solo no alcanza para saber cuál es.
    const iguales = cables.filter((k) => [k.de.componente, k.a.componente].sort().join() === [...puntas].sort().join()).length;
    if (marcadas.length === 2) await expect(ficha.locator('.cable'), c.id).toHaveCount(iguales);
    await page.getByLabel('Cerrar ficha').click();
    await page.waitForTimeout(PAUSA);
  }
});

test('una pieza sin marcar se marca sola desde la línea que llega a ella', async ({ page }) => {
  await page.getByRole('button', { name: 'Lámina', exact: true }).click();
  await page.locator('.lamina').waitFor();
  await page.waitForTimeout(PAUSA);
  const hoja = (await page.locator('.lamina').first().boundingBox())!;
  await page.touchscreen.tap(hoja.x + 170 * hoja.width / 890, hoja.y + 142 * hoja.height / 1150);
  await expect(page.locator('.ficha h2')).toHaveText('Línea que sale de F1');
  await page.getByRole('button', { name: 'Decir qué pieza es' }).click();
  await page.getByLabel('Buscar la pieza').fill('positivo de bat');
  await page.locator('.capa .hallazgo').first().click();
  await expect(page.locator('.ficha h2')).toHaveText('Línea de 30 a F1');
  await page.locator('.ficha .cable').click();
  await expect(page.locator('.ficha h2')).toHaveText('Cable rojo');
  await expect(page.locator('[data-cable="c1"]')).toHaveClass(/vivo/);
});

test('desde Carros se entra directo a comparar, y la cuenta baja con cada cable', async ({ page }) => {
  await pestana(page, 'Carros');
  const auto = page.locator('[data-auto="demo-inventado"]');
  await auto.getByRole('button', { name: 'Comparar con el diagrama (2 cables)' }).click();
  await page.locator('.capa').getByLabel('¿Cómo te llamas?').fill('Ñandú');
  await page.getByRole('button', { name: 'Empezar' }).click();
  await page.getByRole('button', { name: 'Coincide' }).click();
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await expect(page.locator('.lienzo .mundo')).toBeVisible();
  await pestana(page, 'Carros');
  await expect(auto).toContainText('Comparar con el diagrama (1 cable)');
});

test('revisión: compara los cables dudosos uno por uno y guarda quién lo dijo', async ({ page }) => {
  await tocarCable(page, 'c13');
  await page.getByRole('button', { name: 'Compararlo con la lámina' }).click();
  await page.locator('.capa').getByLabel('¿Cómo te llamas?').fill('Ñandú');
  await page.getByRole('button', { name: 'Empezar' }).click();
  await expect(page.locator('.revision .lienzo')).toHaveCount(2);
  await expect(page.locator('.revision')).toContainText('En la lámina está encendida la línea que une U1 con S2');
  await expect(page.locator('.cual')).toContainText('azul con raya amarilla');
  await page.getByRole('button', { name: 'Coincide' }).click();
  await expect(page.locator('.cual')).toContainText('sin color cargado');
  await page.locator('.revision').getByRole('button', { name: 'Está mal' }).click();
  await page.getByRole('group', { name: 'Color del cable' }).getByRole('button', { name: 'marrón' }).click();
  await page.getByRole('group', { name: 'Color de la raya' }).getByRole('button', { name: 'verde' }).click();
  await page.getByRole('button', { name: 'Lo vi en el auto' }).click();
  await page.locator('.capa').getByRole('button', { name: 'Guardar' }).click();
  await expect(page.locator('.capa')).toContainText('No queda ningún cable dudoso');
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await page.getByLabel('Cerrar ficha').click();
  const { eventos } = await exportar(page);
  expect(eventos.map((e) => [e.tipo, e.sobre?.cable])).toEqual([['confirmacion', 'c13'], ['correccion', 'c12']]);
  expect(eventos[1]!.propuesta).toMatchObject({ campo: 'color', valor: { base: 'BN', raya: 'GN' }, como: 'en_el_auto' });
});

test('buscar un corte: con el relé dañado, llega al relé en tres medidas o menos', async ({ page }) => {
  await tocarPieza(page, 'm1');
  await page.getByRole('button', { name: /No le llega corriente/ }).click();
  const paso = page.locator('.paso h3');
  let medidas = 0;
  // Hay corriente en todo lo que está antes del relé.
  while (await page.getByRole('button', { name: 'Sí hay' }).count()) {
    const donde = (await paso.textContent())!;
    await page.getByRole('button', { name: /K1, pin 87/.test(donde) ? 'No hay' : 'Sí hay' }).click();
    expect(++medidas).toBeLessThanOrEqual(3);
  }
  await expect(paso).toHaveText('K1, relé de la bomba');
  await page.getByRole('button', { name: 'Era esto: anotarlo' }).click();
  await expect(page.getByLabel('Cuál era la causa')).toHaveValue('K1, relé de la bomba');
});

test('atrás cierra la ficha y no sale de la app', async ({ page }) => {
  await tocarPieza(page, 's1');
  await page.goBack();
  await expect(page.locator('.ficha')).toHaveCount(0);
  await expect(page.locator('.lienzo')).toBeVisible();
  await pestana(page, 'Computadora');
  await page.locator('.pin').first().click();
  await page.goBack();
  await expect(page.locator('.ficha')).toHaveCount(0);
  await expect(page.locator('.conector')).toBeVisible();
});
