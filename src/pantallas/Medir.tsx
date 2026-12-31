// El bloque de medición: dónde poner las puntas, cuánto debe dar, cuánto dio y qué hacer si no coincide.
// Es el centro de la app.
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import {
  BOTONES, INFINITO, NOMBRE_MAGNITUD, SI_NO, comparar, compararSiNo, enEscala, esDeSiONo, escalaDe, escalasDe, esperadoCorto, leerNumero, puntasAlReves, rango, unidadDe, unidadNormal, verMedida, type Escala,
} from '../dominio/medir';
import { referenciaSana } from '../dominio/sanos';
import { fechaCorta, horaCorta, num } from '../dominio/textos';
import type { Dato, Evento, Medicion, Prueba, Sobre } from '../dominio/tipos';
import { useAuto, useVigentes } from '../estado/selectores';
import { anotar, contarError, nav, ponerCarro, useCarro } from '../estado/tienda';
import { Aviso, Estado, Partes, Punta, plural } from './comunes/datos';

/** Un número con su unidad, siempre en un solo renglón: si es largo, se achica. Partido en dos se puede leer mal. */
function Cifra({ valor, unidad }: { valor: number; unidad: string }) {
  const n = num(valor), largo = n.length - (n.includes(',') ? 0.55 : 0) + unidad.length * 0.62 + 0.25;
  return <div className="g" style={{ '--largo': largo } as CSSProperties}>{n}<small>{'\u00a0'}{unidad}</small></div>;
}

function DebeDar({ d }: { d: Dato }) {
  if (d.estado === 'no_encontrado') return <div className="g texto">Falta este dato</div>;
  if (d.estado === 'contradictorio') return <div className="g texto">{d.alternativas?.map((a) => `${typeof a.valor === 'number' ? num(a.valor) : a.valor}\u00a0${unidadNormal(a.unidad ?? '')}`.trim()).join(' o ')}</div>;
  if (typeof d.valor !== 'number') return <div className="g texto">{String(d.valor)}</div>;
  const r = rango(d);
  return <><Cifra valor={d.valor} unidad={unidadNormal(d.unidad ?? '')} />{r && <div className="gris">{r}</div>}</>;
}

const TeDio = ({ m }: { m: Medicion }) => (m.unidad === SI_NO || m.valor >= INFINITO ? <div className="g texto">{verMedida(m)}</div> : <Cifra valor={m.valor} unidad={m.unidad} />);

const polar = (cx: number, cy: number, r: number, grados: number) => { const a = grados * Math.PI / 180; return `${(cx + r * Math.sin(a)).toFixed(2)} ${(cy - r * Math.cos(a)).toFixed(2)}`; };
const arco = (cx: number, cy: number, r: number, a: number, b: number) => `M${polar(cx, cy, r, a)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${polar(cx, cy, r, b)}`;

/** Como un tester de aguja: lo correcto va marcado grueso en el medio y la aguja cae donde dio. Si se sale de la escala queda en la punta, con una flecha. Los números ya están escritos: el lector de pantalla no lo necesita. */
function Arco({ escala: e, d, valor }: { escala: Escala; d: Dato; valor: number | null }) {
  const X = 160, Y = 414, R = 372, A = 21, g = (t: number) => (t * 2 - 1) * A, [desde, hasta] = e.zona;
  const zona: [number, number] = hasta - desde < 0.02 ? [desde - 0.01, hasta + 0.01] : [desde, hasta], quieta = valor === null, lado = valor === null ? 0 : valor < e.desde ? -1 : valor > e.hasta ? 1 : 0;
  return (
    <svg className={`arco ${quieta ? 'quieta' : ''}`} viewBox="0 0 320 84" aria-hidden="true">
      <path className="riel" d={arco(X, Y, R, -A, A)} />
      {Array.from({ length: 31 }, (_, i) => <path key={i} className={i % 5 ? 'raya' : 'raya larga'} d={`M${polar(X, Y, R, g(i / 30))}L${polar(X, Y, R - (i % 5 ? 7 : 12), g(i / 30))}`} />)}
      <path className="correcto" d={arco(X, Y, R + 6, g(Math.max(0, zona[0])), g(Math.min(1, zona[1])))} />
      {d.min != null && desde > 0 && <text x={polar(X, Y, R + 17, g(desde)).split(' ')[0]} y={polar(X, Y, R + 17, g(desde)).split(' ')[1]} textAnchor="middle">{num(d.min)}</text>}
      {d.max != null && hasta < 1 && <text x={polar(X, Y, R + 17, g(hasta)).split(' ')[0]} y={polar(X, Y, R + 17, g(hasta)).split(' ')[1]} textAnchor="middle">{num(d.max)}</text>}
      <path className="aguja" d={`M${X} ${Y - R - 3}V${Y - R + 40}`} style={{ transform: `rotate(${g(quieta ? 0 : enEscala(e, valor))}deg)`, transformOrigin: `${X}px ${Y}px` }} />
      {lado !== 0 && <path className="afuera" d={`M${X + lado * 156} 58l${-lado * 13} -9v18z`} />}
    </svg>
  );
}

const TRAMOS = 27, APERTURA = 130;
/** Un reloj del tablero. En «Debe dar» se prende lo correcto. En «Te dio» se llena hasta donde marcó, con lo correcto señalado por fuera. */
function Reloj({ escala: e, valor }: { escala: Escala; valor?: number | null }) {
  const g = (t: number) => (t * 2 - 1) * APERTURA, [desde, hasta] = e.zona, debe = valor === undefined, t = valor == null ? -1 : enEscala(e, valor);
  const ancho = 1 / TRAMOS, llega = Math.min(TRAMOS - 1, Math.floor(t * TRAMOS));
  return (
    <svg className={`reloj ${debe ? 'debe' : 'dio'}`} viewBox="0 0 160 160" aria-hidden="true">
      {Array.from({ length: TRAMOS }, (_, i) => {
        const medio = (i + 0.5) * ancho, prendido = debe ? medio >= desde && medio <= hasta : t >= 0 && i <= llega;
        return <path key={i} className={`tramo ${prendido ? 'si' : ''} ${!debe && t >= 0 && i === llega ? 'punta' : ''}`} d={arco(80, 80, 69, g(i * ancho) + 1, g((i + 1) * ancho) - 1)} />;
      })}
      <path className="correcto" d={arco(80, 80, 78, g(desde), g(hasta))} />
    </svg>
  );
}

function Veredicto({ prueba: p, medida: m }: { prueba: Prueba; medida: Medicion }) {
  if (m.resultado === 'dentro') {
    return <div className="veredicto" role="status">Está dentro de lo esperado.{p.esperado.estado === 'sin_verificar' && <p>Ojo: el valor con el que se compara está sin verificar.</p>}</div>;
  }
  if (m.resultado === 'fuera') {
    return (
      <div className="veredicto fuera" role="status">Está fuera de lo esperado.
        {puntasAlReves(p.esperado, m.valor) ? <p>Marcó lo correcto pero en negativo: revisa si cambiaste las puntas.</p> : p.si_no_da && <p>{p.si_no_da}</p>}
      </div>
    );
  }
  return <div className="veredicto" role="status">Guardado, sin valor para comparar.<p>Tu medida ayuda a completar el dato.</p></div>;
}

/** Lo que dio la misma prueba en autos que andan bien. Va al lado del valor del manual, no en su lugar. */
function AutosSanos({ prueba }: { prueba: Prueba }) {
  const auto = useAuto()!, notas = useVigentes();
  const r = referenciaSana(notas, { auto: auto.datos.auto.id, prueba: prueba.id });
  if (!r) return null;
  // El número y su unidad no se separan en dos renglones.
  const v = (n: number) => verMedida({ magnitud: prueba.magnitud, valor: n, unidad: r.unidad }).replace(' ', '\u00a0');
  const dio = r.unidad === SI_NO ? `${r.si} de ${r.autos} dieron «${BOTONES[prueba.magnitud]?.[0] ?? 'sí'}»` : r.min === r.max ? `dio ${v(r.min)}` : `dio entre ${v(r.min).replace(/\s\S+$/, '')} y ${v(r.max)}`;
  return <p className="sanos">{r.alcanza ? `En ${r.autos} autos sanos ${dio}.` : `En ${plural(r.autos, 'auto sano', 'autos sanos')} ${dio}. Con menos de 3 todavía no es una referencia.`}</p>;
}

/** ¿El carro anda bien? Solo las medidas de autos sanos sirven de referencia. */
function CarroSano() {
  const carro = useCarro();
  return (
    <div className="carro-sano">
      <span>¿Este carro anda bien?</span>
      <Partes que="¿Este carro anda bien?" valor={carro.sano === null ? null : carro.sano ? 'si' : 'no'} opciones={[['si', 'Anda bien'], ['no', 'Tiene falla']]}
        elegir={(v) => void ponerCarro({ ...carro, sano: v === 'si' })} />
      <button type="button" className="enlace" onClick={() => nav.ir({ capa: { tipo: 'carro' } })}>{carro.descripcion ? `Es: ${carro.descripcion}` : 'Anotar qué carro es'}</button>
    </div>
  );
}

/** Con el teclado abierto queda poco lugar: la ficha usa toda la pantalla mientras se escribe. */
let salida: ReturnType<typeof setTimeout>;
const mostrarCampo = () => document.activeElement?.scrollIntoView({ block: 'center' });
const escribiendo = {
  onFocus: () => { clearTimeout(salida); document.documentElement.classList.add('escribiendo'); visualViewport?.addEventListener('resize', mostrarCampo); },
  onBlur: () => { visualViewport?.removeEventListener('resize', mostrarCampo); salida = setTimeout(() => document.documentElement.classList.remove('escribiendo'), 250); },
};

function Formulario({ prueba: p, sobre }: { prueba: Prueba; sobre: Sobre }) {
  const unidad = unidadDe(p), escalas = escalasDe(unidad);
  const [texto, setTexto] = useState(''), [escala, setEscala] = useState(escalas[0]![0]), [mal, setMal] = useState(false), aqui = useRef<HTMLDivElement>(null);

  const guardar = async (valor: number, u: string, resultado: Medicion['resultado'], nota = '') => {
    try {
      await anotar({ tipo: 'medicion', texto: nota, sobre: { ...sobre, prueba: p.id }, medicion: { magnitud: p.magnitud, valor, unidad: u, condicion: p.condicion, ...(resultado ? { resultado } : {}) } });
      setTexto('');
      // Cuando la ficha vuelve a su tamaño, el resultado tiene que quedar a la vista.
      setTimeout(() => aqui.current?.parentElement?.querySelector('.veredicto')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 320);
    } catch (e) { await contarError(e, 'No se pudo guardar la medida.'); }
  };

  useEffect(() => () => { visualViewport?.removeEventListener('resize', mostrarCampo); document.documentElement.classList.remove('escribiendo'); }, []);

  if (esDeSiONo(p)) {
    return <div className="fila" ref={aqui}>{BOTONES[p.magnitud]!.map((t, i) => <button key={t} className="btn ancho" onClick={() => void guardar(i ? 0 : 1, SI_NO, compararSiNo(p, !i))}>{t}</button>)}</div>;
  }
  const mandar = (e: FormEvent) => {
    e.preventDefault();
    const n = leerNumero(texto);
    if (n === null) { setMal(true); return; }
    const valor = Math.round(n * escalas.find((x) => x[0] === escala)![1] * 1e9) / 1e9;
    (document.activeElement as HTMLElement | null)?.blur();
    void guardar(valor, unidad, comparar(p.esperado, valor));
  };
  return (
    <div ref={aqui}><form onSubmit={mandar} className="medida">
      <div className="fila">
        <div className="con-unidad">
          <input className="campo" inputMode="decimal" autoComplete="off" placeholder="Lo que marcó" aria-label={`Lo que marcó el tester, en ${escala}`} aria-invalid={mal} {...escribiendo} value={texto} onChange={(e) => { setTexto(e.target.value); setMal(false); }} />
          {escalas.length > 1
            ? <select aria-label="Escala del tester" value={escala} onChange={(e) => setEscala(e.target.value)}>{escalas.map(([u]) => <option key={u}>{u}</option>)}</select>
            : <span className="unidad">{escala}</span>}
        </div>
        <button className="btn lleno">Guardar</button>
      </div>
      {mal && <p className="error" role="alert">Escribe solo el número, por ejemplo 4,97.</p>}
      {p.magnitud === 'resistencia' && <button type="button" className="btn ancho" onClick={() => void guardar(INFINITO, unidad, comparar(p.esperado, INFINITO), 'Marcó infinito (OL)')}>Marca infinito (OL)</button>}
    </form></div>
  );
}

export function BloquePrueba({ prueba: p, sobre, abierta, alternar }: { prueba: Prueba; sobre: Sobre; abierta: boolean; alternar: () => void }) {
  const auto = useAuto()!, notas = useVigentes();
  const medidas = notas.filter((e): e is Evento & { medicion: Medicion } => e.tipo === 'medicion' && Boolean(e.medicion) && e.sobre?.prueba === p.id && e.sobre.auto === auto.datos.auto.id && e.sobre.componente === sobre.componente).reverse();
  const ultima = medidas[0], escala = escalaDe(p), dio = ultima && ultima.medicion.unidad !== SI_NO ? ultima.medicion.valor : null;
  return (
    <div className={`prueba ${abierta ? 'abierta' : ''}`} data-prueba={p.id}>
      <button onClick={alternar} aria-expanded={abierta}><span>{p.titulo}</span><span>{esperadoCorto(p.esperado)}</span></button>
      {abierta && (
        <div className="dentro">
          <p className="gris">{p.condicion}</p>
          <p className="tester">{NOMBRE_MAGNITUD[p.magnitud]}</p>
          <div className="puntas"><Punta color="roja" en={p.roja} piezas={auto.piezas} /><Punta color="negra" en={p.negra} piezas={auto.piezas} /></div>
          {p.riesgo && <Aviso nivel="peligro">{p.riesgo}</Aviso>}
          <div className="lectura">
            <div>{escala && <Reloj escala={escala} />}<span className="gris">Debe dar</span><DebeDar d={p.esperado} /></div>
            <div>{escala && <Reloj escala={escala} valor={dio} />}<span className="gris">Te dio</span>{ultima ? <TeDio m={ultima.medicion} /> : <div className="g">–</div>}
              {ultima && <div className="gris">{fechaCorta(ultima.fecha)}, {horaCorta(ultima.fecha)}</div>}</div>
            {escala && <Arco escala={escala} d={p.esperado} valor={dio} />}
          </div>
          <Estado de={p.esperado} />
          <AutosSanos prueba={p} />
          <Formulario prueba={p} sobre={sobre} />
          {ultima && <Veredicto prueba={p} medida={ultima.medicion} />}
          <CarroSano />
          {medidas.length > 1 && (
            <details className="antes"><summary>{plural(medidas.length - 1, 'medida anterior', 'medidas anteriores')}</summary>
              <ul>{medidas.slice(1, 12).map((e) => <li key={e.id}><b>{verMedida(e.medicion)}</b> <span className="gris">{fechaCorta(e.fecha)}{e.carro?.descripcion ? `, ${e.carro.descripcion}` : ''}{e.carro?.sano === true ? ', auto sano' : e.carro?.sano === false ? ', con falla' : ''}</span></li>)}</ul>
            </details>
          )}
        </div>
      )}
    </div>
  );
}

/** Todas las pruebas de una pieza. La primera viene abierta: con el auto abierto no hay que buscar nada. */
export function Medir({ pruebas, sobre }: { pruebas: Prueba[]; sobre: Sobre }) {
  const [abierta, setAbierta] = useState<string | null>(pruebas[0]?.id ?? null);
  return (
    <>
      <h3>Medir</h3>
      {pruebas.map((p) => <BloquePrueba key={p.id} prueba={p} sobre={sobre} abierta={abierta === p.id} alternar={() => setAbierta(abierta === p.id ? null : p.id)} />)}
    </>
  );
}

