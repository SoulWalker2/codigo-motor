// Las letras de cada estilo, metidas en el CSS para que funcionen sin internet. Todas con licencia libre (OFL).
import { readFileSync } from 'node:fs';
const f = (paquete, archivo) => readFileSync(new URL(`node_modules/${paquete}/files/${archivo}`, import.meta.url)).toString('base64');
const una = (familia, peso, paquete, archivo, mas = '') => `@font-face{font-family:"${familia}";font-weight:${peso};font-style:normal;font-display:block;${mas}src:url(data:font/woff2;base64,${f(paquete, archivo)}) format("woff2")}`;
const varias = (familia, paquete, corto, pesos) => pesos.map((p) => una(familia, p, `@fontsource/${paquete}`, `${corto}-latin-${p}-normal.woff2`)).join('\n');
export const LETRAS = {
  b: [varias('Saira', 'saira', 'saira', [500, 600, 700]), varias('Saira Condensed', 'saira-condensed', 'saira-condensed', [500, 600, 700])],
  c: [varias('B612', 'b612', 'b612', [400, 700]), varias('B612 Mono', 'b612-mono', 'b612-mono', [400, 700]),
    `@font-face{font-family:"DSEG7";font-weight:700;src:url(data:font/woff2;base64,${readFileSync(new URL('node_modules/dseg/fonts/DSEG7-Classic/DSEG7Classic-Bold.woff2', import.meta.url)).toString('base64')}) format("woff2");unicode-range:U+30-39,U+2D,U+2E}`],
  d: [varias('IBM Plex Sans Condensed', 'ibm-plex-sans-condensed', 'ibm-plex-sans-condensed', [500, 600, 700]), varias('IBM Plex Mono', 'ibm-plex-mono', 'ibm-plex-mono', [500, 600])],
  e: [...[600, 700].map((p) => `@font-face{font-family:"Codigo Slab";font-weight:${p};font-style:normal;font-display:block;src:url(data:font/woff2;base64,${readFileSync(new URL(`salida/codigo-slab-${p}.woff2`, import.meta.url)).toString('base64')}) format("woff2")}`), varias('Libre Franklin', 'libre-franklin', 'libre-franklin', [500, 600, 700])],
  f: [una('Archivo', '100 900', '@fontsource-variable/archivo', 'archivo-latin-standard-normal.woff2', 'font-stretch:62% 125%;')],
  g: [varias('National Park', 'national-park', 'national-park', [500, 600, 700, 800])],
  h: [varias('Figtree', 'figtree', 'figtree', [500, 600, 700, 800])],
};
export const letras = (cuales = 'bcdefgh') => [...cuales].flatMap((c) => LETRAS[c] ?? []).join('\n');
