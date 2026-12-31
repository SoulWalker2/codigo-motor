#!/usr/bin/env node
// Dibuja el ícono de la app y lo escribe en todos los lugares donde hace falta: web, Android y Windows.
// Es un cable verde y amarillo que va de un borne a otro y dibuja la M de «motor».
//
//   node herramientas/iconos.mjs
//
// En la nube, CHROME_PATH dice qué navegador usar.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { chromium } from '@playwright/test';

const RAIZ = join(import.meta.dirname, '..'), FONDO = '#10161A', CLARO = '#EEF3F5';
const CABLE = 'M140 350V146L256 256L372 146V350', BORNES = [[140, 350], [372, 350]];
const escribir = (ruta, que) => { mkdirSync(dirname(join(RAIZ, ruta)), { recursive: true }); writeFileSync(join(RAIZ, ruta), que); console.log(`✔ ${ruta}`); };

/** Las capas del cable, de abajo hacia arriba, y el borne. En chico va sin borde y más grueso: si no, se empasta. */
const NORMAL = { capas: [[CLARO, 70], ['#1E8E3E', 52], ['#F5C800', 18]], radio: 46, trazo: 24 };
const CHICO = { capas: [['#2BA84F', 76], ['#F5C800', 28]], radio: 46, trazo: 34 };

function svg(fondo, { capas, radio, trazo } = NORMAL, caja = '0 0 512 512') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${caja}">
  ${fondo}
  <g fill="none" stroke-linejoin="round">
${capas.map(([color, ancho]) => `    <path d="${CABLE}" stroke="${color}" stroke-width="${ancho}"/>`).join('\n')}
  </g>
  <g fill="${FONDO}" stroke="${CLARO}" stroke-width="${trazo}">${BORNES.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${radio}"/>`).join('')}</g>
</svg>
`;
}
const ENTERO = `<rect width="512" height="512" fill="${FONDO}"/>`, REDONDEADO = `<rect x="32" y="32" width="448" height="448" rx="96" fill="${FONDO}"/>`;
/** Para Windows, sin el margen que piden los demás: en la barra de tareas queda más grande. */
const deWindows = (tamano) => svg(REDONDEADO, tamano <= 32 ? CHICO : NORMAL, '32 32 448 448');

/** Android recorta el ícono con la forma de cada marca: el dibujo va dentro de los 66 del centro, de 108. */
const deAndroid = (partes) => `<?xml version="1.0" encoding="utf-8"?>
<!-- Lo escribe herramientas/iconos.mjs. No se edita a mano. -->
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp" android:viewportWidth="688" android:viewportHeight="688">
    <group android:translateX="88" android:translateY="88">
${partes.map((p) => `        <path ${Object.entries(p).map(([k, v]) => `android:${k}="${v}"`).join(' ')} />`).join('\n')}
    </group>
</vector>
`;
const circulo = ([x, y], r) => `M${x - r},${y}a${r},${r} 0,1 1,${2 * r} 0a${r},${r} 0,1 1,${-2 * r} 0`;

/** Un .ico es una lista de PNG con un encabezado: desde Windows Vista se aceptan así. */
function ico(imagenes) {
  const cabeza = Buffer.alloc(6 + 16 * imagenes.length);
  cabeza.writeUInt16LE(1, 2); cabeza.writeUInt16LE(imagenes.length, 4);
  let donde = cabeza.length;
  imagenes.forEach(({ tamano, png }, i) => {
    const en = 6 + 16 * i;
    cabeza.writeUInt8(tamano % 256, en); cabeza.writeUInt8(tamano % 256, en + 1);
    cabeza.writeUInt16LE(1, en + 4); cabeza.writeUInt16LE(32, en + 6);
    cabeza.writeUInt32LE(png.length, en + 8); cabeza.writeUInt32LE(donde, en + 12);
    donde += png.length;
  });
  return Buffer.concat([cabeza, ...imagenes.map((i) => i.png)]);
}

const navegador = await chromium.launch({ executablePath: process.env.CHROME_PATH }), page = await navegador.newPage();
async function png(dibujo, tamano) {
  await page.setViewportSize({ width: tamano, height: tamano });
  await page.setContent(`<style>*{margin:0}svg{display:block;width:${tamano}px;height:${tamano}px}</style>${dibujo}`);
  return page.screenshot({ omitBackground: true });
}

escribir('assets/icono.svg', svg(ENTERO));
escribir('public/icono.svg', svg(REDONDEADO));
for (const t of [192, 512]) escribir(`public/icono-${t}.png`, await png(svg(REDONDEADO), t));
escribir('public/icono-recortable-512.png', await png(svg(ENTERO), 512));

for (const [nombre, t] of [['32x32', 32], ['128x128', 128], ['128x128@2x', 256]]) escribir(`src-tauri/icons/${nombre}.png`, await png(deWindows(t), t));
const tamanos = [];
for (const t of [16, 24, 32, 48, 64, 128, 256]) tamanos.push({ tamano: t, png: await png(deWindows(t), t) });
escribir('src-tauri/icons/icon.ico', ico(tamanos));

escribir('android/app/src/main/res/drawable/icono_frente.xml', deAndroid([
  ...NORMAL.capas.map(([color, ancho]) => ({ pathData: CABLE, strokeColor: color, strokeWidth: ancho, strokeLineJoin: 'round' })),
  ...BORNES.map((b) => ({ pathData: circulo(b, NORMAL.radio), fillColor: FONDO, strokeColor: CLARO, strokeWidth: NORMAL.trazo })),
]));
// Android lo tiñe del color que elija la persona: el cable termina donde empieza el borne, para que no se vea por adentro.
const [, baja] = BORNES[0];
escribir('android/app/src/main/res/drawable/icono_un_color.xml', deAndroid([
  { pathData: CABLE.replaceAll(`${baja}`, `${baja - NORMAL.radio}`), strokeColor: '#FFFFFF', strokeWidth: 44, strokeLineJoin: 'round' },
  ...BORNES.map((b) => ({ pathData: circulo(b, NORMAL.radio), strokeColor: '#FFFFFF', strokeWidth: NORMAL.trazo })),
]));
await navegador.close();
