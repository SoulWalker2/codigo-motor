import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { caminosHasta, empezar, encontrado, faltan, responder, siguiente, sintomas, type Camino, type Culpable } from '../src/dominio/mitades';
import { renglon, resumen, sobreQue, unir, vigentes } from '../src/dominio/registro';
import { fallasRepetidas, referenciaSana } from '../src/dominio/sanos';
import type { Evento } from '../src/dominio/tipos';
import { EJEMPLOS, ejemplo, redDe } from './ayudas';

const datos = ejemplo('demo-inventado'), red = redDe(datos);
const reales: Evento[] = readFileSync(join(EJEMPLOS, 'notas-exportadas/eventos.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));

let n = 0;
const ev = (parte: Partial<Evento>): Evento => ({ id: `id-${++n}`, fecha: `2026-12-30T10:${String(n % 60).padStart(2, '0')}:00-03:00`, equipo: 'telefono', app: '0.1.0', tipo: 'nota', texto: '', ...parte });
const medida = (valor: number, carro: Evento['carro'], extra: Partial<Evento> = {}) => ev({
  tipo: 'medicion', sobre: { auto: 'demo', componente: 's1', prueba: 's1-alimentacion' }, medicion: { magnitud: 'tension_dc', valor, unidad: 'V', resultado: 'dentro' }, carro, ...extra,
});

describe('el registro solo crece', () => {
  it('una corrección tapa a la anterior y una anulación la saca', () => {
    const a = ev({ texto: 'uno' }), b = ev({ texto: 'dos', reemplaza: a.id }), c = ev({ texto: 'tres' }), d = ev({ tipo: 'anulacion', reemplaza: c.id });
    expect(vigentes([a, b, c, d]).map((e) => e.texto)).toEqual(['dos']);
  });
  it('juntar dos veces lo mismo no duplica nada', () => {
    const primera = unir([], reales);
    expect(primera).toMatchObject({ repetidos: 0 });
    expect(unir(primera.nuevos, reales)).toEqual({ nuevos: [], repetidos: 4 });
  });
});

describe('cómo se lee una nota', () => {
  it('dice de qué habla y qué propone', () => {
    expect(reales.map((e) => sobreQue(e, datos))).toEqual(['S1, sensor de giro', 'cable de E1 a S2', '', '']);
    expect(renglon(reales[0]!, datos)).toBe('**Medida**, S1, sensor de giro, «Le llegan 5 V»: 4,97 V, dentro de lo esperado. Me dio bien. Auto sano. Carro: Auto inventado gris.');
    expect(renglon(reales[1]!, datos)).toContain('debería decir marrón con raya verde');
    expect(renglon(reales[1]!, datos)).toContain('Hay foto');
    expect(renglon(reales[2]!, datos)).toMatch(/^\*\*Llega un carro\*\*: Auto inventado 2012/);
  });
  it('el resumen cuenta las vigentes y nombra el paquete', () => {
    const r = resumen(reales, () => datos, '2026-12-30');
    expect(r).toContain('# Notas del taller, 30/12/2026');
    expect(r).toContain('4 notas. App 0.2.0. Paquetes: demo-inventado 1.0.0.');
    expect(r.split('\n').filter((l) => l.startsWith('- '))).toHaveLength(4);
  });
});

describe('memoria de autos sanos', () => {
  const sobre = { auto: 'demo', prueba: 's1-alimentacion' };
  it('con tres autos sanos es referencia; los que tienen falla no entran', () => {
    const lista = [medida(4.95, { vin: 'A', sano: true }), medida(5.04, { vin: 'B', sano: true }), medida(5, { vin: 'C', sano: true }), medida(3.1, { vin: 'D', sano: false }), medida(9, { vin: 'E' })];
    expect(referenciaSana(lista, sobre)).toMatchObject({ autos: 3, alcanza: true, min: 4.95, max: 5.04, unidad: 'V' });
  });
  it('dos medidas del mismo carro cuentan una sola vez, con la última', () => {
    const lista = [medida(4.9, { descripcion: 'Fox gris', sano: true }), medida(5.1, { descripcion: 'fox GRIS', sano: true })];
    expect(referenciaSana(lista, sobre)).toMatchObject({ autos: 1, alcanza: false, min: 5.1, max: 5.1 });
  });
  it('lo anulado no cuenta, y sin medidas no hay referencia', () => {
    const a = medida(5, { sano: true });
    expect(referenciaSana([a, ev({ tipo: 'anulacion', reemplaza: a.id })], sobre)).toBeNull();
    expect(referenciaSana([], sobre)).toBeNull();
  });
});

describe('fallas que se repiten', () => {
  const falla = (causa: string, sintoma = 'No arranca', componente = 'm1') => ev({ tipo: 'falla_resuelta', sobre: { auto: 'demo', componente }, propuesta: { campo: 'falla', valor: { sintoma, codigo: 'P0230', causa } }, texto: causa });
  it('las agrupa por causa aunque estén escritas distinto', () => {
    const r = fallasRepetidas([falla('Relé quemado'), falla('rele quemado.', 'Se apaga'), falla('Bomba trabada'), falla('Otra', 'x', 's1')], { auto: 'demo', componente: 'm1' });
    expect(r.map((f) => [f.causa, f.veces])).toEqual([['Relé quemado', 2], ['Bomba trabada', 1]]);
    expect(r[0]!.sintomas).toEqual(['No arranca', 'Se apaga']);
  });
});

describe('búsqueda por mitades', () => {
  const bomba = caminosHasta(red, { componente: 'm1', pin: '1' });
  const nombre = (c: Culpable) => c.tipo === 'cable' ? c.cable.id : c.pieza.codigo;

  it('arma el camino de la bomba desde el positivo', () => {
    expect(bomba).toHaveLength(1);
    expect(bomba[0]!.puntos.map((p) => `${p.pieza.codigo}.${p.pin}`)).toEqual(['30.30', 'F1.a', 'F1.b', 'K1.30', 'K1.87', 'M1.1']);
    expect(bomba[0]!.tramos.map((t) => t.culpables.map(nombre))).toEqual([['c1'], ['F1'], ['c2'], ['K1'], ['c3']]);
    expect(bomba[0]!.puntos[4]!.condiciones).toEqual(['Con el relé activado']);
    expect(bomba[0]!.puntos[2]!.prueba?.id).toBe('f1-salida');
  });

  /** Simula un corte: hasta ese tramo hay corriente y después no. −1 es que ni siquiera sale del origen. */
  const simular = (c: Camino, corte: number) => {
    let a = empezar(c), p: number | null;
    while ((p = siguiente(c, a)) !== null) a = responder(a, p, p <= corte);
    return { donde: encontrado(c, a), medidas: a.medidos.length };
  };
  it('con un corte en cualquier parte del camino llega al tramo correcto en tres medidas o menos', () => {
    bomba[0]!.tramos.forEach((t, i) => {
      const r = simular(bomba[0]!, i);
      expect(r.donde).toBe(t);
      expect(r.medidas).toBeLessThanOrEqual(3);
    });
    expect(faltan(bomba[0]!, empezar(bomba[0]!))).toBe(3);
  });
  it('si en el origen tampoco hay, no le echa la culpa al cable', () => expect(simular(bomba[0]!, -1)).toEqual({ donde: 'antes', medidas: 3 }));
  it('en un camino de un solo cable pide medir del otro lado antes de acusarlo', () => {
    const [cinco] = caminosHasta(red, { componente: 's1', pin: '1' });
    expect(siguiente(cinco!, empezar(cinco!))).toBe(0);
    expect(simular(cinco!, 0).donde).toBe(cinco!.tramos[0]);
    expect(simular(cinco!, -1).donde).toBe('antes');
  });
  it('acierta en caminos de cualquier largo', () => {
    for (let largo = 1; largo <= 40; largo++) {
      const pieza = bomba[0]!.origen.pieza, punto = (i: number) => ({ pieza, pin: String(i), condiciones: [] });
      const puntos = Array.from({ length: largo + 1 }, (_, i) => punto(i));
      const c: Camino = { clase: 'corriente', origen: puntos[0]!, objetivo: puntos[largo]!, puntos, tramos: puntos.slice(1).map((hasta, i) => ({ desde: puntos[i]!, hasta, culpables: [] })) };
      for (let corte = 0; corte < largo; corte++) {
        const r = simular(c, corte);
        expect(r.donde).toBe(c.tramos[corte]);
        expect(r.medidas).toBeLessThanOrEqual(Math.ceil(Math.log2(largo)) + 1);
      }
    }
  });
  it('sirve también para la línea de 5 V y para la masa, y no pide medir adentro de un empalme', () => {
    const [cinco] = caminosHasta(red, { componente: 's1', pin: '1' }), [masa] = caminosHasta(red, { componente: 's2', pin: '2' });
    expect(cinco!.puntos.map((p) => `${p.pieza.codigo}.${p.pin}`)).toEqual(['U1.5', 'S1.1']);
    expect(cinco!.origen.condiciones).toEqual(['Contacto puesto']);
    expect(masa!.clase).toBe('masa');
    expect(masa!.puntos.map((p) => p.pieza.codigo)).toEqual(['U1', 'S2']);
    expect(masa!.tramos[0]!.culpables.map(nombre)).toEqual(['c10', 'E1', 'c12']);
  });
  it('un sensor de 5 V nunca se busca desde los 12 V', () => {
    for (const c of caminosHasta(red, { componente: 's1', pin: '1' })) expect(c.origen.pieza.tipo).toBe('computadora');
  });
  it('una señal no se busca así', () => expect(caminosHasta(red, { componente: 's1', pin: '2' })).toEqual([]));
  it('si hay dos orígenes, devuelve los dos para que elija la persona', () => {
    const doble = { ...red, cables: [...red.cables, { id: 'c99', de: { componente: 'b15', pin: '15' }, a: { componente: 'm1', pin: '1' }, conexion: { estado: 'sin_verificar' as const }, color: { estado: 'no_encontrado' as const } }] };
    expect(caminosHasta(doble, { componente: 'm1', pin: '1' }).map((c) => c.origen.pieza.codigo).sort()).toEqual(['15', '30']);
  });
  it('lista los síntomas que se pueden buscar', () => {
    const l = sintomas(red).map((s) => `${s.pieza.codigo}.${s.pin}`);
    expect(l).toEqual(expect.arrayContaining(['M1.1', 'M1.2', 'K1.86', 'U1.1', 'S1.1', 'S1.3', 'S2.2']));
    expect(l).not.toContain('S1.2');
  });
});
