import { describe, expect, it } from 'vitest';
import { buscar, listaDePiezas, type Hallazgo } from '../src/dominio/buscar';
import { COLORES, abrevColor, bordeDe, cambianEntre, colorDe, nombreColor, traducir } from '../src/dominio/colores';
import { buscarEtiqueta, distancia, parecenNumeros, proponerDesdeFoto, verNumero } from '../src/dominio/etiqueta';
import { cableCercano, cajaDe, medioDeRuta, queToco, zonaCercana } from '../src/dominio/geometria';
import { INFINITO, comparar, compararSiNo, enEscala, esDeSiONo, escalaDe, escalasDe, leerNumero, puntasAlReves, rango, unidadDe, verMedida } from '../src/dominio/medir';
import { enDuda, revisados } from '../src/dominio/revision';
import { corregirVin, ensambladoPorVin, revisarVin } from '../src/dominio/vin';
import { avisoFijo, huecos, paraArmarPerfil, resumenConfianza } from '../src/dominio/falta';
import { enLista, enMinuscula, fechaCorta, fechaLocal, num, sinAcentos } from '../src/dominio/textos';
import type { Contenido, Dato, Magnitud, Evento, Lamina, Pieza } from '../src/dominio/tipos';
import { ejemplo } from './ayudas';

const demo = ejemplo('demo-inventado');
const fox = ejemplo('fox-16-2005');
const piezaDe = (d: Contenido, id: string) => d.componentes.find((c) => c.id === id)!;
const pruebaDe = (d: Contenido, pieza: string, id: string) => piezaDe(d, pieza).pruebas!.find((p) => p.id === id)!;
const cual = (h: Hallazgo) => h.tipo === 'cable' ? h.cable.id : h.tipo === 'pin' ? `${h.pieza.codigo}.${h.pin.n}` : h.pieza.codigo;

describe('buscador', () => {
  it.each([['bulbo', demo, 'S2'], ['CKP', demo, 'S1'], ['ckp', fox, 'G28'], ['rotação', fox, 'G28'], ['rotação', demo, 'S1'], ['G28', fox, 'G28'], ['g28', fox, 'G28'],
    ['cigueñal', demo, 'S1'], ['CIGÜEÑAL', fox, 'G28'], ['rele de la bomba', demo, 'K1'], ['gasolina', demo, 'M1'], ['tierra', demo, '31'], ['P0335', fox, 'G28'], ['045 906 433 A', fox, 'G28'], ['045906433a', fox, 'G28'], ['000 906 000 XY', demo, 'U1']] as const,
  )('«%s» encuentra su pieza', (texto, datos, codigo) => expect(cual(buscar(texto, datos, null)[0]!)).toBe(codigo));
  it('perdona una letra equivocada', () => expect(cual(buscar('siguenal', demo, null)[0]!)).toBe('S1'));
  it('encuentra por número de pin', () => {
    expect(buscar('53', fox, null).map(cual)).toEqual(['J220.53']);
    expect(cual(buscar('pin 5', demo, null)[0]!)).toBe('U1.5');
    expect(cual(buscar('S1 3', demo, null)[0]!)).toBe('S1.3');
  });
  it('encuentra por color, y el color depende de dónde se armó', () => {
    expect(buscar('verde con raya amarilla', demo, 'br').map(cual)[0]).toBe('c6');
    expect(buscar('VE/AM', demo, 'br').map(cual)[0]).toBe('c6');
    expect(buscar('verde con raya amarilla', demo, 'ar').map(cual)).not.toContain('c6');
    expect(buscar('cable violeta', demo, 'ar').map(cual)).toEqual(['c8']);
    expect(buscar('roja', demo, 'br').map(cual).slice(0, 2).sort()).toEqual(['c1', 'c2']);
  });
  it('sin nada escrito o sin resultados, lista vacía', () => { expect(buscar('  ', demo, null)).toEqual([]); expect(buscar('zapato', demo, null)).toEqual([]); });
  it('ordena los códigos como números', () => {
    const p = (codigo: string) => ({ ...piezaDe(demo, 's1'), codigo });
    expect(listaDePiezas([p('G128'), p('G28'), p('F1')]).map((x) => x.codigo)).toEqual(['F1', 'G28', 'G128']);
  });
});

describe('colores', () => {
  it('el borde claro va ancho solo en el negro, y los colores claros no lo llevan', () => {
    expect(Object.fromEntries(COLORES.map((c) => [c.es, bordeDe(c.iec)]))).toEqual({
      negro: 'ancho', marrón: 'fino', rojo: 'fino', verde: 'fino', azul: 'fino', violeta: 'fino',
      naranja: 'oscuro', amarillo: 'oscuro', gris: 'oscuro', blanco: 'oscuro', rosa: 'oscuro', turquesa: 'oscuro',
    });
    expect(bordeDe(null)).toBe('ancho'); // sin color cargado: a rayas, y tiene que verse
  });

  it('se dicen en español y la raya concuerda', () => {
    expect(nombreColor({ base: 'GN', raya: 'YE' })).toBe('verde con raya amarilla');
    expect(nombreColor({ base: 'BN', raya: 'BK' })).toBe('marrón con raya negra');
    expect(nombreColor({ base: 'BU', raya: 'WH' })).toBe('azul con raya blanca');
    expect(nombreColor({})).toBe('sin color cargado');
    expect(abrevColor({ base: 'GN', raya: 'YE' })).toBe('VE/AM');
    expect(abrevColor({})).toBe('?');
  });
  it('«br» en alemán es marrón y «BR» en portugués es blanco', () => {
    expect(traducir('br', 'de')).toEqual({ base: 'BN', raya: undefined });
    expect(traducir('BR', 'pt')).toEqual({ base: 'WH', raya: undefined });
    expect(traducir('sw/ro', 'de')).toEqual({ base: 'BK', raya: 'RD' });
    expect(traducir('XX', 'de')).toEqual({ base: undefined, raya: undefined });
  });
  it('de Brasil a Argentina cambian c6, c8 y c9, y nada más', () => {
    expect(cambianEntre(demo.circuitos[0]!.cables, 'br', 'ar')).toEqual(['c6', 'c8', 'c9']);
    const c8 = demo.circuitos[0]!.cables.find((c) => c.id === 'c8')!;
    expect([colorDe(c8, 'br').base, colorDe(c8, 'ar').base, colorDe(c8, null).base]).toEqual(['GN', 'VT', 'GN']);
  });
});

describe('medir', () => {
  const s1 = pruebaDe(demo, 's1', 's1-alimentacion');
  it('en S1, 3,1 está fuera y 4,97 está dentro, con coma o con punto', () => {
    for (const t of ['3,1', '3.1']) expect(comparar(s1.esperado, leerNumero(t)!)).toBe('fuera');
    for (const t of ['4,97', '4.97', ' 4,97 ']) expect(comparar(s1.esperado, leerNumero(t)!)).toBe('dentro');
  });
  it('los bordes del rango están dentro', () => { expect(comparar(s1.esperado, 4.8)).toBe('dentro'); expect(comparar(s1.esperado, 5.2)).toBe('dentro'); });
  it.each([['', null], ['abc', null], ['1,2,3', null], ['1.234,5', null], ['12v', null], ['-12,3', -12.3], ['−3', -3], [',5', 0.5], ['5,', 5], ['0', 0], ['1e5', null]])('leerNumero(%j) = %s', (t, n) => expect(leerNumero(t)).toBe(n));
  it('sin valor o con fuentes que no coinciden no hay con qué comparar', () => {
    expect(comparar(pruebaDe(fox, 'g28', 'g28-alimentacion').esperado, 5)).toBe('sin_referencia');
    expect(comparar(pruebaDe(demo, 's2', 's2-frio').esperado, 2500)).toBe('sin_referencia');
    expect(comparar({ estado: 'sin_verificar', valor: 5, unidad: 'V' }, 5)).toBe('sin_referencia');
  });
  it('un límite solo también sirve', () => {
    const d: Dato = { estado: 'con_fuente', valor: 1, unidad: 'Ω', max: 2 };
    expect([comparar(d, 1.5), comparar(d, 3), rango(d)]).toEqual(['dentro', 'fuera', '2 o menos']);
  });
  it('la aguja cae en la zona correcta solo cuando la medida está dentro', () => {
    const casos: { magnitud: Magnitud; esperado: Dato }[] = [
      { magnitud: 'tension_dc', esperado: { estado: 'con_fuente', valor: 5, min: 4.8, max: 5.2 } }, { magnitud: 'resistencia', esperado: { estado: 'con_fuente', valor: 80, min: 60, max: 100 } },
      { magnitud: 'resistencia', esperado: { estado: 'con_fuente', valor: 0.3, min: 0, max: 1 } }, { magnitud: 'tension_dc', esperado: { estado: 'con_fuente', valor: 0, min: 0, max: 0.2 } },
      { magnitud: 'tension_dc', esperado: { estado: 'con_fuente', min: 12 } }, { magnitud: 'tension_dc', esperado: { estado: 'con_fuente', max: 0.5 } }, { magnitud: 'tension_dc', esperado: { estado: 'con_fuente', min: 5, max: 5 } },
    ];
    for (const c of casos) {
      const e = escalaDe(c)!, [desde, hasta] = e.zona, { min, max } = c.esperado;
      expect(hasta).toBeGreaterThanOrEqual(desde);
      for (const v of [-20, -0.1, 0, 0.1, 0.2, 0.3, 0.5, 0.9, 1, 1.5, 3.1, 4.7, 4.8, 4.97, 5, 5.2, 5.3, 12, 59, 60, 80, 100, 101, INFINITO, min, max].filter((x) => x != null && (x >= 0 || c.magnitud !== 'resistencia')) as number[]) {
        const t = enEscala(e, v);
        expect([JSON.stringify(c.esperado), v, t >= desde && t <= hasta]).toEqual([JSON.stringify(c.esperado), v, comparar(c.esperado, v) === 'dentro']);
      }
    }
    expect(escalaDe({ magnitud: 'tension_dc', esperado: { estado: 'con_fuente', valor: 5, min: 4.8, max: 5.2 } })).toMatchObject({ desde: 4.4, hasta: 5.6 });
    // Sin límites, sin dato o con fuentes que no coinciden no hay reloj que dibujar.
    for (const esperado of [{ estado: 'con_fuente', valor: 5 }, { estado: 'no_encontrado', min: 1, max: 2 }, { estado: 'contradictorio', min: 1, max: 2 }] as Dato[]) expect(escalaDe({ magnitud: 'tension_dc', esperado })).toBeNull();
  });
  it('infinito está fuera de una bobina de 60 a 100 Ω y se muestra como OL', () => {
    const k1 = pruebaDe(demo, 'k1', 'k1-bobina');
    expect(comparar(k1.esperado, INFINITO)).toBe('fuera');
    expect(verMedida({ magnitud: 'resistencia', valor: INFINITO, unidad: 'Ω' })).toBe('infinito (OL)');
  });
  it('avisa cuando las puntas están cambiadas', () => {
    const f1 = pruebaDe(demo, 'f1', 'f1-salida');
    expect(puntasAlReves(f1.esperado, -12.6)).toBe(true);
    expect(puntasAlReves(f1.esperado, -3)).toBe(false);
    expect(puntasAlReves(f1.esperado, 12.6)).toBe(false);
  });
  it('continuidad y forma de onda van con dos botones', () => {
    const onda = pruebaDe(demo, 's1', 's1-senal'), cont = pruebaDe(fox, 'g28', 'g28-continuidad');
    expect([onda, cont, s1].map(esDeSiONo)).toEqual([true, true, false]);
    expect([compararSiNo(cont, true), compararSiNo(cont, false)]).toEqual(['dentro', 'fuera']);
    const aislada = { ...cont, esperado: { ...cont.esperado, valor: 'no hay continuidad' } };
    expect([compararSiNo(aislada, true), compararSiNo(aislada, false)]).toEqual(['fuera', 'dentro']);
  });
  it('conoce la unidad aunque el dato falte, y las escalas del tester', () => {
    expect(unidadDe(pruebaDe(fox, 'g28', 'g28-alimentacion'))).toBe('V');
    expect(unidadDe(pruebaDe(demo, 's2', 's2-frio'))).toBe('Ω');
    expect(escalasDe('Ω').map((e) => e[0])).toEqual(['Ω', 'kΩ', 'MΩ']);
    expect(escalasDe('bar')).toEqual([['bar', 1]]);
  });
});

describe('etiqueta de la computadora', () => {
  const nums = (t: string) => buscarEtiqueta(t, demo.ecus).map((c) => c.numero);
  it('«0009?6000X?» encuentra las dos y «000906000XY» una', () => {
    expect(nums('0009?6000X?')).toEqual(['000906000XX', '000906000XY']);
    expect(nums('000906000XY')).toEqual(['000906000XY']);
  });
  it('ignora espacios, guiones y mayúsculas', () => expect(nums('000 9?6-000 x?')).toHaveLength(2));
  it('sirve aunque falte el principio', () => expect(nums('6000XY')).toEqual(['000906000XY']));
  it('no propone nada con casi nada escrito', () => { expect(nums('??????')).toEqual([]); expect(nums('0')).toEqual([]); expect(nums('')).toEqual([]); });
  it('no se rompe con caracteres raros', () => expect(nums('0009(6[')).toEqual([]));
  it('de una foto borrosa propone, con las confusiones típicas', () => {
    expect(proponerDesdeFoto(['BOSCH', 'OOO 9O6 OOO XY', 'Made in'], demo.ecus)[0]).toMatchObject({ numero: '000906000XY' });
    expect(proponerDesdeFoto(['ACME 12345678'], demo.ecus)).toEqual([]);
    expect(parecenNumeros(['BOSCH', '0 261 207 415', '0261207415', 'Made in Brazil'])).toEqual(['0 261 207 415']);
  });
  it('escribe el número como sale impreso', () => expect(verNumero('032906032AA')).toBe('032 906 032 AA'));
  it('distancia', () => expect([distancia('abc', 'abc'), distancia('abc', 'abd'), distancia('', 'ab')]).toEqual([0, 1, 2]));
});

describe('dónde se armó, según el VIN', () => {
  it('sale de los tres primeros caracteres', () => {
    expect(ensambladoPorVin('9BWZZZ5Z154012345', demo.auto.ensamblado)?.id).toBe('br');
    expect(ensambladoPorVin('8aw', demo.auto.ensamblado)?.id).toBe('ar');
    expect(ensambladoPorVin('3VWZZZ', demo.auto.ensamblado)).toBeNull();
    expect(ensambladoPorVin('9B', demo.auto.ensamblado)).toBeNull();
  });
  it('avisa si está mal escrito y corrige las letras que no existen', () => {
    expect(revisarVin('9BW')).toMatch(/17/);
    expect(revisarVin('9BWZZZ5Z1540I2345')).toMatch(/I, O ni Q/);
    expect(revisarVin('9BWZZZ5Z154012345')).toBeNull();
    expect(corregirVin('9bw zzz-O I')).toBe('9BWZZZ01');
  });
});

describe('dónde cae el dedo', () => {
  const c = demo.circuitos[0]!, piezas = new Map(demo.componentes.map((p) => [p.id, p]));
  it('elige el cable más cercano dentro del radio', () => {
    expect(cableCercano(c.dibujo.rutas, 535, 520, 24)).toBe('c8');
    expect(cableCercano(c.dibujo.rutas, 560, 520, 24)).toBe('c9');
    expect(cableCercano(c.dibujo.rutas, 380, 800, 24)).toBeNull();
  });
  it('adentro de una pieza gana la pieza', () => expect(queToco(c.dibujo, piezas, 130, 172, 1)).toEqual({ tipo: 'pieza', id: 'f1' }));
  it('el empalme se elige solo bien ampliado', () => {
    expect(queToco(c.dibujo, piezas, 625, 525, 0.5)?.tipo).toBe('cable');
    expect(queToco(c.dibujo, piezas, 625, 525, 2)).toEqual({ tipo: 'pieza', id: 'e1' });
  });
  it('en el vacío no elige nada', () => expect(queToco(c.dibujo, piezas, 380, 850, 0.5)).toBeNull());
  it('entre zonas chicas elige la de abajo del dedo o la más cercana', () => {
    const z = demo.ecus[0]!.placa![0]!.piezas;
    expect(zonaCercana(z, 0.14 * 600, 0.4 * 420, 600, 420, 24)?.id).toBe('ic-5v');
    expect(zonaCercana(z, 0.36 * 600, 0.7 * 420, 600, 420, 24)?.id).toBe('d-prot');
    expect(zonaCercana(z, 590, 10, 600, 420, 24)).toBeNull();
    expect(zonaCercana([{ x: 0, y: 0, w: 1, h: 1 }, { x: 0.4, y: 0.4, w: 0.2, h: 0.2 }], 50, 50, 100, 100, 5)).toMatchObject({ w: 0.2 });
  });
  it('caja y medio de una ruta', () => {
    expect(cajaDe([[290, 430], [290, 500], [450, 500], [450, 430]])).toEqual({ x: 290, y: 430, ancho: 160, alto: 70 });
    expect(medioDeRuta([[290, 430], [290, 500], [450, 500], [450, 430]])).toEqual([370, 500]);
  });
});

describe('avisos y huecos', () => {
  const cero = { medido: 0, con_fuente: 0, sin_verificar: 5, contradictorio: 0, no_encontrado: 4 };
  it('un auto inventado avisa siempre, y uno sin confirmar también', () => {
    expect(avisoFijo(demo.manifest, { ...cero, medido: 9 }, demo)).toMatch(/inventado/);
    expect(avisoFijo(fox.manifest, cero, fox)).toMatch(/Nada de este auto/);
    expect(avisoFijo(fox.manifest, { ...cero, medido: 1 }, fox)).toBeNull();
  });
  it('el que trae solo láminas o pines de un manual lo dice, y el que no trae nada también', () => {
    const nada = { ...cero, sin_verificar: 0, no_encontrado: 0 }, hoja = { id: 'l1', titulo: 'Faros', imagen: 'a.webp', ancho: 10, alto: 10, cita: { fuente: 'f' }, zonas: [] };
    const pines = Array.from({ length: 20 }, (_, i) => ({ n: `A${i}`, funcion: 'senal' as const })), ecu = { id: 'u', codigo: 'ME7', nombre: 'Computadora', tipo: 'computadora' as const, pines };
    const de = (laminas: Lamina[], componentes: Pieza[]) => [avisoFijo(fox.manifest, nada, { laminas, componentes }), resumenConfianza(nada, { laminas, componentes })];
    expect(de([], [])).toEqual(['Sin datos cargados: solo lo que agregues tú.', 'Sin datos']);
    expect(de([{ ...hoja, propia: true }], [])).toEqual(['Sin datos cargados: solo lo que agregues tú.', 'Sin datos']);
    expect(de([hoja], [])).toEqual(['Solo láminas del manual, sin medidas cargadas.', '1 lámina del manual, sin medidas']);
    expect(de([hoja, { ...hoja, titulo: 'Inyección: esquema eléctrico' }], [ecu])).toEqual(['Pines sin verificar. Compáralos con la lámina.', '2 láminas y 20 pines de la computadora, sin verificar']);
    // Sin el esquema de la inyección no hay con qué compararlos.
    expect(de([hoja], [ecu])).toEqual(['Pines sin verificar. Confírmalos antes de medir.', '1 lámina y 20 pines de la computadora, sin verificar']);
    expect(de([], [ecu])[1]).toBe('20 pines de la computadora, sin verificar');
    // Una hoja en blanco no suma: en la lista no está.
    expect(de([hoja, { ...hoja, titulo: 'Eléctrica: hoja en blanco, así viene' }], [])[1]).toBe('1 lámina del manual, sin medidas');
  });
  it('cuenta lo que falta en el Fox', () => expect(huecos(fox)).toEqual(['3 cables sin color cargado', '5 pines sin número', '1 medida sin valor para comparar', 'ninguna lámina cargada', 'la computadora, sin cargar']));
  it('dice qué falta para armar un carro nuevo', () => {
    const e = { id: 'x', fecha: '2026-12-30T10:00:00-03:00', equipo: 'pc', app: '1', tipo: 'pedido_auto' as const, texto: '', carro: { descripcion: 'Jetta 2006', vin: '3VW' } };
    expect(paraArmarPerfil(e).map((x) => x.listo)).toEqual([true, true, false, false]);
  });
});

describe('textos', () => {
  it('números, fechas y listas', () => {
    expect([num(4.97), num(2500), num(-0.5), num(0.3)]).toEqual(['4,97', '2500', '−0,5', '0,3']);
    expect(fechaCorta('2026-12-30T10:00:00-03:00')).toBe('30/12/2026');
    expect(sinAcentos('Rotação Ñandú')).toBe('rotacao nandu');
    expect([enLista(['a']), enLista(['a', 'b']), enLista(['a', 'b', 'c'], 'o')]).toEqual(['a', 'a y b', 'a, b o c']);
    expect([enMinuscula('Sensor de giro'), enMinuscula('ECU')]).toEqual(['sensor de giro', 'ECU']);
    expect(fechaLocal(new Date(2026, 11, 30, 9, 5, 7))).toMatch(/^2026-12-30T09:05:07\.000[+-]\d\d:\d\d$/);
  });
});

describe('comparar con el diagrama', () => {
  const cables = ejemplo('demo-inventado').circuitos[0]!.cables;
  const nota = (tipo: Evento['tipo'], cable: string, version = '1.0.0') => ({ id: `${tipo}-${cable}-${version}`, tipo, texto: '', fecha: '2026-12-30T10:00:00.000-03:00', equipo: 'telefono', app: '0.0.1', sobre: { auto: 'demo-inventado', cable }, paquete: { id: 'demo-inventado', version } }) as Evento;

  it('quedan en duda los que nadie confirmó, por el camino o por el color', () => {
    expect(cables.filter((c) => enDuda(c, 'br')).map((c) => c.id)).toEqual(['c12', 'c13']);
    expect(ejemplo('fox-16-2005').circuitos[0]!.cables.every((c) => enDuda(c, 'br'))).toBe(true);
  });

  it('lo que ya miró vale solo para esa versión del paquete, y manda lo último que dijo', () => {
    const notas = [nota('confirmacion', 'c13'), nota('correccion', 'c13'), nota('confirmacion', 'c14', '0.9.0')];
    expect([...revisados(notas, { id: 'demo-inventado', version: '1.0.0' })]).toEqual([['c13', 'mal']]);
    expect(revisados(notas, { id: 'otro', version: '1.0.0' }).size).toBe(0);
  });
});
