// La lista de pines de la computadora. Los nombres, los números y los avisos son inventados.
import { describe, expect, it } from 'vitest';
import { avisosDelPin, computadoraConPines, enDuda, enQueLaminas, filtrarPines, fuenteDeLosPines, nombreDelPin, porConector } from '../src/dominio/pinesComputadora';
import type { Lamina, Pieza, Pin } from '../src/dominio/tipos';

const pin = (n: string, nombre: string, funcion: Pin['funcion'] = 'senal'): Pin => ({ n, nombre, funcion });
const PINES = [pin('B02', 'Bomba de Combustible, Pin 01', 'control'), pin('A12', 'Inyector 1, Pin 01 (en duda, lee el aviso)', 'control'), pin('A2', 'Masa', 'masa'), pin('A05', 'Sensor de Presión, Pin 03 (+5v)', 'referencia_5v'), pin('B12', 'Bobina de Encendido 2, Pin 02 (en duda, lee el aviso)', 'control'), ...[20, 21, 22, 23, 24].map((n) => pin(`B${n}`, `Señal ${n}`))];
const GENERAL = { nivel: 'cuidado', texto: 'Una IA copió estos pines del esquema y los comparó: no coinciden los marcados «en duda», que se explican abajo.', fuentes: [{ fuente: 'pinout', pagina: '10' }] };
const DE_INYECTORES = { nivel: 'cuidado', texto: 'Inyectores y arranque en frío: el esquema los pone al revés.', fuentes: [{ fuente: 'pinout', pagina: '10' }] };
const DE_B12 = { nivel: 'cuidado', texto: 'B12, bobina 2: el esquema dice B/21.', fuentes: [{ fuente: 'esquema', pagina: '3' }] };
const computadora = { id: 'ecu', codigo: 'ECU', nombre: 'Computadora', tipo: 'computadora', pines: PINES, advertencias: [GENERAL, DE_INYECTORES, DE_B12] } as unknown as Pieza;
const avisos = (n: string) => avisosDelPin(computadora, n).map((a) => a.texto.slice(0, 10));

describe('los pines de la computadora', () => {
  it('con tres o cuatro pines es la de un circuito, no la lista entera', () => {
    expect(computadoraConPines([{ ...computadora, pines: PINES.slice(0, 4) }])).toBeUndefined();
    expect(computadoraConPines([computadora])).toBe(computadora);
  });
  it('van por conector y en orden de número', () => expect(porConector(PINES).map((g) => `${g.conector}: ${g.pines.map((p) => p.n).join(' ')}`)).toEqual(['A: A2 A05 A12', 'B: B02 B12 B20 B21 B22 B23 B24']));
  it('se buscan por número, con cero o sin él, por nombre y por lo que hacen', () => {
    const halla = (q: string) => filtrarPines(PINES, q).map((p) => p.n);
    expect([halla('a5'), halla('A/05'), halla('12'), halla('pin 2')]).toEqual([['A05'], ['A05'], ['A12', 'B12'], ['B02', 'A2']]);
    expect([halla('inyector'), halla('5 V'), halla('')]).toEqual([['A12'], ['A05'], PINES.map((p) => p.n)]);
  });
  it('la duda va aparte del nombre', () => expect([nombreDelPin(PINES[1]!), enDuda(PINES[1]!), enDuda(PINES[2]!)]).toEqual(['Inyector 1, Pin 01', true, false]));
});

describe('los avisos de un pin', () => {
  it('son los que lo nombran o hablan de él, y no el que habla de toda la lista', () => {
    expect(avisos('A12')).toEqual(['Inyectores']);
    expect(avisos('B12')).toEqual(['B12, bobin']);
    expect(avisos('A2')).toEqual([]);
  });
  it('un pin en duda siempre tiene alguno', () => { for (const p of PINES.filter(enDuda)) expect(avisos(p.n), p.n).not.toEqual([]); });
  it('la fuente es la que más citan', () => expect(fuenteDeLosPines(computadora)).toEqual({ fuente: 'pinout', pagina: '10' }));
});

describe('en qué láminas está un pin', () => {
  const hoja = (id: string, titulo: string, textos: string[]): Lamina => ({ id, titulo, imagen: 'a.webp', ancho: 1000, alto: 1000, idioma: 'pt', cita: { fuente: 'x' }, zonas: [], textos: textos.map((t, i) => ({ t, x: 0.1, y: 0.05 + i * 0.05, w: 0.04, h: 0.02 })) });
  it('cuenta la hoja de la computadora y no la de otra pieza con el mismo número', () => {
    const inyeccion = hoja('iny', 'Inyección: hoja 1', ['A12', 'B/02', 'A05', 'T80/B12', 'F90 05A', 'Vermelho/Preto', 'Marrom/Azul']), radio = hoja('ele', 'Radio', ['A12', 'A7']);
    expect(enQueLaminas('A12', computadora, [radio, inyeccion]).map((l) => l.lamina.id)).toEqual(['iny']);
    expect(enQueLaminas('B02', computadora, [radio, inyeccion]).map((l) => l.hay)).toEqual([[1]]);
    expect(enQueLaminas('B20', computadora, [radio, inyeccion])).toEqual([]);
  });
});
