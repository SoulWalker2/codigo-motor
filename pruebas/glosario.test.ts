import { describe, expect, it } from 'vitest';
import { hayAyuda, verAyuda } from '../src/dominio/glosario';
import type { EstadoDato, FuncionPin, Magnitud } from '../src/dominio/tipos';

const ESTADOS: EstadoDato[] = ['medido', 'con_fuente', 'sin_verificar', 'contradictorio', 'no_encontrado'];
const MAGNITUDES: Magnitud[] = ['tension_dc', 'tension_ac', 'resistencia', 'continuidad', 'corriente', 'frecuencia', 'forma_de_onda', 'presion'];
// 'desconocida' no necesita ayuda: no se le pone «?».
const FUNCIONES: FuncionPin[] = ['bateria', 'contacto', 'referencia_5v', 'masa', 'senal', 'control', 'bobina', 'contacto_rele', 'comunicacion', 'blindaje', 'paso'];

describe('glosario de los «?»', () => {
  it('explica todos los estados, magnitudes y funciones de pin que la app muestra con «?»', () => {
    for (const t of [...ESTADOS, ...MAGNITUDES, ...FUNCIONES]) {
      expect(hayAyuda(t), `falta la ayuda de «${t}»`).toBe(true);
      const a = verAyuda(t)!;
      expect(a.titulo.length, t).toBeGreaterThan(0);
      expect(a.texto.length, t).toBeGreaterThan(20);
    }
  });

  it('no inventa ayuda para un término que no existe', () => {
    expect(hayAyuda('no_existe_esto')).toBe(false);
    expect(verAyuda('no_existe_esto')).toBeNull();
  });
});
