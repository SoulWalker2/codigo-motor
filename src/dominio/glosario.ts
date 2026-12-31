// El glosario de los botones «?»: qué quiere decir cada término difícil, en palabras simples.
// Los textos están en datos/glosario.json. No son datos de un carro.
import glosario from '../../datos/glosario.json';

export interface Ayuda {
  titulo: string;
  texto: string;
  mas?: string[];
}

const TERMINOS = glosario.terminos as Record<string, Ayuda>;

/** El término tal como se guarda: una magnitud, un estado, una función de pin o una palabra del taller. */
export type Tema = keyof typeof glosario.terminos | string;

export const hayAyuda = (tema: Tema): boolean => tema in TERMINOS;

export const verAyuda = (tema: Tema): Ayuda | null => TERMINOS[tema] ?? null;
