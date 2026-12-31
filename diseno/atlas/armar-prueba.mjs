// La app de verdad, con una barra arriba para cambiarle el estilo. Sale de la vista previa: npm run build:muestra && node armar-prueba.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { letras } from './letras.mjs';
const aqui = (r) => new URL(r, import.meta.url), css = (l) => readFileSync(aqui(`estilos/${l}.css`), 'utf8');
const ESTILOS = [['a', 'Taller', '#10161A', '#FFFFFF'], ['b', 'Tablero', '#0F1A33', '#9CC2FF'], ['c', 'Tester', '#CBD8B6', '#17200F'], ['d', 'Plano', '#0F4678', '#FFFFFF'], ['e', 'Resaltador', '#E4FA1E', '#101315'], ['f', 'Señal', '#FFC414', '#111111'], ['g', 'Chapa', '#B9C2C7', '#14181A'], ['h', 'Suave', '#00756A', '#FFFFFF']];
const barra = `
:root{--barra:calc(54px + env(safe-area-inset-top,0px))}
#app{position:fixed;inset:var(--barra) 0 0 0;height:auto;contain:layout paint}
.elegir-estilo{position:fixed;inset:0 0 auto 0;z-index:100;height:var(--barra);padding:env(safe-area-inset-top,0px) 6px 0;background:#000;display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:4px;align-items:center;font:700 19px/1 "Barlow",system-ui,sans-serif}
.elegir-estilo button{height:44px;border-radius:8px;display:grid;place-items:center;text-align:center;font:inherit;border:0;position:relative;box-shadow:inset 0 0 0 1px rgb(255 255 255/.22);transition:transform .14s ease-out}
.elegir-estilo button:active{transform:scale(.94)}
.elegir-estilo button[aria-pressed="true"]{box-shadow:0 0 0 2px #000,0 0 0 4.5px #fff;z-index:1;height:40px;margin-inline:2px}
.elegir-estilo button:focus-visible{outline:3px solid #fff;outline-offset:3px}
.nombre-estilo{position:fixed;z-index:101;bottom:calc(92px + env(safe-area-inset-bottom,0px));left:50%;transform:translateX(-50%);background:#000;color:#fff;border-radius:999px;padding:11px 18px 12px;font:600 17px/1.2 "Barlow",system-ui,sans-serif;white-space:nowrap;box-shadow:0 4px 18px rgb(0 0 0/.4);pointer-events:none;opacity:0;transition:opacity .18s ease-out}
.nombre-estilo.ver{opacity:1}
@media (min-width:900px),(min-width:560px) and (max-height:500px){.nombre-estilo{bottom:22px}}
@media (min-width:900px){.elegir-estilo{grid-template-columns:repeat(8,132px);justify-content:center;font-size:17px}.elegir-estilo button::after{content:attr(data-nombre);font-weight:500;font-size:15px;margin-left:7px}.elegir-estilo button{grid-auto-flow:column;justify-content:center}}
@media (min-width:560px) and (max-height:500px){:root{--barra:44px}.elegir-estilo button{height:36px}.elegir-estilo button[aria-pressed="true"]{height:32px}.marcador .lienzo{height:calc(100dvh - 152px)}}
@media (prefers-reduced-motion:reduce){.elegir-estilo button,.nombre-estilo{transition:none}}
`;
const guion = `(() => {
  const raiz = document.documentElement, NOMBRES = ${JSON.stringify(Object.fromEntries(ESTILOS.map(([l, n]) => [l, n])))}, OSCUROS = ['b', 'd'], CLAVE = 'codigo-motor-estilo';
  const botones = [...document.querySelectorAll('.elegir-estilo button')], cartel = document.querySelector('.nombre-estilo'); let reloj;
  const decir = (t, cuanto) => { cartel.textContent = t; cartel.classList.add('ver'); clearTimeout(reloj); reloj = setTimeout(() => cartel.classList.remove('ver'), cuanto); };
  const tema = (cual) => { if (raiz.dataset.tema === cual) return; const b = document.querySelector('.cab .redondo[aria-label^="Pasar a pantalla"]'); if (b) b.click(); else raiz.dataset.tema = cual; };
  const poner = (l, avisar) => {
    if (l === 'a') delete raiz.dataset.estilo; else raiz.dataset.estilo = l;
    for (const b of botones) b.setAttribute('aria-pressed', String(b.dataset.letra === l));
    tema(OSCUROS.includes(l) ? 'oscuro' : 'claro');
    try { localStorage.setItem(CLAVE, l); } catch { /* sin permiso */ }
    if (avisar) decir(l.toUpperCase() + ' ' + NOMBRES[l], 1500);
  };
  for (const b of botones) b.addEventListener('click', () => poner(b.dataset.letra, true));
  let l = 'a'; try { l = localStorage.getItem(CLAVE) || 'a'; } catch { /* sin permiso */ } if (!NOMBRES[l]) l = 'a';
  let vueltas = 0; const esperar = setInterval(() => { if (document.querySelector('.cab') || ++vueltas > 80) { clearInterval(esperar); poner(l, false); decir('Toca una letra para cambiar el estilo', 4000); } }, 50);
})();`;
let html = readFileSync('../../salida/vista-previa.html', 'utf8');
const cambia = (a, b) => { if (html.split(a).length !== 2) throw new Error(`Esperaba una sola vez: ${a}`); html = html.replace(a, () => b); };
cambia('<title>Código Motor</title>', '<title>Código Motor: probar estilos</title>');
cambia('</head>\n<body>', `<style>\n${letras()}\n${['comun', ...'bcdefgh'].map(css).join('\n')}\n${barra}</style>\n</head>\n<body>\n<div class="elegir-estilo" role="group" aria-label="Estilo">${ESTILOS.map(([l, n, f, t]) => `<button type="button" data-letra="${l}" data-nombre="${n}" aria-label="Estilo ${l.toUpperCase()}, ${n}" aria-pressed="false" style="background:${f};color:${t}">${l.toUpperCase()}</button>`).join('')}</div>\n<div class="nombre-estilo" role="status"></div>`);
cambia('<script type="module">', `<script>\n${guion}\n</script>\n<script type="module">`);
mkdirSync(aqui('salida/prueba'), { recursive: true }); writeFileSync(aqui('salida/prueba/index.html'), html);
console.log(`✔ salida/prueba/index.html (${Math.round(html.length / 1024)} kB; letras ${Math.round(letras().length / 1024)} kB)`);
