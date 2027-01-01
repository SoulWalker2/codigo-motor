// Qué tan completo está un auto y qué avisos tiene que mostrar siempre.
import { enOrden, hojasDeLaComputadora } from './laminas';
import { computadoraConPines } from './pinesComputadora';
import { cuenta } from './textos';
import type { Contenido, EstadoDato, Evento, Manifest } from './tipos';

export type Conteo = Record<EstadoDato, number>;

export const confirmados = (c: Conteo): number => c.medido + c.con_fuente;
export const totalDatos = (c: Conteo): number => Object.values(c).reduce((a, b) => a + b, 0);

type Trae = Pick<Contenido, 'laminas' | 'componentes'>;
/** Lo que trae un auto que todavía no tiene circuitos ni medidas: las láminas de un manual y, a veces, los pines de la computadora. Las cuenta como la lista: una hoja en blanco no suma. */
const deManual = ({ laminas, componentes }: Trae) => ({ laminas: enOrden(laminas).filter((l) => !l.propia).length, pines: computadoraConPines(componentes)?.pines.length ?? 0 });

/** El aviso fijo de arriba. Un auto inventado lo muestra siempre, y uno sin nada confirmado también. */
export function avisoFijo(manifest: Manifest, conteo: Conteo, trae: Trae): string | null {
  if (manifest.ficticio) return 'Auto inventado. No midas con estos datos.';
  if (!totalDatos(conteo)) {
    const { laminas, pines } = deManual(trae);
    return pines ? `Pines sin verificar. ${hojasDeLaComputadora(trae.laminas).length ? 'Compáralos con la lámina.' : 'Confírmalos antes de medir.'}` : laminas ? 'Solo láminas del manual, sin medidas cargadas.' : 'Sin datos cargados: solo lo que agregues tú.';
  }
  if (!confirmados(conteo)) return 'Nada de este auto está confirmado todavía.';
  return null;
}

/** Cuánto se puede confiar en el auto entero, en una línea. */
export function resumenConfianza(conteo: Conteo, trae: Trae): string {
  const si = confirmados(conteo), total = totalDatos(conteo);
  if (!total) {
    const { laminas, pines } = deManual(trae);
    return pines ? `${laminas ? `${cuenta(laminas, 'lámina', 'láminas')} y ` : ''}${cuenta(pines, 'pin', 'pines')} de la computadora, sin verificar` : laminas ? `${cuenta(laminas, 'lámina', 'láminas')} del manual, sin medidas` : 'Sin datos';
  }
  return si ? `${si} de ${total} datos confirmados` : 'Ningún dato confirmado';
}

/** Huecos que se ven solos mirando los datos, además de la lista que ya trae el paquete. */
export function huecos(d: Contenido): string[] {
  const cables = d.circuitos.flatMap((c) => c.cables);
  const sinColor = cables.filter((c) => !c.color.base).length;
  const pinesSinNumero = new Set(cables.flatMap((c) => [c.de, c.a]).filter((p) => p.pin.startsWith('?')).map((p) => `${p.componente}.${p.pin}`)).size;
  const sinValor = d.componentes.flatMap((c) => c.pruebas ?? []).filter((p) => p.esperado.estado === 'no_encontrado').length;
  return [
    sinColor ? `${cuenta(sinColor, 'cable', 'cables')} sin color cargado` : '',
    pinesSinNumero ? `${cuenta(pinesSinNumero, 'pin', 'pines')} sin número` : '',
    sinValor ? `${cuenta(sinValor, 'medida', 'medidas')} sin valor para comparar` : '',
    d.laminas.length ? '' : 'ninguna lámina cargada',
    d.ecus.length ? '' : computadoraConPines(d.componentes) ? 'la computadora, sin fotos' : 'la computadora, sin cargar',
  ].filter(Boolean);
}

/** Lo que hace falta para armar el perfil de un carro que recién se pidió. */
export function paraArmarPerfil(e: Evento, diagramas = 0): { que: string; listo: boolean }[] {
  return [
    { que: 'Modelo, año y motor', listo: Boolean(e.carro?.descripcion?.trim()) },
    { que: 'El VIN, para saber dónde se armó', listo: Boolean(e.carro?.vin) },
    { que: 'Foto de la etiqueta de la computadora', listo: Boolean(e.fotos?.length) },
    { que: 'El diagrama eléctrico, con la página de los colores', listo: diagramas > 0 },
  ];
}
