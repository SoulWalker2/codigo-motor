// La app de verdad, con una barra arriba para cambiarle el diseño: los tres finales, sus piezas por separado y los estilos A a H.
// Sale de la vista previa: npm run build:muestra && node armar-prueba.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { OSCUROS, todo } from './css.mjs';
const aqui = (r) => new URL(r, import.meta.url);
const ESTILOS = [['a', 'Taller', '#10161A', '#FFFFFF'], ['b', 'Tablero', '#0F1A33', '#9CC2FF'], ['c', 'Tester', '#CBD8B6', '#17200F'], ['d', 'Plano', '#0F4678', '#FFFFFF'], ['e', 'Resaltador', '#E4FA1E', '#101315'], ['f', 'Señal', '#FFC414', '#111111'], ['g', 'Chapa', '#B9C2C7', '#14181A'], ['h', 'Suave', '#00756A', '#FFFFFF']];
const FINALES = [['1', 'Todo junto'], ['2', 'Aparato'], ['3', 'Tablero']];
const PIEZAS = [['lectura', 'Tester', 'Se ve al medir una pieza.'], ['cable', 'Cable', 'Se ve en el circuito.'], ['pines', 'Pines', 'Se ven en la computadora.'], ['barra', 'Barra', 'Es la de abajo.']];
const barra = `
:root{--barra:calc(58px + env(safe-area-inset-top,0px))}
:root.mezclando{--barra:calc(108px + env(safe-area-inset-top,0px))}
#app{position:fixed;inset:var(--barra) 0 0 0;height:auto;contain:layout paint}
.elegir{position:fixed;inset:0 0 auto 0;z-index:100;height:var(--barra);padding:calc(6px + env(safe-area-inset-top,0px)) 6px 0;background:#000;display:grid;align-content:start;gap:4px;font:600 16px/1 "Barlow Condensed","Barlow",system-ui,sans-serif}
.elegir .renglon{display:grid;gap:4px;height:46px}
.elegir .renglon[hidden]{display:none}
.elegir .finales{grid-template-columns:repeat(3,minmax(0,1fr)) 58px 40px}
.elegir .piezas{grid-template-columns:repeat(4,minmax(0,1fr))}
.elegir .letras{grid-template-columns:52px repeat(8,minmax(0,1fr))}
.elegir button{border:0;border-radius:8px;background:#22282C;color:#fff;display:flex;align-items:center;justify-content:center;gap:6px;padding:0 4px;font:inherit;white-space:nowrap;min-width:0;transition:transform .14s ease-out}
.elegir button:active{transform:scale(.95)}
.elegir button:focus-visible{outline:3px solid #FFA319;outline-offset:1px}
.elegir b{font:700 19px/1 "Barlow",system-ui,sans-serif}
.elegir .finales button[aria-pressed="true"]{background:#fff;color:#14181B}
.elegir [aria-expanded="true"]{background:#FFA319;color:#1A0D00}
.elegir .piezas b{min-width:24px;height:24px;line-height:24px;font-size:16px;text-align:center;border-radius:6px;background:#3B444A}
.elegir .piezas .otra b{background:#FFA319;color:#1A0D00}
.elegir .letras [data-letra]{font:700 18px/1 "Barlow",system-ui,sans-serif;box-shadow:inset 0 0 0 1px rgb(255 255 255/.22)}
.elegir .letras [aria-pressed="true"]{box-shadow:0 0 0 2px #000,0 0 0 4.5px #fff;z-index:1;margin:3px 2px}
.cartel{position:fixed;z-index:101;bottom:calc(92px + env(safe-area-inset-bottom,0px));left:50%;transform:translateX(-50%);width:max-content;max-width:calc(100vw - 32px);background:#000;color:#fff;border-radius:14px;padding:12px 18px 13px;font:500 16px/1.3 "Barlow",system-ui,sans-serif;text-align:center;text-wrap:balance;box-shadow:0 0 0 1px rgb(255 255 255/.2),0 4px 18px rgb(0 0 0/.5);pointer-events:none;opacity:0;transition:opacity .18s ease-out}
.cartel b{display:block;font-weight:700;font-size:17px}
.cartel.ver{opacity:1}
@media (min-width:900px),(min-width:560px) and (max-height:500px){.cartel{bottom:22px}}
@media (min-width:700px){.elegir{justify-content:center}.elegir .renglon{width:min(760px,calc(100vw - 12px))}.elegir .finales{grid-template-columns:repeat(3,minmax(0,1fr)) 120px 64px}}
@media (min-width:560px) and (max-height:500px){:root{--barra:46px}:root.mezclando{--barra:86px}.elegir{padding-top:4px}.elegir .renglon{height:38px;gap:4px}.marcador .lienzo{height:calc(100dvh - 154px)}}
@media (max-width:380px){.elegir{font-size:15px}.elegir b{font-size:17px}.elegir .finales button{gap:4px}}
@media (prefers-reduced-motion:reduce){.elegir button,.cartel{transition:none}}
`;
const guion = `(() => {
  const raiz = document.documentElement, d = raiz.dataset, CLAVE = 'codigo-motor-final', OSCUROS = ${JSON.stringify([...OSCUROS])};
  const FINALES = ${JSON.stringify(Object.fromEntries(FINALES))}, LETRAS = ${JSON.stringify(Object.fromEntries(ESTILOS.map(([l, n]) => [l, n])))}, PIEZAS = ${JSON.stringify(PIEZAS)};
  const barra = document.querySelector('.elegir'), cartel = document.querySelector('.cartel'), que = (s) => [...barra.querySelectorAll(s)]; let reloj;
  let hay = { final: '1', piezas: {}, letra: null, mezclar: false };
  const decir = (t, fuerte, cuanto) => { cartel.replaceChildren(t); if (fuerte) { const b = document.createElement('b'); b.textContent = fuerte; cartel.append(b); } cartel.classList.add('ver'); clearTimeout(reloj); reloj = setTimeout(() => cartel.classList.remove('ver'), cuanto); };
  const tema = (cual) => { if (d.tema === cual) return; const b = document.querySelector('.cab .redondo[aria-label^="Pasar a pantalla"]'); if (b) b.click(); else d.tema = cual; };
  const de = (p) => hay.piezas[p] || hay.final;
  /** Cómo decir lo que está puesto: «1 con tester 3 y pines 2». */
  const frase = () => { const otras = PIEZAS.filter(([p]) => de(p) !== hay.final).map(([p, n]) => n.toLowerCase() + ' ' + de(p)); return hay.final + (otras.length ? ' con ' + otras.join(', ').replace(/, ([^,]*)$/, ' y $1') : ''); };
  const poner = (cambiar) => {
    const letra = hay.letra;
    if (letra) { delete d.final; for (const [p] of PIEZAS) delete d[p]; if (letra === 'a') delete d.estilo; else d.estilo = letra; }
    else { d.final = ''; d.estilo = hay.final; for (const [p] of PIEZAS) d[p] = de(p); }
    for (const b of que('[data-final]')) b.setAttribute('aria-pressed', String(b.dataset.final === hay.final));
    for (const b of que('[data-letra]')) b.setAttribute('aria-pressed', String(b.dataset.letra === letra));
    for (const b of que('[data-pieza-de]')) { const p = b.dataset.piezaDe; b.querySelector('b').textContent = de(p); b.classList.toggle('otra', de(p) !== hay.final); }
    barra.querySelector('.finales').hidden = Boolean(letra); barra.querySelector('.letras').hidden = !letra;
    const mezcla = !letra && hay.mezclar; barra.querySelector('.piezas').hidden = !mezcla; barra.querySelector('.mezclar').setAttribute('aria-expanded', String(mezcla)); raiz.classList.toggle('mezclando', mezcla);
    if (cambiar) tema(OSCUROS.includes(letra || hay.final) ? 'oscuro' : 'claro');
    try { localStorage.setItem(CLAVE, JSON.stringify(hay)); } catch { /* sin permiso */ }
  };
  for (const b of que('[data-final]')) b.addEventListener('click', () => { hay = { ...hay, final: b.dataset.final, piezas: {} }; poner(true); decir('Final ' + hay.final, FINALES[hay.final], 1500); });
  for (const b of que('[data-letra]')) b.addEventListener('click', () => { hay.letra = b.dataset.letra; poner(true); decir('Estilo ' + hay.letra.toUpperCase(), LETRAS[hay.letra], 1500); });
  for (const b of que('[data-pieza-de]')) b.addEventListener('click', () => {
    const p = b.dataset.piezaDe, sigue = String(Number(de(p)) % 3 + 1), [, nombre, donde] = PIEZAS.find(([x]) => x === p);
    if (sigue === hay.final) delete hay.piezas[p]; else hay.piezas[p] = sigue;
    poner(false); decir(nombre + ' del ' + sigue + '. ' + donde, 'Dime: ' + frase(), 3500);
  });
  barra.querySelector('.mezclar').addEventListener('click', () => { hay.mezclar = !hay.mezclar; poner(false); if (hay.mezclar) decir('Toca una pieza para cambiarla.', '', 2500); });
  barra.querySelector('.ir-letras').addEventListener('click', () => { hay.letra = 'a'; poner(true); });
  barra.querySelector('.volver').addEventListener('click', () => { hay.letra = null; poner(true); });
  try { const antes = JSON.parse(localStorage.getItem(CLAVE)); if (antes && FINALES[antes.final]) hay = { ...hay, ...antes, piezas: antes.piezas || {} }; } catch { /* nada guardado */ }
  let vueltas = 0; const esperar = setInterval(() => { if (document.querySelector('.cab') || ++vueltas > 80) { clearInterval(esperar); poner(true); decir('Arriba cambias entre los tres.', 'Mezclar cambia una pieza sola.', 4500); } }, 50);
})();`;
const boton = (atributos, dentro) => `<button type="button" ${atributos}>${dentro}</button>`;
const cuerpo = `<div class="elegir" role="group" aria-label="Diseño">
<div class="renglon finales">${FINALES.map(([n, t]) => boton(`data-final="${n}" aria-pressed="false" aria-label="Final ${n}, ${t}"`, `<b>${n}</b>${t}`)).join('')}${boton('class="mezclar" aria-expanded="false" aria-label="Mezclar piezas"', 'Mezclar')}${boton('class="ir-letras" aria-label="Ver los estilos A a H"', 'A–H')}</div>
<div class="renglon piezas" hidden>${PIEZAS.map(([p, n]) => boton(`data-pieza-de="${p}"`, `${n}<b>1</b>`)).join('')}</div>
<div class="renglon letras" hidden>${boton('class="volver" aria-label="Volver a los tres finales"', '‹ 1–3')}${ESTILOS.map(([l, n, f, t]) => boton(`data-letra="${l}" aria-label="Estilo ${l.toUpperCase()}, ${n}" aria-pressed="false" style="background:${f};color:${t}"`, l.toUpperCase())).join('')}</div>
</div>
<div class="cartel" role="status"></div>`;
let html = readFileSync(aqui('../../salida/vista-previa.html'), 'utf8');
const cambia = (a, b) => { if (html.split(a).length !== 2) throw new Error(`Esperaba una sola vez: ${a}`); html = html.replace(a, () => b); };
cambia('<title>Código Motor</title>', '<title>Código Motor: probar los finales</title>');
cambia('</head>\n<body>', `<style>\n${todo()}\n${barra}</style>\n</head>\n<body>\n${cuerpo}`);
cambia('<script type="module">', `<script>\n${guion}\n</script>\n<script type="module">`);
mkdirSync(aqui('salida/prueba'), { recursive: true }); writeFileSync(aqui('salida/prueba/index.html'), html);
console.log(`✔ salida/prueba/index.html (${Math.round(html.length / 1024)} kB)`);
