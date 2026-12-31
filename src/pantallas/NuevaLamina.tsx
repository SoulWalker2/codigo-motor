// Agregar un diagrama desde el aparato: un PDF, una captura o la foto de un papel. Se guarda acá y se tocan sus líneas enseguida.
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { abrirFoto, enderezar, type Foto } from '../datos/papel';
import type { Pdf } from '../datos/pdf';
import { esPedido, idDePedido } from '../dominio/laminaPropia';
import { enteras, girar, sirven, type Cuatro } from '../dominio/papel';
import { nombreCompleto } from '../dominio/textos';
import { idiomaDe } from '../dominio/textosLamina';
import type { Coord, Idioma } from '../dominio/tipos';
import { useAuto, useVigentes } from '../estado/selectores';
import { contarError, guardarDiagrama, nav, useTienda } from '../estado/tienda';
import type { Capa as DatosCapa } from '../estado/tipos';
import { Capa } from './comunes/Capa';
import { Partes, plural } from './comunes/datos';
import { Icono } from './comunes/Icono';

const OTRO = 'otro', MAXIMO = 20;
const sinPunto = (nombre: string): string => nombre.replace(/\.[a-z0-9]{2,4}$/i, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();

type Abierto = { nombre: string } & ({ pdf: Pdf; hojas: number[] } | { foto: Foto; esquinas: Cuatro; pareja: boolean });
type Paso = 'hojas' | 'esquinas' | 'datos';

export function NuevaLamina({ capa }: { capa: Extract<DatosCapa, { tipo: 'lamina-nueva' }> }) {
  const [abierto, setAbierto] = useState<Abierto | null>(null), [paso, setPaso] = useState<Paso>('hojas'), [abriendo, setAbriendo] = useState(false), guardando = useRef(false);
  const abrir = async (f: File) => {
    setAbriendo(true);
    try {
      const datos = new Uint8Array(await f.arrayBuffer());
      if (String.fromCharCode(...datos.subarray(0, 4)) === '%PDF') {
        const pdf = await (await import('../datos/pdf')).abrirPdf(datos);
        setAbierto({ nombre: f.name, pdf, hojas: pdf.hojas === 1 ? [1] : [] });
        setPaso(pdf.hojas === 1 ? 'datos' : 'hojas');
      } else {
        const foto = await abrirFoto(f);
        // Una captura de pantalla viene derecha y con el fondo parejo.
        setAbierto({ nombre: f.name, foto, esquinas: enteras(foto.ancho, foto.alto), pareja: datos[0] === 0x89 });
        setPaso('esquinas');
      }
    } catch (e) { await contarError(e, 'No se pudo abrir el archivo.'); } finally { setAbriendo(false); }
  };
  const alEntrar = useEffectEvent(() => { const f = useTienda.getState().diagrama; if (f) { useTienda.setState({ diagrama: null }); void abrir(f); } });
  useEffect(() => { alEntrar(); }, []);
  const soltar = useEffectEvent(() => { if (abierto && 'pdf' in abierto && !guardando.current) abierto.pdf.cerrar(); });
  useEffect(() => () => soltar(), []);

  if (!abierto) return <Elegir abriendo={abriendo} abrir={abrir} />;
  if ('pdf' in abierto && paso === 'hojas') return <Hojas pdf={abierto.pdf} nombre={abierto.nombre} elegidas={abierto.hojas} listo={(hojas) => { setAbierto({ ...abierto, hojas }); setPaso('datos'); }} />;
  if ('foto' in abierto && paso === 'esquinas') return <Esquinas foto={abierto.foto} valor={abierto.esquinas} listo={(esquinas) => { setAbierto({ ...abierto, esquinas }); setPaso('datos'); }} />;
  return <Datos abierto={abierto} carro={capa.carro} volver={'foto' in abierto ? () => setPaso('esquinas') : abierto.pdf.hojas > 1 ? () => setPaso('hojas') : nav.cerrarCapa} alGuardar={() => { guardando.current = true; }} />;
}

// ---------------------------------------------------------------- 1. El archivo

function Elegir({ abriendo, abrir }: { abriendo: boolean; abrir: (f: File) => Promise<void> }) {
  const archivo = useRef<HTMLInputElement>(null), camara = useRef<HTMLInputElement>(null), telefono = useTienda((s) => s.plataforma.equipo === 'telefono');
  const recibir = (i: HTMLInputElement) => { const f = i.files?.[0]; i.value = ''; if (f) void abrir(f); };
  return (
    <Capa titulo="Agregar un diagrama" bajada="Un PDF del manual, una captura o una foto del papel.">
      <div className="formulario">
        <button className="btn lleno ancho" disabled={abriendo} onClick={() => archivo.current?.click()}><Icono de="abrir" />{abriendo ? 'Abriendo…' : 'Abrir un PDF o una imagen'}</button>
        {telefono && <button className="btn ancho" disabled={abriendo} onClick={() => camara.current?.click()}><Icono de="camara" />Sacar una foto</button>}
        <input ref={archivo} type="file" accept="application/pdf,image/*" hidden data-prueba="elegir-diagrama" onChange={(e) => recibir(e.currentTarget)} />
        <input ref={camara} type="file" accept="image/*" capture="environment" hidden onChange={(e) => recibir(e.currentTarget)} />
        <ul className="lista"><li>Queda guardado en este aparato y funciona sin internet.</li><li>Tocas una línea y la app la sigue de punta a punta.</li><li>Sale en el archivo de las notas, para que te lo devuelvan con sus piezas, sus colores y sus medidas.</li></ul>
      </div>
    </Capa>
  );
}

// ---------------------------------------------------------------- 2. Qué hojas

function Hojas({ pdf, nombre, elegidas, listo }: { pdf: Pdf; nombre: string; elegidas: number[]; listo: (h: number[]) => void }) {
  const [hojas, setHojas] = useState(elegidas), [texto, setTexto] = useState(''), [hallo, setHallo] = useState<{ de: string; hojas: number[]; termino: boolean } | null>(null);
  const todas = useMemo(() => Array.from({ length: pdf.hojas }, (_, i) => i + 1), [pdf]), busca = texto.trim().toLowerCase();
  useEffect(() => {
    if (busca.length < 2) return;
    let vivo = true;
    // Un manual tiene cientos de hojas: va mostrando las que encuentra mientras busca.
    const t = setTimeout(() => void (async () => {
      const estas: number[] = [];
      for (const n of todas) {
        const dice = (await pdf.texto(n)).toLowerCase();
        if (!vivo) return;
        if (busca.split(/\s+/).every((p) => dice.includes(p))) estas.push(n);
        if (n % 10 === 0 || n === todas.length) setHallo({ de: busca, hojas: [...estas], termino: n === todas.length });
      }
    })(), 300);
    return () => { vivo = false; clearTimeout(t); };
  }, [busca, pdf, todas]);
  const filtra = busca.length >= 2 && hallo?.de === busca ? hallo : null, seVen = filtra ? filtra.hojas : todas;
  const tocar = (n: number) => setHojas((h) => (h.includes(n) ? h.filter((x) => x !== n) : h.length < MAXIMO ? [...h, n].sort((a, b) => a - b) : h));
  return (
    <Capa titulo="¿Qué hojas quieres?" bajada={`${sinPunto(nombre)}, ${pdf.hojas} hojas`} clase="ancha" pie={<button className="btn lleno ancho" disabled={!hojas.length} onClick={() => listo(hojas)}>{hojas.length ? `Seguir con ${plural(hojas.length, 'hoja', 'hojas')}` : 'Toca las hojas del diagrama'}</button>}>
      <input className="campo" type="search" enterKeyHint="search" autoComplete="off" spellCheck={false} placeholder="Buscar en el PDF: G28, inyección…" aria-label="Buscar en el PDF" value={texto} onChange={(e) => setTexto(e.target.value)} />
      {busca.length >= 2 && <p className="gris con-aire" role="status">{!filtra?.termino ? 'Buscando…' : filtra.hojas.length ? `Está en ${plural(filtra.hojas.length, 'hoja', 'hojas')}.` : 'No está escrito en ninguna hoja. Si el PDF es un escaneo, no se puede buscar.'}</p>}
      <div className="hojas">{seVen.map((n) => <Chica key={n} pdf={pdf} n={n} elegida={hojas.includes(n)} tocar={() => tocar(n)} />)}</div>
      {hojas.length === MAXIMO && <p className="gris con-aire">Hasta {MAXIMO} por vez. Después puedes agregar más.</p>}
    </Capa>
  );
}

/** Se dibuja recién cuando está por verse. */
function Chica({ pdf, n, elegida, tocar }: { pdf: Pdf; n: number; elegida: boolean; tocar: () => void }) {
  const ref = useRef<HTMLButtonElement>(null), [url, setUrl] = useState('');
  useEffect(() => {
    let vivo = true;
    const o = new IntersectionObserver(([e]) => { if (!e?.isIntersecting) return; o.disconnect(); void pdf.chica(n, 300).then((u) => { if (vivo) setUrl(u); }, () => {}); }, { rootMargin: '300px' });
    o.observe(ref.current!);
    return () => { vivo = false; o.disconnect(); };
  }, [pdf, n]);
  return <button ref={ref} aria-pressed={elegida} onClick={tocar}><span>{url && <img src={url} alt="" />}{elegida && <Icono de="tilde" grueso={3.2} />}</span>Hoja {n}</button>;
}

// ---------------------------------------------------------------- 2. O enderezar la foto

const PUNTAS = ['de arriba a la izquierda', 'de arriba a la derecha', 'de abajo a la derecha', 'de abajo a la izquierda'];
const LUPA = 116, AUMENTO = 2.4;

function Esquinas({ foto, valor, listo }: { foto: Foto; valor: Cuatro; listo: (e: Cuatro) => void }) {
  const [e, setE] = useState(valor), [mueve, setMueve] = useState<{ i: number; ancho: number } | null>(null), marco = useRef<HTMLDivElement>(null), agarre = useRef<Coord>([0, 0]);
  const cerca = Math.max(foto.ancho, foto.alto) * 0.04, bien = sirven(e, cerca), k = () => marco.current!.clientWidth / foto.ancho;
  const poner = (i: number, [x, y]: Coord) => setE((a) => a.map((p, j) => (j === i ? [Math.max(0, Math.min(foto.ancho, x)), Math.max(0, Math.min(foto.alto, y))] : p)) as Cuatro);
  const p = mueve && e[mueve.i]!, ancho = mueve?.ancho ?? 0, z = ancho / foto.ancho;
  return (
    <Capa titulo="Endereza la foto" bajada="Lleva cada esquina a la punta del papel. Si ya se ve derecha, sigue." clase="ancha" pie={<div className="fila"><button className="btn" onClick={() => setE(girar(e))}>Girar</button><button className="btn lleno ancho" disabled={!bien} onClick={() => listo(e)}>Seguir</button></div>}>
      <div className="esquinas" ref={marco} style={{ aspectRatio: `${foto.ancho} / ${foto.alto}`, maxWidth: `calc(62dvh * ${foto.ancho / foto.alto})` }}>
        <img src={foto.url} alt="La foto del diagrama" draggable={false} />
        <svg viewBox={`0 0 ${foto.ancho} ${foto.alto}`} aria-hidden="true"><path fillRule="evenodd" d={`M0 0H${foto.ancho}V${foto.alto}H0ZM${e.map((q) => q.join(' ')).join('L')}Z`} /><polygon className={bien ? '' : 'mal'} points={e.map((q) => q.join()).join(' ')} /></svg>
        {e.map((q, i) => (
          <button key={i} aria-label={`Esquina ${PUNTAS[i]}`} style={{ left: `${q[0] / foto.ancho * 100}%`, top: `${q[1] / foto.alto * 100}%` }}
            onPointerDown={(ev) => { ev.currentTarget.setPointerCapture(ev.pointerId); agarre.current = [q[0] - ev.clientX / k(), q[1] - ev.clientY / k()]; setMueve({ i, ancho: marco.current!.clientWidth }); }}
            onPointerMove={(ev) => { if (mueve?.i === i) poner(i, [ev.clientX / k() + agarre.current[0], ev.clientY / k() + agarre.current[1]]); }}
            onPointerUp={() => setMueve(null)} onPointerCancel={() => setMueve(null)}
            onKeyDown={(ev) => { const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, Coord>)[ev.key]; if (d) { ev.preventDefault(); poner(i, [q[0] + d[0] * cerca / 8, q[1] + d[1] * cerca / 8]); } }} />
        ))}
        {/* El dedo tapa justo la esquina: se la ve agrandada del otro lado. */}
        {p && <div className="lupa" aria-hidden="true" style={{ [p[0] < foto.ancho / 2 ? 'right' : 'left']: 8, backgroundImage: `url(${foto.url})`, backgroundSize: `${ancho * AUMENTO}px auto`, backgroundPosition: `${LUPA / 2 - p[0] * z * AUMENTO}px ${LUPA / 2 - p[1] * z * AUMENTO}px` }} />}
      </div>
      {!bien && <p className="error con-aire" role="alert">Así no se forma una hoja. Acomoda las esquinas.</p>}
    </Capa>
  );
}

// ---------------------------------------------------------------- 3. De qué carro es y cómo se llama

function Datos({ abierto: a, carro: deCapa, volver, alGuardar }: { abierto: Abierto; carro: string | undefined; volver: () => void; alGuardar: () => void }) {
  const auto = useAuto(), filas = useTienda((s) => s.filas), notas = useVigentes(), esPdf = 'pdf' in a;
  const carros = useMemo(() => [...filas.map((f) => ({ id: f.id, nombre: nombreCompleto(f.contenido.auto) })), ...notas.filter((e) => e.tipo === 'pedido_auto' && !filas.some((f) => f.id === idDePedido(e))).map((e) => ({ id: idDePedido(e), nombre: e.carro?.descripcion || 'Carro sin nombre' }))], [filas, notas]);
  const [carro, setCarro] = useState(deCapa ?? auto?.fila.id ?? OTRO), [otro, setOtro] = useState(''), [nombre, setNombre] = useState(() => (esPdf ? a.pdf.titulo : '') || (/^(img|image|foto|photo|screenshot|captura|pxl|whatsapp|scan)?[\s\d_.-]*(at [\d.\s]*)?(am|pm)?$/i.test(sinPunto(a.nombre)) ? '' : sinPunto(a.nombre)));
  const [idioma, setIdioma] = useState<Idioma | 'nose' | null>(null), [error, setError] = useState('');
  useEffect(() => {
    if (!esPdf) return;
    let vivo = true;
    void Promise.all(a.hojas.slice(0, 6).map((n) => a.pdf.texto(n))).then((t) => { const i = idiomaDe(t.join(' ')); if (vivo && i) setIdioma((ya) => ya ?? i); });
    return () => { vivo = false; };
  }, [a, esPdf]);
  const guardar = () => {
    if (carro === OTRO && !otro.trim()) { setError('Escribe qué carro es.'); return; }
    alGuardar();
    const titulo = nombre.trim() || (esPdf ? 'Diagrama' : 'Foto del diagrama');
    void guardarDiagrama({
      carro: carro === OTRO ? { nuevo: otro.trim() } : { id: carro }, archivo: a.nombre, ...(idioma && idioma !== 'nose' ? { idioma } : {}),
      hojas: esPdf ? a.hojas.map((n) => ({ titulo: a.hojas.length > 1 ? `${titulo}, hoja ${n}` : titulo, pagina: n, traer: () => a.pdf.hoja(n, 0) })) : [{ titulo, traer: () => enderezar(a.foto, a.esquinas, !a.pareja) }],
      alTerminar: () => (esPdf ? a.pdf.cerrar() : a.foto.imagen.close()),
    });
  };
  return (
    <Capa titulo="Agregar un diagrama" bajada={esPdf ? `${sinPunto(a.nombre)}, ${a.hojas.length === 1 ? `hoja ${a.hojas[0]}` : `${a.hojas.length} hojas`}` : 'Una foto'} pie={<div className="fila"><button className="btn" onClick={volver}>Atrás</button><button className="btn lleno ancho" onClick={guardar}>Guardar</button></div>}>
      <div className="formulario">
        <label className="campo-con-nombre"><b>De qué carro es</b>
          <select className="campo" value={carro} onChange={(e) => { setCarro(e.target.value); setError(''); }}>{carros.map((c) => <option key={c.id} value={c.id}>{c.nombre}{esPedido(c.id) ? ' (pedido)' : ''}</option>)}<option value={OTRO}>Otro carro</option></select></label>
        {carro === OTRO && <label className="campo-con-nombre"><b>Qué carro es</b><span className="gris">Modelo, año, motor y dónde se armó.</span><input className="campo" value={otro} onChange={(e) => { setOtro(e.target.value); setError(''); }} placeholder="Gol G4 2007 1.6, de Brasil" /></label>}
        <label className="campo-con-nombre"><b>Qué muestra</b><input className="campo" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Inyección" /></label>
        <div><b>En qué idioma están los colores</b><p className="gris">Mira cómo dice negro: <b>sw</b> es alemán, <b>PR</b> es portugués y <b>BLK</b> es inglés.</p>
          <Partes<Idioma | 'nose'> ancho que="En qué idioma están los colores" valor={idioma} opciones={[['de', 'Alemán'], ['pt', 'Portugués'], ['en', 'Inglés'], ['nose', 'No sé']]} elegir={setIdioma} /></div>
        {error && <p className="error" role="alert">{error}</p>}
      </div>
    </Capa>
  );
}
