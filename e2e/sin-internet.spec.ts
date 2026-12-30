// Fase 0: la web instalable abre sin internet después de la primera visita, y al actualizarse no pierde las notas.
import { spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { servir } from '../scripts/servir.mjs';
import { abrirAuto, medir, paquete, pestana, tocarPieza } from './ayudas';

const RUTA = '/punta-a-punta/';
const RAIZ = join(import.meta.dirname, '..');

function compilar(version: string): string {
  const salida = mkdtempSync(join(tmpdir(), `web-${version}-`));
  const r = spawnSync('npx', ['vite', 'build', '--mode', 'web', '--outDir', salida, '--emptyOutDir'], { cwd: RAIZ, encoding: 'utf8', shell: process.platform === 'win32', env: { ...process.env, VERSION_DE_PRUEBA: version, RUTA_WEB: RUTA } });
  if (r.status !== 0) throw new Error(r.stderr);
  return salida;
}

test('abre en modo avión, guarda ahí mismo, y después de actualizarse la nota sigue', async ({ browser }) => {
  test.setTimeout(120_000);
  const [v1, v2] = [compilar('0.0.1'), compilar('0.0.2')];
  let cual = v1;
  let servidor = await servir(() => cual, 0, RUTA);
  const { puerto } = servidor, direccion = `http://localhost:${puerto}${RUTA}`;
  const contexto = await browser.newContext(), page = await contexto.newPage();
  const version = async () => {
    await pestana(page, 'Carros');
    await page.getByRole('button', { name: 'Ajustes y copia de seguridad' }).click();
    const t = await page.locator('.capa').innerText();
    await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
    return /Versión (\d+\.\d+\.\d+)/.exec(t)?.[1];
  };

  await page.goto(direccion);
  await page.locator('.nav').waitFor();
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  expect(await version()).toBe('0.0.1');

  // Modo avión de verdad: sin red y con el servidor apagado.
  await contexto.setOffline(true);
  await servidor.cerrar();
  await page.goto(direccion);
  await page.locator('.nav').waitFor();
  for (const p of ['demo-inventado', 'fox-16-2005']) {
    await pestana(page, 'Carros');
    await page.locator('[data-prueba="abrir-archivo"]').setInputFiles(paquete(p));
    await page.locator('.lienzo .mundo').waitFor();
  }
  await pestana(page, 'Carros');
  await abrirAuto(page);
  await tocarPieza(page, 's1');
  await medir(page, 's1-alimentacion', '4,97');
  await expect(page.locator('.veredicto')).toContainText('dentro');

  // Vuelve internet y hay una versión nueva.
  cual = v2;
  servidor = await servir(() => cual, puerto, RUTA);
  await contexto.setOffline(false);
  await expect(async () => {
    await page.goto(direccion);
    await page.locator('.nav').waitFor();
    expect(await version()).toBe('0.0.2');
  }).toPass({ timeout: 40_000, intervals: [1000] });
  await pestana(page, 'Notas');
  await expect(page.locator('.nota')).toHaveCount(1);
  await expect(page.locator('.nota .valor')).toContainText('4,97 V');
  await contexto.close();
  await servidor.cerrar();
});
