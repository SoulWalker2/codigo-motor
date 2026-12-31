// Piezas chicas que se repiten: cuánto confiar en un dato, la muestra de un color, las puntas del tester.
import { useState, type CSSProperties, type ReactNode } from 'react';
import { infoColor, nombreColor } from '../../dominio/colores';
import { fechaCorta, verPin } from '../../dominio/textos';
import type { Color, Fuente, Pieza, Punto, Respaldo } from '../../dominio/tipos';
import { useTienda } from '../../estado/tienda';
import { Ayuda } from './Ayuda';
import { Icono } from './Icono';

const LUGAR = { bateria_positivo: 'positivo de la batería', bateria_negativo: 'negativo de la batería', masa_chasis: 'masa, en el chasis' };

export function textoEstado(d: Respaldo, fuentes: Fuente[]): string {
  const cuando = d.confirmado_el ? `, ${fechaCorta(d.confirmado_el)}` : '';
  const f = d.fuentes?.map((x) => { const t = fuentes.find((y) => y.id === x.fuente)?.titulo; return t && (x.pagina ? `${t}, pág. ${x.pagina}` : t); }).find(Boolean);
  switch (d.estado) {
    case 'medido': return `Medido en un auto por ${d.confirmado_por}${cuando}`;
    case 'con_fuente': return `Comparado con el diagrama por ${d.confirmado_por}${cuando}`;
    case 'sin_verificar': return `Sin verificar${f ? `. Sale de: ${f}` : ''}`;
    case 'contradictorio': return 'Las fuentes no coinciden';
    case 'no_encontrado': return 'Este dato falta';
  }
}

/** Va siempre al lado del valor, nunca escondido detrás de un toque. */
export function Estado({ de }: { de: Respaldo }) {
  const fuentes = useTienda((s) => s.auto?.datos.fuentes) ?? [];
  return (
    <p className="estado">
      <Icono de={de.estado} grueso={2.4} />
      <span>{textoEstado(de, fuentes)}{de.nota ? `. ${de.nota}` : ''}</span>
      <Ayuda tema={de.estado} />
    </p>
  );
}

const SIN_COLOR = 'repeating-linear-gradient(135deg, var(--suave) 0 5px, var(--linea) 5px 8px)';
export function fondoColor(c: Pick<Color, 'base' | 'raya'>): string {
  if (!c.base) return SIN_COLOR;
  const b = infoColor(c.base).hex;
  return c.raya ? `linear-gradient(90deg, ${b} 0 36%, ${infoColor(c.raya).hex} 36% 64%, ${b} 64%)` : b;
}
export const Chip = ({ color }: { color: Pick<Color, 'base' | 'raya'> }) => <span className="chip" style={{ background: fondoColor(color) }} aria-hidden="true" />;
export const Muestra = ({ color }: { color: Pick<Color, 'base' | 'raya'> }) => <span className="muestra" style={{ background: fondoColor(color) }} role="img" aria-label={nombreColor(color)} />;
export const tonosVia = (c: Pick<Color, 'base' | 'raya'>): CSSProperties => (c.base
  ? { '--c1': infoColor(c.base).hex, '--c2': infoColor(c.raya ?? c.base).hex }
  : { '--c1': 'var(--suave)', '--c2': 'var(--linea)' }) as CSSProperties;

export function donde(p: Punto, piezas: Map<string, Pieza>): string {
  if ('lugar' in p) return LUGAR[p.lugar];
  const pieza = piezas.get(p.componente);
  const pin = pieza?.pines.find((x) => x.n === p.pin);
  // Un pin sin número se nombra por lo que hace: «pin de la señal» sirve, «pin ?» no.
  return p.pin.startsWith('?') && pin?.nombre ? `pin de ${pin.nombre.toLowerCase()} de ${pieza?.codigo}, falta su número` : `pin ${verPin(p.pin)} de ${pieza?.codigo ?? p.componente}`;
}

export function Punta({ color, en, piezas }: { color: 'roja' | 'negra'; en: Punto; piezas: Map<string, Pieza> }) {
  const tono = color === 'roja' ? '#D0261E' : '#1B1B1B';
  return (
    <div className="punta">
      <svg viewBox="0 0 58 16" aria-hidden="true">
        <path d="M0 8h22" stroke="var(--borde-cable)" strokeWidth="6.5" />
        <path d="M0 8h22" stroke={tono} strokeWidth="4.5" />
        <path d="M20 3h20l6 5-6 5H20z" fill={tono} stroke="var(--borde-cable)" />
        <path d="M46 8h12" stroke="var(--tinta2)" strokeWidth="2.5" />
      </svg>
      <span><b>{color === 'roja' ? 'Roja' : 'Negra'}</b> en {donde(en, piezas)}</span>
    </div>
  );
}

export function Aviso({ nivel = 'cuidado', children }: { nivel?: 'peligro' | 'cuidado'; children: ReactNode }) {
  return <div className={`aviso ${nivel === 'peligro' ? 'peligro' : ''}`}><Icono de="peligro" grueso={2.4} /><span>{children}</span></div>;
}

/** Una lista larga, plegada. Lo de adentro se arma recién al abrirla. */
export function Plegado({ titulo, abierto = false, children }: { titulo: string; abierto?: boolean; children: ReactNode }) {
  const [abre, setAbre] = useState(abierto);
  return <details open={abre} onToggle={(e) => setAbre(e.currentTarget.open)}><summary>{titulo}</summary>{abre && children}</details>;
}

/** Dos o más botones pegados, uno elegido. */
export function Partes<T extends string>({ que, opciones, valor, elegir, ancho }: { que: string; opciones: [T, string][]; valor: T | null; elegir: (v: T) => void; ancho?: boolean }) {
  return (
    <div className={`partes ${ancho ? 'ancho' : ''}`} role="group" aria-label={que}>
      {opciones.map(([v, t]) => <button key={v} type="button" aria-pressed={v === valor} onClick={() => elegir(v)}>{t}</button>)}
    </div>
  );
}

export const plural = (n: number, uno: string, varios: string): string => `${n} ${n === 1 ? uno : varios}`;
