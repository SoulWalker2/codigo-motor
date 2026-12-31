// ¿Cuánta tinta hay en las esquinas de un cruce sin punto y de uno con punto? Para elegir el límite con datos y no a ojo.
import { readFileSync } from 'node:fs';
import { leerTrazos } from '../../src/dominio/lineas.ts';
const con: number[] = [], sin: number[] = [];
for (const f of process.argv.slice(2)) {
  const j = JSON.parse(readFileSync(f + '.json', 'utf8')), px = new Uint8ClampedArray(readFileSync(f + '.rgba').buffer), { ancho, alto } = j;
  const t = await leerTrazos((y, h) => px.subarray(y * ancho * 4, (y + h) * ancho * 4), ancho, alto), g = t.grueso;
  const a = -j.rot * Math.PI / 180, cx = ancho / 2, cy = alto / 2, gira = (x: number, y: number): [number, number] => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)];
  const hay = (x: number, y: number) => { const i = Math.round(x - .5), k = Math.round(y - .5); return i >= 0 && k >= 0 && i < ancho && k < alto && t.tinta[k * ancho + i] === 1; };
  const mide = (x: number, y: number) => { // el mejor centro cerca
    let mejor = 0; for (let ox = -1; ox <= 1; ox += .5) for (let oy = -1; oy <= 1; oy += .5) { let s = 0; for (const sx of [-1, 1]) for (const sy of [-1, 1]) { let d = 0; while (d < g * 3 && hay(x + ox + sx * d, y + oy + sy * d)) d += .5; s += d - .5 - g / 2; } mejor = Math.max(mejor, s / 4); } return mejor / g; };
  for (const r of j.redes) for (const p of r.puntos) con.push(mide(...gira(p[0], p[1])));
  const H = j.tramos.filter((q: number[]) => q[1] === q[3]), V = j.tramos.filter((q: number[]) => q[0] === q[2]);
  for (const h of H) for (const v of V) if (h[4] !== v[4] && v[0] > Math.min(h[0], h[2]) + 9 && v[0] < Math.max(h[0], h[2]) - 9 && h[1] > Math.min(v[1], v[3]) + 9 && h[1] < Math.max(v[1], v[3]) - 9) sin.push(mide(...gira(v[0], h[1])));
}
const q = (l: number[], p: number) => l.sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * p))]!.toFixed(2);
console.log('sin punto', sin.length, ['.5', '.9', '.99', '.999', '1'].map((p) => q(sin, +p)).join(' '), '· con punto', con.length, ['0', '.02', '.1', '.5'].map((p) => q(con, +p)).join(' '));
