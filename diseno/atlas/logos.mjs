// Las variantes del logo de Código Motor. Todas en una caja de 512, con el dibujo dentro del círculo que respeta Android.
const n = (v) => Math.round(v * 100) / 100;
const linea = (d, color, ancho, mas = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${ancho}" ${mas}/>`;
const circ = (x, y, r, relleno, borde = 'none', ancho = 0) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${relleno}" stroke="${borde}" stroke-width="${ancho}"/>`;
const rect = (x, y, w, h, relleno, r = 0, mas = '') => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${r}" fill="${relleno}" ${mas}/>`;
const aD = (pts) => 'M' + pts.map((p) => p.map(n).join(' ')).join('L');
/** La misma línea quebrada, corrida hacia un costado: para dibujar cables en paralelo. */
function correr(pts, d) {
  const dir = pts.slice(1).map((p, i) => { const [x, y] = [p[0] - pts[i][0], p[1] - pts[i][1]], l = Math.hypot(x, y); return [x / l, y / l]; });
  return pts.map((p, i) => {
    const a = dir[Math.max(0, i - 1)], b = dir[Math.min(dir.length - 1, i)], na = [-a[1], a[0]], nb = [-b[1], b[0]];
    const m = [na[0] + nb[0], na[1] + nb[1]], l = Math.hypot(...m), u = [m[0] / l, m[1] / l], k = d / (u[0] * na[0] + u[1] * na[1]);
    return [p[0] + u[0] * k, p[1] + u[1] * k];
  });
}
const TINTA = '#10161A', CLARO = '#EEF3F5';
let serie = 0;

export const LOGOS = [
  {
    id: 'L1', familia: 'cable', nombre: 'El cable', idea: 'Un cable verde y amarillo que va de un borne a otro. Es el que ya viste.', fondo: '#10161A',
    dibujo: () => { const d = 'M140 350V146L256 256L372 146V350'; return linea(d, CLARO, 70, 'stroke-linejoin="round"') + linea(d, '#1E8E3E', 52, 'stroke-linejoin="round"') + linea(d, '#F5C800', 18, 'stroke-linejoin="round"') + circ(140, 350, 46, TINTA, CLARO, 24) + circ(372, 350, 46, TINTA, CLARO, 24); },
    uno: (c) => linea('M140 304V146L256 256L372 146V304', c, 46, 'stroke-linejoin="round"') + circ(140, 350, 46, 'none', c, 24) + circ(372, 350, 46, 'none', c, 24),
  },
  {
    id: 'L2', familia: 'cable', nombre: 'De batería a masa', idea: 'La M es un circuito: sale del borne y termina en el símbolo de masa de los diagramas.', fondo: '#F4F6F7',
    dibujo(c = TINTA) { return linea('M136 330V148L256 262L376 148V312', c, 38, 'stroke-linejoin="round"') + circ(136, 362, 32, 'none', c, 24) + linea('M318 322H434M341 360H411M362 396H390', c, 24, 'stroke-linecap="round"'); },
    uno(c) { return this.dibujo(c); },
  },
  {
    id: 'L3', familia: 'cable', nombre: 'El mazo', idea: 'Tres cables juntos y encintados, como salen de la computadora.', fondo: '#1B2328',
    dibujo() {
      const p = [[136, 384], [136, 150], [256, 268], [376, 150], [376, 384]], col = ['#F5C800', '#EEF3F5', '#2FA84F'];
      const cables = [-30, 0, 30].map((d, i) => linea(aD(correr(p, d)), col[i], 22, 'stroke-linejoin="round" stroke-linecap="round"')).join('');
      const cinta = (x, y) => rect(x - 50, y - 26, 100, 52, '#05080A', 9) + [-13, 0, 13].map((d) => rect(x - 50, y + d - 1.5, 100, 3, '#33404A')).join('') + rect(x - 50, y - 26, 16, 52, '#3D4A53', 8, 'opacity=".55"');
      return cables + cinta(136, 308) + cinta(376, 308);
    },
    uno(c) { const p = [[136, 384], [136, 150], [256, 268], [376, 150], [376, 384]]; return [-30, 0, 30].map((d) => linea(aD(correr(p, d)), c, 18, 'stroke-linejoin="round" stroke-linecap="round"')).join('') + rect(92, 288, 88, 38, c, 8) + rect(332, 288, 88, 38, c, 8); },
  },
  {
    id: 'L4', familia: 'cable', nombre: 'El chip', idea: 'La M es una pista de cobre dentro del chip de la computadora.', fondo: '#0F5A45',
    dibujo(c = '#F2C46B', cuerpo = '#10161A') {
      const patas = []; for (let i = 0; i < 5; i++) { const q = 164 + i * 46 - 12 + 0; patas.push(rect(q, 88, 24, 44, c, 5), rect(q, 380, 24, 44, c, 5), rect(88, q, 44, 24, c, 5), rect(380, q, 44, 24, c, 5)); }
      return patas.join('') + rect(124, 124, 264, 264, cuerpo, 26) + linea('M186 316V200L256 270L326 200V316', c, 30, 'stroke-linejoin="round"') + circ(186, 326, 20, cuerpo, c, 14) + circ(326, 326, 20, cuerpo, c, 14) + circ(154, 154, 9, c);
    },
    uno(c) {
      const patas = []; for (let i = 0; i < 5; i++) { const q = 152 + i * 46; patas.push(rect(q, 84, 24, 40, c, 5), rect(q, 388, 24, 40, c, 5), rect(84, q, 40, 24, c, 5), rect(388, q, 40, 24, c, 5)); }
      return patas.join('') + `<rect x="138" y="138" width="236" height="236" rx="22" fill="none" stroke="${c}" stroke-width="22"/>` + linea('M190 330V202L256 268L322 202V330', c, 32, 'stroke-linejoin="round" stroke-linecap="round"');
    },
  },
  {
    id: 'L5', familia: 'motor', nombre: 'Dos pistones', idea: 'Los pistones arriba y las bielas que bajan al cigüeñal forman la M.', fondo: '#173B57',
    dibujo(c = '#E6EDF1', eje = '#FFB020', fondo = '#173B57') {
      const piston = (x) => rect(x, 104, 108, 104, c, 14) + rect(x, 128, 108, 9, fondo) + rect(x, 150, 108, 9, fondo);
      return rect(100, 104, 34, 300, c, 12) + rect(378, 104, 34, 300, c, 12) + linea('M160 190L256 344L352 190', c, 40, 'stroke-linejoin="round"') + piston(100) + piston(304) + circ(256, 344, 50, fondo, c, 0) + circ(256, 344, 44, eje) + circ(256, 344, 16, fondo);
    },
    uno(c, fondo) { return this.dibujo(c, c, fondo); },
  },
  {
    id: 'L6', familia: 'motor', nombre: 'Luz de motor', idea: 'La luz que se prende en el tablero, con la M recortada adentro.', fondo: '#0A0C0E',
    dibujo(c = '#FFA319') {
      const id = `m${++serie}`;
      return `<mask id="${id}"><rect width="512" height="512" fill="#fff"/><path d="M196 358V248L257 308L318 248V358" fill="none" stroke="#000" stroke-width="35" stroke-linejoin="miter"/></mask>
        <g fill="${c}" mask="url(#${id})">${rect(170, 116, 156, 42, c, 11)}${rect(225, 150, 46, 50, c)}<path d="M148 212a22 22 0 0 1 22-22h158a22 22 0 0 1 16 7l27 30a22 22 0 0 1 6 15v112a22 22 0 0 1-6 15l-24 26a22 22 0 0 1-16 7H186a22 22 0 0 1-16-7l-16-18a22 22 0 0 1-6-15z"/>${rect(108, 268, 50, 42, c)}${rect(82, 224, 38, 134, c, 13)}${rect(368, 272, 40, 44, c)}${rect(394, 224, 40, 146, c, 14)}</g>`;
    },
    uno(c) { return this.dibujo(c); },
  },
  {
    id: 'L7', familia: 'motor', nombre: 'La rueda dentada', idea: 'La rueda del sensor de giro, con los dientes que le faltan: hace una C, y la M va adentro.', fondo: '#E8ECEE',
    dibujo(c = TINTA, m = '#D9480F') {
      const dientes = [], total = 26; for (let i = 0; i < total; i++) { const g = i * 360 / total; const h = ((g + 180) % 360) - 180; if (Math.abs(h) < 30) continue; dientes.push(`<rect x="-14" y="-190" width="28" height="44" rx="5" transform="rotate(${n(g + 90)})"/>`); }
      const a = 33 * Math.PI / 180, r = 138, x = n(r * Math.cos(a)), y = n(r * Math.sin(a));
      return `<g transform="translate(256 256)" fill="${c}">${dientes.join('')}<path d="M${x} ${-y}A${r} ${r} 0 1 0 ${x} ${y}" fill="none" stroke="${c}" stroke-width="40"/></g>` + linea('M196 316V200L256 262L316 200V316', m, 34, 'stroke-linejoin="round" stroke-linecap="round"');
    },
    uno(c) { return this.dibujo(c, c); },
  },
  {
    id: 'L8', familia: 'senal', nombre: 'La señal', idea: 'Dos pulsos en el osciloscopio: así se ve la señal de un sensor, y así se lee una m.', fondo: '#07140D',
    dibujo(c = '#5DF08C', grilla = '#1C4430') {
      const g = []; for (let i = 1; i < 8; i++) g.push(`M${i * 64} 0V512M0 ${i * 64}H512`);
      return linea(g.join(''), grilla, 3) + linea('M58 352H122V168H238V352H274V168H390V352H454', c, 34, 'stroke-linejoin="round" stroke-linecap="round" opacity=".22"').replace('34', '62') + linea('M58 352H122V168H238V352H274V168H390V352H454', c, 32, 'stroke-linejoin="round" stroke-linecap="round"');
    },
    uno: (c) => linea('M58 352H122V168H238V352H274V168H390V352H454', c, 34, 'stroke-linejoin="round" stroke-linecap="round"'),
  },
  {
    id: 'L9', familia: 'senal', nombre: 'Las puntas del tester', idea: 'Las dos patas son las puntas de medir, la roja y la negra.', fondo: '#F7F8F8',
    dibujo(r = '#C9281C', k = '#161C20', metal = '#8A969D') {
      const punta = (x, c) => `<path d="M${x - 9} 356h18l-4 62a5 5 0 0 1-10 0z" fill="${metal}"/>` + rect(x - 28, 140, 56, 220, c, 22) + rect(x - 40, 300, 80, 26, c, 13) + rect(x - 12, 172, 24, 100, '#fff', 12, 'opacity=".22"');
      return linea('M136 162L256 286', r, 32, 'stroke-linecap="round"') + linea('M376 162L256 286', k, 32, 'stroke-linecap="round"') + punta(136, r) + punta(376, k);
    },
    uno(c, fondo) { const punta = (x) => `<path d="M${x - 9} 356h18l-4 62a5 5 0 0 1-10 0z" fill="${c}"/>` + rect(x - 28, 140, 56, 200, c, 22) + rect(x - 40, 290, 80, 28, c, 14); return linea('M136 162L256 286L376 162', c, 32, 'stroke-linejoin="round"') + punta(136) + punta(376); },
  },
  {
    id: 'L10', familia: 'grabado', nombre: 'Grabado a golpes', idea: 'Como viene marcado el código en el bloque del motor: punto por punto sobre el metal.', fondo: 'metal',
    dibujo() {
      const C = ['01110', '10001', '10000', '10000', '10000', '10001', '01110'], M = ['10001', '11011', '10101', '10101', '10001', '10001', '10001'], p = 33, x0 = 256 - 5 * p, y0 = 256 - 3 * p, s = [];
      const letra = (g, dx) => g.forEach((f, j) => [...f].forEach((v, i) => { if (v === '1') { const x = x0 + (i + dx) * p, y = y0 + j * p; s.push(circ(x + 2.5, y + 3, 14.6, '#F2F5F6'), circ(x, y, 14.2, '#20282D'), circ(x + 2.5, y + 4, 8.5, '#3E4A52')); } }));
      letra(C, 0); letra(M, 6); return s.join('');
    },
    uno(c) { const C = ['01110', '10001', '10000', '10000', '10000', '10001', '01110'], M = ['10001', '11011', '10101', '10101', '10001', '10001', '10001'], p = 33, s = []; [[C, 0], [M, 6]].forEach(([g, dx]) => g.forEach((f, j) => [...f].forEach((v, i) => { if (v === '1') s.push(circ(256 - 5 * p + (i + dx) * p, 256 - 3 * p + j * p, 13, c)); }))); return s.join(''); },
  },
  {
    id: 'L11', familia: 'grabado', nombre: 'La etiqueta', idea: 'La M hecha con las barras de la etiqueta del auto, y la luz del lector que la cruza.', fondo: '#FFFFFF',
    dibujo(c = '#0F1417', luz = '#E0301E') {
      const id = `c${++serie}`, anchos = [22, 8, 14, 26, 8, 10, 18, 8, 24, 10, 8, 16, 28, 8, 12, 20, 8, 10, 24, 14, 8, 22], hueco = [9, 8, 10, 8, 9, 8, 10, 8, 8, 10, 9, 8, 9, 8, 10, 8, 9, 9, 8, 10, 8, 0];
      let x = 92; const b = anchos.map((w, i) => { const r = rect(x, 96, w, 320, c); x += w + hueco[i]; return r; });
      const e = 328 / (x - 92); return `<clipPath id="${id}"><path d="M92 404V108H180L256 236L332 108H420V404H336V256L256 372L176 256V404Z"/></clipPath><g clip-path="url(#${id})"><g transform="translate(92 0) scale(${n(e)} 1) translate(-92 0)">${b.join('')}</g></g>` + (luz ? rect(62, 300, 388, 9, luz, 4) : '');
    },
    uno(c) { return this.dibujo(c, ''); },
  },
  {
    id: 'L12', familia: 'grabado', nombre: 'La chapa', idea: 'La placa remachada que trae cada auto, con la M grabada.', fondo: '#14181A',
    dibujo(c = 'url(#plata)', fondo = '#14181A') {
      const rem = (x, y) => circ(x, y, 15, '#7D888E') + circ(x - 3, y - 4, 9, '#D7DEE2');
      return `<rect x="70" y="112" width="372" height="288" rx="30" fill="none" stroke="${c}" stroke-width="12"/>` + rem(108, 150) + rem(404, 150) + rem(108, 362) + rem(404, 362) + linea('M182 344V170L256 270L330 170V344', c, 42, 'stroke-linejoin="round" stroke-linecap="round"');
    },
    uno(c) { return `<rect x="70" y="112" width="372" height="288" rx="30" fill="none" stroke="${c}" stroke-width="16"/>` + [[112, 154], [400, 154], [112, 358], [400, 358]].map(([x, y]) => circ(x, y, 14, c)).join('') + linea('M186 340V174L256 268L326 174V340', c, 40, 'stroke-linejoin="round" stroke-linecap="round"'); },
  },
  {
    id: 'L13', familia: 'papel', nombre: 'El plano', idea: 'La M dibujada como en un plano, con sus ejes y su medida.', fondo: '#0E4377',
    dibujo(c = '#FFFFFF', fina = '#7FB0DC', grilla = '#1E5790') {
      const g = []; for (let i = 1; i < 12; i++) g.push(`M${n(i * 42.67)} 0V512M0 ${n(i * 42.67)}H512`);
      const m = 'M106 396V150H176L256 236L336 150H406V396H340V246L256 336L172 246V396Z';
      return linea(g.join(''), grilla, 2.5) + linea('M139 128V424M373 128V424M60 274H452', fina, 5, 'stroke-dasharray="26 8 6 8"') + linea(m, c, 15, 'stroke-linejoin="miter"') + linea('M106 104H406M106 88V120M406 88V120', c, 8) + `<path d="M106 104l22-9v18zM406 104l-22-9v18z" fill="${c}"/>`;
    },
    uno(c) { return linea('M106 396V150H176L256 236L336 150H406V396H340V246L256 336L172 246V396Z', c, 20, 'stroke-linejoin="miter"') + linea('M106 104H406M106 86V122M406 86V122', c, 12); },
  },
  {
    id: 'L14', familia: 'papel', nombre: 'El resaltador', idea: 'Como se sigue un cable en el papel: la línea negra y el resaltador encima.', fondo: '#FFFFFF',
    dibujo(c = TINTA, flu = '#DDF71A') {
      return `<g style="isolation:isolate"><g fill="none" stroke="${flu}" stroke-width="92" style="mix-blend-mode:multiply">${['M138 406L141 112', 'M122 122L268 288', 'M244 288L392 120', 'M372 110L375 408'].map((d) => `<path d="${d}" stroke-opacity=".82"/>`).join('')}</g></g>` + linea('M139 372V150L256 268L373 150V372', c, 18, 'stroke-linejoin="round"') + rect(112, 356, 54, 54, '#fff', 4, `stroke="${c}" stroke-width="16"`) + rect(346, 356, 54, 54, '#fff', 4, `stroke="${c}" stroke-width="16"`);
    },
    uno(c, fondo) { return linea('M139 346V150L256 268L373 150V346', c, 30, 'stroke-linejoin="round"') + `<rect x="110" y="350" width="58" height="58" rx="4" fill="none" stroke="${c}" stroke-width="22"/><rect x="344" y="350" width="58" height="58" rx="4" fill="none" stroke="${c}" stroke-width="22"/>`; },
  },
  {
    id: 'L15', familia: 'letras', nombre: 'C y M en un trazo', idea: 'Las dos letras son un solo cable: Código y Motor, conectados.', fondo: '#00695C',
    dibujo(c = '#FFFFFF') { return linea('M200 198A77 77 0 1 0 146 332H252V180L334 268L416 180V304', c, 34, 'stroke-linejoin="round" stroke-linecap="round"') + circ(416, 330, 26, 'none', c, 20); },
    uno(c) { return this.dibujo(c); },
  },
  {
    id: 'L16', familia: 'letras', nombre: 'La tuerca', idea: 'Una tuerca con la M recortada. La más simple y la que mejor se ve de lejos.', fondo: '#FFC414',
    dibujo(c = '#14171A') {
      const id = `t${++serie}`, h = []; for (let i = 0; i < 6; i++) { const a = (i * 60 - 90) * Math.PI / 180; h.push([256 + 168 * Math.cos(a), 256 + 168 * Math.sin(a)]); }
      return `<mask id="${id}"><rect width="512" height="512" fill="#fff"/><path d="M180 334V192L256 270L332 192V334" fill="none" stroke="#000" stroke-width="44" stroke-linejoin="miter"/></mask><path d="${aD(h)}Z" fill="${c}" stroke="${c}" stroke-width="44" stroke-linejoin="round" mask="url(#${id})"/>`;
    },
    uno(c) { return this.dibujo(c); },
  },
];

const METAL = '<linearGradient id="metal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#C3CCD1"/><stop offset=".45" stop-color="#A3AEB5"/><stop offset=".55" stop-color="#B4BEC4"/><stop offset="1" stop-color="#8A969D"/></linearGradient>';
const PLATA = '<linearGradient id="plata" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F4F7F8"/><stop offset=".5" stop-color="#C3CCD1"/><stop offset="1" stop-color="#E3E9EC"/></linearGradient>';
const defs = `<defs>${METAL}${PLATA}</defs>`;
const relleno = (f) => (f === 'metal' ? 'url(#metal)' : f);
export const icono = (l, { radio = 112, recorte } = {}) => { const id = `r${++serie}`; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${defs}<clipPath id="${id}">${recorte === 'circulo' ? '<circle cx="256" cy="256" r="256"/>' : `<rect width="512" height="512" rx="${radio}"/>`}</clipPath><g clip-path="url(#${id})"><rect width="512" height="512" fill="${relleno(l.fondo)}"/>${l.dibujo()}</g></svg>`; };
export const deUnColor = (l, c, fondo) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${l.uno(c, fondo)}</svg>`;

/** La misma M del cable, con otros cables: los colores salen de cables de verdad. */
const cable = (base, raya, borde, bornes, fondo) => () => { const d = 'M140 350V146L256 256L372 146V350', r = 'stroke-linejoin="round"'; return linea(d, borde, 70, r) + linea(d, base, 52, r) + (raya ? linea(d, raya, 18, r) : '') + circ(140, 350, 46, fondo, bornes, 24) + circ(372, 350, 46, fondo, bornes, 24); };
export const COLORES = [
  { id: 'L1-a', nombre: 'Verde y amarillo', fondo: '#10161A', dibujo: cable('#1E8E3E', '#F5C800', CLARO, CLARO, '#10161A') },
  { id: 'L1-b', nombre: 'Naranja y negro', fondo: '#10161A', dibujo: cable('#F07A13', '#10161A', CLARO, CLARO, '#10161A') },
  { id: 'L1-c', nombre: 'Rojo y blanco', fondo: '#F4F6F7', dibujo: cable('#C9281C', '#FFFFFF', TINTA, TINTA, '#F4F6F7') },
  { id: 'L1-d', nombre: 'Azul y blanco', fondo: '#F4F6F7', dibujo: cable('#1C62B8', '#FFFFFF', TINTA, TINTA, '#F4F6F7') },
  { id: 'L1-e', nombre: 'Marrón, sobre amarillo', fondo: '#F9C613', dibujo: cable('#7A4A21', '', TINTA, TINTA, '#F9C613') },
  { id: 'L1-f', nombre: 'Blanco, sobre verde', fondo: '#00695C', dibujo: cable('#FFFFFF', '', '#FFFFFF', '#FFFFFF', '#00695C') },
];
