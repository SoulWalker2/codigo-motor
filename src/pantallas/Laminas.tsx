// Encontrar una lámina cuando el carro trae muchas, o cuando sus títulos no entran en un renglón: van juntas por sistema, con las partes de una misma hoja en un renglón.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { agrupar, conParte, enOrden, filtrar, MUCHAS, tituloCorto, type Hoja } from '../dominio/laminas';
import { nombreAuto } from '../dominio/textos';
import type { Lamina } from '../dominio/tipos';
import { useAuto } from '../estado/selectores';
import { agregarDiagrama, nav, useVista } from '../estado/tienda';
import { Capa } from './comunes/Capa';
import { plural } from './comunes/datos';
import { Icono } from './comunes/Icono';

/** Una hoja de la lista. Si está cortada en partes, cada una tiene su número. `carros`: los que ya dice el título del grupo. */
export function FilaHoja({ hoja: h, carros, actual }: { hoja: Hoja; carros?: string | null; actual?: string | null }) {
  const [una, otra] = h.partes as [Lamina, ...Lamina[]];
  return (
    <div className="de-lamina">
      <button data-lamina={una.id} aria-current={!otra && una.id === actual ? 'true' : undefined} onClick={() => nav.verLamina(una.id)}>
        <span>{h.titulo}{h.carros && h.carros !== carros && <span className="gris bloque">Para {h.carros}</span>}</span><Icono de="seguir" />
      </button>
      {otra && <div className="trozos" role="group" aria-label={`Partes de ${h.titulo}`}>{h.partes.map((p, i) => <button key={p.id} data-lamina={p.id} aria-label={`Parte ${i + 1} de ${h.partes.length}`} aria-current={p.id === actual ? 'true' : undefined} onClick={() => nav.verLamina(p.id)}>{i + 1}</button>)}</div>}
    </div>
  );
}

function ListaLaminas({ texto, escribir, actual = null }: { texto: string; escribir: (t: string) => void; actual?: string | null }) {
  const { laminas } = useAuto()!.datos, grupos = filtrar(agrupar(laminas), texto), busca = texto.trim();
  return <>
    {laminas.length > MUCHAS && <input className="campo" type="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck={false} placeholder="Luces, vidrios, bomba…" aria-label="Qué lámina buscas" value={texto} onChange={(e) => escribir(e.target.value)} />}
    {grupos.map((g) => (
      <section key={g.nombre} className="de-laminas">
        {(g.nombre || agrupar(laminas).length > 1) && <h3>{g.nombre || 'Electricidad y lo demás'}</h3>}
        {g.carros && <p className="gris">Para {g.carros}</p>}
        {g.hojas.map((h) => <FilaHoja key={h.partes[0]!.id} hoja={h} carros={g.carros} actual={actual} />)}
      </section>
    ))}
    {busca && !grupos.length && <p>Ninguna lámina se llama así.</p>}
    {busca && <button className={`btn ancho ${grupos.length ? '' : 'lleno'}`} onClick={() => nav.ir({ capa: { tipo: 'buscador', texto: busca } })}><Icono de="buscar" />Buscar «{busca}» adentro de las láminas</button>}
  </>;
}

/** Lo que estaba escrito y hasta dónde había bajado, por carro: al volver de una lámina, la lista sigue donde estaba. */
const quedo = new Map<string, { texto: string; y: number }>();

/** La lista a toda la pantalla: lo primero que se ve al abrir un carro con muchas láminas y sin circuito. */
export function TodasLasLaminas({ children }: { children?: React.ReactNode }) {
  const auto = useAuto()!, { id } = auto.fila, [texto, setTexto] = useState(() => quedo.get(id)?.texto ?? ''), ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.scrollTop = quedo.get(id)?.y ?? 0;
    const guardar = () => quedo.set(id, { texto: quedo.get(id)?.texto ?? '', y: el.scrollTop });
    el.addEventListener('scroll', guardar, { passive: true });
    return () => el.removeEventListener('scroll', guardar);
  }, [id]);
  return (
    <section ref={ref} className="vista">
      <div className="hoja">
        {children}
        <div className="tarjeta">
          <h2>{plural(enOrden(auto.datos.laminas).length, 'lámina', 'láminas')}</h2>
          <ListaLaminas texto={texto} escribir={(t) => { setTexto(t); quedo.set(id, { texto: t, y: 0 }); }} />
        </div>
        <button className="btn ancho" onClick={() => agregarDiagrama()}><Icono de="mas" />Agregar un diagrama</button>
      </div>
    </section>
  );
}

/** La misma lista, por encima de la lámina que se está viendo. */
export function ElegirLamina() {
  const auto = useAuto()!, { lamina } = useVista(), [texto, setTexto] = useState('');
  useEffect(() => {
    // La que se está viendo, a la vista. Si ya se ve, no se corre nada: el buscador queda a mano.
    const suya = document.querySelector('.capa [aria-current="true"]'), pie = document.querySelector('.capa footer');
    if (suya && pie && suya.getBoundingClientRect().bottom > pie.getBoundingClientRect().top) suya.scrollIntoView({ block: 'center' });
  }, []);
  return (
    <Capa titulo="Láminas" bajada={nombreAuto(auto.datos.auto)} pie={<button className="btn ancho" onClick={() => agregarDiagrama()}><Icono de="mas" />Agregar un diagrama</button>}>
      <ListaLaminas texto={texto} escribir={setTexto} actual={lamina} />
    </Capa>
  );
}

/** Encima del dibujo: cuál se está viendo, la de antes y la que sigue. */
export function CualLamina({ lamina, laminas }: { lamina: Lamina; laminas: Lamina[] }) {
  const orden = enOrden(laminas), i = orden.findIndex((l) => l.id === lamina.id), antes = orden[i - 1], sigue = orden[i + 1], { titulo, parte } = conParte(tituloCorto(lamina, laminas));
  return (
    <div className={`entre-laminas ${orden.length > 1 ? '' : 'sola'}`}>
      {orden.length > 1 && <button className="redondo" disabled={!antes} onClick={() => antes && nav.verLamina(antes.id)} aria-label="Lámina anterior"><Icono de="volver" grueso={2.6} /></button>}
      <button className="elegir" aria-haspopup="dialog" aria-label={`Elegir lámina. Esta es ${titulo}${parte ? `, parte ${parte}` : ''}`} onClick={() => nav.ir({ capa: { tipo: 'laminas' } })}><span><b>{titulo}</b>{parte && <span className="bloque">Parte {parte}</span>}</span><Icono de="desplegar" grueso={2.4} /></button>
      {orden.length > 1 && <button className="redondo" disabled={!sigue} onClick={() => sigue && nav.verLamina(sigue.id)} aria-label="Lámina siguiente"><Icono de="seguir" grueso={2.6} /></button>}
    </div>
  );
}
