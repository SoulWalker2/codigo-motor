import { beforeEach, describe, expect, it } from 'vitest';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { strToU8, zipSync } from 'fflate';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import ejemplos from 'virtual:ejemplos';
import { CASOS_ROTOS } from '../datos/casos-rotos.mjs';
import { validarNotas } from '../datos/validar.mjs';
import { abrirArchivo, type NotasAbiertas, type PaqueteAbierto } from '../src/datos/abrir';
import { Base } from '../src/datos/base';
import { compararVersion, crearNota, exportarNotas, guardarNota, guardarPaquete, importarNotas, nombreExportado, notasSinPieza, quitarPaquete, volverAnterior } from '../src/datos/taller';
import { ErrorArchivo, LIMITES, abrirZip, armarZip } from '../src/datos/zip';
import { EJEMPLOS, archivosDe } from './ayudas';

const QUIEN = { equipo: 'telefono', app: '0.1.0' };
const zip = (m: Map<string, Uint8Array | string>) => armarZip(m);
const demo = () => archivosDe(join(EJEMPLOS, 'demo-inventado'));
const cambiar = (m: Map<string, Uint8Array>, archivo: string, romper: (d: any) => void) => {
  const d = JSON.parse(new TextDecoder().decode(m.get(archivo)!));
  romper(d);
  return m.set(archivo, strToU8(JSON.stringify(d)));
};
const paquete = (m: Map<string, Uint8Array> = demo()) => abrirArchivo(zip(m)) as PaqueteAbierto;
const falla = (hacer: () => unknown): ErrorArchivo => {
  try { hacer(); } catch (e) { expect(e).toBeInstanceOf(ErrorArchivo); return e as ErrorArchivo; }
  throw new Error('tenía que fallar');
};

let base: Base;
beforeEach(async () => { base = new Base('prueba', { indexedDB: new IDBFactory() as never, IDBKeyRange: IDBKeyRange as never }); await base.open(); });

describe('abrir un paquete', () => {
  it('abre los dos ejemplos que trae la app', () => {
    const abiertos = ejemplos.map((b) => abrirArchivo(new Uint8Array(Buffer.from(b, 'base64'))) as PaqueteAbierto);
    expect(abiertos.map((p) => p.contenido.manifest.id)).toEqual(['demo-inventado', 'vw-fox-16-2005']);
    expect(abiertos[0]!.conteo).toEqual({ medido: 2, con_fuente: 67, sin_verificar: 7, contradictorio: 1, no_encontrado: 1 });
    expect([...abiertos[0]!.imagenes.keys()].sort()).toEqual(['imagenes/lamina-inventada.svg', 'imagenes/placa-inventada.svg']);
    expect(abiertos[0]!.imagenes.get('imagenes/placa-inventada.svg')!.type).toBe('image/svg+xml');
  });
  it('también si quedó todo adentro de una carpeta', () => {
    const m = new Map([...demo()].map(([r, d]) => [`mi carpeta/${r}`, d]));
    expect(paquete(m).contenido.auto.id).toBe('demo');
  });
  it.each(CASOS_ROTOS.map((c) => [c[0], c] as const))('rechaza: %s', (_n, [, archivo, romper, espera]) => {
    const e = falla(() => paquete(cambiar(demo(), archivo, romper)));
    expect(e.message).toMatch(/no lo guardé/);
    expect(e.detalle.some((x) => espera.test(x))).toBe(true);
  });
  it('dice qué pasa con lo que no es un paquete', () => {
    expect(falla(() => abrirArchivo(strToU8('hola'))).message).toMatch(/como documento, no como foto/);
    expect(falla(() => abrirArchivo(new Uint8Array())).message).toMatch(/como documento/);
    expect(falla(() => abrirArchivo(zipSync({ 'foto.jpg': strToU8('x') }))).message).toMatch(/no es un paquete ni unas notas/);
    expect(falla(() => abrirArchivo(zip(demo()).slice(0, 4000))).message).toMatch(/cortado o roto/);
  });
  it('un formato más nuevo pide actualizar la app en vez de fallar', () => {
    expect(falla(() => paquete(cambiar(demo(), 'manifest.json', (d) => { d.formato = 2; }))).message).toMatch(/Actualiza la app/);
  });
  it('no se cae con archivos raros adentro', () => {
    expect(falla(() => paquete(new Map([...demo(), ['auto.json', strToU8('{{{')]]))).detalle.join()).toMatch(/no es JSON válido/);
    expect(falla(() => paquete(new Map([...demo(), ['componentes.json', strToU8('[]')]]))).detalle.length).toBeGreaterThan(0);
    expect(falla(() => paquete(new Map([...demo(), ['componentes.json', strToU8('{"componentes":[null]}')]]))).detalle.length).toBeGreaterThan(0);
    expect(falla(() => paquete(new Map([...demo(), ['manifest.json', strToU8('null')]]))).detalle.length).toBeGreaterThan(0);
  });
});

describe('un zip de otra persona', () => {
  it.each(['../afuera.json', '/etc/algo', 'C:/algo.json', 'a/../../b', '..\\..\\b'])('rechaza la ruta %s', (ruta) => {
    expect(falla(() => abrirZip(zipSync({ [ruta]: strToU8('x') }))).message).toMatch(/rutas que no corresponden/);
  });
  it('corta si dice que se agranda demasiado', () => {
    const bomba = zipSync({ 'a.json': new Uint8Array(LIMITES.texto + 1) });
    expect(bomba.length).toBeLessThan(100_000);
    expect(falla(() => abrirZip(bomba)).message).toMatch(/demasiado grande/);
  });
  it('ignora la basura de Mac y de Windows', () => {
    expect([...abrirZip(zipSync({ 'manifest.json': strToU8('{}'), '__MACOSX/x': strToU8('x'), '.DS_Store': strToU8('x'), 'Thumbs.db': strToU8('x') })).keys()]).toEqual(['manifest.json']);
  });
});

describe('guardar paquetes', () => {
  const version = (v: string, romper: (m: Map<string, Uint8Array>) => void = () => {}) => { const m = cambiar(demo(), 'manifest.json', (d) => { d.version = v; }); romper(m); return paquete(m); };

  it('uno roto no toca lo que ya había', async () => {
    await guardarPaquete(base, paquete());
    const antes = await base.paquetes.toArray();
    falla(() => paquete(cambiar(demo(), CASOS_ROTOS[0]![1], CASOS_ROTOS[0]![2])));
    expect(await base.paquetes.toArray()).toEqual(antes);
  });
  it('guarda la versión anterior y deja volver', async () => {
    await guardarPaquete(base, version('1.0.0'));
    await guardarPaquete(base, version('1.1.0'));
    const r = await guardarPaquete(base, version('1.2.0'));
    expect(r.anterior).toBe('1.1.0');
    const ver = async () => (await base.paquetes.toArray()).map((p) => `${p.version}${p.activo ? '*' : ''}`).sort();
    expect(await ver()).toEqual(['1.1.0', '1.2.0*']);
    expect((await volverAnterior(base, 'demo-inventado'))?.version).toBe('1.1.0');
    expect(await ver()).toEqual(['1.1.0*', '1.2.0']);
    expect(await base.imagenes.count()).toBe(4);
  });
  it('importar dos veces el mismo deja uno solo', async () => {
    await guardarPaquete(base, paquete()); await guardarPaquete(base, paquete());
    expect([await base.paquetes.count(), await base.imagenes.count()]).toEqual([1, 2]);
  });
  it('avisa si el nuevo ya no trae una pieza con notas, y no las borra', async () => {
    await guardarPaquete(base, version('1.0.0'));
    await guardarNota(base, crearNota({ tipo: 'nota', texto: 'ojo', sobre: { auto: 'demo', componente: 's2' } }, QUIEN));
    await guardarNota(base, crearNota({ tipo: 'nota', texto: 'otra', sobre: { auto: 'demo', componente: 's1' } }, QUIEN));
    const sinS2 = version('2.0.0', (m) => {
      cambiar(m, 'componentes.json', (d) => { d.componentes = d.componentes.filter((c: any) => c.id !== 's2'); });
      cambiar(m, 'circuitos/bomba-y-giro.json', (d) => {
        d.cables = d.cables.filter((c: any) => !['c12', 'c13'].includes(c.id));
        d.dibujo.rutas = d.dibujo.rutas.filter((c: any) => !['c12', 'c13'].includes(c.cable));
        d.dibujo.piezas = d.dibujo.piezas.filter((p: any) => p.componente !== 's2');
      });
      cambiar(m, 'laminas/bomba.json', (d) => { d.zonas = d.zonas.filter((z: any) => z.componente !== 's2'); });
      cambiar(m, 'ecus/u1-demo.json', (d) => { for (const p of d.conectores[0].pines) if (p.va_a?.componente === 's2') delete p.va_a; });
    });
    expect((await guardarPaquete(base, sinS2)).sinPieza).toBe(1);
    expect(notasSinPieza(await base.eventos.toArray(), sinS2.contenido).map((e) => e.texto)).toEqual(['ojo']);
    expect(await base.eventos.count()).toBe(2);
  });
  it('quitar un auto conserva las notas', async () => {
    await guardarPaquete(base, paquete());
    await guardarNota(base, crearNota({ tipo: 'nota', texto: 'queda', sobre: { auto: 'demo' } }, QUIEN));
    await quitarPaquete(base, 'demo-inventado');
    expect([await base.paquetes.count(), await base.imagenes.count(), await base.eventos.count()]).toEqual([0, 0, 1]);
  });
  it('compara versiones como números', () => expect([compararVersion('1.10.0', '1.9.0') > 0, compararVersion('1.0.0', '1.0.0'), compararVersion('0.9.9', '1.0.0') < 0]).toEqual([true, 0, true]));
});

describe('notas: ida y vuelta', () => {
  const foto = (t: string) => new Blob([t], { type: 'image/jpeg' });
  const llenar = async () => {
    await guardarPaquete(base, paquete());
    const paq = { id: 'demo-inventado', version: '1.0.0' }, hora = (min: number) => new Date(2026, 11, 30, 10, min);
    await guardarNota(base, crearNota({ tipo: 'medicion', texto: '', paquete: paq, sobre: { auto: 'demo', componente: 's1', prueba: 's1-alimentacion' }, carro: { sano: true }, medicion: { magnitud: 'tension_dc', valor: 4.97, unidad: 'V', resultado: 'dentro' } }, QUIEN, hora(1)));
    await guardarNota(base, crearNota({ tipo: 'correccion', texto: 'Es marrón con raya verde', paquete: paq, sobre: { auto: 'demo', cable: 'c12' }, propuesta: { campo: 'color', valor: { base: 'BN', raya: 'GN' } }, fotos: ['fotos/a.jpg'] }, QUIEN, hora(2)), new Map([['fotos/a.jpg', foto('AAA')]]));
    const n = crearNota({ tipo: 'nota', texto: 'borrador con acento: ñandú "comillas"\nsegunda línea' }, QUIEN, hora(3));
    await guardarNota(base, n);
    await guardarNota(base, crearNota({ tipo: 'anulacion', texto: '', reemplaza: n.id }, QUIEN, hora(4)));
  };

  it('lo exportado pasa el validador de la PC', async () => {
    await llenar();
    const { datos, cantidad } = await exportarNotas(base);
    const carpeta = mkdtempSync(join(tmpdir(), 'notas-'));
    const archivos = abrirZip(datos);
    for (const [ruta, d] of archivos) { mkdirSync(dirname(join(carpeta, ruta)), { recursive: true }); writeFileSync(join(carpeta, ruta), d); }
    expect([...archivos.keys()].sort()).toEqual(['LEEME-IA.md', 'eventos.jsonl', 'fotos/a.jpg', 'resumen.md']);
    expect(validarNotas(join(carpeta, 'eventos.jsonl'))).toMatchObject({ errores: [], resumen: '4 eventos (medicion 1, correccion 1, nota 1, anulacion 1)' });
    expect(cantidad).toBe(4);
    expect(new TextDecoder().decode(archivos.get('resumen.md'))).toContain('debería decir marrón con raya verde');
  });
  it('en un aparato nuevo vuelve todo con las fotos, y la segunda vez no duplica nada', async () => {
    await llenar();
    const { datos } = await exportarNotas(base);
    const otra = new Base('otra', { indexedDB: new IDBFactory() as never, IDBKeyRange: IDBKeyRange as never });
    expect(await importarNotas(otra, abrirArchivo(datos) as NotasAbiertas)).toEqual({ nuevas: 4, repetidas: 0 });
    expect(await importarNotas(otra, abrirArchivo(datos) as NotasAbiertas)).toEqual({ nuevas: 0, repetidas: 4 });
    const ids = async (b: Base) => (await b.eventos.toArray()).sort((x, y) => x.id.localeCompare(y.id));
    expect(await ids(otra)).toEqual(await ids(base));
    expect(await (await otra.fotos.get('fotos/a.jpg'))!.datos.text()).toBe('AAA');
  });
  it('abre el ejemplo de notas que venía con el plan', () => {
    const n = abrirArchivo(zip(archivosDe(join(EJEMPLOS, 'notas-exportadas')))) as NotasAbiertas;
    expect([n.clase, n.eventos.length]).toEqual(['notas', 4]);
  });
  it('unas notas rotas no entran', () => {
    expect(falla(() => abrirArchivo(zip(new Map([['eventos.jsonl', '{"id":"x"}\n']])))).message).toMatch(/Tus notas quedaron igual/);
  });
  it('no deja guardar una nota mal armada', () => {
    expect(() => crearNota({ tipo: 'medicion', texto: '' }, QUIEN)).toThrow(/mal armada/);
    expect(() => crearNota({ tipo: 'correccion', texto: 'x', sobre: { auto: 'demo' } }, QUIEN)).toThrow(/paquete/);
  });
  it('limpia los campos vacíos', () => {
    const e = crearNota({ tipo: 'nota', texto: '', sobre: { auto: undefined }, carro: { descripcion: '' } }, QUIEN);
    expect(Object.keys(e).sort()).toEqual(['app', 'equipo', 'fecha', 'id', 'texto', 'tipo']);
  });
  it('el nombre del archivo dice cuándo salió', () => expect(nombreExportado(new Date(2026, 11, 30, 9, 5))).toBe('notas-taller-2026-12-30-0905.vwnotas'));
});
