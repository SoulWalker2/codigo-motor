// Lo que dice una hoja en portugués, en palabras de taller.
//
// Va palabra por palabra, con un diccionario general: sirve para entender una etiqueta y para encontrarla buscando en español.
// Lo que no está en el diccionario queda como vino. La pantalla siempre aclara que lo tradujo la app.
import tabla from '../../datos/portugues.json';
import { sinAcentos } from './textos';

const FRASES = new Map(Object.entries(tabla.frases as Record<string, string>)), COSAS = new Map(Object.entries(tabla.cosas as Record<string, string>));
const COMO_SON = new Map(Object.entries(tabla.como_son as Record<string, string>)), OTRAS = new Map(Object.entries(tabla.otras as Record<string, string>));
const LARGA = Math.max(...[...FRASES.keys()].map((f) => f.split(' ').length));

/** Cómo es la cosa en español: «la alarma» es ella aunque en portugués sea él. */
interface Forma { ella: boolean; varios: boolean }
interface Cosa extends Forma { dice: string; /** «el agua» es ella. */ conEl?: true }

const articulo = (valor: string): Cosa | null => { const m = /^(el|la|los|las) (.+)$/.exec(valor); return m && { dice: m[2]!, ella: m[1] === 'la' || m[1] === 'las' || /^a(gua|sa)$/.test(m[2]!), varios: m[1] === 'los' || m[1] === 'las', ...(/^a(gua|sa)$/.test(m[2]!) ? { conEl: true as const } : {}) }; };
/** «conexión» → «conexiones», «pin» → «pines», «parabrisas» igual. De una frase, cambia solo la primera palabra. */
function enPlural(t: string): string {
  const [uno, ...resto] = t.split(' ') as [string, ...string[]], sinTilde = (x: string) => x.replace(/[áéíóú]/g, (c) => 'aeiou'['áéíóú'.indexOf(c)]!);
  const p = /[aeiouáéó]$/.test(uno) ? `${uno}s` : uno.endsWith('z') ? `${uno.slice(0, -1)}ces` : /[^áéíóú]s$/.test(uno) ? uno : /[áéíóú][ns]$/.test(uno) ? `${uno.slice(0, -2)}${sinTilde(uno.slice(-2))}es` : /^led$|[bcgkmpt]$/.test(uno) ? `${uno}s` : `${uno}es`;
  return [p, ...resto].join(' ');
}
const deElla = (t: string): string => (t.includes(' ') ? t : t.endsWith('o') ? `${t.slice(0, -1)}a` : /[dst]or$/.test(t) ? `${t}a` : t);

/** «sensores» → «sensor», «terminais» → «terminal», «pressoes» → «pressao». De la más probable a la menos. */
const deUno = (p: string): string[] => (!p.endsWith('s') ? [] : [p.replace(/oes$/, 'ao'), p.replace(/ais$/, 'al'), p.replace(/eis$/, 'el'), p.replace(/ns$/, 'm'), p.slice(0, -1), p.replace(/es$/, '')].filter((x) => x !== p));

function cosa(p: string): Cosa | null {
  const justa = COSAS.get(p);
  if (justa) return articulo(justa);
  if (p.length < 4) return null;
  for (const u of deUno(p)) { const v = COSAS.get(u), c = v && articulo(v); if (c) return c.varios ? c : { ...c, dice: enPlural(c.dice), varios: true }; }
  // Las terminaciones que cambian siempre igual: «alimentação», «umidade».
  const m = /^(.{3,})(cao|coes|sao|soes|dade|dades)$/.exec(p);
  return m && !/nh|lh|ss|qu/.test(m[1]!) ? { dice: m[1]! + ({ cao: 'ción', coes: 'ciones', sao: 'sión', soes: 'siones', dade: 'dad', dades: 'dades' } as Record<string, string>)[m[2]!]!, ella: true, varios: m[2]!.endsWith('s') } : null;
}

/** Lo que describe a otra cosa, ya puesto en él o ella, uno o varios. Sin una cosa antes, queda como venía en portugués. */
function comoEs(p: string, de: Forma | null): string | null {
  for (const [u, varios] of [[p, false], ...deUno(p).map((x) => [x, true] as const)] as [string, boolean][]) for (const [b, ella] of [[u, false], [u.replace(/a$/, 'o'), true], [u.replace(/ora$/, 'or'), true]] as [string, boolean][]) {
    const v = COMO_SON.get(b);
    if (!v || (ella && b === u)) continue;
    const f = de ?? { ella, varios }, t = f.ella ? deElla(v) : v;
    return f.varios && !t.includes(' ') ? enPlural(t) : t;
  }
  return null;
}

/** Si una palabra, ya sin acentos, nombra algo («ventilador») o lo describe («dianteiro»). Sirve para saber si un renglón sigue al otro. */
export const esCosa = (p: string): boolean => Boolean(cosa(p));
export const esDescripcion = (p: string): boolean => comoEs(p, null) !== null;

// «do», «na», «pelas»: la preposición y el artículo juntos. En español se arman de nuevo, según cómo sea la cosa que sigue.
const JUNTAS = new Map<string, [string, Forma]>();
for (const [raiz, es] of [['', ''], ['d', 'de'], ['n', 'en'], ['pel', 'por']] as const) for (const v of ['o', 'a', 'os', 'as']) JUNTAS.set(raiz + v, [es, { ella: v[0] === 'a', varios: v.length > 1 }]);
JUNTAS.set('ao', ['a', { ella: false, varios: false }]).set('aos', ['a', { ella: false, varios: true }]).set('à', ['a', { ella: true, varios: false }]).set('às', ['a', { ella: true, varios: true }]);
const con = (prep: string, f: Forma & { conEl?: true }): string => { const a = f.varios ? (f.ella ? 'las' : 'los') : f.ella && !f.conEl ? 'la' : 'el'; return prep === 'de' && a === 'el' ? 'del' : prep === 'a' && a === 'el' ? 'al' : prep ? `${prep} ${a}` : a; };

const UNIDADES = new Set(['mm', 'cm', 'rpm', 'kg', 'kgf', 'bar', 'psi', 'ms', 'hz', 'khz', 'mv', 'ma', 'nm', 'ml', 'min', 'max', 'seg', 'km', 'cv']);
interface Traducida { texto: string; sabidas: number }
const hechas = new Map<string, Traducida>();

function traducir(texto: string): Traducida {
  const ya = hechas.get(texto);
  if (ya) return ya;
  const partes = texto.replace(/\bd['´’`]\s?(?=[aáàoó])/gi, 'de ').match(/[A-Za-zÀ-ÿ]+|[^A-Za-zÀ-ÿ]+/g) ?? [], clave = partes.map((p) => sinAcentos(p)), esPalabra = (i: number) => /^[a-z]/.test(clave[i] ?? '');
  /** La frase más larga del diccionario que empieza ahí: cuántas partes ocupa y qué dice. */
  const fraseEn = (i: number): { hasta: number; dice: string; cosa: Cosa | null } | null => {
    let hallada: ReturnType<typeof fraseEn> = null;
    for (const primera of [clave[i]!, ...deUno(clave[i]!)]) {
      let junto = primera;
      for (let k = i + 2, n = 2; n <= LARGA && esPalabra(k) && /^[\s-]+$/.test(partes[k - 1]!); k += 2, n++) {
        junto += ` ${clave[k]}`;
        const v = FRASES.get(junto);
        if (!v || (hallada && hallada.hasta >= k)) continue;
        const c = articulo(v), plural = c && primera !== clave[i] && !c.varios ? { ...c, dice: enPlural(c.dice), varios: true } : c;
        hallada = { hasta: k, dice: plural?.dice ?? v, cosa: plural };
      }
    }
    return hallada;
  };
  /** La cosa a la que se refiere un artículo: la que sigue, aunque haya algo que la describe en el medio. */
  const queSigue = (i: number): Cosa | null => {
    for (let k = i + 1, n = 0; k < partes.length && n < 3; k++) {
      if (!esPalabra(k)) { if (/^[\s"'«(-]+$/.test(partes[k]!)) continue; return null; }
      const c = fraseEn(k)?.cosa ?? cosa(clave[k]!);
      if (c) return c;
      if (!comoEs(clave[k]!, null)) return null;
      n++;
    }
    return null;
  };
  const salida: string[] = [], gritado = !/[a-zà-ÿ]/.test(texto);
  let total = 0, sabidas = 0, ultima: Cosa | null = null, pegada = false;
  for (let i = 0; i < partes.length; i++) {
    const p = partes[i]!, k = clave[i]!;
    const comienza = i === 0 || /[.:?!]\s+$|^[^a-zà-ÿ]*[)º.]\s*$/i.test(partes[i - 1]!);
    // Una letra pegada a un número, o en mayúscula en el medio de una frase, es una inicial y no un artículo: «15A», «porta DE».
    if ((k.length === 1 && (/\d$/.test(partes[i - 1] ?? '') || /^\d/.test(partes[i + 1] ?? ''))) || (k.length < 3 && !gritado && !comienza && esPalabra(i) && p === p.toUpperCase())) { salida.push(p); continue; }
    if (!esPalabra(i)) { salida.push(p); if (!/^[\s-]*$/.test(p)) { ultima = null; pegada = false; } continue; }
    const pesa = k.length > 2 && !UNIDADES.has(k), empieza = comienza && /^[A-ZÀ-Ý]/.test(p), pone = (dice: string, sabe = true) => { salida.push(empieza ? dice.charAt(0).toUpperCase() + dice.slice(1) : dice); if (pesa) { total++; if (sabe) sabidas++; } };
    const frase = fraseEn(i);
    if (frase) { pone(frase.dice); total += (frase.hasta - i) / 2; sabidas += (frase.hasta - i) / 2; ultima = frase.cosa; pegada = Boolean(frase.cosa); i = frase.hasta; continue; }
    if (p.toLowerCase() === 'é') { pone('es'); pegada = false; continue; }
    const junta = JUNTAS.get(p.toLowerCase()) ?? JUNTAS.get(k);
    if (junta) {
      const sigue = queSigue(i);
      // Una «a» suelta es artículo solo si atrás viene una cosa: «de 0 a 5» no.
      if (k === 'a' && p.toLowerCase() === 'a' && !sigue && !(clave[i + 2]?.endsWith('a') && esDescripcion(clave[i + 2]!))) { pone('a'); continue; }
      pone(con(junta[0], sigue ?? junta[1])); pegada = false; continue;
    }
    if (k === 'e' || k === 'ou') {
      let n = i + 1; while (n < partes.length && !esPalabra(n)) n++;
      const sig = n < partes.length ? sinAcentos(fraseEn(n)?.dice ?? cosa(clave[n]!)?.dice ?? comoEs(clave[n]!, null) ?? partes[n]!) : '';
      pone(k === 'e' ? (/^h?i(?!e)/.test(sig) ? 'e' : 'y') : /^h?o/.test(sig) ? 'u' : 'o'); pegada = false; continue;
    }
    if (k === 'de') { pone('de'); pegada = false; continue; }
    // Detrás de una cosa, lo mismo puede describirla: «válvula reguladora», «relé auxiliar».
    const describe = comoEs(k, pegada ? ultima : queSigue(i) ?? ultima), es = cosa(k);
    if (describe && (pegada || !es)) { pone(describe); continue; }
    if (es) { pone(es.dice); if (!pegada) ultima = es; pegada = true; continue; }
    const otra = OTRAS.get(k);
    if (otra) { pone(otra); ultima = null; pegada = false; continue; }
    // Una sigla o un nombre propio no se traduce, y no cuenta como desconocida.
    if (/^[A-ZÀ-Ý]{2,5}$/.test(p)) { salida.push(p); continue; }
    pone(p, false); ultima = null; pegada = false;
  }
  const t = salida.join('').replace(/\s+/g, ' ').trim();
  const r = { texto: t, sabidas: total ? sabidas / total : 0 };
  hechas.set(texto, r);
  return r;
}

// De qué lado va: «Farol DE» es el dianteiro esquerdo. En español va aclarado, así no hay que acertar si es «delantero» o «delantera».
const LADO: Record<string, string> = { DD: 'adelante, derecha', DE: 'adelante, izquierda', TD: 'atrás, derecha', TE: 'atrás, izquierda', LD: 'lado derecho', LE: 'lado izquierdo', D: 'lado derecho', E: 'lado izquierdo' };
const CON_LADO = /^(.*[a-zà-ÿ].*?)[\s,]+\(?(L?[DT][DE]|L[DE]|[DE])\)?$/;
/** Una letra sola puede ser cualquier cosa («Conector E»), menos en lo que hay uno de cada lado. */
const DE_A_DOS = /luz|far[oó]l|lanterna|placa|freio|\br[ée]$|airbag|porta|indicador|retrovisor|vidro|lateral|neblina|roda|banco/i;
/** Si es solo eso, «DD» o «TE»: el lado de lo que está escrito arriba. */
export const esLado = (t: string): boolean => /^(L?[DT][DE]|L[DE])$/.test(t);

function conLado(texto: string): Traducida & { lado?: string } {
  const m = CON_LADO.exec(texto), lado = m && (m[2]!.length > 1 || DE_A_DOS.test(m[1]!)) ? LADO[m[2]!.slice(-2)] : undefined;
  // «PE» y «PD» son las puertas: «Interruptor do Vidro da PD na porta esquerda».
  const r = traducir((lado ? m![1]! : texto).replace(/\bPE\b/g, 'porta esquerda').replace(/\bPD\b/g, 'porta direita'));
  return lado ? { ...r, texto: `${r.texto} (${lado})`, lado } : r;
}

/** «Bomba de Combustível» → «Bomba de gasolina». null si no hay nada que traducir o si se entendería menos que el original. */
export function enEspanol(texto: string): string | null {
  if (!/[a-zà-ÿ]{3}/i.test(texto)) return null;
  const { texto: t, sabidas, lado } = conLado(texto), iguala = (x: string) => sinAcentos(x).replace(/[^a-z0-9]/g, '');
  return sabidas >= 0.65 && (lado || iguala(t) !== iguala(texto)) ? t : null;
}

/** Las palabras en español de una etiqueta, para buscarla. Aunque falte alguna, las demás sirven. */
export const paraBuscar = (texto: string): string => (/[a-zà-ÿ]{3}/i.test(texto) ? sinAcentos(conLado(texto).texto) : '');
