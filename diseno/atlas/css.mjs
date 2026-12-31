// El CSS de cada estilo, entero: sus letras, lo compartido y lo propio. Los finales (1, 2 y 3) suman lo que comparten entre ellos.
import { readFileSync } from 'node:fs';
import { letras } from './letras.mjs';
const hoja = (n) => readFileSync(new URL(`estilos/${n}.css`, import.meta.url), 'utf8');
export const FINALES = '123';
/** Los que se muestran de noche si nadie dice otra cosa. */
export const OSCUROS = 'bd3';
export const css = (l) => (l === 'a' ? '' : [letras(FINALES.includes(l) ? 'c' : l), hoja('comun'), ...(FINALES.includes(l) ? [hoja('final')] : []), hoja(l)].join('\n'));
export const todo = () => [letras(), ...['comun', ...'bcdefgh', 'final', ...FINALES].map(hoja)].join('\n');
/** Lo que se puede cambiar por separado en un final. */
export const PIEZAS = ['lectura', 'cable', 'pines', 'barra'];
/** Lo que se corre en la página para prender un estilo. */
export const prender = ([l, hojas, finales]) => { document.addEventListener('DOMContentLoaded', () => { const d = document.documentElement.dataset; if (l !== 'a') d.estilo = l; if (finales.includes(l)) { d.final = ''; for (const x of ['lectura', 'cable', 'pines', 'barra']) d[x] = l; } const s = document.createElement('style'); s.textContent = hojas; document.head.append(s); }); };
