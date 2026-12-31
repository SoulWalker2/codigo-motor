#!/usr/bin/env node
// Junta la vista previa en un solo archivo HTML, con todo adentro.
//
//   npm run build:muestra      deja salida/vista-previa.html

import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const RAIZ = join(import.meta.dirname, '..'), ORIGEN = join(RAIZ, 'dist-muestra');
const archivo = (ext) => { const f = readdirSync(join(ORIGEN, 'assets')).filter((x) => x.endsWith(ext)); if (f.length !== 1) throw new Error(`Esperaba un solo ${ext} y hay ${f.length}`); return readFileSync(join(ORIGEN, 'assets', f[0]), 'utf8'); };
const icono = Buffer.from(readFileSync(join(RAIZ, 'public/icono.svg'))).toString('base64');

const html = `<!DOCTYPE html>
<html lang="es" translate="no">
<head>
<meta charset="utf-8">
<title>Código Motor</title>
<meta name="claude:search" content="App para un taller mecánico: se toca un cable o una pieza de un circuito eléctrico de auto y se ve qué es, a dónde va y cuánto debe medir con el tester. Dibujo del circuito con cables de colores que se sigue de punta a punta, fichas de piezas, computadora del motor con sus pines, búsqueda de cortes y notas. Trae un auto inventado para practicar. De día se ve como un tester, de color hueso, y de noche como el tablero de un auto.">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">
<meta name="theme-color" content="#2E3439">
<link rel="icon" href="data:image/svg+xml;base64,${icono}">
<style>
${archivo('.css').replaceAll('</style', '<\\/style')}
</style>
</head>
<body>
<div id="app"></div>
<script type="module">
${archivo('.js').replaceAll('</script', '<\\/script').replaceAll('<!--', '<\\!--')}
</script>
</body>
</html>
`;
mkdirSync(join(RAIZ, 'salida'), { recursive: true });
writeFileSync(join(RAIZ, 'salida/vista-previa.html'), html);
console.log(`✔ salida/vista-previa.html (${Math.round(html.length / 1024)} kB)`);
