// Todo lo que se anota: notas, correcciones, confirmaciones, fallas, pedidos y el carro que está en el taller.
import { useState, type FormEvent, type ReactNode } from 'react';
import { COLORES, colorDe, nombreColor } from '../dominio/colores';
import { revisarVin, corregirVin } from '../dominio/vin';
import { enMinuscula } from '../dominio/textos';
import type { ColorIec, Evento, Sobre } from '../dominio/tipos';
import { useBorrador } from '../estado/borrador';
import { useAuto } from '../estado/selectores';
import { anotar, avisar, contarError, nav, ponerCarro, ponerNombre, useCarro, useEnsamblado, useTienda } from '../estado/tienda';
import type { Capa as DatosCapa, ClaseNota } from '../estado/tipos';
import { Capa } from './comunes/Capa';
import { Chip, Partes } from './comunes/datos';
import { BotonesFoto, Fotitos } from './comunes/Fotos';

type ComoLoSabe = 'en_el_auto' | 'otro_diagrama' | 'me_parece';
const COMO: [ComoLoSabe, string][] = [['en_el_auto', 'Lo vi en el auto'], ['otro_diagrama', 'Otro diagrama'], ['me_parece', 'Me parece']];
const COMO_TEXTO: Record<ComoLoSabe, string> = { en_el_auto: 'Lo vi o lo medí en el auto.', otro_diagrama: 'Lo dice otro diagrama.', me_parece: 'No es seguro, me parece.' };

const TITULO: Record<ClaseNota, [string, string]> = {
  nota: ['Anotar algo', 'Lo que quieras recordar'],
  correccion: ['Esto está mal', 'Qué dice la app y qué debería decir'],
  confirmacion: ['Está bien', 'Si quieres, agrega algo'],
  falla_resuelta: ['Aquí estaba la falla', 'Qué hiciste para arreglarlo'],
  pedido_dato: ['Me falta un dato', 'Qué necesitas saber, de qué pieza y de qué carro'],
  mejora_app: ['Idea para la app', 'Qué te gustaría que hiciera'],
};

const Campo = ({ nombre, ayuda, children }: { nombre: string; ayuda?: string; children: ReactNode }) => <label className="campo-con-nombre"><b>{nombre}</b>{ayuda && <span className="gris">{ayuda}</span>}{children}</label>;

/** «S1, sensor de giro» para saber de qué se está anotando. */
function useSobreQue(sobre: Sobre | undefined): string {
  const auto = useAuto(), lugar = useEnsamblado();
  if (!auto || !sobre) return '';
  if (sobre.cable) { const c = auto.cables.get(sobre.cable)?.cable; return c ? `Cable ${nombreColor(colorDe(c, lugar))}, de ${auto.piezas.get(c.de.componente)?.codigo} a ${auto.piezas.get(c.a.componente)?.codigo}` : ''; }
  const p = sobre.componente && auto.piezas.get(sobre.componente);
  const chip = sobre.pieza_placa && auto.datos.ecus.flatMap((e) => e.placa ?? []).flatMap((l) => l.piezas).find((x) => x.id === sobre.pieza_placa);
  return chip ? `${chip.marcado ?? ''} ${enMinuscula(chip.que_es)}`.trim() : p ? `${p.codigo}, ${enMinuscula(p.nombre)}${sobre.pin ? `, pin ${sobre.pin}` : ''}` : `${auto.datos.auto.marca} ${auto.datos.auto.modelo}`;
}

interface Escrito {
  texto: string; fotos: string[];
  que: 'color' | 'conexion' | 'otra'; base: ColorIec | ''; raya: ColorIec | ''; como: ComoLoSabe | '';
  contra: 'diagrama' | 'auto' | ''; sintoma: string; codigo: string; causa: string;
}
const NADA: Escrito = { texto: '', fotos: [], que: 'otra', base: '', raya: '', como: '', contra: '', sintoma: '', codigo: '', causa: '' };

export function FormNota({ capa }: { capa: Extract<DatosCapa, { tipo: 'nota' }> }) {
  const { clase, sobre } = capa, [titulo, pista] = TITULO[clase], de = useSobreQue(sobre), nombre = useTienda((s) => s.ajustes.nombre);
  const esCable = Boolean(sobre?.cable);
  const inicial: Escrito = { ...NADA, texto: clase === 'pedido_dato' && capa.causa ? `No encontré «${capa.causa}».` : '', causa: clase === 'falla_resuelta' ? capa.causa ?? '' : '', que: esCable ? 'color' : 'otra' };
  const [f, setF, quitar] = useBorrador<Escrito>(`nota:${clase}:${JSON.stringify(sobre ?? {})}`, inicial);
  const [quien, setQuien] = useState(nombre), [error, setError] = useState('');
  const poner = (c: Partial<Escrito>) => { setF((a) => ({ ...a, ...c })); setError(''); };

  const armar = (): Pick<Evento, 'texto' | 'propuesta'> | string => {
    const texto = f.texto.trim();
    if (clase === 'correccion') {
      if (!f.como) return 'Marca cómo lo sabes: cambia lo que se puede hacer con el dato.';
      if (esCable && f.que === 'color') {
        if (!f.base) return 'Elige de qué color es el cable.';
        return { texto: `${COMO_TEXTO[f.como]} ${texto}`.trim(), propuesta: { campo: 'color', valor: { base: f.base, ...(f.raya ? { raya: f.raya } : {}) }, como: f.como } };
      }
      if (!texto) return 'Escribe qué debería decir.';
      return { texto: `${texto} ${COMO_TEXTO[f.como]}`, propuesta: { campo: esCable && f.que === 'conexion' ? 'conexion' : 'texto', valor: texto, como: f.como } };
    }
    if (clase === 'confirmacion') {
      if (!f.contra) return 'Marca contra qué lo comparaste.';
      if (!quien.trim()) return 'Escribe tu nombre: un dato confirmado lleva el nombre de quien lo confirmó.';
      return { texto: `${quien.trim()} lo comparó con el ${f.contra === 'auto' ? 'auto' : 'diagrama'} y coincide.${texto ? ` ${texto}` : ''}`, propuesta: { campo: 'confirmado', valor: { por: quien.trim(), contra: f.contra } } };
    }
    if (clase === 'falla_resuelta') {
      if (!f.causa.trim()) return 'Escribe cuál era la causa.';
      const valor = { sintoma: f.sintoma.trim(), codigo: f.codigo.trim().toUpperCase(), causa: f.causa.trim() };
      return { texto: [valor.sintoma && `Síntoma: ${valor.sintoma}.`, valor.codigo && `Código: ${valor.codigo}.`, `Causa: ${valor.causa}.`, texto].filter(Boolean).join(' '), propuesta: { campo: 'falla', valor } };
    }
    return texto || f.fotos.length ? { texto } : 'Escribe algo o pon una foto.';
  };

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    const n = armar();
    if (typeof n === 'string') { setError(n); return; }
    try {
      if (clase === 'confirmacion' && quien.trim() !== nombre) await ponerNombre(quien);
      await anotar({ tipo: clase, ...n, ...(sobre ? { sobre } : { deEsteAuto: false }), ...(f.fotos.length ? { fotos: f.fotos } : {}) });
      await quitar();
      nav.cerrarCapa();
      avisar(clase === 'correccion' || clase === 'confirmacion' ? 'Guardado. El dato cambia en el próximo paquete.' : 'Guardado en Notas.');
    } catch (x) { await contarError(x, 'No se pudo guardar.'); }
  };

  return (
    <Capa titulo={titulo} bajada={de}>
      <form onSubmit={(e) => void guardar(e)} className="formulario">
        {clase === 'correccion' && esCable && <>
          <Partes ancho que="Qué está mal" valor={f.que} opciones={[['color', 'El color'], ['conexion', 'A dónde va'], ['otra', 'Otra cosa']]} elegir={(que) => poner({ que })} />
          {f.que === 'color' && <ElegirColor base={f.base} raya={f.raya} elegir={poner} />}
        </>}
        {clase === 'correccion' && <div><b>¿Cómo lo sabes?</b><Partes ancho que="Cómo lo sabes" valor={f.como || null} opciones={COMO} elegir={(como) => poner({ como })} /></div>}
        {clase === 'confirmacion' && <>
          <div><b>¿Contra qué lo comparaste?</b><Partes ancho que="Contra qué lo comparaste" valor={f.contra || null} opciones={[['diagrama', 'El diagrama'], ['auto', 'El auto']]} elegir={(contra) => poner({ contra })} /></div>
          <Campo nombre="Tu nombre" ayuda="Queda al lado del dato."><input className="campo" value={quien} onChange={(e) => { setQuien(e.target.value); setError(''); }} autoComplete="given-name" /></Campo>
        </>}
        {clase === 'falla_resuelta' && <>
          <Campo nombre="Qué hacía el carro"><input className="campo" value={f.sintoma} onChange={(e) => poner({ sintoma: e.target.value })} placeholder="No arranca en caliente" /></Campo>
          <Campo nombre="Código del escáner, si había"><input className="campo" value={f.codigo} onChange={(e) => poner({ codigo: e.target.value })} placeholder="P0335" autoCapitalize="characters" /></Campo>
          <Campo nombre="Cuál era la causa"><input className="campo" value={f.causa} onChange={(e) => poner({ causa: e.target.value })} placeholder="Conector con óxido" /></Campo>
        </>}
        <textarea className="campo" value={f.texto} onChange={(e) => poner({ texto: e.target.value })} placeholder={pista} aria-label={pista} rows={4} />
        <BotonesFoto varias alTener={(r) => setF((a) => ({ ...a, fotos: [...a.fotos, ...r] }))} />
        <Fotitos rutas={f.fotos} quitar={(r) => setF((a) => ({ ...a, fotos: a.fotos.filter((x) => x !== r) }))} />
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn lleno ancho">Guardar</button>
      </form>
    </Capa>
  );
}

function ElegirColor({ base, raya, elegir }: { base: ColorIec | ''; raya: ColorIec | ''; elegir: (c: { base?: ColorIec; raya?: ColorIec | '' }) => void }) {
  const fila = (cual: 'base' | 'raya', valor: string) => (
    <div className="colores" role="group" aria-label={cual === 'base' ? 'Color del cable' : 'Color de la raya'}>
      {cual === 'raya' && <button type="button" aria-pressed={!valor} onClick={() => elegir({ raya: '' })}>Sin raya</button>}
      {COLORES.map((c) => <button key={c.iec} type="button" aria-pressed={valor === c.iec} onClick={() => elegir({ [cual]: c.iec })}><Chip color={{ base: c.iec }} />{c.es}</button>)}
    </div>
  );
  return <><div><b>De qué color es</b>{fila('base', base)}</div>{base && <div><b>¿Tiene raya?</b>{fila('raya', raya)}</div>}</>;
}

// ---------------------------------------------------------------- Llega un carro nuevo

function CampoVin({ valor, poner, ayuda }: { valor: string; poner: (v: string) => void; ayuda: string }) {
  const problema = revisarVin(valor);
  return <Campo nombre="VIN" ayuda={ayuda}><input className="campo n" value={valor} onChange={(e) => poner(e.target.value.toUpperCase())} autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={24} placeholder="9BW…" />{problema && valor.length > 3 && <span className="gris">{problema}</span>}</Campo>;
}

export function FormPedido() {
  const [f, setF, quitar] = useBorrador('pedido', { que: '', vin: '', pasa: '', fotos: [] as string[] }), [error, setError] = useState('');
  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (!f.que.trim()) { setError('Escribe por lo menos qué carro es.'); return; }
    try {
      await anotar({ tipo: 'pedido_auto', texto: f.pasa.trim(), deEsteAuto: false, carro: { descripcion: f.que.trim(), vin: f.vin.trim() ? corregirVin(f.vin) : '' }, ...(f.fotos.length ? { fotos: f.fotos } : {}) });
      await quitar();
      nav.irAPestana('carros');
      avisar('Anotado. Exporta las notas y mándalas para que armen el perfil.');
    } catch (x) { await contarError(x, 'No se pudo guardar.'); }
  };
  return (
    <Capa titulo="Llega un carro nuevo" bajada="Con esto se arma su perfil.">
      <form className="formulario" onSubmit={(e) => void guardar(e)}>
        <Campo nombre="Qué carro es" ayuda="Modelo, año, motor y dónde se armó."><input className="campo" value={f.que} onChange={(e) => { setF({ ...f, que: e.target.value }); setError(''); }} placeholder="Gol G4 2007 1.6, de Brasil" /></Campo>
        <CampoVin valor={f.vin} poner={(vin) => setF({ ...f, vin })} ayuda="Está en el tablero, contra el parabrisas, y en los papeles." />
        <Campo nombre="Qué le pasa"><textarea className="campo" rows={3} value={f.pasa} onChange={(e) => setF({ ...f, pasa: e.target.value })} placeholder="No arranca en caliente" /></Campo>
        <div><b>Foto de la etiqueta de la computadora</b><BotonesFoto varias alTener={(r) => setF((a) => ({ ...a, fotos: [...a.fotos, ...r] }))} /></div>
        <Fotitos rutas={f.fotos} quitar={(r) => setF((a) => ({ ...a, fotos: a.fotos.filter((x) => x !== r) }))} />
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn lleno ancho">Guardar</button>
      </form>
    </Capa>
  );
}

// ---------------------------------------------------------------- El carro que está en el taller

export function FormCarro() {
  const carro = useCarro(), auto = useAuto(), [f, setF] = useState({ descripcion: carro.descripcion, vin: carro.vin, sano: carro.sano });
  if (!auto) return null;
  const guardar = async (e: FormEvent) => { e.preventDefault(); await ponerCarro({ descripcion: f.descripcion.trim(), vin: f.vin.trim() ? corregirVin(f.vin) : '', sano: f.sano }); nav.cerrarCapa(); };
  return (
    <Capa titulo="El carro que tienes ahora" bajada={`${auto.datos.auto.marca} ${auto.datos.auto.modelo}`}>
      <form className="formulario" onSubmit={(e) => void guardar(e)}>
        <Campo nombre="Cuál es" ayuda="Para distinguirlo de otros iguales."><input className="campo" value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} placeholder="Fox gris" /></Campo>
        <CampoVin valor={f.vin} poner={(vin) => setF({ ...f, vin })} ayuda="Con los tres primeros caracteres se sabe dónde se armó, y los colores se acomodan solos." />
        <div><b>¿Anda bien?</b><Partes ancho que="Anda bien" valor={f.sano === null ? null : f.sano ? 'si' : 'no'} opciones={[['si', 'Anda bien'], ['no', 'Tiene falla']]} elegir={(v) => setF({ ...f, sano: v === 'si' })} /><p className="gris con-aire">Lo que midas en carros que andan bien queda como referencia para los otros.</p></div>
        <button className="btn lleno ancho">Guardar</button>
        {(carro.descripcion || carro.vin || carro.sano !== null) && <button type="button" className="btn ancho" onClick={() => void ponerCarro({ descripcion: '', vin: '', sano: null }).then(nav.cerrarCapa)}>Es otro carro: empezar de cero</button>}
      </form>
    </Capa>
  );
}
