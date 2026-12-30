// El dibujo a pantalla completa: el circuito armado desde los datos, o la lámina original.
import { useEffect, useMemo, useRef } from 'react';
import { cajaDe, queToco, zonaCercana, RADIO_DEDO, type Caja } from '../dominio/geometria';
import type { Circuito as DatosCircuito, Lamina, Zona } from '../dominio/tipos';
import { encender, useAuto, useVigentes, zonasPropias } from '../estado/selectores';
import { nav, ponerEnsamblado, useEnsamblado, useVista } from '../estado/tienda';
import { DibujoCircuito } from './DibujoCircuito';
import { Lienzo, type CamaraGuardada, type MandoLienzo, type Margen } from './Lienzo';
import { Partes } from './comunes/datos';
import { Icono } from './comunes/Icono';
import { useImagen } from './comunes/Imagen';
import { estaAcostado, fichaAlCostado, useAcostado } from './comunes/pantalla';

/** Lo que ocupan de verdad los botones. Parado van arriba y abajo del dibujo; acostado, a los costados. Escondidos miden 0. */
function lugarDeBotones(): Margen {
  const mide = (que: string, lado: 'offsetHeight' | 'offsetWidth') => { const n = document.querySelector<HTMLElement>(`.sobre${que}`)?.[lado] ?? 0; return n ? n + 18 : 8; };
  return estaAcostado()
    ? { arriba: 8, abajo: 8, izquierda: Math.max(mide('.arriba', 'offsetWidth'), mide('.abajo .izquierda', 'offsetWidth')), derecha: mide('.abajo .redondo', 'offsetWidth') }
    : { arriba: mide('.arriba', 'offsetHeight'), abajo: mide('.abajo', 'offsetHeight'), izquierda: 8, derecha: 8 };
}

/**
 * Al abrir la ficha, lo elegido queda a la vista: en el teléfono la ficha tapa la parte de abajo y el dibujo sube.
 * En la PC el dibujo se queda quieto, salvo que lo elegido haya quedado afuera. Al cerrarla, vuelve a donde estaba.
 */
export function useSeguirElegido(mando: React.RefObject<MandoLienzo | null>, clave: string | null, caja: () => Caja | null) {
  const antes = useRef<CamaraGuardada | null>(null), acostado = useAcostado();
  useEffect(() => {
    const m = mando.current;
    if (!m) return;
    if (!clave) { if (antes.current) m.volverA(antes.current); antes.current = null; return; }
    const c = caja();
    // Espera a que la ficha ocupe su lugar para saber cuánto queda libre.
    const t = requestAnimationFrame(() => {
      const ficha = document.querySelector('.ficha')?.getBoundingClientRect(), marco = document.querySelector('.vista .lienzo')?.getBoundingClientRect();
      if (!c || !marco) return;
      const alCostado = fichaAlCostado(), guardada = m.camara();
      if (alCostado && !acostado && m.seVe(c)) return;
      antes.current ??= guardada;
      m.mostrar(c, alCostado || !ficha ? marco.height : Math.max(120, ficha.top - marco.top));
    });
    return () => cancelAnimationFrame(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, acostado]);
}

export function Circuito() {
  const auto = useAuto(), vista = useVista(), lugar = useEnsamblado(), mando = useRef<MandoLienzo>(null);
  if (!auto) return <Vacia titulo="Elige un carro" texto="Abre uno desde Carros para ver su circuito." />;
  const { circuitos, laminas, auto: datos } = auto.datos;
  const circuito = circuitos.find((c) => c.id === vista.circuito) ?? circuitos[0], lamina = laminas.find((l) => l.id === vista.lamina) ?? laminas[0];
  const enLamina = (vista.modo === 'lamina' && lamina) || !circuito;
  if (!circuito && !lamina) return <Vacia titulo="Este carro todavía no tiene diagramas" texto="Cuando consigan uno, mándenlo para que lo carguen. Vuelve en un archivo que se abre desde Carros." />;
  return (
    <section className="vista lienzo-vista">
      <div className="sobre arriba">
        {datos.ensamblado.length > 1 && !enLamina && <Partes que="Dónde se armó" valor={lugar} opciones={datos.ensamblado.map((e) => [e.id, e.pais])} elegir={(id) => void ponerEnsamblado(id)} />}
        {circuito && lamina && <Partes que="Qué ver" valor={enLamina ? 'lamina' : 'circuito'} opciones={[['circuito', 'Circuito'], ['lamina', 'Lámina']]} elegir={(modo) => nav.irAPestana('circuito', { modo })} />}
        {(enLamina ? laminas : circuitos).length > 1 && (
          <select className="elegir" aria-label={enLamina ? 'Elegir lámina' : 'Elegir circuito'} value={(enLamina ? lamina : circuito)!.id} onChange={(e) => nav.irAPestana('circuito', enLamina ? { lamina: e.target.value } : { circuito: e.target.value })}>
            {(enLamina ? laminas : circuitos).map((x) => <option key={x.id} value={x.id}>{x.titulo}</option>)}
          </select>
        )}
      </div>
      {enLamina ? <VerLamina key={lamina!.id} lamina={lamina!} mando={mando} /> : <VerCircuito key={circuito!.id} circuito={circuito!} mando={mando} />}
      <div className="sobre abajo">
        <div className="izquierda">
          {!vista.elegido && <span className="pista">{enLamina ? 'Toca una pieza marcada' : 'Toca un cable o una pieza'}</span>}
          {enLamina ? <button className="btn" onClick={() => nav.ir({ capa: { tipo: 'zona', lamina: lamina!.id } })}><Icono de="marcar" />Marcar pieza</button>
            : <button className="btn" onClick={() => nav.ir({ capa: { tipo: 'corte' } })}>Buscar un corte</button>}
        </div>
        <button className="redondo" onClick={() => mando.current?.acercar(1.35)} aria-label="Acercar"><Icono de="mas" grueso={2.6} /></button>
        <button className="redondo" onClick={() => mando.current?.acercar(0.74)} aria-label="Alejar"><Icono de="menos" grueso={2.6} /></button>
        <button className="redondo" onClick={() => mando.current?.encuadrar()} aria-label="Ver todo"><Icono de="todo" grueso={2.2} /></button>
      </div>
    </section>
  );
}

const Vacia = ({ titulo, texto }: { titulo: string; texto: string }) => (
  <section className="vista"><div className="hoja"><div className="tarjeta"><h2>{titulo}</h2><p>{texto}</p><button className="btn lleno ancho" onClick={() => nav.irAPestana('carros')}>Ir a Carros</button></div></div></section>
);

function VerCircuito({ circuito, mando }: { circuito: DatosCircuito; mando: React.RefObject<MandoLienzo | null> }) {
  const auto = useAuto()!, lugar = useEnsamblado(), { elegido } = useVista(), { dibujo } = circuito;
  const clave = JSON.stringify(elegido);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const encendido = useMemo(() => encender(auto, circuito, elegido), [auto, circuito, clave]);
  useSeguirElegido(mando, elegido && clave, () => {
    if (elegido?.tipo === 'cable') { const r = dibujo.rutas.find((x) => x.cable === elegido.id); return r ? cajaDe(r.puntos) : null; }
    const p = elegido?.tipo === 'pieza' && dibujo.piezas.find((x) => x.componente === elegido.id);
    return p ? { x: p.x, y: p.y, ancho: p.ancho, alto: p.alto } : null;
  });
  return (
    <Lienzo mando={mando} ancho={dibujo.ancho} alto={dibujo.alto} margen={lugarDeBotones} lejos={0.62} etiqueta={`Circuito: ${circuito.titulo}. Para usarlo sin ver el dibujo, abre el buscador.`}
      alTocar={(x, y, escala) => { const t = queToco(dibujo, auto.piezas, x, y, escala); if (t) nav.elegir(t); else if (elegido) nav.cerrarFicha(); }}>
      <DibujoCircuito circuito={circuito} piezas={auto.piezas} ensamblado={lugar} encendido={encendido} />
    </Lienzo>
  );
}

/** La imagen original con sus zonas. Las que marcó él se ven enseguida, con otra línea. */
export function ZonasLamina({ lamina, zonas, elegida }: { lamina: Lamina; zonas: (Zona & { propia?: boolean })[]; elegida?: string | undefined }) {
  // El grosor se piensa para una lámina de unos 1000 de lado: en una más grande, crece con ella.
  const g = Math.max(1, Math.max(lamina.ancho, lamina.alto) / 1000);
  return (
    <svg className="zonas" width={lamina.ancho} height={lamina.alto} viewBox={`0 0 ${lamina.ancho} ${lamina.alto}`} aria-hidden="true" style={{ '--g': g } as React.CSSProperties}>
      {zonas.map((z) => <rect key={z.id} data-zona={z.componente ?? z.sigue_en} className={`zona ${z.propia ? 'propia' : ''} ${z.sigue_en ? 'sigue' : ''} ${elegida && z.componente === elegida ? 'elegida' : ''}`} x={z.x * lamina.ancho} y={z.y * lamina.alto} width={z.w * lamina.ancho} height={z.h * lamina.alto} rx={6 * g} />)}
    </svg>
  );
}

export function useZonas(lamina: Lamina): (Zona & { propia?: boolean })[] {
  const notas = useVigentes();
  return useMemo(() => [...lamina.zonas, ...zonasPropias(notas, lamina.id)], [notas, lamina]);
}

function VerLamina({ lamina, mando }: { lamina: Lamina; mando: React.RefObject<MandoLienzo | null> }) {
  const auto = useAuto()!, { elegido } = useVista(), url = useImagen({ ruta: lamina.imagen }), zonas = useZonas(lamina);
  const id = elegido?.tipo === 'pieza' ? elegido.id : undefined;
  useSeguirElegido(mando, id ?? null, () => {
    const z = zonas.find((x) => x.componente === id);
    return z ? { x: z.x * lamina.ancho, y: z.y * lamina.alto, ancho: z.w * lamina.ancho, alto: z.h * lamina.alto } : null;
  });
  return (
    <Lienzo mando={mando} ancho={lamina.ancho} alto={lamina.alto} margen={lugarDeBotones} maximo={3} etiqueta={`Lámina: ${lamina.titulo}`} clase="papel"
      alTocar={(x, y, escala) => {
        const z = zonaCercana(zonas, x, y, lamina.ancho, lamina.alto, RADIO_DEDO / escala);
        if (z?.sigue_en) nav.irAPestana('circuito', { modo: 'lamina', lamina: z.sigue_en });
        else if (z?.componente && auto.piezas.has(z.componente)) nav.elegir({ tipo: 'pieza', id: z.componente });
        else if (elegido) nav.cerrarFicha();
      }}>
      {url && <img className="lamina" src={url} width={lamina.ancho} height={lamina.alto} alt="" draggable={false} decoding="async" />}
      <ZonasLamina lamina={lamina} zonas={zonas} elegida={id} />
    </Lienzo>
  );
}
