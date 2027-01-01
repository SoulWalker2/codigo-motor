// Lo que comparten las fichas de una línea seguida en la lámina: en qué puede terminar y cuánto confiar.
import type { Llegada } from '../../dominio/lineas';
import type { TextoPx } from '../../dominio/textosLamina';
import { Aviso, plural } from './datos';

export const LLEGA: Record<Exclude<Llegada, 'zona' | 'caja'>, [string, string]> = {
  linea: ['Llega a otra línea', 'No hay un punto que las una. Si quieres seguir por ahí, toca esa línea.'],
  larga: ['Llega a una línea larga', 'Puede ser positivo, contacto o masa. Mira su número en la lámina.'],
  masa: ['Va a masa', 'Es el símbolo de las rayas cada vez más cortas: la carrocería o el negativo de la batería.'],
  simbolo: ['Llega a un símbolo o a un texto', 'Fíjate en la lámina qué es.'],
  fin: ['Aquí se termina la línea', 'Puede seguir en otra lámina, o haber algo que tapa el dibujo.'],
};

export function CuantoConfiar({ saltos, dudas, enCorte = [] }: { saltos: number; dudas: number; enCorte?: TextoPx[] }) {
  return <>
    <h3>Cuánto confiar</h3>
    <Aviso>La app siguió el dibujo sola. Antes de medir, repásala con el dedo{saltos + dudas ? ', sobre todo aquí:' : ': en un cruce o debajo de un texto se puede equivocar.'}</Aviso>
    {!!(saltos + dudas) && <ul className="lista">
      {enCorte.map((t) => <li key={t.n}>Donde se corta dice <b>{t.t}</b>. Si ahí hay un conector, son dos cables y no uno.</li>)}
      {!!saltos && <li>En {plural(saltos, 'lugar', 'lugares')} la línea se corta, casi siempre por un texto, y la app supuso que sigue derecho. Está a puntos.</li>}
      {!!dudas && <li>En {plural(dudas, 'lugar', 'lugares')} la toca otra línea sin un punto que las una. Están con un círculo.</li>}
    </ul>}
  </>;
}
