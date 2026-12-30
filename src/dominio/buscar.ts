// El buscador: por código, nombre, otros nombres, número de pin y color de cable.
import { COLORES, colorDe, infoColor } from './colores';
import { buscarEtiqueta, distancia } from './etiqueta';
import { sinAcentos } from './textos';
import type { Cable, ColorIec, Contenido, Pieza, Pin } from './tipos';

export type Hallazgo =
  | { tipo: 'pieza'; pieza: Pieza; puntos: number }
  | { tipo: 'pin'; pieza: Pieza; pin: Pin; puntos: number }
  | { tipo: 'cable'; cable: Cable; circuito: string; puntos: number };

// «rotación» (español), «rotação» (portugués) y «rotacion» tienen que encontrarse entre sí.
const raiz = (p: string): string => p.length < 4 ? p : p.replace(/(ciones|coes|cion|cao)$/, 'c').replace(/([^s])s$/, '$1');
export const palabras = (texto: string): string[] => sinAcentos(texto).split(/[^a-z0-9?]+/).filter(Boolean).map(raiz);

const SOBRAN = new Set(['cable', 'pin', 'con', 'raya', 'de', 'del', 'la', 'el', 'y', 'a', 'al', 'en', 'color', 'pata', 'terminal']);

const FEMENINOS: Record<string, string> = { negra: 'negro', roja: 'rojo', blanca: 'blanco', amarilla: 'amarillo' };
const NOMBRES_COLOR = new Map<string, ColorIec>();
for (const c of COLORES) {
  NOMBRES_COLOR.set(sinAcentos(c.es), c.iec);
  NOMBRES_COLOR.set(c.abrev.toLowerCase(), c.iec);
}
// Los códigos internacionales valen solo si no se pisan con las abreviaturas de pantalla.
for (const c of COLORES) if (!NOMBRES_COLOR.has(c.iec.toLowerCase())) NOMBRES_COLOR.set(c.iec.toLowerCase(), c.iec);
NOMBRES_COLOR.set('cafe', 'BN').set('lila', 'VT').set('morado', 'VT').set('celeste', 'BU').set('rosado', 'PK');
const color = (p: string): ColorIec | undefined => NOMBRES_COLOR.get(FEMENINOS[p] ?? p);

/** Cuánto se parece una pieza a lo que se busca. 0 si alguna palabra no aparece en ningún lado. */
export function puntosPieza(p: Pieza, buscadas: string[], conErrores: boolean): number {
  if (!buscadas.length) return 0;
  const codigo = sinAcentos(p.codigo).replace(/[^a-z0-9]/g, '');
  const grupos: [string[], number][] = [
    [palabras(p.nombre), 50], [palabras((p.otros_nombres ?? []).join(' ')), 45],
    [palabras(p.tipo), 25], [palabras((p.codigos_falla ?? []).map((c) => c.codigo).join(' ')), 40],
    [(p.repuestos ?? []).map((r) => sinAcentos(r.numero).replace(/[^a-z0-9]/g, '')), 40],
    [palabras([p.ubicacion?.texto, p.que_es].filter(Boolean).join(' ')), 8],
  ];
  let total = 0;
  for (const b of buscadas) {
    let mejor = codigo === b ? 100 : codigo.startsWith(b) ? 70 : 0;
    for (const [lista, valor] of grupos) for (const w of lista) {
      if (w === b) mejor = Math.max(mejor, valor);
      else if (b.length >= 2 && w.startsWith(b)) mejor = Math.max(mejor, valor * 0.8);
      else if (conErrores && b.length >= 5 && Math.abs(w.length - b.length) <= 1 && distancia(w, b) <= 1) mejor = Math.max(mejor, valor * 0.5);
    }
    if (!mejor) return 0;
    total += mejor;
  }
  return total / buscadas.length;
}

export function buscar(texto: string, datos: Contenido, ensamblado: string | null): Hallazgo[] {
  const todas = palabras(texto);
  if (!todas.length) return [];
  const utiles = todas.filter((p) => !SOBRAN.has(p));
  const buscadas = utiles.length ? utiles : todas;
  const salida: Hallazgo[] = [];

  const deCables = (prueba: (c: Cable) => number) => {
    for (const circ of datos.circuitos) for (const cable of circ.cables) {
      const puntos = prueba(cable);
      if (puntos) salida.push({ tipo: 'cable', cable, circuito: circ.id, puntos });
    }
  };

  // Colores: «verde», «verde con raya amarilla», «VE/AM»…
  const colores = buscadas.map(color);
  if (colores.length <= 2 && colores.every(Boolean)) {
    const [b, r] = colores;
    deCables((c) => {
      const k = colorDe(c, ensamblado);
      if (!k.base) return 0;
      if (r) return k.base === b && k.raya === r ? 90 : k.base === r && k.raya === b ? 30 : 0;
      return k.base === b ? (k.raya ? 55 : 60) : k.raya === b ? 30 : 0;
    });
  }
  // …o tal como está impreso en el diagrama: «MR/AZ».
  const impreso = sinAcentos(texto).replace(/\s/g, '').replace('-', '/');
  if (impreso.length >= 2) deCables((c) => {
    const k = colorDe(c, ensamblado);
    return k.texto_fuente && sinAcentos(k.texto_fuente).replace(/\s/g, '').replace('-', '/') === impreso ? 80 : 0;
  });

  // Pines: «53», «pin 5», «U1 5».
  const numeros = buscadas.filter((p) => /^[a-z]?\d+[a-z]?$/.test(p));
  for (const n of numeros) {
    const resto = buscadas.filter((p) => p !== n);
    for (const pieza of datos.componentes) {
      if (pieza.tipo === 'alimentacion' || pieza.tipo === 'masa') continue;
      const pin = pieza.pines.find((p) => p.n.toLowerCase() === n);
      if (!pin) continue;
      const depieza = resto.length ? puntosPieza(pieza, resto, false) : 1;
      if (depieza) salida.push({ tipo: 'pin', pieza, pin, puntos: (resto.length ? 60 : 20) + (pieza.tipo === 'computadora' ? 25 : 0) + depieza / 10 });
    }
  }

  // Un número de repuesto o de computadora, escrito con o sin espacios: «045 906 433 A».
  const pegado = sinAcentos(texto).replace(/[^a-z0-9]/g, '');
  if (pegado.length >= 5 && (pegado.match(/\d/g)?.length ?? 0) >= 4) {
    const computadoras = new Set(buscarEtiqueta(texto, datos.ecus).map((c) => c.ecu.componente));
    for (const pieza of datos.componentes) {
      if (computadoras.has(pieza.id) || (pieza.repuestos ?? []).some((r) => sinAcentos(r.numero).replace(/[^a-z0-9]/g, '').includes(pegado))) salida.push({ tipo: 'pieza', pieza, puntos: 85 });
    }
  }

  const piezas = (conErrores: boolean) => {
    for (const pieza of datos.componentes) {
      const puntos = puntosPieza(pieza, buscadas, conErrores);
      if (puntos) salida.push({ tipo: 'pieza', pieza, puntos });
    }
  };
  piezas(false);
  if (!salida.length) piezas(true);

  const vistos = new Map<string, Hallazgo>();
  for (const h of salida) {
    const clave = h.tipo === 'cable' ? `c:${h.cable.id}` : h.tipo === 'pin' ? `n:${h.pieza.id}:${h.pin.n}` : `p:${h.pieza.id}`;
    if ((vistos.get(clave)?.puntos ?? 0) < h.puntos) vistos.set(clave, h);
  }
  return [...vistos.values()].sort((a, b) => b.puntos - a.puntos);
}

/** Todas las piezas, en el orden en que se buscan en un diagrama: por código, con los números como números. */
export function listaDePiezas(piezas: Pieza[]): Pieza[] {
  return [...piezas].sort((a, b) => a.codigo.localeCompare(b.codigo, 'es', { numeric: true }));
}

/** Para mostrar el color buscado al lado del resultado. */
export const nombreIec = (c: ColorIec): string => infoColor(c).es;
