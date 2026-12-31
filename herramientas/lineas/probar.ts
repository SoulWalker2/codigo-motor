// Mide cuánto acierta el seguidor en los diagramas inventados. Uso: node probar.ts archivo...
import { readFileSync } from 'node:fs';
import { leerTrazos, seguirLinea, type ZonaPx } from '../../src/dominio/lineas.ts';
let tot = 0, bien = 0, corto = 0, mal = 0; const fallos: string[] = [];
const conZonas = process.env.ZONAS !== 'no';
for (const f of process.argv.slice(2)) {
  const j = JSON.parse(readFileSync(f + '.json', 'utf8')), px = new Uint8ClampedArray(readFileSync(f + '.rgba').buffer), { ancho, alto } = j;
  const t0 = performance.now(), t = await leerTrazos((y, h) => px.subarray(y * ancho * 4, (y + h) * ancho * 4), ancho, alto), t1 = performance.now();
  const a = -j.rot * Math.PI / 180, cx = ancho / 2, cy = alto / 2, gira = (x: number, y: number): [number, number] => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)];
  // Las marcas de las piezas, como las haría una persona: un poco más grandes y corridas.
  let s = 7; const az = () => (s = (s * 48271) % 2147483647) / 2147483647 - 0.5;
  const zonas: ZonaPx[] = j.comp.map((c: any) => { const [x, y] = gira(c.x + c.ancho / 2, c.y + c.alto / 2), m = ancho / 350; return { id: c.id, x: x - c.ancho / 2 - m * 0.4 + az() * m, y: y - c.alto / 2 - m * 0.4 + az() * m, ancho: c.ancho + m * 0.8 + az() * m, alto: c.alto + m * 0.8 + az() * m }; });
  let b = 0, n = 0, tSeguir = 0;
  j.redes.forEach((r: any, i: number) => {
    const suyos = j.tramos.filter((q: number[]) => q[4] === i && Math.abs(q[0]! - q[2]!) + Math.abs(q[1]! - q[3]!) > 60 * ancho / 3508);
    for (const q of suyos) {
      // Se toca donde hay lugar: lejos de las otras líneas, como haría una persona.
      const otras = j.tramos.filter((w: number[]) => w[4] !== i), libre = (px: number, py: number) => Math.min(...otras.map((w: number[]) => Math.hypot(Math.max(Math.min(w[0]!, w[2]!) - px, 0, px - Math.max(w[0]!, w[2]!)), Math.max(Math.min(w[1]!, w[3]!) - py, 0, py - Math.max(w[1]!, w[3]!)))));
      const lugares = Array.from({ length: 21 }, (_, n) => (n + 2) / 24).map((n) => [q[0] + (q[2] - q[0]) * n, q[1] + (q[3] - q[1]) * n] as const).sort((m, o) => libre(...o) - libre(...m));
      if (libre(...lugares[0]!) < ancho / 350) continue;
      const [x, y] = gira(lugares[0]![0] + az() * 6, lugares[0]![1] + az() * 6), t2 = performance.now(), v = seguirLinea(t, conZonas ? zonas : [], x, y, ancho / 60); tSeguir += performance.now() - t2;
      const hay = conZonas ? [...new Set(v?.finales.flatMap((e) => (e.zona ? [e.zona] : [])))] : [...new Set(v?.finales.flatMap((e) => (e.caja ? [zonas.reduce((m, z) => { const d = Math.hypot(z.x + z.ancho / 2 - e.caja!.x - e.caja!.ancho / 2, z.y + z.alto / 2 - e.caja!.y - e.caja!.alto / 2); return d < m[1] ? [z.id, d] as [string, number] : m; }, ['?', 60] as [string, number])[0]] : [])))];
      const sobra = hay.filter((z) => !r.ids.includes(z)), falta = r.ids.filter((z: string) => !hay.includes(z));
      n++; tot++;
      if (sobra.length) { mal++; fallos.push(`${f} red ${i} en ${Math.round(x)},${Math.round(y)}: MAL, dio ${hay} y es ${r.ids}`); }
      else if (falta.length) { corto++; fallos.push(`${f} red ${i} en ${Math.round(x)},${Math.round(y)}: corto, dio ${hay} y es ${r.ids}; ${v?.finales.map((e) => e.que + (e.zona ? ':' + e.zona : '') + '@' + Math.round(e.x) + ',' + Math.round(e.y)).join(' ')}${v?.borde ? ' BORDE' : ''}`); }
      else { bien++; b++; }
    }
  });
  console.log(`${f}: ${b}/${n} · ${t.rectas.length} rectas, ${t.cajas.length} cajas, grueso ${t.grueso.toFixed(1)} · leer ${Math.round(t1 - t0)} ms, seguir ${(tSeguir / n).toFixed(1)} ms`);
}
console.log(`TOTAL bien ${bien} (${(bien / tot * 100).toFixed(1)} %), corto ${corto}, mal ${mal} de ${tot}`);
if (fallos.length) console.log(`\nLos que no salieron bien:\n${fallos.slice(0, 40).join('\n')}`);
process.exitCode = mal ? 1 : 0;
