import { mkdirSync, writeFileSync } from 'node:fs';
import { COLORES, LOGOS, icono, deUnColor } from './logos.mjs';
mkdirSync('salida/subir', { recursive: true });
const limpio = (s) => s.replace(' style="isolation:isolate"', '').replace(' style="mix-blend-mode:multiply"', '');
for (const l of LOGOS) { writeFileSync(`salida/subir/${l.id}.svg`, limpio(icono(l, { radio: 0 }))); writeFileSync(`salida/subir/${l.id}-uno.svg`, deUnColor(l, '#10161A', '#FFFFFF')); }
for (const l of COLORES) writeFileSync(`salida/subir/${l.id}.svg`, icono(l, { radio: 0 }));
