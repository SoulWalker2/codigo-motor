// Los diagramas que agregó él desde el teléfono, y los carros que todavía no tienen paquete.
// Viajan en una nota, como todo lo que hace: se ven enseguida y salen en el archivo que se exporta.
import type { TextoLamina } from './armarTextos';
import type { Conteo } from './falta';
import type { Contenido, Evento, Idioma, Lamina } from './tipos';

export interface LaminaPropia {
  id: string;
  titulo: string;
  imagen: string;
  ancho: number;
  alto: number;
  /** En qué idioma están los colores. Sin esto no se traducen. */
  idioma?: Idioma;
  textos?: TextoLamina[];
  /** De qué archivo salió y qué hoja era. */
  archivo?: string;
  pagina?: number;
}

export function laminaDe(e: Evento): LaminaPropia | null {
  const p = e.propuesta as { campo?: string; valor?: Partial<LaminaPropia> } | null | undefined, v = p?.valor;
  return p?.campo === 'lamina' && v?.id && v.imagen && v.titulo && v.ancho! > 0 && v.alto! > 0 ? v as LaminaPropia : null;
}

/** Las de un carro, en el orden en que las agregó. */
export function laminasPropias(notas: Evento[], auto: string): Lamina[] {
  return notas.flatMap((e) => {
    const l = e.sobre?.auto === auto && laminaDe(e);
    return l ? [{ id: l.id, titulo: l.titulo, imagen: l.imagen, ancho: l.ancho, alto: l.alto, zonas: [], cita: { fuente: l.archivo ?? 'foto', ...(l.pagina ? { pagina: String(l.pagina) } : {}) }, propia: true as const, ...(l.textos ? { textos: l.textos } : {}), ...(l.idioma ? { idioma: l.idioma } : {}) }] : [];
  });
}

/** El contenido de un paquete con los diagramas que agregó él, para que el resto de la app no los distinga. */
export function conPropias(d: Contenido, notas: Evento[]): Contenido {
  // Quien arma el paquete usa el mismo identificador: cuando la lámina vuelve cargada, reemplaza a la suya.
  const delPaquete = new Set(d.laminas.filter((l) => !l.propia).map((l) => l.id)), suyas = laminasPropias(notas, d.auto.id).filter((l) => !delPaquete.has(l.id));
  return suyas.length || d.laminas.some((l) => l.propia) ? { ...d, laminas: [...d.laminas.filter((l) => !l.propia), ...suyas] } : d;
}

// ---------------------------------------------------------------- Un carro sin paquete

/** El identificador del carro que se pidió. Quien arme el paquete usa este mismo: así sus notas y sus diagramas siguen siendo de él. */
export const idDePedido = (e: Evento): string => `pedido-${e.id.slice(0, 8)}`;
export const esPedido = (id: string): boolean => id.startsWith('pedido-');

const SIN_DATOS: Conteo = { medido: 0, con_fuente: 0, sin_verificar: 0, contradictorio: 0, no_encontrado: 0 };

/** Con lo que escribió al pedirlo alcanza para abrirlo y ver sus diagramas. No inventa nada: todo lo demás está vacío. */
export function carroPedido(e: Evento): { id: string; version: string; conteo: Conteo; contenido: Contenido } {
  const id = idDePedido(e), modelo = e.carro?.descripcion?.trim() || 'Carro sin nombre';
  return {
    id, version: '0.0.0', conteo: SIN_DATOS,
    contenido: {
      manifest: { formato: 1, id, version: '0.0.0', titulo: modelo, creado: e.fecha.slice(0, 10), hecho_por: 'persona', ficticio: false },
      auto: { id, marca: '', modelo, anio_desde: 0, anio_hasta: 0, motor: { nombre: '' }, ensamblado: [], falta: [] },
      fuentes: [], componentes: [], circuitos: [], laminas: [], ecus: [],
    },
  };
}
