import { describe, expect, it } from 'vitest';
import tabla from '../datos/portugues.json';
import { enEspanol, esLado, paraBuscar } from '../src/dominio/portugues';
import { sinAcentos } from '../src/dominio/textos';

const pares = (casos: Record<string, string | null>) => { for (const [pt, es] of Object.entries(casos)) expect(enEspanol(pt), pt).toBe(es); };

describe('el diccionario', () => {
  it('las claves van sin acentos y en minúscula, que es como se buscan, y ninguna se repite con la frase de una sola palabra', () => {
    for (const lista of [tabla.frases, tabla.cosas, tabla.como_son, tabla.otras] as Record<string, string>[]) for (const k of Object.keys(lista)) expect(sinAcentos(k), k).toBe(k);
    expect(Object.keys(tabla.frases).filter((f) => !f.includes(' '))).toEqual([]);
  });
  it('las cosas llevan su artículo, y lo que describe va en masculino y en singular', () => {
    expect(Object.entries(tabla.cosas as Record<string, string>).filter(([, v]) => !/^(el|la|los|las) \S/.test(v))).toEqual([]);
    expect(Object.entries(tabla.como_son as Record<string, string>).filter(([, v]) => /^(el|la|los|las) /.test(v))).toEqual([]);
  });
  it('ninguna traducción quedó en portugués', () => {
    for (const lista of [tabla.frases, tabla.cosas, tabla.como_son, tabla.otras] as Record<string, string>[]) for (const [k, v] of Object.entries(lista)) expect(/[ãõçâêô]|lh|nh|(^|\s)(do|na|nas|pelo|pela|com|não)(\s|$)/.test(v), `${k}: ${v}`).toBe(false);
  });
});

describe('de portugués a español', () => {
  it('nombres de piezas, con las palabras del taller', () => pares({
    'Bomba de Combustível': 'Bomba de gasolina',
    'Unidade de Comando do Motor': 'Computadora del motor',
    'Painel de Instrumentos': 'Tablero de instrumentos',
    'Sensor de Temperatura da Água': 'Sensor de temperatura del agua',
    'Interruptor do Pedal do Freio': 'Interruptor del pedal de freno',
    'Motor de Partida': 'Motor de arranque',
  }));
  it('el artículo y lo que describe concuerdan con la palabra en español, no con la portuguesa', () => pares({
    'Válvula reguladora': null,
    'Alarme desligado': 'Alarma apagada',
    'Do alarme': 'De la alarma',
    'Luzes dianteiras': 'Luces delanteras',
    'Sensores traseiros': 'Sensores traseros',
  }));
  it('dice de qué lado va sin tener que acertar si es delantero o delantera', () => {
    pares({ 'Farol DD': 'Faro (adelante, derecha)', 'Trava da Porta TE': 'Seguro de la puerta (atrás, izquierda)', 'Retrovisor DE': 'Retrovisor (adelante, izquierda)', 'Luz do Freio E': 'Luz del freno (lado izquierdo)', 'Vidro da PD': 'Vidrio de la puerta derecha' });
    // Una letra suelta puede ser el nombre de un conector.
    expect(enEspanol('Conector E')).toBeNull();
    expect(['DD', 'TE', 'LE', 'LDD', 'E', 'ABS'].map(esLado)).toEqual([true, true, true, true, false, false]);
  });
  it('no contesta si no sabe, si es un código o si en español se escribe igual', () => pares({ 'Xyzt qwerty': null, 'T80/12': null, 'F34 05A': null, 'Airbag': null, 'Motor': null, '+30': null }));
  it('sirve para encontrar en español lo que la hoja dice en portugués', () => {
    expect(paraBuscar('Injetor 1')).toContain('inyector');
    expect(paraBuscar('Chave de Ignição')).toContain('contacto');
    expect(paraBuscar('B42')).toBe('');
  });
});
