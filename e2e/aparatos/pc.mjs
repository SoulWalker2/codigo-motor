#!/usr/bin/env node
// El instalador de Windows, instalado y abierto de verdad: guardar, cerrar, volver a abrir y actualizar encima.
//
//   node e2e/aparatos/pc.mjs <instalador.exe> [<el mismo con un número de versión más alto>.exe]
//
// Corre en Windows, con un instalador hecho con «scripts/compilar-windows.sh prueba». Es para una PC vacía, como la de GitHub:
// deja archivos en Documentos y los borra al terminar.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { pdfDePrueba } from '../pdf-de-prueba.ts';
import { CAPTURAS, abrirNotas, esperar, exigir, hasta, paso, pestana, seguirEnUnPdf, terminar, unCarroConManual, versionQueDice } from './comun.mjs';

const [instalador, siguiente] = process.argv.slice(2);
if (!instalador || process.platform !== 'win32') { console.error('Uso, en Windows: node e2e/aparatos/pc.mjs <instalador.exe> [<versión siguiente>.exe]'); process.exit(2); }
const PUERTO = 9333, CARPETA = join(process.env.LOCALAPPDATA, 'Código Motor (prueba)'), PROGRAMA = join(CARPETA, 'codigo-motor.exe');

const ps = (guion) => spawnSync('powershell', ['-NoProfile', '-Command', guion], { encoding: 'utf8' }).stdout.trim();
const DOCUMENTOS = ps("[Environment]::GetFolderPath('MyDocuments')"), AJENA = join(DOCUMENTOS, 'respaldo-taller.vwnotas'), COPIA = join(DOCUMENTOS, 'respaldo-taller-2.vwnotas');
const copias = () => (existsSync(DOCUMENTOS) ? readdirSync(DOCUMENTOS) : []).filter((n) => n.startsWith('respaldo-taller'));
const instalar = (exe) => { const r = spawnSync(exe, ['/S']); exigir(r.status === 0, `El instalador terminó con ${r.status}`); };
const pantalla = (nombre) => ps(`Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[System.Windows.Forms.SystemInformation]::VirtualScreen; $i=New-Object System.Drawing.Bitmap $b.Width,$b.Height; [System.Drawing.Graphics]::FromImage($i).CopyFromScreen($b.Location,[System.Drawing.Point]::Empty,$b.Size); $i.Save('${join(CAPTURAS, `pc-${nombre}.png`)}')`);
const corriendo = () => ps("(Get-Process codigo-motor -ErrorAction SilentlyContinue).Count") > 0;

// Para manejar la ventana desde afuera hay que pedirle a WebView2 que abra un puerto. Con una variable alcanza, salvo que se corra
// como administrador, que es el caso de GitHub: ahí la ignora y hay que dejarlo escrito en el registro.
const PEDIDO = `--remote-debugging-port=${PUERTO}`, REGISTRO = ['HKLM', 'HKCU'].map((r) => `${r}\\Software\\Policies\\Microsoft\\Edge\\WebView2\\AdditionalBrowserArguments`);
for (const r of REGISTRO) spawnSync('reg', ['add', r, '/v', 'codigo-motor.exe', '/t', 'REG_SZ', '/d', PEDIDO, '/f']);
process.on('exit', () => { for (const r of REGISTRO) spawnSync('reg', ['delete', r, '/v', 'codigo-motor.exe', '/f']); });

let page, navegador;
async function abrir() {
  spawn(PROGRAMA, [], { detached: true, stdio: 'ignore', env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: PEDIDO } }).unref();
  navegador = await hasta('la ventana abre', () => chromium.connectOverCDP(`http://127.0.0.1:${PUERTO}`), 60);
  page = await hasta('aparece la página', () => navegador.contexts()[0]?.pages()[0], 30);
  await page.locator('.nav').waitFor({ timeout: 60_000 });
}
/** Como la X de la ventana: se le pide que cierre, no se la mata. */
async function cerrar() {
  ps('Get-Process codigo-motor | ForEach-Object { [void]$_.CloseMainWindow() }');
  await hasta('el programa termina', () => !corriendo(), 20);
  await navegador.close().catch(() => {});
  await esperar(1500);
}
const notas = async () => { await pestana(page, 'Notas'); return page.locator('.nota').allInnerTexts(); };
const conFoto = { alFallar: async () => { pantalla(`falla-${Date.now()}`); console.log(ps("(Get-CimInstance Win32_Process -Filter \"Name='msedgewebview2.exe'\" | Select-Object -First 1).CommandLine").slice(0, 1500)); } };

// ------------------------------------------------------------------------------------------------

if (copias().length) { console.error(`✘ En ${DOCUMENTOS} hay copias de seguridad que pueden ser de verdad. Esta prueba es para una PC vacía.`); process.exit(2); }
// Como si antes hubiera habido otra instalación: esa copia puede ser lo único que quedó de sus notas.
const LO_AJENO = 'la copia de una instalación anterior';
writeFileSync(AJENA, LO_AJENO);
await paso('Se instala sin pedir administrador', () => { instalar(instalador); exigir(existsSync(PROGRAMA), `No está en ${CARPETA}: ${existsSync(CARPETA) ? readdirSync(CARPETA) : 'no hay carpeta'}`); return CARPETA.replace(process.env.LOCALAPPDATA, '%LOCALAPPDATA%'); }, { imprescindible: true });
await paso('Abre', async () => { await abrir(); pantalla('1-carros'); exigir(page.url().startsWith('https://tauri.localhost'), page.url());
  // En una portátil chica, lo de abajo no puede quedar detrás de la barra de Windows. Una ventana agrandada se pasa unos píxeles por cada lado.
  const [alto, hay] = await page.evaluate(() => [outerHeight, screen.availHeight]);
  exigir(alto <= hay + 20, `La ventana mide ${alto} de alto y entran ${hay}`);
  return page.evaluate(() => /Edg\/[\d.]+/.exec(navigator.userAgent)[0]);
}, { imprescindible: true, ...conFoto });

await paso('Guarda una medida, con la ficha al lado del dibujo', async () => {
  await page.locator('[data-auto="demo-inventado"] .btn.lleno').first().click();
  await page.locator('.lienzo .mundo').waitFor();
  await page.locator('[data-pieza="s1"]').first().click();
  const prueba = page.locator('[data-prueba="s1-alimentacion"]');
  if (!(await prueba.locator('.dentro').count())) await prueba.locator('> button').click();
  await prueba.locator('.campo').fill('4,97');
  await prueba.getByRole('button', { name: 'Guardar' }).click();
  await page.locator('.veredicto').waitFor();
  pantalla('2-circuito');
  exigir((await page.locator('.veredicto').innerText()).includes('dentro'), 'No dijo que está dentro');
}, { imprescindible: true, ...conFoto });

await paso('Escribe la copia en Documentos apenas se guarda la nota', async () => {
  await hasta('aparece la copia', () => existsSync(COPIA), 20);
  const eventos = abrirNotas(readFileSync(COPIA));
  exigir(eventos.length === 1 && eventos[0].equipo === 'pc', JSON.stringify(eventos));
  exigir(readFileSync(AJENA, 'utf8') === LO_AJENO, 'Pisó la copia de otra instalación');
  return 'al lado de una que ya estaba';
}, conFoto);

await paso('Exportar pregunta dónde guardar, y guarda ahí', async () => {
  await pestana(page, 'Notas');
  await page.getByRole('button', { name: 'Exportar para la IA' }).click();
  await page.getByRole('button', { name: 'Guardar el archivo' }).click();
  await esperar(4000); pantalla('3-guardar');
  const destino = join(DOCUMENTOS, 'exportado-de-prueba.vwnotas');
  rmSync(destino, { force: true });
  ps(`Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait('${destino}{ENTER}')`);
  await hasta('aparece el archivo', () => existsSync(destino), 20);
  exigir(abrirNotas(readFileSync(destino)).length === 1, 'El archivo no tiene la nota');
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
}, conFoto);

await paso('Se cierra y al volver la nota sigue', async () => {
  await cerrar(); await abrir();
  const n = await notas();
  exigir(n.length === 1 && n[0].includes('4,97 V'), `Hay ${n.length} notas`);
}, { imprescindible: true, ...conFoto });

await paso('Abre un PDF, lee lo que dice y sigue un cable de una hoja a la otra', async () => { await seguirEnUnPdf(page, pdfDePrueba()); pantalla('4-pdf'); }, conFoto);

if (siguiente) await paso('La versión siguiente se instala encima y las notas siguen', async () => {
  const antes = await versionQueDice(page), habia = (await notas()).length;
  await cerrar(); instalar(siguiente); await abrir();
  const despues = await versionQueDice(page), n = await notas();
  exigir(despues !== antes, `Sigue diciendo ${despues}`);
  exigir(n.length === habia && n.some((t) => t.includes('4,97 V')), `Había ${habia} notas y después de actualizar hay ${n.length}`);
  return `${antes} → ${despues}`;
}, conFoto);

await paso('La copia siguiente reemplaza la suya, y la de otra instalación queda como estaba', async () => {
  const antes = statSync(COPIA).mtimeMs;
  await pestana(page, 'Carros');
  await page.getByRole('button', { name: 'Ajustes y copia de seguridad' }).click();
  await page.getByRole('button', { name: 'Hacer una copia ahora' }).click();
  await hasta('la reemplaza', () => statSync(COPIA).mtimeMs !== antes, 20);
  exigir(copias().length === 2 && readFileSync(AJENA, 'utf8') === LO_AJENO, copias().join(', '));
  exigir(abrirNotas(readFileSync(COPIA)).length >= 1, 'La copia nueva no tiene la nota');
}, conFoto);

await paso('Un carro con el manual entero: la lista, una pieza con sus cables y un pin', async () => { const nota = await unCarroConManual(page); pantalla('5-manual'); return nota; }, conFoto);

await paso('Se desinstala y la copia de las notas queda', async () => {
  await cerrar();
  spawnSync(join(CARPETA, 'uninstall.exe'), ['/S']);
  await hasta('se va el programa', () => !existsSync(PROGRAMA), 30);
  exigir(existsSync(COPIA), 'Se borró la copia de Documentos');
}, conFoto);
for (const n of copias()) rmSync(join(DOCUMENTOS, n), { force: true });
terminar();
