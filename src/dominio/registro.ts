// El registro de notas solo crece: corregir o anular es agregar otra nota que apunta a la anterior.
import { colorDe, nombreColor } from './colores';
import { conPropias, carroPedido, idDePedido } from './laminaPropia';
import { verMedida } from './medir';
import { enMinuscula, fechaCorta } from './textos';
import type { ColorIec, Contenido, Evento, Resultado, Sobre, TipoEvento } from './tipos';

export const NOMBRE_TIPO: Record<TipoEvento, string> = {
  nota: 'Nota',
  medicion: 'Medida',
  correccion: 'Corrección',
  confirmacion: 'Confirmado',
  falla_resuelta: 'Falla resuelta',
  pedido_auto: 'Llega un carro',
  pedido_dato: 'Falta un dato',
  mejora_app: 'Idea para la app',
  anulacion: 'Anulada',
};

export const NOMBRE_RESULTADO: Record<Resultado, string> = {
  dentro: 'dentro de lo esperado',
  fuera: 'fuera de lo esperado',
  sin_referencia: 'sin valor para comparar',
};

/** Las notas que cuentan: sin las anuladas ni las que otra reemplazó. De la más vieja a la más nueva. */
export function vigentes(eventos: Evento[]): Evento[] {
  const fuera = new Set(eventos.map((e) => e.reemplaza).filter(Boolean));
  return porFecha(eventos.filter((e) => e.tipo !== 'anulacion' && !fuera.has(e.id)));
}

export const porFecha = (eventos: Evento[]): Evento[] =>
  [...eventos].sort((a, b) => Date.parse(a.fecha) - Date.parse(b.fecha) || a.id.localeCompare(b.id));

/** Juntar el teléfono con la PC es unir dos listas por id. Lo que ya estaba no se toca. */
export function unir(propios: Evento[], llegan: Evento[]): { nuevos: Evento[]; repetidos: number } {
  const ids = new Set(propios.map((e) => e.id));
  const nuevos = llegan.filter((e) => !ids.has(e.id));
  return { nuevos, repetidos: llegan.length - nuevos.length };
}

/** ¿La nota habla de esto? Compara solo los campos que se piden. */
export const hablaDe = (e: Evento, sobre: Sobre): boolean =>
  (Object.entries(sobre) as [keyof Sobre, string][]).every(([k, v]) => e.sobre?.[k] === v);

/** «S1, sensor de giro», «cable marrón de E1 a S2»… */
export function sobreQue(e: Evento, datos?: Contenido): string {
  const s = e.sobre;
  if (!s) return '';
  if (s.cable) {
    const cable = datos?.circuitos.flatMap((c) => c.cables).find((c) => c.id === s.cable);
    if (!cable) return `cable ${s.cable}`;
    const cod = (id: string) => datos!.componentes.find((p) => p.id === id)?.codigo ?? id;
    const color = colorDe(cable, e.carro?.ensamblado ?? null);
    return `cable ${color.base ? `${nombreColor(color)} ` : ''}de ${cod(cable.de.componente)} a ${cod(cable.a.componente)}`;
  }
  if (s.pieza_placa) {
    const chip = datos?.ecus.flatMap((x) => x.placa ?? []).flatMap((l) => l.piezas).find((p) => p.id === s.pieza_placa);
    return `placa, ${chip ? `${chip.marcado ?? ''} ${enMinuscula(chip.que_es)}`.trim() : s.pieza_placa}`;
  }
  if (s.componente) {
    const p = datos?.componentes.find((x) => x.id === s.componente);
    return (p ? `${p.codigo}, ${enMinuscula(p.nombre)}` : s.componente) + (s.pin ? `, pin ${s.pin}` : '');
  }
  if (s.lamina) return `lámina ${datos?.laminas.find((l) => l.id === s.lamina)?.titulo ?? s.lamina}`;
  if (s.ecu) return 'computadora';
  return '';
}

/** Qué prueba se hizo, con sus palabras: «Le llegan 5 V». */
export function pruebaDe(e: Evento, datos?: Contenido): string {
  const id = e.sobre?.prueba;
  if (!id || !datos) return '';
  const todas = [...datos.componentes.flatMap((c) => c.pruebas ?? []),
    ...datos.ecus.flatMap((x) => x.placa ?? []).flatMap((l) => l.piezas).flatMap((p) => p.pruebas ?? [])];
  return todas.find((p) => p.id === id)?.titulo ?? '';
}

/** Lo que propone una corrección, en una frase. */
export function verPropuesta(e: Evento, datos?: Contenido): string {
  const p = e.propuesta as { campo?: string; valor?: unknown } | null | undefined;
  if (!p?.campo) return '';
  const v = p.valor as Record<string, unknown> | string | undefined;
  if (p.campo === 'color' && v && typeof v === 'object') return `debería decir ${nombreColor({ base: v.base as ColorIec, raya: (v.raya as ColorIec) ?? null })}`;
  if (p.campo === 'zona' && v && typeof v === 'object') return `marcó dónde está ${datos?.componentes.find((c) => c.id === v.componente)?.codigo ?? v.componente}`;
  if (p.campo === 'ecu') return 'cargó una computadora';
  if (p.campo === 'lamina') return 'agregó un diagrama';
  return '';
}

/** Una línea por nota, para leer antes de mandar. Es lo que va en resumen.md. */
export function renglon(e: Evento, datos?: Contenido): string {
  const sobre = sobreQue(e, datos), prueba = pruebaDe(e, datos);
  const partes: string[] = [];
  if (e.medicion) partes.push(`${verMedida(e.medicion)}${e.medicion.resultado ? `, ${NOMBRE_RESULTADO[e.medicion.resultado]}` : ''}`);
  const propuesta = verPropuesta(e, datos);
  if (propuesta) partes.push(propuesta);
  if (e.texto.trim()) partes.push(e.texto.trim().replace(/\s*\n\s*/g, ' ').replace(/[.]$/, ''));
  if (e.fotos?.length) partes.push(e.fotos.length === 1 ? 'Hay foto' : `Hay ${e.fotos.length} fotos`);
  if (e.carro?.sano === true) partes.push('Auto sano');
  if (e.carro?.sano === false) partes.push('Auto con falla');
  if (e.tipo !== 'pedido_auto' && e.carro?.descripcion) partes.push(`Carro: ${e.carro.descripcion}`);
  const titulo = `**${NOMBRE_TIPO[e.tipo]}**${sobre ? `, ${sobre}` : ''}${prueba ? `, «${prueba}»` : ''}`;
  const carro = e.tipo === 'pedido_auto' ? [e.carro?.descripcion, e.carro?.vin && `VIN ${e.carro.vin}`].filter(Boolean).join(', ') : '';
  return `${titulo}: ${[carro, ...partes].filter(Boolean).join('. ')}.`;
}

/** El contenido de un carro, tenga paquete o no, con los diagramas que agregó él. */
export function datosDe(id: string, delPaquete: Contenido | undefined, notas: Evento[]): Contenido | undefined {
  const pedido = delPaquete ? undefined : notas.find((e) => e.tipo === 'pedido_auto' && idDePedido(e) === id), d = delPaquete ?? (pedido && carroPedido(pedido).contenido);
  return d && conPropias(d, notas);
}

export function resumen(eventos: Evento[], delPaquete: (id: string) => Contenido | undefined, hoy: string): string {
  const cuentan = vigentes(eventos), paquete = (id: string) => datosDe(id, delPaquete(id), cuentan);
  const usados = [...new Set(cuentan.map((e) => e.paquete && `${e.paquete.id} ${e.paquete.version}`).filter(Boolean))];
  const versiones = [...new Set(cuentan.map((e) => e.app))];
  const cabeza = [`${cuentan.length} ${cuentan.length === 1 ? 'nota' : 'notas'}.`,
    versiones.length ? `App ${versiones.join(', ')}.` : '', usados.length ? `Paquetes: ${usados.join(', ')}.` : ''].filter(Boolean).join(' ');
  const cambiadas = eventos.length - cuentan.length;
  const lineas = cuentan.map((e) => `- ${fechaCorta(e.fecha)}. ${renglon(e, e.paquete && paquete(e.paquete.id))}`);
  return [`# Notas del taller, ${fechaCorta(hoy)}`, '', cabeza, '', ...(lineas.length ? lineas : ['Todavía no hay notas.']),
    ...(cambiadas ? ['', `Además hay ${cambiadas} que se corrigieron o se anularon. Están completas en eventos.jsonl.`] : []), ''].join('\n');
}
