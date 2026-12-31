import { describe, expect, it } from 'vitest';
import { recorrido, unidosPorDentro, type Paso, type Red } from '../src/dominio/recorrido';
import { ejemplo, redDe } from './ayudas';

const demo = redDe(ejemplo('demo-inventado'));
const fox = redDe(ejemplo('fox-16-2005'));

/** «U1, E1 [S2], S1», como en la tabla de prompts/fase-2.md. */
function enTexto(red: Red, id: string): string {
  return recorrido(red, id)!.pasos.filter((p) => p.tipo === 'pieza')
    .map((p) => p.pieza.codigo + (p.otras.length ? ` [${p.otras.map((o) => o.fin.codigo).join(', ')}]` : '')).join(', ');
}

describe('recorrido de cada cable de demo-inventado (tabla obligatoria de la fase 2)', () => {
  const tabla: Record<string, string> = {
    c1: '30, F1, K1, M1', c2: '30, F1, K1, M1', c3: '30, F1, K1, M1',
    c4: 'M1, 31', c5: '15, K1', c6: 'U1, K1', c7: '15, U1', c8: 'U1, S1', c9: 'U1, S1',
    c10: 'U1, E1 [S2], S1', c11: 'U1, E1 [S2], S1', c12: 'U1, E1 [S1], S2', c13: 'U1, S2', c14: 'U1, 31',
  };
  it.each(Object.entries(tabla))('%s: %s', (cable, esperado) => expect(enTexto(demo, cable)).toBe(esperado));
  it('la tabla cubre todos los cables', () => expect(Object.keys(tabla).sort()).toEqual(demo.cables.map((c) => c.id).sort()));
});

/** Dos paradas seguidas siempre están unidas por el cable que se muestra entre ellas. */
function revisarCadena(red: Red, pasos: Paso[]) {
  expect(pasos.length % 2).toBe(1);
  pasos.forEach((p, i) => {
    expect(p.tipo).toBe(i % 2 ? 'cable' : 'pieza');
    if (p.tipo === 'cable') {
      const antes = pasos[i - 1]!, despues = pasos[i + 1]!;
      if (antes.tipo !== 'pieza' || despues.tipo !== 'pieza') throw new Error('mal armado');
      const puntas = [`${p.cable.de.componente}.${p.cable.de.pin}`, `${p.cable.a.componente}.${p.cable.a.pin}`].sort();
      expect([`${antes.pieza.id}.${antes.sale}`, `${despues.pieza.id}.${despues.entra}`].sort()).toEqual(puntas);
      return;
    }
    // Y por dentro de la pieza, el pin de entrada tiene que estar unido al de salida.
    if (p.entra !== p.sale) expect([...unidosPorDentro(p.pieza, p.entra).keys()]).toContain(p.sale);
    for (const o of p.otras) {
      expect([o.cable.de.componente, o.cable.a.componente]).toContain(p.pieza.id);
      revisarCadena(red, o.pasos);
    }
  });
}

describe('regla general: nunca quedan vecinas dos piezas que no une un cable', () => {
  it.each([['demo-inventado', demo], ['fox-16-2005', fox]] as const)('%s', (_n, red) => {
    for (const c of red.cables) revisarCadena(red, recorrido(red, c.id)!.pasos);
  });

  it('en 300 redes armadas al azar', () => {
    let semilla = 7;
    const azar = (n: number) => (semilla = (semilla * 48271) % 2147483647) % n;
    for (let vuelta = 0; vuelta < 300; vuelta++) {
      const tipos = ['fusible', 'empalme', 'rele', 'sensor', 'computadora', 'alimentacion', 'masa', 'conector'] as const;
      const piezas = Array.from({ length: 3 + azar(9) }, (_, i) => {
        const tipo = tipos[azar(tipos.length)]!, pines = Array.from({ length: tipo === 'fusible' ? 2 : 2 + azar(3) }, (_x, j) => ({ n: String(j + 1), funcion: 'paso' as const }));
        return {
          id: `p${i}`, codigo: `P${i}`, nombre: `Pieza ${i}`, tipo, pines,
          ...(tipo === 'fusible' || tipo === 'conector' ? { continuidad: [['1', '2']] as [string, string][] } : {}),
          ...(tipo === 'rele' ? { conmutada: [{ pines: ['1', '2'] as [string, string], cuando: 'con el relé activado' }] } : {}),
        };
      });
      const punta = () => { const p = piezas[azar(piezas.length)]!; return { componente: p.id, pin: p.pines[azar(p.pines.length)]!.n }; };
      const cables = Array.from({ length: 1 + azar(14) }, (_, i) => ({ id: `c${i}`, de: punta(), a: punta(), conexion: { estado: 'no_encontrado' as const }, color: { estado: 'no_encontrado' as const } }))
        .filter((c) => c.de.componente !== c.a.componente);
      const red: Red = { piezas: new Map(piezas.map((p) => [p.id, p])), cables };
      for (const c of cables) {
        const r = recorrido(red, c.id)!;
        revisarCadena(red, r.pasos);
        expect(r.pasos.filter((p) => p.tipo === 'cable' && p.tocado)).toHaveLength(1);
        expect(r.cables.has(c.id)).toBe(true);
      }
    }
  });
});

describe('por dónde pasa y dónde se detiene', () => {
  const paso = (cable: string, codigo: string) => {
    const p = recorrido(demo, cable)!.pasos.find((x) => x.tipo === 'pieza' && x.pieza.codigo === codigo);
    if (p?.tipo !== 'pieza') throw new Error('no está');
    return p;
  };
  it('el relé se cruza solo entre 30 y 87, y avisa la condición', () => {
    expect(paso('c1', 'K1')).toMatchObject({ entra: '30', sale: '87', cuando: 'con el relé activado' });
    expect(paso('c4', 'M1').cuando).toBeUndefined();
  });
  it('la bobina del relé es un final', () => {
    expect(recorrido(demo, 'c5')!.piezas).toEqual(new Set(['b15', 'k1']));
    expect(recorrido(demo, 'c6')!.piezas).toEqual(new Set(['u1', 'k1']));
  });
  it('no sigue de largo por los positivos ni por las masas', () => {
    expect(recorrido(demo, 'c7')!.cables).toEqual(new Set(['c7']));
    expect(recorrido(demo, 'c4')!.cables).toEqual(new Set(['c4']));
  });
  it('enciende también las otras ramas del empalme', () => expect(recorrido(demo, 'c10')!.cables).toEqual(new Set(['c10', 'c11', 'c12'])));
  it('un cable que no existe no rompe nada', () => expect(recorrido(demo, 'zzz')).toBeNull());
  it('una continuidad en cadena llega hasta el final y arrastra la condición', () => {
    const pieza = { id: 'x', codigo: 'X', nombre: 'X', tipo: 'conector' as const, pines: ['1', '2', '3', '4'].map((n) => ({ n, funcion: 'paso' as const })), continuidad: [['1', '2'], ['3', '4']] as [string, string][], conmutada: [{ pines: ['2', '3'] as [string, string], cuando: 'con la llave en marcha' }] };
    expect([...unidosPorDentro(pieza, '1')]).toEqual([['2', undefined], ['3', 'con la llave en marcha'], ['4', 'con la llave en marcha']]);
  });
});
