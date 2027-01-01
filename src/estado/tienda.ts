// Todo lo que la app sabe en este momento, y lo que se puede hacer con eso.
import { create } from 'zustand';
import ejemplos from 'virtual:ejemplos';
import { abrirArchivo, type PaqueteAbierto } from '../datos/abrir';
import { abrirBase, type Base, type FilaPaquete } from '../datos/base';
import type { Hoja } from '../datos/papel';
import {
  NOMBRE_RESPALDO, compararVersion, crearNota, exportarNotas, guardarNota, guardarPaquete, importarNotas,
  nombreExportado, quitarPaquete, volverAnterior, type NotaNueva,
} from '../datos/taller';
import { hayVersionNueva, type VersionNueva } from '../datos/version';
import { ErrorArchivo } from '../datos/zip';
import { avisoFijo } from '../dominio/falta';
import { alAbrir } from '../dominio/laminas';
import { computadoraConPines } from '../dominio/pinesComputadora';
import { carroPedido, conPropias, idDePedido, laminasPropias, type LaminaPropia } from '../dominio/laminaPropia';
import { vigentes } from '../dominio/registro';
import { armarTextos } from '../dominio/armarTextos';
import { cuenta, fechaLocal, nombreAuto, nombreCompleto } from '../dominio/textos';
import type { Evento, Idioma } from '../dominio/tipos';
import { ensambladoPorVin } from '../dominio/vin';
import { crearPlataforma, type Plataforma } from '../plataforma';
import { VISTA_INICIAL, crearNavegacion } from './navegar';
import type { AutoAbierto, CarroTaller, Pregunta, Vista } from './tipos';

export type Tema = 'claro' | 'oscuro';
const CARRO_VACIO: CarroTaller = { descripcion: '', vin: '', sano: null };

interface Ajustes {
  nombre: string;
  autoAbierto: string | null;
  ensamblado: Record<string, string>;
  carro: Record<string, CarroTaller>;
  notasSinCopia: number;
  /** `archivo` es el de Documentos: el que escribió esta instalación y puede reemplazar. */
  copia: { fecha: string; donde: string; archivo?: string } | null;
  ejemplosCargados: boolean;
  ultimaConsulta: string | null;
}
const AJUSTES: Ajustes = { nombre: '', autoAbierto: null, ensamblado: {}, carro: {}, notasSinCopia: 0, copia: null, ejemplosCargados: false, ultimaConsulta: null };

interface Estado {
  listo: boolean;
  /** Si arrancar falló, qué pasó. */
  roto: string | null;
  plataforma: Plataforma;
  /** false: lo que se anote se pierde al cerrar. Hay que avisarlo. */
  queda: boolean;
  /** Si el sistema prometió no borrar lo guardado para hacer lugar. */
  protegido: boolean | null;
  filas: FilaPaquete[];
  conAnterior: Record<string, string>;
  auto: AutoAbierto | null;
  eventos: Evento[];
  ajustes: Ajustes;
  tema: Tema;
  pila: Vista[];
  aviso: { texto: string; id: number } | null;
  pregunta: (Pregunta & { responder: (si: boolean) => void }) | null;
  ocupado: string | null;
  versionNueva: VersionNueva | null;
  /** Un PDF o una imagen que se abrió con el botón de los carros: lo toma la pantalla de agregar un diagrama. */
  diagrama: File | null;
}

let base: Base;

export const useTienda = create<Estado>(() => ({
  listo: false, roto: null, plataforma: null as never, queda: true, protegido: null,
  filas: [], conAnterior: {}, auto: null, eventos: [], ajustes: AJUSTES, tema: temaInicial(), pila: [VISTA_INICIAL],
  aviso: null, pregunta: null, ocupado: null, versionNueva: null, diagrama: null,
}));
const leer = useTienda.getState, poner = useTienda.setState;

export const nav = crearNavegacion({ leer: () => leer().pila, poner: (pila) => poner({ pila }) });
export const useVista = (): Vista => useTienda((s) => s.pila.at(-1)!);

// ---------------------------------------------------------------- Avisos

let numero = 0;
/** Un cartel que se va solo. Después de un segundo, también se va con el próximo toque: ya se leyó, y no tiene que tapar nada. */
export function avisar(texto: string): void {
  const id = ++numero, quitar = () => { removeEventListener('pointerdown', quitar, true); if (leer().aviso?.id === id) poner({ aviso: null }); };
  poner({ aviso: { texto, id } });
  setTimeout(() => { if (leer().aviso?.id === id) addEventListener('pointerdown', quitar, true); }, 1000);
  setTimeout(quitar, Math.min(9000, 2600 + texto.length * 45));
}

export const preguntar = (p: Pregunta): Promise<boolean> => new Promise((listo) => {
  leer().pregunta?.responder(false);
  poner({ pregunta: { ...p, responder: (si) => { poner({ pregunta: null }); listo(si); } } });
});

/** Un error dice qué pasó y qué hacer. El detalle técnico va aparte, para mandárselo a quien armó el archivo. */
export async function contarError(e: unknown, que = 'No se pudo hacer.'): Promise<void> {
  console.error(e);
  if (e instanceof ErrorArchivo) await preguntar({ titulo: e.message, detalle: e.detalle, si: 'Entendido' });
  else await preguntar({ titulo: que, texto: 'Inténtalo otra vez. Si sigue igual, manda este texto a quien te pasó la app.', detalle: [String((e as Error)?.message ?? e)], si: 'Entendido' });
}

async function ocupado<T>(texto: string, hacer: () => Promise<T>): Promise<T> {
  poner({ ocupado: texto });
  // Deja que el cartel se vea antes de un trabajo que traba la pantalla.
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r)));
  try { return await hacer(); } finally { poner({ ocupado: null }); }
}

// ---------------------------------------------------------------- Ajustes

const CLAVE_TEMA = 'codigo-motor-tema';
function temaInicial(): Tema {
  try { const t = localStorage.getItem(CLAVE_TEMA); if (t === 'claro' || t === 'oscuro') return t; } catch { /* sin permiso */ }
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches ? 'oscuro' : 'claro';
}

export function cambiarTema(tema: Tema = leer().tema === 'oscuro' ? 'claro' : 'oscuro'): void {
  poner({ tema });
  try { localStorage.setItem(CLAVE_TEMA, tema); } catch { /* sin permiso */ }
  document.documentElement.dataset.tema = tema;
}

async function ajustar(c: Partial<Ajustes>): Promise<void> {
  poner((s) => ({ ajustes: { ...s.ajustes, ...c } }));
  await base.ajustes.bulkPut(Object.entries(c).map(([clave, valor]) => ({ clave, valor })));
}
export const ponerNombre = (nombre: string): Promise<void> => ajustar({ nombre: nombre.trim() });

/** Lo que se está escribiendo y todavía no se guardó. Sobrevive si el teléfono cierra la app para abrir la cámara. */
export const borradores = {
  leer: async <T>(clave: string): Promise<T | undefined> => (await base.ajustes.get(`borrador:${clave}`))?.valor as T | undefined,
  poner: async (clave: string, valor: unknown): Promise<void> => { await base.ajustes.put({ clave: `borrador:${clave}`, valor }); },
  quitar: async (clave: string): Promise<void> => { await base.ajustes.delete(`borrador:${clave}`); },
};

// ---------------------------------------------------------------- Autos

/** Un carro por su identificador: el de un paquete, o uno que pidió y todavía no lo tiene. */
function filaDe(id: string): FilaPaquete | undefined {
  const { filas, eventos } = leer(), pedido = () => vigentes(eventos).find((e) => e.tipo === 'pedido_auto' && idDePedido(e) === id);
  const p = filas.find((f) => f.id === id) ?? pedido();
  return !p || 'clave' in p ? p : { ...carroPedido(p), clave: `${id}@0.0.0`, activo: 1, instalado: p.fecha, tamano: 0 };
}

function armarAuto(fila: FilaPaquete): AutoAbierto {
  const d = conPropias(fila.contenido, vigentes(leer().eventos));
  return {
    fila, datos: d, conteo: fila.conteo,
    piezas: new Map(d.componentes.map((p) => [p.id, p])),
    cables: new Map(d.circuitos.flatMap((circuito) => circuito.cables.map((cable) => [cable.id, { cable, circuito }]))),
    aviso: avisoFijo(d.manifest, fila.conteo, d),
  };
}

async function releerPaquetes(): Promise<void> {
  const todas = await base.paquetes.toArray();
  const filas = todas.filter((f) => f.activo).sort((a, b) => Number(a.contenido.manifest.ficticio) - Number(b.contenido.manifest.ficticio) || a.contenido.manifest.titulo.localeCompare(b.contenido.manifest.titulo, 'es'));
  poner({ filas, conAnterior: Object.fromEntries(todas.filter((f) => !f.activo).map((f) => [f.id, f.version])) });
}

/** Un carro que solo trae los pines de la computadora abre ahí: en «Circuito» no hay nada que ver. */
const soloPines = ({ datos: d }: AutoAbierto): boolean => !d.circuitos.length && !d.laminas.length && Boolean(computadoraConPines(d.componentes));
/** Con muchas láminas no se abre una cualquiera: se muestra la lista. */
const inicioDe = (a: AutoAbierto): Partial<Vista> => ({
  circuito: a.datos.circuitos[0]?.id ?? null, lamina: alAbrir(a.datos.laminas)?.id ?? null,
  modo: a.datos.circuitos.length || !a.datos.laminas.length ? 'circuito' : 'lamina',
  ecu: a.datos.ecus[0]?.id ?? null, ecuModo: 'pines',
});

export async function abrirAuto(id: string, mas: Partial<Vista> = {}): Promise<void> {
  const fila = filaDe(id);
  if (!fila) return;
  const auto = armarAuto(fila);
  imagenes.soltar();
  poner({ auto });
  nav.irAPestana(mas.pestana ?? (soloPines(auto) ? 'computadora' : 'circuito'), { ...inicioDe(auto), ...mas });
  await ajustar({ autoAbierto: id });
}

/** Abre el auto directo en la comparación con el diagrama, en el primer circuito que tenga cables en duda. */
export async function revisarAuto(id: string): Promise<void> {
  await abrirAuto(id);
  nav.ir({ circuito: null, capa: { tipo: 'revision' } });
}

/** Refresca el auto abierto cuando entra un paquete nuevo del mismo, sin sacar a la persona de donde está. */
function refrescarAuto(id: string): void {
  if (leer().auto?.fila.id !== id) return;
  const fila = filaDe(id);
  const auto = fila ? armarAuto(fila) : null;
  imagenes.soltar();
  poner({ auto, pila: [{ ...VISTA_INICIAL, pestana: auto ? leer().pila[0]!.pestana : 'carros', ...(auto ? inicioDe(auto) : {}) }] });
}

export const ensambladoDe = (s: Pick<Estado, 'auto' | 'ajustes'>): string | null =>
  s.auto ? s.ajustes.ensamblado[s.auto.fila.id] ?? s.auto.datos.auto.ensamblado[0]?.id ?? null : null;
export const useEnsamblado = (): string | null => useTienda(ensambladoDe);
export const ponerEnsamblado = (id: string): Promise<void> => ajustar({ ensamblado: { ...leer().ajustes.ensamblado, [leer().auto!.fila.id]: id } });

export const carroDe = (s: Pick<Estado, 'auto' | 'ajustes'>): CarroTaller => (s.auto && s.ajustes.carro[s.auto.fila.id]) || CARRO_VACIO;
export const useCarro = (): CarroTaller => useTienda(carroDe);

/** El carro que está en el taller. Si el VIN dice dónde se armó, los colores se acomodan solos. */
export async function ponerCarro(c: CarroTaller): Promise<void> {
  const { auto, ajustes } = leer();
  if (!auto) return;
  const id = auto.fila.id, antes = ajustes.carro[id];
  const lugar = c.vin && c.vin !== antes?.vin ? ensambladoPorVin(c.vin, auto.datos.auto.ensamblado) : null;
  await ajustar({ carro: { ...ajustes.carro, [id]: c }, ...(lugar ? { ensamblado: { ...ajustes.ensamblado, [id]: lugar.id } } : {}) });
  if (lugar) avisar(`Por el VIN, este carro se armó en ${lugar.pais}. Los colores ya son los de ahí.`);
}

export async function quitarAuto(id: string): Promise<void> {
  const fila = leer().filas.find((f) => f.id === id);
  if (!fila || !(await preguntar({ titulo: `¿Quitar ${nombreCompleto(fila.contenido.auto)}?`, texto: 'Las notas se conservan. Para verlo otra vez hay que abrir de nuevo su archivo.', si: 'Quitar', no: 'Dejarlo', peligro: true }))) return;
  await quitarPaquete(base, id);
  await releerPaquetes();
  refrescarAuto(id);
  if (leer().ajustes.autoAbierto === id) await ajustar({ autoAbierto: null });
  avisar('Listo, lo quité. Las notas siguen guardadas.');
}

export async function usarAnterior(id: string): Promise<void> {
  const fila = await volverAnterior(base, id);
  if (!fila) return;
  await releerPaquetes();
  refrescarAuto(id);
  avisar(`Ahora se ve la versión ${fila.version}. La otra quedó guardada.`);
}

// ---------------------------------------------------------------- Imágenes de los paquetes y fotos

/** Direcciones temporales de las imágenes guardadas. Se sueltan al cambiar de auto para no llenar la memoria. */
export const imagenes = (() => {
  const urls = new Map<string, Promise<string | null>>();
  const pedir = (clave: string, traer: () => Promise<Blob | undefined>) => {
    let u = urls.get(clave);
    if (!u) { u = traer().then((b) => (b ? URL.createObjectURL(b) : null)); urls.set(clave, u); }
    return u;
  };
  return {
    paquete: (clavePaquete: string, ruta: string) => pedir(`${clavePaquete}/${ruta}`, async () => (await base.imagenes.get(`${clavePaquete}/${ruta}`))?.datos),
    foto: (ruta: string) => pedir(`foto:${ruta}`, async () => (await base.fotos.get(ruta))?.datos),
    soltar() { for (const [k, u] of urls) if (!k.startsWith('foto:')) { void u.then((x) => x && URL.revokeObjectURL(x)); urls.delete(k); } },
  };
})();

export async function guardarFoto(datos: Blob): Promise<string> {
  const ruta = `fotos/${crypto.randomUUID()}.${datos.type === 'image/png' ? 'png' : 'jpg'}`;
  await base.fotos.put({ ruta, datos });
  return ruta;
}

// ---------------------------------------------------------------- Diagramas que agrega él

export interface DiagramaNuevo {
  carro: { id: string } | { nuevo: string };
  archivo: string;
  idioma?: Idioma;
  hojas: { titulo: string; pagina?: number; traer: () => Promise<Hoja> }[];
  alTerminar: () => void;
}

/** Una nota por hoja, con su imagen y lo que dice. Queda abierto en la primera. */
export async function guardarDiagrama(d: DiagramaNuevo): Promise<void> {
  const total = d.hojas.length, { plataforma } = leer();
  let primera: string | null = null;
  try {
    await ocupado('Guardando…', async () => {
      await abrirAuto('id' in d.carro ? d.carro.id : idDePedido(await anotar({ tipo: 'pedido_auto', texto: '', deEsteAuto: false, carro: { descripcion: d.carro.nuevo } })));
      for (const [i, h] of d.hojas.entries()) {
        if (total > 1) poner({ ocupado: `Guardando ${i + 1} de ${total}…` });
        const { datos, ancho, alto, textos: delPdf } = await h.traer();
        // Un escaneo o una foto no traen texto. El teléfono sabe leerlos; la PC, no.
        const leidos = delPdf.length || !plataforma.leerTextos ? delPdf : await plataforma.leerTextos(datos).then((t) => armarTextos(t, ancho, alto), (e) => { console.warn('No se pudo leer el texto', e); return []; });
        const imagen = await guardarFoto(datos), id = `mia-${crypto.randomUUID().slice(0, 8)}`;
        const valor: LaminaPropia = { id, titulo: h.titulo, imagen, ancho, alto, archivo: d.archivo, ...(h.pagina ? { pagina: h.pagina } : {}), ...(d.idioma ? { idioma: d.idioma } : {}), ...(leidos.length ? { textos: leidos } : {}) };
        await anotar({ tipo: 'nota', texto: `${h.titulo}. Sale de ${d.archivo}${h.pagina ? `, hoja ${h.pagina}` : ''}.`, propuesta: { campo: 'lamina', valor }, fotos: [imagen] });
        primera ??= id;
      }
    });
  } catch (e) { await contarError(e, 'No se pudo guardar el diagrama.'); } finally { d.alTerminar(); }
  if (primera) nav.irAPestana('circuito', { modo: 'lamina', lamina: primera });
}

// ---------------------------------------------------------------- Traer archivos

/** Reconoce un PDF o una imagen por cómo empieza, porque WhatsApp a veces cambia el nombre. */
async function esDiagrama(f: File): Promise<boolean> {
  const b = new Uint8Array(await f.slice(0, 12).arrayBuffer()), letras = String.fromCharCode(...b);
  return letras.startsWith('%PDF') || letras.startsWith('\x89PNG') || (b[0] === 0xff && b[1] === 0xd8) || (letras.startsWith('RIFF') && letras.endsWith('WEBP')) || letras.slice(4, 8) === 'ftyp';
}

export const agregarDiagrama = (archivo: File | null = null): void => { poner({ diagrama: archivo }); nav.ir({ capa: { tipo: 'lamina-nueva' } }); };

export async function importar(archivo: File): Promise<void> {
  try {
    if (await esDiagrama(archivo)) { agregarDiagrama(archivo); return; }
    const abierto = await ocupado('Abriendo…', async () => abrirArchivo(new Uint8Array(await archivo.arrayBuffer())));
    if (abierto.clase === 'notas') {
      const r = await importarNotas(base, abierto);
      ponerEventos(await base.eventos.toArray());
      if (r.nuevas) await contarNotas(r.nuevas);
      avisar(r.nuevas ? `Se agregaron ${cuenta(r.nuevas, 'nota', 'notas')}.${r.repetidas ? ` ${r.repetidas} ya estaban.` : ''}` : 'Esas notas ya estaban todas.');
      return;
    }
    await instalar(abierto);
  } catch (e) { await contarError(e, 'No se pudo abrir el archivo.'); }
}

async function instalar(p: PaqueteAbierto): Promise<void> {
  const { id, version, novedades } = p.contenido.manifest;
  const actual = leer().filas.find((f) => f.id === id);
  if (actual && compararVersion(version, actual.version) < 0
    && !(await preguntar({ titulo: 'Este paquete es más viejo que el que tienes', texto: `Tienes la versión ${actual.version} y este trae la ${version}. La que tienes no se borra: queda guardada.`, si: 'Usar el viejo', no: 'Dejar el que tengo' }))) return;
  const r = await ocupado('Guardando…', () => guardarPaquete(base, p));
  await releerPaquetes();
  const igual = leer().auto?.fila.id === id;
  refrescarAuto(id);
  if (!igual) await abrirAuto(id);
  if (r.sinPieza) await preguntar({ titulo: `${cuenta(r.sinPieza, 'nota quedó', 'notas quedaron')} sin su pieza`, texto: 'Este paquete ya no trae algo que tenías anotado. No se perdió nada: está en Notas, en «Notas sin pieza».', si: 'Entendido' });
  else avisar(r.anterior ? `Actualizado a la versión ${version}. ${novedades?.[0] ?? ''}`.trim() : `Listo, ya está ${nombreAuto(p.contenido.auto)}.`);
}

export async function cargarEjemplos(): Promise<void> {
  for (const b64 of ejemplos) {
    const p = abrirArchivo(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));
    if (p.clase === 'paquete') await guardarPaquete(base, p);
  }
  await releerPaquetes();
}

// ---------------------------------------------------------------- Notas

/** Los diagramas que agrega él viajan en las notas: si cambiaron, el carro abierto se rearma sin sacarlo de donde está. */
function ponerEventos(eventos: Evento[]): void {
  poner({ eventos });
  const { auto } = leer();
  if (!auto) return;
  const fila = filaDe(auto.fila.id), ver = (l: { id: string; titulo: string; imagen: string }) => `${l.id} ${l.titulo} ${l.imagen}`;
  if (!fila) { poner({ auto: null }); return; }
  const antes = auto.datos.laminas.filter((l) => l.propia).map(ver).join(), ahora = laminasPropias(vigentes(eventos), auto.datos.auto.id).map(ver).join();
  if (antes !== ahora) poner({ auto: armarAuto(fila) });
}

/** Agrega al registro. Completa sola el paquete, el auto y el carro que está en el taller. */
export async function anotar(n: Omit<NotaNueva, 'paquete'> & { deEsteAuto?: boolean }): Promise<Evento> {
  const { auto, plataforma } = leer(), { deEsteAuto = true, ...nota } = n, carro = carroDe(leer());
  const conAuto = auto && deEsteAuto ? {
    paquete: { id: auto.fila.id, version: auto.fila.version },
    sobre: { auto: auto.datos.auto.id, ...nota.sobre },
    carro: { descripcion: carro.descripcion, vin: carro.vin, ensamblado: ensambladoDe(leer()) ?? undefined, ...(carro.sano === null ? {} : { sano: carro.sano }), ...nota.carro },
  } : {};
  const e = crearNota({ ...nota, ...conAuto }, { equipo: plataforma.equipo, app: __VERSION__ });
  await guardarNota(base, e);
  ponerEventos([...leer().eventos, e]);
  await contarNotas(1);
  return e;
}

export async function anular(e: Evento): Promise<boolean> {
  if (!(await preguntar({ titulo: '¿Quitar esta nota?', texto: 'Deja de verse y de contar. En el archivo que exportas queda marcada como anulada.', si: 'Quitar', no: 'Dejarla', peligro: true }))) return false;
  await anotar({ tipo: 'anulacion', texto: '', reemplaza: e.id, deEsteAuto: false });
  return true;
}

async function contarNotas(cuantas: number): Promise<void> {
  await ajustar({ notasSinCopia: leer().ajustes.notasSinCopia + cuantas });
  tocaCopia();
}

const tocaCopia = (): void => { if (leer().ajustes.notasSinCopia >= leer().plataforma.copiaCada) void respaldar(); };

let respaldando = false;
/** Escribe la copia de seguridad en Documentos. Si aquí no se puede, no hace nada. */
export async function respaldar(aMano = false): Promise<void> {
  const { plataforma, ajustes, eventos } = leer();
  if (!plataforma.respaldar || respaldando || !eventos.length || (!aMano && !ajustes.notasSinCopia)) return;
  respaldando = true;
  let salio = false;
  try {
    const antes = ajustes.notasSinCopia, { datos } = await exportarNotas(base);
    const archivo = await plataforma.respaldar(NOMBRE_RESPALDO, datos, ajustes.copia?.archivo), donde = `Documentos, ${archivo}`;
    await ajustar({ copia: { fecha: fechaLocal(new Date()), donde, archivo }, notasSinCopia: Math.max(0, leer().ajustes.notasSinCopia - antes) });
    salio = true;
    if (aMano) avisar(`Copia guardada en ${donde}.`);
  } catch (e) {
    if (aMano) await contarError(e, 'No se pudo guardar la copia.'); else console.error('Copia de seguridad:', e);
  } finally { respaldando = false; }
  if (salio) tocaCopia(); // por si entró otra nota mientras se escribía
}

export async function exportar(): Promise<void> {
  try {
    const { datos } = await ocupado('Preparando el archivo…', () => exportarNotas(base));
    const r = await leer().plataforma.entregar({ nombre: nombreExportado(), datos, titulo: 'Notas del taller' });
    if (r === 'guardado') avisar('Archivo guardado. Mándalo por WhatsApp como documento.');
    if (r !== 'cancelado' && !leer().plataforma.respaldar) await ajustar({ notasSinCopia: 0, copia: { fecha: fechaLocal(new Date()), donde: 'el archivo que exportaste' } });
  } catch (e) { await contarError(e, 'No se pudo armar el archivo.'); }
}

// ---------------------------------------------------------------- Versión nueva

export async function buscarVersion(aMano = false): Promise<void> {
  const hoy = fechaLocal(new Date()).slice(0, 10);
  const { nombre } = leer().plataforma;
  // La web se actualiza sola: el aviso es para el APK y el .exe.
  if (!__URL_VERSION__ || nombre === 'web' || (!aMano && (leer().ajustes.ultimaConsulta === hoy || !navigator.onLine))) return;
  try {
    const versionNueva = await hayVersionNueva(__URL_VERSION__, __VERSION__, nombre);
    poner({ versionNueva });
    await ajustar({ ultimaConsulta: hoy });
    if (aMano && !versionNueva) avisar('Ya tienes la última versión.');
  } catch { if (aMano) avisar('No se pudo consultar. Prueba cuando haya internet.'); }
}

// ---------------------------------------------------------------- Arranque

export async function arrancar(): Promise<void> {
  try {
    const [plataforma, abierta] = await Promise.all([crearPlataforma(), abrirBase()]);
    base = abierta.base;
    const guardados = Object.fromEntries((await base.ajustes.toArray()).map((a) => [a.clave, a.valor]));
    const ajustes = Object.fromEntries(Object.entries(AJUSTES).map(([k, v]) => [k, guardados[k] ?? v])) as unknown as Ajustes;
    poner({ plataforma, queda: abierta.queda, ajustes, eventos: await base.eventos.toArray() });
    cambiarTema(leer().tema);
    // La primera vez vienen dos autos de ejemplo. Si después los quita, no vuelven.
    if (!ajustes.ejemplosCargados) { await cargarEjemplos(); await ajustar({ ejemplosCargados: true }); }
    await releerPaquetes();
    if (ajustes.autoAbierto) await abrirAuto(ajustes.autoAbierto);
    if (plataforma.alVolver) plataforma.alVolver(() => { if (leer().pregunta) { leer().pregunta!.responder(false); return true; } return nav.volver(); });
    else nav.conectarHistorial();
    plataforma.alSalir(() => void respaldar());
    poner({ listo: true });
    plataforma.alRecibir((traer) => void ocupado('Abriendo…', traer).then(importar, (e) => contarError(e, 'No se pudo abrir el archivo.')));
    // Pide que el sistema no borre lo guardado si se queda sin lugar.
    void navigator.storage?.persist?.().then((protegido) => poner({ protegido }), () => {});
    void buscarVersion();
  } catch (e) {
    console.error(e);
    poner({ roto: String((e as Error)?.message ?? e) });
  }
}
