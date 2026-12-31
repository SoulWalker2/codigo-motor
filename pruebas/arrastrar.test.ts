// Dónde queda la ficha al soltarla.
import { expect, it } from 'vitest';
import { dondeQueda } from '../src/pantallas/comunes/arrastrar';

const larga = { media: 450, entera: 700 }, corta = { media: 300, entera: 300 };

it('soltada despacio, va a lo más cercano', () => {
  expect(dondeQueda({ ...larga, alto: 460, velocidad: 0 })).toBe('media');
  expect(dondeQueda({ ...larga, alto: 600, velocidad: 0 })).toBe('entera');
  expect(dondeQueda({ ...larga, alto: 300, velocidad: 0.1 })).toBe('media');
  expect(dondeQueda({ ...larga, alto: 200, velocidad: 0 })).toBe('cerrada');
});
it('con un tirón corto alcanza, y baja de a un paso', () => {
  expect(dondeQueda({ ...larga, alto: 430, velocidad: 0.9 })).toBe('cerrada');
  expect(dondeQueda({ ...larga, alto: 680, velocidad: 0.9 })).toBe('media');
  expect(dondeQueda({ ...larga, alto: 470, velocidad: -0.9 })).toBe('entera');
});
it('un tirón para arriba salva una que ya casi se cerraba', () => {
  expect(dondeQueda({ ...larga, alto: 150, velocidad: -0.9 })).toBe('media');
});
it('la que no tiene más para mostrar no se agranda', () => {
  expect(dondeQueda({ ...corta, alto: 310, velocidad: -2 })).toBe('media');
  expect(dondeQueda({ ...corta, alto: 290, velocidad: 0 })).toBe('media');
  expect(dondeQueda({ ...corta, alto: 290, velocidad: 2 })).toBe('cerrada');
});
