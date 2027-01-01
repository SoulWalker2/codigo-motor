import { beforeEach, describe, expect, it } from 'vitest';
import { crearNavegacion, VISTA_INICIAL } from '../src/estado/navegar';
import type { Vista } from '../src/estado/tipos';

let pila: Vista[] = [];
const nav = crearNavegacion({ leer: () => pila, poner: (p) => { pila = p; } }), donde = () => pila.map((v) => v.capa?.tipo ?? v.elegido?.tipo ?? v.lamina ?? 'lista');
beforeEach(() => { pila = [{ ...VISTA_INICIAL, pestana: 'circuito', modo: 'lamina' }]; });

describe('entre muchas láminas', () => {
  it('se abre desde la lista, se pasa a otra, y «atrás» vuelve a la lista', () => {
    nav.verLamina('a'); nav.verLamina('b');
    expect(donde()).toEqual(['lista', 'b']);
    nav.volver();
    expect(donde()).toEqual(['lista']);
  });
  it('con una ficha o la lista encima, no se apilan', () => {
    nav.verLamina('a');
    nav.elegir({ tipo: 'texto', lamina: 'a', n: 1 }); nav.elegir({ tipo: 'texto', lamina: 'a', n: 2 });
    nav.verLamina('b');
    nav.ir({ capa: { tipo: 'laminas' } });
    nav.verLamina('c');
    expect(donde()).toEqual(['lista', 'c']);
    expect(pila[1]).toMatchObject({ elegido: null, capa: null, modo: 'lamina' });
  });
  it('la ficha de un pin se acuerda del cable desde el que se abrió', () => {
    const cable = { tipo: 'linea', lamina: 'a', x: 10, y: 20 } as const, pin = { tipo: 'pin', ecu: 'ecu', conector: '', n: 'B42' } as const;
    nav.verLamina('a'); nav.elegir(cable); nav.elegir(pin); nav.elegir(pin); nav.elegir({ ...pin, n: 'B43' });
    expect(donde()).toEqual(['lista', 'a', 'linea', 'pin', 'pin']);
    expect(pila.at(-1)!.elegido).toEqual({ ...pin, n: 'B43', desde: cable });
    nav.irAPestana('computadora'); nav.elegir(pin);
    expect(pila.at(-1)!.elegido).toEqual(pin);
  });
  it('si ya se estaba en una, se cambia en el lugar', () => {
    pila = [{ ...pila[0]!, lamina: 'a' }];
    nav.verLamina('b');
    expect(donde()).toEqual(['b']);
  });
  it('al ir a otra sección y volver, sigue la misma lámina', () => {
    nav.verLamina('a');
    nav.irAPestana('computadora'); nav.irAPestana('circuito');
    expect(donde()).toEqual(['a']);
    expect(pila[0]).toMatchObject({ pestana: 'circuito', modo: 'lamina' });
  });
});
