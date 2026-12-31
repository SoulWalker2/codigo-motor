#!/usr/bin/env node
// Dibuja el ícono de la app y lo escribe en todos los lugares donde hace falta: web, Android, Windows y las pantallas.
// Es la luz de motor del tablero, con la M recortada adentro. La persona la eligió el 31/12/2026, en naranja y en un solo color.
//
//   node herramientas/iconos.mjs
//
// En la nube, CHROME_PATH dice qué navegador usar.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { chromium } from '@playwright/test';

const RAIZ = join(import.meta.dirname, '..'), FONDO = '#0A0C0E', NARANJA = '#FFA319';
const escribir = (ruta, que) => { mkdirSync(dirname(join(RAIZ, ruta)), { recursive: true }); writeFileSync(join(RAIZ, ruta), que); console.log(`✔ ${ruta}`); };
const n = (x) => String(Math.round(x * 100) / 100);

/** Un rectángulo de puntas redondas, escrito como trazo: los dibujos de Android no tienen rectángulos. */
const caja = (x, y, w, h, r = 0) => (r ? `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z` : `M${x} ${y}h${w}v${h}h${-w}z`);

/** El borde de una línea gruesa con las esquinas en punta. Sirve de agujero: Android tampoco sabe recortar con una máscara. */
function contorno(puntos, ancho) {
  const lado = (s) => {
    const rectas = puntos.slice(1).map((b, i) => { const a = puntos[i], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), k = s * ancho / 2 / l; return { x: a[0] - dy * k, y: a[1] + dx * k, dx, dy }; });
    const cruce = (p, q) => { const t = ((q.x - p.x) * q.dy - (q.y - p.y) * q.dx) / (p.dx * q.dy - p.dy * q.dx); return [p.x + p.dx * t, p.y + p.dy * t]; };
    const ultima = rectas.at(-1);
    return [[rectas[0].x, rectas[0].y], ...rectas.slice(1).map((q, i) => cruce(rectas[i], q)), [ultima.x + ultima.dx, ultima.y + ultima.dy]];
  };
  return `M${[...lado(1), ...lado(-1).reverse()].map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}z`;
}

/** Las partes del motor. La última es el bloque, con la M de agujero. `grueso` es el de la M: en chico va más ancha para que no se tape. */
const motor = (grueso = 35) => [
  caja(170, 116, 156, 42, 11), caja(225, 150, 46, 50), caja(108, 268, 50, 42), caja(82, 224, 38, 134, 13), caja(368, 272, 40, 44), caja(394, 224, 40, 146, 14),
  `M148 212a22 22 0 0 1 22 -22h158a22 22 0 0 1 16 7l27 30a22 22 0 0 1 6 15v112a22 22 0 0 1 -6 15l-24 26a22 22 0 0 1 -16 7h-141a22 22 0 0 1 -16 -7l-16 -18a22 22 0 0 1 -6 -15z${contorno([[196, 358], [196, 248], [257, 308], [318, 248], [318, 358]], grueso)}`,
];
/** El motor entero, agrandado o achicado desde el medio. */
const dibujo = (color, { escala = 1, grueso } = {}) => `<g fill="${color}" fill-rule="evenodd"${escala === 1 ? '' : ` transform="translate(256 256) scale(${escala}) translate(-258 -251)"`}>${motor(grueso).map((d) => `<path d="${d}"/>`).join('')}</g>`;
const svg = (dentro, vista = '0 0 512 512') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vista}">${dentro}</svg>\n`;
const ENTERO = `<rect width="512" height="512" fill="${FONDO}"/>`, REDONDEADO = `<rect x="32" y="32" width="448" height="448" rx="96" fill="${FONDO}"/>`;
/** Para Windows, sin el margen que piden los demás: en la barra de tareas queda más grande. En los tamaños de lista, más todavía. */
const deWindows = (tamano) => svg(REDONDEADO + dibujo(NARANJA, tamano <= 32 ? { escala: 1.18, grueso: 40 } : { escala: 1.04 }), '32 32 448 448');

/** Android recorta el ícono con la forma de cada marca: el dibujo va dentro de los 66 del centro, de 108. */
const deAndroid = (color) => `<?xml version="1.0" encoding="utf-8"?>
<!-- Lo escribe herramientas/iconos.mjs. No se edita a mano. -->
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp" android:viewportWidth="688" android:viewportHeight="688">
    <group android:translateX="86" android:translateY="93" android:pivotX="258" android:pivotY="251" android:scaleX="0.92" android:scaleY="0.92">
${motor().map((d) => `        <path android:fillColor="${color}" android:fillType="evenOdd" android:pathData="${d}" />`).join('\n')}
    </group>
</vector>
`;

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

escribir('assets/icono.svg', svg(ENTERO + dibujo(NARANJA, { escala: 0.92 })));
// El logo suelto, sin fondo, en sus dos versiones. En un color toma el de la letra que tenga alrededor.
escribir('assets/logo-naranja.svg', svg(dibujo(NARANJA), '76 110 364 282'));
escribir('assets/logo-un-color.svg', svg(dibujo('currentColor'), '76 110 364 282'));
// La luz que se prende y se apaga en las pantallas: src/estilos/app.css la usa de molde y le pone el color.
escribir('src/estilos/luz-motor.svg', svg(dibujo('#000'), '76 110 364 282'));
escribir('public/icono.svg', svg(REDONDEADO + dibujo(NARANJA, { escala: 0.98 })));
for (const t of [192, 512]) escribir(`public/icono-${t}.png`, await png(svg(REDONDEADO + dibujo(NARANJA, { escala: 0.98 })), t));
escribir('public/icono-recortable-512.png', await png(svg(ENTERO + dibujo(NARANJA, { escala: 0.92 })), 512));

for (const [nombre, t] of [['32x32', 32], ['128x128', 128], ['128x128@2x', 256]]) escribir(`src-tauri/icons/${nombre}.png`, await png(deWindows(t), t));
const tamanos = [];
for (const t of [16, 24, 32, 48, 64, 128, 256]) tamanos.push({ tamano: t, png: await png(deWindows(t), t) });
escribir('src-tauri/icons/icon.ico', ico(tamanos));

escribir('android/app/src/main/res/drawable/icono_frente.xml', deAndroid(NARANJA));
// Con los íconos del color del fondo de pantalla (Android 13 o más), Android usa este y lo tiñe.
escribir('android/app/src/main/res/drawable/icono_un_color.xml', deAndroid('#FFFFFF'));
await navegador.close();
