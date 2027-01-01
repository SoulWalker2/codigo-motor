// Un carro inventado como los que salen de un manual entero: muchas láminas, una con las piezas pintadas y el color de cada cable escrito
// encima, y una computadora de la que solo se sabe la lista de pines. Nada de esto es de un carro de verdad.
import type { Page } from '@playwright/test';
import { strToU8, zipSync } from 'fflate';

export const MANUAL = 'manual-inventado', ANCHO = 1600, ALTO = 1200;
const HOJA = 'Inyección: esquema eléctrico', CARROS = ' (Auto inventado, desde 2010)';
const OTRAS = ['Bocina', 'Radio', 'Limpiaparabrisas', 'Luces de freno', 'Retrovisores eléctricos', 'Vidrios eléctricos, 1 de 2', 'Vidrios eléctricos, 2 de 2', 'Inyección: pines de la computadora', 'ABS: esquema eléctrico', 'Motor: torques'];
/** Dónde queda cada cosa en la hoja de inyección, para tocarla. */
export const EN = { inyector1: [530, 272], inyector2: [530, 412], cable1: [760, 245], cable2: [760, 385], fusible: [235, 698] } as const;

interface Texto { t: string; x: number; y: number; w: number; h: number }

/** Dibuja las dos hojas en el navegador. Cada texto sale con el lugar justo que ocupó, como lo daría quien leyó la hoja. */
const dibujar = (page: Page) => page.evaluate(({ ANCHO, ALTO }) => {
  const hoja = (pintar: (h: { bloque(x: number, y: number, w: number, h: number, c: string): void; raya(...p: number[]): void; punto(x: number, y: number): void; escribe(t: string, x: number, y: number, c?: string, fondo?: string): void }) => void) => {
    const lienzo = Object.assign(document.createElement('canvas'), { width: ANCHO, height: ALTO }), x = lienzo.getContext('2d')!, textos: Texto[] = [];
    x.fillStyle = '#fff'; x.fillRect(0, 0, ANCHO, ALTO); x.font = 'bold 26px sans-serif'; x.lineWidth = 4; x.strokeStyle = '#161616';
    pintar({
      bloque(a, b, w, h, c) { x.fillStyle = c; x.fillRect(a, b, w, h); },
      raya(...p) { x.beginPath(); for (let i = 0; i < p.length; i += 2) x.lineTo(p[i]!, p[i + 1]!); x.stroke(); },
      punto(a, b) { x.fillStyle = '#161616'; x.beginPath(); x.arc(a, b, 9, 0, 7); x.fill(); },
      /** Centrado en ese punto. */
      escribe(t, cx, cy, c = '#161616', fondo = '') {
        const m = x.measureText(t), w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, a = cx - w / 2, b = cy - h / 2;
        if (fondo) { x.fillStyle = fondo; x.fillRect(a - 6, b - 4, w + 12, h + 8); }
        x.fillStyle = c; x.fillText(t, a + m.actualBoundingBoxLeft, b + m.actualBoundingBoxAscent);
        textos.push({ t, x: a / ANCHO, y: b / ALTO, w: w / ANCHO, h: h / ALTO });
      },
    });
    return { url: lienzo.toDataURL('image/png'), textos };
  };
  return {
    inyeccion: hoja(({ bloque, raya, punto, escribe }) => {
      // La computadora, con sus pines en recuadros blancos.
      bloque(1200, 150, 360, 600, '#1d3a63');
      escribe('Unidade de', 1425, 430, '#fff'); escribe('Comando do Motor', 1425, 462, '#fff');
      for (const [pin, y] of [['B-42', 245], ['B-24', 385], ['A-12', 560], ['A-27', 620]] as const) { bloque(1206, y - 20, 84, 40, '#fff'); escribe(pin, 1248, y); }
      // Los dos inyectores. Del segundo no se leyó el número de la derecha.
      for (const [nombre, y, color] of [['Injetor 1', 245, 'Violeta/Branco'], ['Injetor 2', 385, 'Verde/Violeta']] as const) {
        raya(680, y, 1206, y); bloque(380, y - 45, 300, 90, '#c8201e'); escribe(nombre, 530, y, '#fff'); escribe('2', 396, y, '#fff');
        if (y < 300) escribe('1', 664, y, '#fff');
        escribe(color, 940, y, '#161616', '#fff');
      }
      // Lo que los alimenta: un fusible, y de ahí a los dos.
      raya(300, 698, 300, 245, 380, 245); raya(300, 385, 380, 385); punto(300, 385); raya(280, 698, 300, 698);
      bloque(160, 676, 150, 44, '#c8201e'); escribe('F34 10A', 235, 698, '#fff');
      // Un sensor con sus dos cables.
      for (const [y, color] of [[560, 'Branco/Preto'], [620, 'Marrom']] as const) { raya(680, y, 1206, y); escribe(color, 940, y, '#161616', '#fff'); }
      bloque(380, 520, 300, 140, '#3d6f68'); escribe('Sensor de Rotação', 515, 590, '#fff'); escribe('1', 664, 560, '#fff'); escribe('2', 664, 620, '#fff');
    }),
    otra: hoja(({ bloque, raya, escribe }) => {
      raya(560, 300, 1000, 300); bloque(260, 250, 300, 100, '#3d6f68'); escribe('Buzina', 410, 300, '#fff'); bloque(1000, 278, 150, 44, '#c8201e'); escribe('F12 15A', 1075, 300, '#fff'); escribe('Vermelho/Preto', 780, 300, '#161616', '#fff');
    }),
  };
}, { ANCHO, ALTO });

const PINES: Record<string, [nombre: string, funcion: string]> = { A12: ['Sensor de giro, señal', 'senal'], A27: ['Sensor de giro, masa', 'masa'], A30: ['Pedal del acelerador, 5 V', 'referencia_5v'], B24: ['Inyector 2, pin 1', 'control'], B42: ['Inyector 1, pin 1', 'control'] };

/** `corto`: dos hojas de nombre largo que empiezan igual, y sin el esquema de la inyección. `pines`: ninguna hoja. */
export type Cual = 'entero' | 'corto' | 'pines';
const CORTO = ['ABS: esquema eléctrico del ESP, modelos A y B', 'ABS: esquema eléctrico del ESP, modelos C y D'];

/** El archivo, listo para abrirlo en la app. */
export async function manualDePrueba(page: Page, cual: Cual = 'entero'): Promise<{ name: string; mimeType: string; buffer: Buffer }> {
  const { inyeccion, otra } = await dibujar(page), cita = { fuente: 'inventado', pagina: '1' }, json = (x: unknown) => strToU8(JSON.stringify(x)), png = (url: string) => new Uint8Array(Buffer.from(url.split(',')[1]!, 'base64'));
  const lamina = (id: string, titulo: string, imagen: string, textos: Texto[]) => [`laminas/${id}.json`, json({ id, titulo: titulo + CARROS, imagen, ancho: ANCHO, alto: ALTO, idioma: 'pt', cita, zonas: [], textos })] as const;
  const id = cual === 'entero' ? MANUAL : `manual-${cual}`, hojas = cual === 'entero' ? [lamina('inyeccion', HOJA, 'imagenes/inyeccion.png', inyeccion.textos), ...OTRAS.map((t, i) => lamina(`otra-${i + 1}`, t, 'imagenes/otra.png', otra.textos))] : cual === 'corto' ? CORTO.map((t, i) => lamina(`abs-${i + 1}`, t, 'imagenes/otra.png', otra.textos)) : [];
  const pines = ['A', 'B'].flatMap((k) => Array.from({ length: k === 'A' ? 30 : 60 }, (_, i) => { const n = `${k}${String(i + 1).padStart(2, '0')}`, p = PINES[n]; return { n, ...(p ? { nombre: p[0], funcion: p[1] } : { funcion: 'desconocida' }) }; }));
  const partes = {
    'manifest.json': json({ formato: 1, id, version: '1.0.0', titulo: 'Auto inventado con un manual', creado: '2027-01-01', hecho_por: 'ia', ficticio: true }),
    'auto.json': json({ id, marca: 'PRUEBA', modelo: 'Auto con manual', anio_desde: 2010, anio_hasta: 2012, motor: { nombre: '1.0 inventado' }, ensamblado: [{ id: 'br', pais: 'Brasil', vin_prefijos: ['9BW'] }], falta: [] }),
    'fuentes.json': json({ fuentes: [{ id: 'inventado', tipo: 'inventado', titulo: 'Datos inventados para probar la app', idioma: 'pt' }] }),
    'componentes.json': json({ componentes: [{ id: 'computadora', codigo: 'ME 0.0', nombre: 'Computadora del motor', tipo: 'computadora', pines, advertencias: [{ nivel: 'peligro', texto: 'Tiene líneas de 5 V. No les metas 12 V: puedes quemar la computadora.', fuentes: [cita] }, { nivel: 'cuidado', texto: 'Una IA copió estos pines. Compáralos con la hoja antes de medir.', fuentes: [cita] }] }] }),
    ...(cual === 'entero' ? { 'imagenes/inyeccion.png': png(inyeccion.url) } : {}), ...(hojas.length ? { 'imagenes/otra.png': png(otra.url) } : {}),
    ...Object.fromEntries(hojas),
  };
  return { name: 'manual.vwpack', mimeType: 'application/octet-stream', buffer: Buffer.from(zipSync(partes)) };
}

/** Abre el archivo en la app y espera a que aparezca la lista de sus láminas. */
export async function abrirManual(page: Page): Promise<void> {
  await page.locator('[data-prueba="abrir-archivo"]').setInputFiles(await manualDePrueba(page));
  await page.getByLabel('Qué lámina buscas').waitFor();
}
/** Toca un lugar de la hoja, en sus medidas. */
export async function tocarHoja(page: Page, [x, y]: readonly [number, number]): Promise<void> {
  const m = (await page.locator('.lienzo .mundo').boundingBox())!;
  await page.touchscreen.tap(m.x + m.width * x / ANCHO, m.y + m.height * y / ALTO);
}
