import { describe, expect, it } from 'vitest';
import { armarTextos } from '../src/dominio/armarTextos';
import { carroPedido, conPropias, idDePedido, laminaDe, laminasPropias } from '../src/dominio/laminaPropia';
import { codigosPorNombre, leerBorne, leerDesignacion } from '../src/dominio/nomenclatura';
import { deCuatro, enteras, girar, medidaDerecha, sirven, type Cuatro } from '../src/dominio/papel';
import { datosDe, renglon, resumen } from '../src/dominio/registro';
import { buscarTextos, colorImpreso, dondeSigue, esDeCable, idiomaDe, leyendaDe, pistasDe, textoEn, textosDe, textosDeLaLinea, textosDeLaPunta } from '../src/dominio/textosLamina';
import { buscarEnLaminas } from '../src/dominio/enLaminas';
import type { Evento, Lamina } from '../src/dominio/tipos';

/** Un texto de 20 de alto, con letras de 10 de ancho, centrado en un punto. */
const en = (t: string, cx: number, cy: number, v = false) => (v ? { t, x: cx - 10, y: cy - t.length * 5, ancho: 20, alto: t.length * 10, v } : { t, x: cx - t.length * 5, y: cy - 10, ancho: t.length * 10, alto: 20, v });
const hoja = (sueltos: ReturnType<typeof en>[], mas: Partial<Lamina> = {}): Lamina => ({ id: 'l1', titulo: 'Hoja 1', imagen: 'fotos/a.png', ancho: 1000, alto: 800, cita: { fuente: 'x' }, zonas: [], textos: armarTextos(sueltos, 1000, 800), propia: true, ...mas });
const dice = (l: { t: string }[]) => l.map((x) => x.t);

describe('los textos de una hoja', () => {
  it('junta los pedazos de un mismo código, derecho y de costado', () => {
    const t = armarTextos([{ t: 'J', x: 100, y: 50, ancho: 10, alto: 20, v: false }, { t: '220', x: 111, y: 50, ancho: 30, alto: 20, v: false }, { t: 'G28', x: 300, y: 50, ancho: 30, alto: 20, v: false },
      { t: 'T80', x: 500, y: 200, ancho: 20, alto: 30, v: true }, { t: '/12', x: 500, y: 169, ancho: 20, alto: 30, v: true }], 1000, 800);
    expect(dice(t).sort()).toEqual(['G28', 'J220', 'T80/12']);
    expect(t.find((x) => x.t === 'T80/12')).toMatchObject({ v: 1, x: 0.5, y: 0.2113 });
  });
  it('dos pines vecinos quedan separados, y en una frase se conservan los espacios', () => {
    expect(dice(armarTextos([en('62', 100, 50), en('63', 150, 50)], 1000, 800))).toEqual(['62', '63']);
    expect(dice(armarTextos([{ t: 'Fuel', x: 100, y: 50, ancho: 40, alto: 20, v: false }, { t: 'pump', x: 146, y: 50, ancho: 40, alto: 20, v: false }], 1000, 800))).toEqual(['Fuel pump']);
  });
  it('encuentra el que está debajo del dedo y los que dicen lo mismo', () => {
    const t = textosDe(hoja([en('T80/12', 100, 100), en('T80/1', 300, 100), en('G28', 500, 100)]));
    expect(textoEn(t, 102, 98)?.t).toBe('T80/12');
    expect(textoEn(t, 200, 98)).toBeNull();
    expect(dice(buscarTextos('t80 / 12', t))).toEqual(['T80/12']);
    expect(dice(buscarTextos('t80', t))).toEqual(['T80/12', 'T80/1']);
  });
});

describe('qué dice un cable', () => {
  const linea = { grueso: 4, tramos: [{ de: [200, 100], a: [200, 280] }, { de: [200, 280], a: [200, 340], salto: true }, { de: [200, 340], a: [200, 600] }] as { de: [number, number]; a: [number, number]; salto?: boolean }[] };
  it('el grueso y el color que lo cortan, los que están pegados a un costado, y nada de los cables vecinos', () => {
    const t = textosDe(hoja([en('0,5', 200, 295), en('ro/sw', 200, 322), en('br', 215, 450), en('G28', 214, 500), en('sw', 300, 450), en('gn 1,0', 188, 400, true)]));
    expect(dice(textosDeLaLinea(linea, t))).toEqual(['0,5', 'ro/sw', 'gn 1,0', 'br']);
  });
  it('distingue el texto de un cable del nombre de una pieza', () => {
    for (const s of ['0,5', 'ro/sw', '0,35 sw/ge', 'br 2.5', 'ge']) expect(esDeCable(s), s).toBe(true);
    for (const s of ['G28', 'T80/12', '30', 'J220', 'sensor', '']) expect(esDeCable(s) && s !== '', s).toBe(false);
  });
  it('traduce el color solo si se sabe el idioma: BR es marrón en alemán y blanco en portugués', () => {
    expect(colorImpreso('ro/sw 0,5', 'de')).toMatchObject({ base: 'RD', raya: 'BK' });
    expect(colorImpreso('0,5 br', 'de')).toMatchObject({ base: 'BN', raya: null });
    expect(colorImpreso('BR', 'pt')).toMatchObject({ base: 'WH' });
    expect(colorImpreso('br', undefined)).toBeNull();
    expect(colorImpreso('0,5', 'de')).toBeNull();
    expect(colorImpreso('ro/xx', 'de')).toBeNull();
  });
  it('reconoce el idioma si hay de dónde', () => {
    expect(idiomaDe('0,5 ro/sw 0,35 br 1,0 gn/ws sw')).toBe('de');
    expect(idiomaDe('VM PR 0,5 AZ/BR MR')).toBe('pt');
    expect(idiomaDe('G28 – Engine speed sender')).toBeUndefined();
  });
  it('en la punta nombra la pieza y su pin, no los pines de al lado', () => {
    const caja = { x: 100, y: 20, ancho: 700, alto: 80 };
    const t = textosDe(hoja([en('J220', 450, 60), en('T80/12', 240, 114), en('T80/14', 440, 114)]));
    expect(dice(textosDeLaPunta({ x: 200, y: 100, caja }, t))).toEqual(['J220', 'T80/12']);
    // Una pieza chica lleva el nombre al costado.
    expect(dice(textosDeLaPunta({ x: 200, y: 600, caja: { x: 180, y: 600, ancho: 40, alto: 40 } }, textosDe(hoja([en('G28', 240, 620), en('0,5', 230, 580)]))))).toEqual(['G28']);
  });
});

describe('cómo nombra Volkswagen', () => {
  it('piezas, conectores con su pin y la clase cuando no está en la lista', () => {
    expect(leerDesignacion('G28')).toEqual({ que: 'Sensor de giro del motor', codigo: 'G28' });
    expect(leerDesignacion('T80/12')).toEqual({ que: 'Conector de 80 pines, pin 12', codigo: 'T80', pin: '12' });
    expect(leerDesignacion('T4a/3')).toMatchObject({ que: 'Conector de 4 pines, pin 3', codigo: 'T4a' });
    expect(leerDesignacion('J999')).toMatchObject({ que: 'Una computadora o un relé', clase: true });
    expect(leerDesignacion('A98')).toMatchObject({ que: 'Una unión de cables en el mazo del tablero' });
  });
  it('lo que no es un código no se interpreta', () => { for (const t of ['ro/sw', '0,5', 'sender', 'X', '30', 'G', ''].filter((x) => x !== 'G')) expect(leerDesignacion(t), t).toBeNull(); });
  it('los bornes y la búsqueda al revés', () => {
    expect(leerBorne('30')).toBe('Positivo directo de la batería');
    expect(leerBorne('57')).toBeNull();
    expect(codigosPorNombre('sensor de giro')).toEqual(['G28']);
    expect(codigosPorNombre('inyector')).toEqual(['N30', 'N31', 'N32', 'N33', 'N83']);
  });
  it('la leyenda del propio diagrama, en un renglón o en dos columnas', () => {
    const t = textosDe(hoja([{ t: 'J220 – Motronic control unit', x: 50, y: 700, ancho: 280, alto: 20, v: false }, { t: 'G40', x: 50, y: 730, ancho: 30, alto: 20, v: false }, { t: '- Hall sender', x: 110, y: 730, ancho: 120, alto: 20, v: false }]));
    expect(leyendaDe('J220', t)).toBe('Motronic control unit');
    expect(leyendaDe('G40', t)).toBe('Hall sender');
    expect(leyendaDe('J22', t)).toBeNull();
  });
  it('se busca en todas las láminas por el código, por el nombre y por lo que dice la hoja', () => {
    const a = hoja([en('G28', 100, 100), en('G28', 500, 100), en('G28 – Engine speed sender', 300, 700)]), b = hoja([en('T80/12', 100, 100)], { id: 'l2' });
    expect(buscarEnLaminas('sensor de giro', [a, b]).map((h) => [h.lamina.id, h.t, h.veces])).toEqual([['l1', 'G28', 2]]);
    expect(buscarEnLaminas('engine speed', [a, b]).map((h) => h.t)).toEqual(['G28 – Engine speed sender']);
    expect(buscarEnLaminas('T80/12', [a, b]).map((h) => h.lamina.id)).toEqual(['l2']);
    expect(buscarEnLaminas('x', [a, b])).toEqual([]);
  });
});

describe('las pistas', () => {
  const regla = (desde: number) => Array.from({ length: 14 }, (_, i) => en(String(desde + i), 80 + i * 60, 760));
  it('la regla es la fila de números seguidos, aunque haya otros sueltos', () => {
    const p = pistasDe(textosDe(hoja([...regla(15), en('62', 200, 300), en('63', 260, 300), en('5', 320, 100)])));
    expect([...p.keys()]).toEqual(Array.from({ length: 14 }, (_, i) => 15 + i));
    expect(pistasDe(textosDe(hoja([en('1', 100, 100), en('2', 200, 100)]))).size).toBe(0);
  });
  it('lleva al recuadro de la otra hoja que dice de qué pista viene', () => {
    // En la hoja 1, en la pista 5, dice 19. En la hoja 2, en la pista 19, dice 5.
    const una = textosDe(hoja([...regla(1), en('19', 320, 500)])), otra = textosDe(hoja([...regla(15), en('5', 320, 90), en('5', 620, 90)]));
    expect(dondeSigue(19, 320, una, otra)).toMatchObject({ t: '5', x: 315 });
    expect(dondeSigue(20, 320, una, otra)).toMatchObject({ t: '20' });
    expect(dondeSigue(40, 320, una, otra)).toBeNull();
  });
});

describe('enderezar una foto', () => {
  const e: Cuatro = [[100, 50], [900, 80], [950, 700], [60, 640]];
  it('las esquinas van a las esquinas y una recta sigue siendo recta', () => {
    const { ancho, alto } = medidaDerecha(e), f = deCuatro(e, ancho, alto);
    for (const [i, [x, y]] of ([[0, 0], [ancho, 0], [ancho, alto], [0, alto]] as const).entries()) { const p = f(x, y); expect(p[0]).toBeCloseTo(e[i]![0], 6); expect(p[1]).toBeCloseTo(e[i]![1], 6); }
    const [p, q, r] = [f(0, 0), f(ancho / 3, alto / 3), f(ancho, alto)];
    expect((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])).toBeCloseTo(0, 4);
  });
  it('avisa si las esquinas están cruzadas, y gira de a un cuarto', () => {
    expect(sirven(e, 20)).toBe(true);
    expect(sirven([e[1], e[0], e[2], e[3]], 20)).toBe(false);
    expect(sirven([[0, 0], [5, 0], [900, 700], [0, 700]], 20)).toBe(false);
    expect(girar(enteras(4, 3))).toEqual([[0, 3], [0, 0], [4, 0], [4, 3]]);
  });
});

describe('un carro sin paquete y sus diagramas', () => {
  const base = { equipo: 'telefono', app: '0.0.1' };
  const pedido: Evento = { ...base, id: '1a2b3c4d-0000-4000-8000-000000000001', fecha: '2026-12-30T10:00:00-04:00', tipo: 'pedido_auto', texto: '', carro: { descripcion: 'Gol G4 2007 1.6' } }, id = idDePedido(pedido);
  const nota = (n: number, mas: object = {}): Evento => ({ ...base, id: `1a2b3c4d-0000-4000-8000-0000000001${n}0`, fecha: `2026-12-30T1${n}:00:00-04:00`, tipo: 'nota', texto: '', paquete: { id, version: '0.0.0' }, sobre: { auto: id }, propuesta: { campo: 'lamina', valor: { id: `mia-${n}`, titulo: `Hoja ${n}`, imagen: 'fotos/x.png', ancho: 10, alto: 20, idioma: 'de', pagina: n, archivo: 'manual.pdf', ...mas } } });
  it('se abre con lo que se escribió y sin inventar nada', () => {
    const { contenido: d } = carroPedido(pedido);
    expect(d.auto).toMatchObject({ id: 'pedido-1a2b3c4d', modelo: 'Gol G4 2007 1.6', marca: '' });
    expect([d.componentes, d.circuitos, d.laminas, d.ecus]).toEqual([[], [], [], []]);
    expect(conPropias(d, [pedido, nota(1), nota(2)]).laminas.map((l) => [l.id, l.idioma, l.cita.pagina, l.propia])).toEqual([['mia-1', 'de', '1', true], ['mia-2', 'de', '2', true]]);
  });
  it('un diagrama de otro carro o mal armado no aparece, y al quitarlo se va', () => {
    expect(laminasPropias([nota(1)], 'otro')).toEqual([]);
    expect(laminaDe(nota(1, { ancho: 0 }))).toBeNull();
    const con = conPropias(carroPedido(pedido).contenido, [nota(1)]);
    expect(conPropias(con, [nota(1)]).laminas).toHaveLength(1);
    expect(conPropias(con, []).laminas).toHaveLength(0);
    // Cuando vuelve cargada en el paquete, con el mismo identificador, reemplaza a la suya.
    const { propia: _, ...cargada } = con.laminas[0]!;
    expect(conPropias({ ...con, laminas: [{ ...cargada, titulo: 'Inyección' }] }, [nota(1)]).laminas.map((l) => l.titulo)).toEqual(['Inyección']);
  });
  it('en el resumen se nombra por su título', () => {
    const sobre: Evento = { ...base, id: '1a2b3c4d-0000-4000-8000-000000000999', fecha: '2026-12-30T19:00:00-04:00', tipo: 'nota', texto: 'Aquí el cable es verde', paquete: { id, version: '0.0.0' }, sobre: { auto: id, lamina: 'mia-1' } };
    const todas = [pedido, nota(1), sobre], t = resumen(todas, () => undefined, '2026-12-30');
    expect(t).toContain('lámina Hoja 1: Aquí el cable es verde');
    expect(renglon(nota(1), datosDe(id, undefined, todas))).toContain('agregó un diagrama');
  });
});
