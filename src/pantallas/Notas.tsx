import { useMemo, useState } from 'react';
import { notasSinPieza } from '../datos/taller';
import { NOMBRE_TIPO } from '../dominio/registro';
import type { Evento, TipoEvento } from '../dominio/tipos';
import { useVigentes } from '../estado/selectores';
import { nav, useTienda } from '../estado/tienda';
import { BotonAbrir } from './Carros';
import { Partes, plural } from './comunes/datos';
import { Icono } from './comunes/Icono';
import { Nota } from './NotasDe';

const DE_A = 40;

export function Notas() {
  const todas = useVigentes(), auto = useTienda((s) => s.auto), eventos = useTienda((s) => s.eventos), queda = useTienda((s) => s.queda);
  const [soloEste, setSoloEste] = useState<'todas' | 'este'>('todas'), [tipo, setTipo] = useState<TipoEvento | ''>(''), [hasta, setHasta] = useState(DE_A);
  const lista = useMemo(() => todas.filter((e) => (soloEste === 'todas' || e.paquete?.id === auto?.fila.id) && (!tipo || e.tipo === tipo)).reverse(), [todas, soloEste, tipo, auto]);
  const tipos = useMemo(() => [...new Set(todas.map((e) => e.tipo))], [todas]);
  const huerfanas = useMemo(() => new Set(auto ? notasSinPieza(eventos, auto.datos).map((e) => e.id) : []), [eventos, auto]);
  const [sueltas, resto] = [lista.filter((e) => huerfanas.has(e.id)), lista.filter((e) => !huerfanas.has(e.id))];
  const ver = (e: Evento) => <Nota key={e.id} e={e} />;
  return (
    <section className="vista"><div className="hoja">
      <h2>Notas del taller</h2>
      {!queda && <p className="tarjeta">En esta vista previa lo que anotes se pierde al cerrar. En la app instalada queda guardado.</p>}
      {todas.length > 0 && <button className="btn lleno ancho" onClick={() => nav.ir({ capa: { tipo: 'exportar' } })}><Icono de="mandar" />Exportar para la IA</button>}
      <div className="botonera">
        <button className="btn" onClick={() => nav.ir({ capa: { tipo: 'nota', clase: 'nota', sobre: {} } })}>Anotar algo</button>
        <button className="btn" onClick={() => nav.ir({ capa: { tipo: 'nota', clase: 'pedido_dato', sobre: {} } })}>Me falta un dato</button>
        <button className="btn" onClick={() => nav.ir({ capa: { tipo: 'nota', clase: 'mejora_app' } })}>Idea para la app</button>
      </div>
      {todas.length > 0 && (
        <div className="filtros">
          {auto && <Partes que="Qué notas ver" valor={soloEste} opciones={[['todas', 'Todas'], ['este', 'De este carro']]} elegir={setSoloEste} />}
          {tipos.length > 1 && <select className="elegir" aria-label="Tipo de nota" value={tipo} onChange={(e) => setTipo(e.target.value as TipoEvento | '')}><option value="">De todo tipo</option>{tipos.map((t) => <option key={t} value={t}>{NOMBRE_TIPO[t]}</option>)}</select>}
        </div>
      )}
      {!todas.length && <p className="gris">Todavía no hay notas. Toca una pieza del circuito y guarda lo que marcó el tester.</p>}
      {todas.length > 0 && !lista.length && <p className="gris">No hay notas de ese tipo.</p>}
      {!!sueltas.length && <><h3>Notas sin pieza</h3><p className="gris">El paquete nuevo ya no trae la pieza o el cable de {plural(sueltas.length, 'esta nota', 'estas notas')}.</p>{sueltas.map(ver)}</>}
      {resto.slice(0, hasta).map(ver)}
      {resto.length > hasta && <button className="btn ancho" onClick={() => setHasta(hasta + DE_A)}>Ver más viejas ({resto.length - hasta})</button>}
      <BotonAbrir texto="Traer notas de otro aparato" />
    </div></section>
  );
}
