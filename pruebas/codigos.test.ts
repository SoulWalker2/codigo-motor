// Los códigos del escáner, y a qué pieza mandan en cada carro.
import { describe, expect, it } from 'vitest';
import lista from '../datos/codigos-falla.json';
import { buscarCodigos, codigosDeLaPieza, leerCodigo, numeroVw, piezasDelCodigo } from '../src/dominio/codigos';
import { ejemplo } from './ayudas';

const demo = ejemplo('demo-inventado').componentes, fox = ejemplo('fox-16-2005').componentes;
const pieza = (de: typeof demo, id: string) => de.find((p) => p.id === id)!;

describe('la lista', () => {
  const codigos = Object.entries(lista.codigos) as [string, { titulo: string; causas: string[]; pieza?: string }][];
  it('cada código está bien escrito, dice qué es y qué suele ser', () => {
    expect(codigos.length).toBeGreaterThan(200);
    for (const [codigo, d] of codigos) {
      expect(codigo).toMatch(/^P[02]\d{3}$/);
      expect(d.titulo.length, codigo).toBeGreaterThan(10);
      expect(d.causas.length, codigo).toBeGreaterThan(0);
      if (d.pieza) expect(lista.piezas, codigo).toHaveProperty(d.pieza);
    }
  });
  it('dice de dónde sale y con qué licencia', () => {
    for (const f of lista.fuentes) expect(f.enlace).toMatch(/^https:/);
    expect(lista.fuentes[0]!.licencia).toContain('CC0');
  });
});

describe('leer lo que muestra el escáner', () => {
  it('es el mismo código escrito de cuatro maneras', () => {
    for (const t of ['P0321', 'p 0321', '0321', '16705', '000801']) expect(leerCodigo(t)?.codigo, t).toBe('P0321');
    expect(leerCodigo('P0321')?.dato?.titulo).toContain('giro');
  });
  it('los números de cinco cifras son los de las tablas de Volkswagen', () => {
    const tabla = { P0101: '16485', P0113: '16497', P0280: null, P0300: '16684', P0321: '16705', P0341: '16725', P0562: '16946', P1570: '17978', P1216: '17624', P2122: '18554', P2195: '18627' };
    for (const [codigo, n] of Object.entries(tabla)) if (n) { expect(numeroVw(codigo)).toBe(n); expect(leerCodigo(n)?.codigo ?? codigo).toBe(codigo); }
    expect(numeroVw('U0100')).toBeNull();
  });
  it('si no lo conoce dice por qué, y no inventa', () => {
    expect(leerCodigo('P1570')).toMatchObject({ codigo: 'P1570', falta: expect.stringContaining('cada marca') });
    expect(leerCodigo('17978')?.dato).toBeUndefined();
    expect(leerCodigo('B1000')?.falta).toContain('carrocería');
    expect(leerCodigo('P0999')?.falta).toContain('No está en la lista');
  });
  it('un pin, una pieza o el número de una computadora no son un código', () => {
    for (const t of ['53', 'G28', '0329', '032906032AA', '000906', '00090', '12345', '99999', '', 'verde']) expect(leerCodigo(t), t).toBeNull();
  });
});

describe('a qué pieza manda', () => {
  const ids = (codigo: string, de: typeof demo) => piezasDelCodigo(codigo, de).map((p) => p.id);
  it('por el nombre que le puso el taller o por el código de Volkswagen', () => {
    expect(ids('P0321', demo)).toEqual(['s1']);
    expect(ids('P0117', demo)).toEqual(['s2']);
    expect(ids('P0231', demo)[0]).toBe('m1');
    expect(ids('P0321', fox)).toEqual(['g28']);
    expect(ids('P0605', fox)).toEqual(['j220']);
  });
  it('si la pieza no está cargada, no manda a otra parecida', () => {
    expect(ids('P0171', demo)).toEqual([]);
    expect(ids('P0401', demo)).toEqual([]);
    expect(ids('P0117', fox)).toEqual([]);
    expect(ids('P0112', demo)).toEqual([]);
  });
  it('primero, lo que dice la ficha de la pieza', () => {
    const raro = demo.map((p) => (p.id === 'k1' ? { ...p, codigos_falla: [{ codigo: 'P0321', texto: 'x' }] } : p));
    expect(ids('P0321', raro)).toEqual(['k1', 's1']);
  });
  it('y al revés, qué códigos apuntan a una pieza, sin repetir los de su ficha', () => {
    const de = (id: string, lista: typeof demo) => codigosDeLaPieza(pieza(lista, id), lista).map((c) => c.codigo);
    expect(de('s1', demo)).toEqual(['P0320', 'P0321', 'P0322', 'P0323', 'P0335', 'P0336', 'P0337', 'P0338', 'P0339']);
    expect(de('g28', fox)).not.toContain('P0335');
    expect(de('g28', fox)).toContain('P0321');
    expect(de('f1', demo)).toEqual([]);
  });
});

it('se buscan también por lo que hacen', () => {
  expect(buscarCodigos('mezcla pobre').map((c) => c.codigo)).toContain('P0171');
  expect(buscarCodigos('golpeteo').length).toBeGreaterThan(3);
  expect(buscarCodigos('verde amarillo')).toEqual([]);
  expect(buscarCodigos('de')).toEqual([]);
});
