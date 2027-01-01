// Las hojas de otros manuales, en portugués. Todo lo de acá es inventado: imita cómo se escriben, no copia ninguna.
import { describe, expect, it } from 'vitest';
import sinonimos from '../datos/sinonimos.json';
import { buscarEnLaminas } from '../src/dominio/enLaminas';
import { agrupar, alAbrir, conLista, conParte, enOrden, filtrar, tituloCorto } from '../src/dominio/laminas';
import { letreroDe, letrerosDe } from '../src/dominio/letreros';
import { colorEnPortugues, esDeOtroManual, leerManual, lectorDe } from '../src/dominio/manual';
import { borneEscrito, leerDesignacion } from '../src/dominio/nomenclatura';
import { pinDeComputadora, puedeSerLaComputadora } from '../src/dominio/pinesComputadora';
import { dichoEnPunta, enSerie, nombraA, nombreDeLaCaja, pinesDeLaCaja, pinSinLeer, puntaDe } from '../src/dominio/puntas';
import { enTablas, estaEnTabla, loQueProtege, pinEnTablas } from '../src/dominio/tablas';
import { sinAcentos } from '../src/dominio/textos';
import { coloresDesde, escritoEn, pasaPorAtras, textosDe } from '../src/dominio/textosLamina';
import type { Coord, Lamina, Pieza } from '../src/dominio/tipos';

/** Un texto con letras de 20 de alto y 10 de ancho, desde su esquina de arriba a la izquierda. */
const en = (t: string, x: number, y: number) => ({ t, x: x / 1000, y: y / 1000, w: (t.length * 10) / 1000, h: 20 / 1000 });
let cuantas = 0;
const hoja = (textos: ReturnType<typeof en>[], mas: Partial<Lamina> = {}): Lamina => ({ id: `h-${++cuantas}`, titulo: 'Hoja', imagen: 'a.webp', ancho: 1000, alto: 1000, idioma: 'pt', cita: { fuente: 'x' }, zonas: [], textos, ...mas });
const texto = (l: Lamina, t: string) => textosDe(l).find((x) => x.t === t)!;
/** Lo que alcanza para saber que una hoja es de otro manual. */
const SENAS = [en('F90 05A', 900, 900), en('Vermelho/Preto', 800, 940), en('Marrom/Azul', 800, 970)];

describe('de qué manual es una hoja', () => {
  it('se sabe por lo que trae escrito, no por su nombre', () => {
    const otra = hoja([...SENAS]), vw = hoja([en('J220', 10, 10), en('T80/12', 10, 50), en('ro/sw', 10, 90)], { idioma: 'de' });
    expect([esDeOtroManual(otra, [otra]), esDeOtroManual(vw, [vw])]).toEqual([true, false]);
    expect([lectorDe(otra, [otra]), lectorDe(vw, [vw])]).toEqual([leerManual, leerDesignacion]);
  });
});

describe('los colores con el nombre entero', () => {
  it('lee la base y la raya, aunque falte una letra o la barra', () => {
    for (const [t, c] of Object.entries({ 'Marrom/Vermelho': 'BN RD', 'Preto': 'BK', 'Vermelh/Preto': 'RD BK', 'PretolRoxo': 'BK VT', "Cinza'azul": 'GY BU', 'Verde branco': 'GN WH', 'Vm/Pt': 'RD BK', '0,5mm Azul': 'BU' })) { const r = colorEnPortugues(t); expect([r?.base, r?.raya].filter(Boolean).join(' '), t).toBe(c); }
  });
  it('no toma por color una palabra parecida', () => { for (const t of ['Banco', 'Tabela', 'Volta', 'Perto', 'Pt', 'Conector verde branco', 'F34 05A']) expect(colorEnPortugues(t), t).toBeNull(); });
});

describe('los códigos', () => {
  const casos: Record<string, string | null> = {
    'F34 05A': 'Fusible 34, de 5 A', 'F05 7,5A': 'Fusible 5, de 7,5 A', 'SB 44 10A': 'Fusible SB44, de 10 A', 'Fa06 80A': 'Fusible Fa6, de 80 A', 'F07': 'Fusible 7', 'R2': 'Relé 2',
    'T32/07': 'Pin 7 de un conector de 32', 'T80/B45': 'Pin 45 del conector B, de 80 pines', 'A12': 'Pin 12 del conector A', 'Sensor': null, '2012': null, 'P0113': null,
  };
  it('los lee como los escribe ese manual', () => { for (const [t, que] of Object.entries(casos)) { const d = leerManual(t); if (que === null) expect(d, t).toBeNull(); else expect(d?.que.replace('\u00a0', ' '), t).toContain(que.replace(' de un conector de 32', '')); } });
  it('el número y la A no se separan en dos renglones', () => expect(leerManual('F34 10A')?.que).toBe('Fusible 34, de 10\u00a0A'));
  it('«F07», «F7» y «F07 10A» son el mismo fusible', () => expect(new Set(['F07', 'F7', 'F 7', 'F07 10A'].map((t) => leerManual(t)?.codigo)).size).toBe(1));
  it('un F sin amperaje puede ser un pin, y lo aclara', () => { expect(leerManual('F08')?.si).toContain('pin 8 del conector F'); expect(leerManual('F08 10A')?.si).toBeUndefined(); });
  it('los bornes sueltos', () => { expect(borneEscrito('+30')).toMatchObject({ borne: '30' }); expect(borneEscrito('Linha 15')).toMatchObject({ borne: '15' }); expect(borneEscrito('30')).toBeNull(); });
});

describe('un nombre en varios renglones', () => {
  it('se junta si uno sigue al otro, y dos filas de una lista no', () => {
    const l = hoja([en('Painel de', 100, 100), en('Instrumentos', 100, 122), en('Farol', 400, 100), en('DD', 410, 122), en('Bomba de Combustível', 100, 300), en('Motor de Partida', 100, 322)]);
    expect(letrerosDe(l).map((k) => k.t).sort()).toEqual(['Bomba de Combustível', 'Farol DD', 'Motor de Partida', 'Painel de Instrumentos']);
    expect(letreroDe(l, texto(l, 'Instrumentos')).t).toBe('Painel de Instrumentos');
  });
  it('aunque uno se haya leído con un recuadro más alto que la letra', () => {
    const l = hoja([{ ...en('Interruptor do', 100, 100), h: 0.036 }, en('Pedal do Freio', 100, 124)]);
    expect(letrerosDe(l).map((k) => k.t)).toEqual(['Interruptor do Pedal do Freio']);
  });
});

describe('qué hay en la punta de un cable', () => {
  const caja = { x: 100, y: 100, ancho: 300, alto: 300 }, l = hoja([en('02', 375, 130), en('CAN', 320, 200), en('A14', 370, 200), en('Sensor de', 130, 260), en('Rotação', 130, 282), ...SENAS]);
  it('la pieza se llama como el letrero que tiene adentro, no como la señal de un pin', () => {
    expect(nombreDeLaCaja(caja, l, leerManual)?.t).toBe('Sensor de Rotação');
    expect([nombraA(texto(l, 'Rotação'), caja, l, leerManual), nombraA(texto(l, 'CAN'), caja, l, leerManual)]).toEqual([true, false]);
    expect(pinesDeLaCaja(caja, l, leerManual).map(({ t, lado }) => `${t.t} ${lado}`)).toEqual(['02 derecha', 'A14 derecha']);
  });
  it('el pin es el de su fila, y lo dice en palabras', () => {
    const p = puntaDe({ x: 400, y: 140, caja }, l, leerManual);
    expect([p.nombre?.t, p.codigo?.t, dichoEnPunta(p, leerManual)]).toEqual(['Sensor de Rotação', '02', 'Pin 2']);
  });
  it('el número de un lado no vale para el otro: si ese no se leyó, lo dice', () => {
    const c = { x: 100, y: 600, ancho: 240, alto: 60 }, m = hoja([en('2', 104, 620), en('Injetor 1', 170, 620), ...SENAS]), izq = puntaDe({ x: 100, y: 630, caja: c }, m, leerManual), der = puntaDe({ x: 340, y: 630, caja: c }, m, leerManual);
    expect([izq.codigo?.t, der.codigo?.t, der.nombre?.t]).toEqual(['2', undefined, 'Injetor 1']);
    expect([izq, der].map((p) => pinSinLeer({ caja: c }, p, m, leerManual))).toEqual([false, true]);
    expect(nombraA(texto(m, '2'), c, m, leerManual)).toBe(false);
  });
  it('un fusible es su propio código, venga el cable de donde venga', () => {
    const c = { x: 600, y: 600, ancho: 90, alto: 30 }, m = hoja([en('F34 05A', 610, 605), ...SENAS]);
    expect([600, 690].map((x) => puntaDe({ x, y: 615, caja: c }, m, leerManual).codigo?.t)).toEqual(['F34 05A', 'F34 05A']);
    expect(nombraA(texto(m, 'F34 05A'), c, m, leerManual)).toBe(true);
  });
  it('un número más adentro vale si está en esa fila y de ese lado', () => {
    const c = { x: 100, y: 700, ancho: 300, alto: 120 }, m = hoja([en('31', 330, 720), en('05', 330, 780), en('Painel', 150, 750), ...SENAS]), pin = (x: number, y: number) => puntaDe({ x, y, caja: c }, m, leerManual).codigo?.t;
    expect([pin(400, 730), pin(400, 790), pin(400, 760), pin(100, 730)]).toEqual(['31', '05', undefined, undefined]);
  });
  it('separa el pin que quedó pegado al nombre', () => {
    const c = { x: 100, y: 500, ancho: 300, alto: 40 }, m = hoja([en('A07 Conector de Teste', 110, 510), ...SENAS]), p = puntaDe({ x: 100, y: 520, caja: c }, m, leerManual);
    expect([p.nombre?.t, p.codigo?.t]).toEqual(['Conector de Teste', 'A07']);
    expect(nombreDeLaCaja({ ...c, y: 700 }, m, leerManual)).toBeUndefined();
  });
  it('en el borde de una pieza con nombre, «F08» es un pin y no un fusible', () => {
    expect(dichoEnPunta({ nombre: letrerosDe(l)[0]!, codigo: { ...textosDe(l)[0]!, t: 'F08' } }, leerManual)).toBe('Pin 8 del conector F');
    expect(dichoEnPunta({ codigo: { ...textosDe(l)[0]!, t: 'F08 10A' } }, leerManual)).toBe('Fusible 8, de 10\u00a0A');
  });
  it('dos recuadros sin nombre ni cerca: no inventa ninguno', () => expect(puntaDe({ x: 700, y: 700, caja: { x: 650, y: 650, ancho: 50, alto: 50 } }, l, leerManual)).toEqual({ otros: [] }));
  it('sigue la fila de fusibles pegados hasta el positivo', () => {
    const f = hoja([en('F24 05A', 300, 100), en('F60 110A', 380, 100), en('+30', 470, 100), en('F25 10A', 300, 200), ...SENAS]);
    expect(enSerie(texto(f, 'F24 05A'), true, f, leerManual).map((t) => t.t)).toEqual(['F60 110A', '+30']);
    expect(enSerie(texto(f, 'F24 05A'), false, f, leerManual)).toEqual([]);
  });
});

describe('el color de cada punta', () => {
  const v = { grueso: 3, tramos: [{ de: [100, 100], a: [500, 100] }, { de: [500, 100], a: [500, 400] }, { de: [300, 100], a: [300, 400] }] as { de: Coord; a: Coord }[] };
  const l = hoja([en('Azul/Preto', 130, 90), en('Verde', 480, 300), en('Cinza', 280, 300)]), desde = (p: Coord) => coloresDesde(v, p, textosDe(l), 'pt').map((c) => c.texto_fuente);
  it('primero el que queda más cerca yendo por el cable', () => {
    expect(desde([100, 100])[0]).toBe('Azul/Preto');
    expect(desde([500, 400])[0]).toBe('Verde');
    expect(desde([300, 400])[0]).toBe('Cinza');
    expect(desde([100, 100])).toHaveLength(3);
  });
  it('sin colores escritos no dice ninguno', () => expect(coloresDesde(v, [100, 100], [], 'pt')).toEqual([]));
  it('donde está escrito el color, la línea pasa por atrás y no está cortada', () => {
    const textos = textosDe(l);
    expect(pasaPorAtras({ de: [125, 100], a: [235, 100] }, textos)).toBe(true);
    expect(pasaPorAtras({ de: [600, 100], a: [700, 100] }, textos)).toBe(false);
    expect(pasaPorAtras({ de: [125, 200], a: [235, 200] }, textos)).toBe(false);
  });
  it('lo escrito en una punta es lo que está pegado a ella', () => expect(escritoEn(128, 100, textosDe(l)).map((t) => t.t)).toEqual(['Azul/Preto']));
});

describe('las tablas de fusibles', () => {
  const nombres = ['Bomba de Combustível', 'Farol Alto', 'Rádio', 'Buzina', 'Limpador', 'Airbag'];
  const tabla = hoja([...nombres.map((_, i) => en(`F0${i + 1} 10A`, 100, 100 + i * 30)), ...nombres.map((n, i) => en(n, 300, 100 + i * 30)), ...SENAS.slice(1)]);
  it('dicen lo que protege cada uno', () => {
    expect(enTablas('F2', [tabla]).map((f) => f.dice)).toEqual(['Farol Alto']);
    expect(estaEnTabla(tabla, texto(tabla, 'F02 10A'))).toBe(true);
  });
  it('también si las columnas van centradas', () => {
    const c = hoja([...nombres.map((_, i) => en(`F0${i + 1} 10A`, 100, 100 + i * 30)), ...nombres.map((n, i) => en(n, 500 - n.length * 5, 100 + i * 30)), ...SENAS.slice(1)]);
    expect(enTablas('F1', [c]).map((f) => f.dice)).toEqual(['Bomba de Combustível']);
  });
  it('un fusible del dibujo con algo escrito al lado no es una tabla', () => {
    const d = hoja([en('F01 10A', 100, 100), en('Rádio', 300, 100), en('F02 10A', 500, 400), en('Buzina', 650, 400), ...SENAS]);
    expect(enTablas('F1', [d])).toEqual([]);
  });

  /** Una tabla de seis fusibles: el número, el amperaje y el nombre, cada cosa en su columna. */
  const caja = (titulo: string, filas: [string, string][]) => hoja([...filas.flatMap(([a, n], i) => [en(`F0${i + 1}`, 100, 100 + i * 30), en(a, 200, 100 + i * 30), en(n, 300, 100 + i * 30)]), ...SENAS], { titulo });
  const otras: [string, string][] = [['10A', 'Farol Baixo'], ['15A', 'Rádio'], ['20A', 'Buzina'], ['5A', 'Espelho'], ['10A', 'Não ocupado']];
  const interior = caja('Fusibles del interior (Carro A)', [['30A', 'Bomba de Combustível'], ...otras]), motor = caja('Fusibles del motor (Carro A)', [['10A', 'Limpador'], ...otras]), abs = caja('ABS: relés y fusibles (Carro A)', [['25A', 'Unidade do ABS'], ...otras]), todas = [interior, motor, abs];
  const protege = (amperes: number | null, titulo = 'Alumbrado (Carro A)', codigo = 'F1') => loQueProtege(codigo, amperes, hoja([], { titulo }), todas).map((f) => f.dice);
  it('el mismo número en varias cajas: manda el amperaje escrito', () => {
    expect(enTablas('F1', todas).map((f) => f.amperes)).toEqual([30, 10, 25]);
    expect(protege(10)).toEqual(['Limpador']);
    expect(protege(30)).toEqual(['Bomba de Combustível']);
    // Ninguna tabla tiene uno de ese amperaje: no es de ninguna de estas cajas.
    expect(protege(40)).toEqual([]);
  });
  it('sin amperaje, manda la tabla del mismo sistema; si no hay, se dicen todas', () => {
    expect(protege(null, 'ABS: esquema eléctrico (Carro A)')).toEqual(['Unidade do ABS']);
    expect(protege(null)).toEqual(['Bomba de Combustível', 'Limpador']);
    expect(protege(null, 'Airbag: esquema eléctrico (Carro A)')).toHaveLength(3);
    // Primero la que tiene que ver con la hoja.
    expect(protege(null, 'Bomba de combustible (Carro A)')[0]).toBe('Bomba de Combustível');
  });
  it('lo que dice lo mismo sale una vez, y lo que no está ocupado no sale', () => {
    expect(protege(null, 'Alumbrado (Carro A)', 'F2')).toEqual(['Farol Baixo']);
    expect(protege(null, 'Alumbrado (Carro A)', 'F6')).toEqual([]);
  });
  it('una tabla de pines de la computadora, y no los pines del dibujo con su color al lado', () => {
    const pines = Array.from({ length: 9 }, (_, i) => i + 1), l = hoja([...pines.flatMap((n) => [en(`A0${n}`, 100, 50 + n * 30), en(`Sensor ${'abcdefghi'[n - 1]} do motor pino ${n}`, 200, 50 + n * 30)]), ...SENAS]), dibujo = hoja([...pines.flatMap((n) => [en(`A-0${n}`, 100, 50 + n * 30), en('Azul/Preto', 200, 50 + n * 30)]), ...SENAS]);
    expect(pinEnTablas('A03', [dibujo, l]).map((f) => f.dice)).toEqual(['Sensor c do motor pino 3']);
    expect(estaEnTabla(l, texto(l, 'A03'))).toBe(true);
    expect(estaEnTabla(dibujo, texto(dibujo, 'A-03'))).toBe(false);
  });
});

describe('buscar en las láminas', () => {
  const l = hoja([en('Buzina', 100, 100), en('Sonda Lambda', 100, 200), en('F34 05A', 100, 300), en('Unidade de Comando do Motor', 100, 400), en('Acelerador', 100, 500), ...SENAS]), halla = (q: string) => buscarEnLaminas(q, [l]).map((h) => h.t);
  it('en español, con las palabras de cada taller', () => {
    expect(halla('bocina')).toEqual(['Buzina']);
    expect(halla('claxon')).toEqual(['Buzina']);
    expect(halla('sensor de oxígeno')).toEqual(['Sonda Lambda']);
    expect(halla('ecu')).toEqual(['Unidade de Comando do Motor']);
  });
  it('un fusible por su número, y nada si no está', () => { expect(halla('fusible 34')).toEqual(['F34 05A']); expect(halla('fusible 35')).toEqual([]); expect(halla('ventilador')).toEqual([]); });
  it('los sinónimos van sin acentos y en minúscula', () => { for (const g of sinonimos.grupos) for (const p of g) expect(sinAcentos(p), p).toBe(p); });
});

describe('un pin de la computadora', () => {
  const ecu = { id: 'ecu', codigo: 'ME 1', nombre: 'Computadora del motor', tipo: 'computadora', pines: [{ n: 'A05', nombre: 'Señal' }, { n: 'B142', nombre: 'Masa' }, { n: 'A7' }] } as unknown as Pieza, pin = (t: string) => pinDeComputadora(t, [ecu])?.pin.nombre;
  it('se encuentra con ceros o sin ellos, y con el nombre del conector adelante', () => expect(['A05', 'A5', 'A/05', 'T80/A5', 'B142', 'A7', 'C05', '05'].map(pin)).toEqual(['Señal', 'Señal', 'Señal', 'Señal', 'Masa', undefined, undefined, undefined]));
  it('no lo dice de una pieza que tiene otro nombre', () => expect(['Unidade de Comando do Motor', undefined, 'UC do ABS', 'Unidade de Comando do Airbag', 'Painel'].map(puedeSerLaComputadora)).toEqual([true, true, false, false, false]));
});

describe('la lista de láminas', () => {
  const con = (titulo: string) => hoja([], { titulo }), todas = [con('Inyección: esquema eléctrico (Uno, 2010)'), con('Radio (Uno, 2010)'), con('Retrovisores, 1 de 2 (Uno, 2010)'), con('Retrovisores, 2 de 2 (Uno, 2010)'), con('Bocina (Uno, 2004)'), con('Bocina (Uno, 2010)')];
  it('el título va sin los carros, salvo que así queden dos iguales', () => expect(todas.map((l) => tituloCorto(l, todas))).toEqual(['Inyección: esquema eléctrico', 'Radio', 'Retrovisores, 1 de 2', 'Retrovisores, 2 de 2', 'Bocina (Uno, 2004)', 'Bocina (Uno, 2010)']));
  it('se juntan por sistema, y las partes de una hoja van en un renglón', () => {
    const g = agrupar(todas);
    expect(g.map((x) => x.nombre)).toEqual(['Inyección', '']);
    expect(g[0]!.hojas[0]!.titulo).toBe('Esquema eléctrico');
    expect(g[1]!.hojas.map((h) => `${h.titulo} ${h.partes.length}`)).toEqual(['Bocina 1', 'Bocina 1', 'Radio 1', 'Retrovisores 2']);
    // De qué carros son se dice una vez, y las que son de otros se notan.
    expect([g[1]!.carros, g[1]!.hojas[0]!.carros]).toEqual(['Uno, 2010', 'Uno, 2004']);
    expect(enOrden(todas).map((l) => l.titulo.slice(0, 10))).toEqual(['Inyección:', 'Bocina (Un', 'Bocina (Un', 'Radio (Uno', 'Retrovisor', 'Retrovisor']);
  });
  it('con pocas de nombre corto alcanza una lista simple; si un nombre no entra, va la grande', () => {
    const cortas = [con('Radio (Uno)'), con('Inyección, hoja 2'), con('Bomba de combustible (lámina original)')], largas = [con('Airbag: desmontaje del airbag del conductor (Uno)'), con('ABS: esquema eléctrico del ESP (Uno)')];
    expect([cortas, largas, [largas[0]!]].map(conLista)).toEqual([false, true, true]);
    expect([cortas, largas].map((l) => alAbrir(l)?.titulo)).toEqual(['Radio (Uno)', 'ABS: esquema eléctrico del ESP (Uno)']);
    // A los suyos les puso el nombre él.
    const suya = hoja([], { titulo: 'Inyección electrónica Motronic y encendido', propia: true });
    expect([conLista([suya]), conLista([suya, largas[0]!]), alAbrir([suya, cortas[0]!])?.titulo]).toEqual([false, true, suya.titulo]);
    // Con muchas, primero la lista.
    const muchas = Array.from({ length: 9 }, (_, i) => con(`Hoja ${i}`));
    expect([conLista(muchas), alAbrir(muchas), alAbrir([])]).toEqual([true, undefined, undefined]);
  });
  it('la parte va aparte del título', () => {
    expect(['Faros, 1 de 2', 'Faros', 'Faros, 3 de 10 (Uno, 2004)', 'Faros, izquierda (Uno)'].map(conParte)).toEqual([{ titulo: 'Faros', parte: '1 de 2' }, { titulo: 'Faros', parte: null }, { titulo: 'Faros (Uno, 2004)', parte: '3 de 10' }, { titulo: 'Faros, izquierda (Uno)', parte: null }]);
  });
  it('las que agregó él van primero, y una hoja en blanco no va', () => {
    const g = agrupar([con('Airbag: esquema (Uno)'), con('Eléctrica: hoja en blanco, así viene (Uno)'), con('Motor: torques (Uno)'), { ...con('Inyección: la mía'), propia: true }]);
    expect(g.map((x) => `${x.nombre}, ${x.hojas[0]!.titulo}`)).toEqual(['Las que agregaste tú, Inyección: la mía', 'Motor, Torques', 'Airbag, Esquema']);
  });
  it('se filtra por palabras sueltas, sin acentos', () => { expect(filtrar(agrupar(todas), 'electrico iny')[0]!.hojas).toHaveLength(1); expect(filtrar(agrupar(todas), 'bocina 2004')[0]!.hojas).toHaveLength(1); expect(filtrar(agrupar(todas), 'xx')).toEqual([]); });
  it('y también con otro nombre: «claxon» es la bocina, «espejos» los retrovisores', () => expect(['claxon', 'espejos', 'Bocinas'].map((q) => filtrar(agrupar(todas), q).flatMap((g) => g.hojas.map((h) => h.titulo)))).toEqual([['Bocina', 'Bocina'], ['Retrovisores'], ['Bocina', 'Bocina']]));
});
