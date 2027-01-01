// Qué hace, en la computadora del motor, un pin que se lee en una lámina: «A12», «B/47», «T80/B45».
import type { Pieza, Pin } from './tipos';

const sinCeros = (n: string): string => n.replace(/^([A-Z]*)0+(?=\d)/, '$1');

/** El pin de la computadora cargada que se llama así. No dice que ese recuadro sea la computadora: eso lo mira quien pregunta. */
export function pinDeComputadora(texto: string, piezas: Pieza[]): { pieza: Pieza; pin: Pin } | null {
  const m = /^(?:T\d{2,3}[a-z]?\s?\/\s?)?([A-D])\s?[-/]?\s?(\d{1,3})$/.exec(texto.trim());
  if (!m) return null;
  const n = sinCeros(m[1]! + m[2]!);
  for (const pieza of piezas) if (pieza.tipo === 'computadora') { const pin = pieza.pines.find((p) => sinCeros(p.n) === n); if (pin?.nombre) return { pieza, pin }; }
  return null;
}

/** Si el nombre que la hoja le pone a un recuadro puede ser el de la computadora del motor. Sin nombre, también puede ser. */
export const puedeSerLaComputadora = (nombre: string | undefined): boolean => !nombre || (/comput|^u\.?c\b|uce\b|\becu\b|centralina|(unidade|central|m[oó]dulo).*(motor|inje)/i.test(nombre) && !/abs|airbag|conforto|imobil|porta|ventil|c[aâ]mbio|dire[cç]/i.test(nombre));
