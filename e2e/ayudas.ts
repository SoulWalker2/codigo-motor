import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { expect, type Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import { validarNotas } from '../datos/validar.mjs';
import { empaquetar } from '../scripts/empaquetar.mjs';
import type { Evento } from '../src/dominio/tipos';

export const EJEMPLOS = join(import.meta.dirname, '../datos/ejemplos');
export const PAUSA = 260; // lo que tarda en acomodarse la ficha

export async function abrir(page: Page): Promise<void> {
  page.on('pageerror', (e) => { throw e; });
  await page.goto('/');
  await page.locator('.nav').waitFor();
}

export async function abrirAuto(page: Page, id = 'demo-inventado'): Promise<void> {
  await page.locator(`[data-auto="${id}"] .btn.lleno`).first().click();
  await page.locator('.lienzo .mundo').waitFor();
  await page.waitForTimeout(PAUSA);
}

export const pestana = (page: Page, nombre: string) => page.locator('.nav').getByRole('button', { name: nombre, exact: true }).click();

/** Al cerrar una ficha, el dibujo vuelve a su lugar en el cuadro siguiente. Una persona no llega a tocar antes. La prueba, a veces, sí. */
const quieto = (page: Page) => page.evaluate(() => new Promise<void>((listo) => { requestAnimationFrame(() => requestAnimationFrame(() => listo())); }));

/** Toca una pieza del dibujo, como lo haría un dedo: en el medio. */
export async function tocarPieza(page: Page, id: string): Promise<void> {
  await quieto(page);
  const c = (await page.locator(`[data-pieza="${id}"]`).first().boundingBox())!;
  await page.mouse.click(c.x + c.width / 2, c.y + c.height / 2);
  await expect(page.locator('.ficha')).toBeVisible();
  await page.waitForTimeout(PAUSA);
}

export async function tocarCable(page: Page, id: string): Promise<void> {
  await quieto(page);
  const [x, y] = await medioDelCable(page, id);
  await page.mouse.click(x, y);
  await expect(page.locator('.ficha')).toBeVisible();
  await page.waitForTimeout(PAUSA);
}

/** El medio del tramo más largo de un cable, en píxeles de pantalla. */
export const medioDelCable = (page: Page, id: string): Promise<[number, number]> => page.locator(`[data-cable="${id}"] .borde`).first().evaluate((el) => {
  const p = el as unknown as SVGPathElement, pts = p.getAttribute('d')!.slice(1).split('L').map((t) => t.split(' ').map(Number) as [number, number]);
  let mejor: [number, number] = pts[0]!, largo = -1;
  for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1]!, pts[i]!], l = Math.hypot(a[0] - b[0], a[1] - b[1]); if (l > largo) { largo = l; mejor = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; } }
  const m = p.getScreenCTM()!;
  return [mejor[0] * m.a + m.e, mejor[1] * m.d + m.f];
});

export async function medir(page: Page, prueba: string, valor: string): Promise<void> {
  const b = page.locator(`[data-prueba="${prueba}"]`);
  if (!(await b.locator('.dentro').count())) await b.locator('> button').click();
  await b.locator('.campo').fill(valor);
  await b.getByRole('button', { name: 'Guardar' }).click();
}

export const paquete = (carpeta: string, nombre = 'paquete.vwpack') => ({ name: nombre, mimeType: 'application/octet-stream', buffer: Buffer.from(empaquetar(join(EJEMPLOS, carpeta))) });

/** Una foto de verdad, hecha en el navegador: un rectángulo de color con un número. */
export async function foto(page: Page, texto: string, ancho = 2400, alto = 1600) {
  const url = await page.evaluate(({ texto, ancho, alto }) => {
    const c = Object.assign(document.createElement('canvas'), { width: ancho, height: alto }), x = c.getContext('2d')!;
    x.fillStyle = '#35506b'; x.fillRect(0, 0, ancho, alto); x.fillStyle = '#fff'; x.font = '200px sans-serif'; x.fillText(texto, 100, 400);
    return c.toDataURL('image/jpeg', 0.9);
  }, { texto, ancho, alto });
  return { name: `${texto}.jpg`, mimeType: 'image/jpeg', buffer: Buffer.from(url.split(',')[1]!, 'base64') };
}

/** Exporta desde Notas y devuelve lo que salió, ya revisado con el validador de la PC. */
export async function exportar(page: Page): Promise<{ archivo: Buffer; eventos: Evento[]; nombres: string[]; resumen: string }> {
  await pestana(page, 'Notas');
  await page.getByRole('button', { name: 'Exportar para la IA' }).click();
  const bajada = page.waitForEvent('download');
  await page.getByRole('button', { name: /(Mandar|Guardar) el archivo/ }).click();
  const archivo = readFileSync((await (await bajada).path())!), partes = unzipSync(new Uint8Array(archivo));
  const carpeta = mkdtempSync(join(tmpdir(), 'notas-'));
  for (const [r, d] of Object.entries(partes)) { mkdirSync(dirname(join(carpeta, r)), { recursive: true }); writeFileSync(join(carpeta, r), d); }
  const { errores, eventos } = validarNotas(join(carpeta, 'eventos.jsonl'));
  expect(errores).toEqual([]);
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  return { archivo, eventos, nombres: Object.keys(partes).sort(), resumen: new TextDecoder().decode(partes['resumen.md']) };
}
