// El circuito, dibujado desde los datos del paquete.
import { memo } from 'react';
import { abrevColor, bordeDe, colorDe, infoColor } from '../dominio/colores';
import { medioDeRuta } from '../dominio/geometria';
import { verPin } from '../dominio/textos';
import type { Circuito, Coord, Pieza, PiezaDibujada } from '../dominio/tipos';

export interface Encendido {
  cables: Set<string>;
  piezas: Set<string>;
  /** La pieza que se tocó, con borde grueso. */
  elegida?: string | undefined;
  /** Hacia dónde avanzan los puntos en cada cable. */
  sentido?: Map<string, 1 | -1>;
}

const camino = (puntos: Coord[]) => `M${puntos.map((p) => p.join(' ')).join('L')}`;
/** Las tres capas del resplandor. El ancho y la fuerza de cada una están en app.css. */
const CAPAS = [1, 2, 3];

export const DibujoCircuito = memo(function DibujoCircuito({ circuito, piezas, ensamblado, encendido, marcas }: {
  circuito: Circuito; piezas: Map<string, Pieza>; ensamblado: string | null; encendido: Encendido | null;
  /** Cables ya revisados, para la pantalla de revisión. */
  marcas?: Map<string, 'bien' | 'mal'>;
}) {
  const { dibujo } = circuito, rutas = new Map(dibujo.rutas.map((r) => [r.cable, r.puntos]));
  const vivo = (id: string) => encendido?.cables.has(id) ?? false;
  const elegida = encendido?.elegida && dibujo.piezas.find((p) => p.componente === encendido.elegida), suya = elegida && piezas.get(elegida.componente);
  return (
    <svg className={`dibujo ${encendido ? 'haysel' : ''}`} width={dibujo.ancho} height={dibujo.alto} viewBox={`0 0 ${dibujo.ancho} ${dibujo.alto}`} aria-hidden="true">
      {/* Lo elegido resplandece por debajo de todos los cables: por encima de otro le cambiaría el color. */}
      {encendido && circuito.cables.map((k) => {
        const puntos = vivo(k.id) && rutas.get(k.id), { base } = colorDe(k, ensamblado);
        return puntos && <g key={k.id} className="brillo" style={base ? { color: infoColor(base).hex } : undefined}>{CAPAS.map((n) => <path key={n} d={camino(puntos)} />)}</g>;
      })}
      {elegida && suya && <g className="brillo ambar">{CAPAS.map((n) => <Contorno key={n} p={elegida} pieza={suya} />)}</g>}
      {circuito.cables.map((k) => {
        const puntos = rutas.get(k.id);
        if (!puntos) return null;
        const c = colorDe(k, ensamblado), d = camino(puntos);
        return (
          <g key={k.id} data-cable={k.id} data-color={abrevColor(c)} className={`cb borde-${bordeDe(c.base)} ${vivo(k.id) ? 'vivo' : ''} ${c.base ? '' : 'sincolor'} ${encendido?.sentido?.get(k.id) === -1 ? 'al-reves' : ''}`}>
            <path className="borde" d={d} />
            <path className="base" d={d} style={c.base ? { stroke: infoColor(c.base).hex } : undefined} />
            {c.raya && <path className="raya" d={d} style={{ stroke: infoColor(c.raya).hex }} />}
            {vivo(k.id) && <path className="flujo" d={d} />}
          </g>
        );
      })}
      {dibujo.piezas.map((p) => {
        const pieza = piezas.get(p.componente);
        return pieza && (
          <g key={p.componente} data-pieza={p.componente} className={`pz ${encendido?.piezas.has(p.componente) ? 'viva' : ''} ${encendido?.elegida === p.componente ? 'elegida' : ''}`}>
            <Simbolo p={p} pieza={pieza} />
          </g>
        );
      })}
      {circuito.cables.map((k) => {
        const puntos = rutas.get(k.id);
        if (!puntos) return null;
        const [x, y] = medioDeRuta(puntos), t = abrevColor(colorDe(k, ensamblado)), marca = marcas?.get(k.id), w = t.length * 9 + 12;
        return (
          <g key={k.id} className={`etq ${vivo(k.id) ? 'viva' : 'detalle'}`}>
            <rect x={x - w / 2} y={y - 12} width={w} height="24" rx="5" />
            <text x={x} y={y + 6.5} textAnchor="middle" fontSize="19">{t}</text>
            {marca && <text className="marca" x={x + w / 2 + 4} y={y + 8} fontSize="24">{marca === 'bien' ? '✓' : '✗'}</text>}
          </g>
        );
      })}
    </svg>
  );
});

const esRedonda = (p: PiezaDibujada, pieza: Pieza) => (pieza.tipo === 'motor' || pieza.tipo === 'luz') && Math.abs(p.ancho - p.alto) < 2;

/** La forma de afuera de una pieza: un círculo, un rectángulo, una barra o un punto. */
function Contorno({ p, pieza, clase }: { p: PiezaDibujada; pieza: Pieza; clase?: string }) {
  if (pieza.tipo === 'empalme') return <circle className={clase} cx={p.x + p.ancho / 2} cy={p.y + p.alto / 2} r="9" />;
  if (esRedonda(p, pieza)) return <circle className={clase} cx={p.x + p.ancho / 2} cy={p.y + p.alto / 2} r={p.ancho / 2} />;
  return <rect className={clase} x={p.x} y={p.y} width={p.ancho} height={p.alto} rx={pieza.tipo === 'sensor' ? 16 : 4} />;
}

function Simbolo({ p, pieza }: { p: PiezaDibujada; pieza: Pieza }) {
  const cx = p.x + p.ancho / 2, cy = p.y + p.alto / 2, pin = (n: string) => p.pines.find((q) => q.n === n);

  if (pieza.tipo === 'alimentacion' || pieza.tipo === 'masa') {
    const largo = 24 + pieza.codigo.length * 11;
    return <>
      <Contorno p={p} pieza={pieza} clase="barra" />
      <text className="enbarra" x={p.x + 12} y={cy + 9} fontSize="26">{pieza.codigo}</text>
      {p.ancho > largo + pieza.nombre.length * 7.4 && <text className="enbarra" x={p.x + largo} y={cy + 7} fontSize="19">{pieza.nombre.toLowerCase()}</text>}
    </>;
  }
  if (pieza.tipo === 'empalme') return <Contorno p={p} pieza={pieza} clase="barra" />;

  const redonda = esRedonda(p, pieza);
  const r = p.ancho / 2, d45 = r * Math.SQRT1_2;
  const [c30, c87, c86, c85] = ['30', '87', '86', '85'].map(pin);
  const abajo = p.y + p.alto;
  const letra = Math.min(34, (p.ancho - 10) / Math.max(1, pieza.codigo.length * 0.5));
  return <>
    <Contorno p={p} pieza={pieza} clase="caja" />
    {pieza.tipo === 'luz' && redonda && <path className="trazo tenue" d={`M${cx - d45} ${cy - d45}L${cx + d45} ${cy + d45}M${cx + d45} ${cy - d45}L${cx - d45} ${cy + d45}`} />}
    {pieza.tipo === 'fusible' && <path className="trazo" d={`M${cx} ${p.y}V${p.y + 14}M${cx} ${abajo}V${abajo - 14}`} />}
    {/* El relé, con su contacto abierto y su bobina, si los pines están donde se espera. */}
    {pieza.tipo === 'rele' && c30 && c87 && c86 && c85 && c30.y < c87.y && c86.y < c85.y && p.alto >= 90 && <>
      <path className="trazo" d={`M${c30.x} ${p.y}v34M${c87.x} ${abajo}v-34M${c87.x} ${abajo - 34}l-22 -46M${c86.x} ${p.y}v36M${c85.x} ${abajo}v-36`} />
      <rect className="trazo" x={c86.x - 24} y={p.y + 36} width="48" height={p.alto - 72} />
      <path className="trazo" d={`M${c86.x - 24} ${abajo - 36}l48 ${72 - p.alto}`} />
    </>}
    <text x={cx} y={cy + letra / 3} textAnchor="middle" fontSize={letra}>{pieza.codigo}</text>
    {pieza.tipo === 'computadora' && p.ancho > 200 && <text className="chico detalle" x={cx} y={cy + 37} textAnchor="middle" fontSize="18">{pieza.nombre}</text>}
    {p.pines.map((q) => {
      const arriba = Math.abs(q.y - p.y) < 2, bajo = Math.abs(q.y - abajo) < 2, izq = Math.abs(q.x - p.x) < 2;
      const [x, y] = arriba || bajo ? [q.x + 9, q.y + (arriba ? 21 : -8)] : [q.x + (izq ? 8 : -8), q.y - 6];
      return <text key={q.n} className="detalle" x={x} y={y} textAnchor={arriba || bajo || izq ? 'start' : 'end'} fontSize="19">{verPin(q.n)}</text>;
    })}
  </>;
}
