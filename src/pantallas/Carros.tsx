// Los autos cargados, lo que le falta a cada uno y los que pidió.
import { useMemo, useRef } from 'react';
import { huecos, paraArmarPerfil, resumenConfianza } from '../dominio/falta';
import { idDePedido, laminasPropias } from '../dominio/laminaPropia';
import { enDuda, revisados } from '../dominio/revision';
import { fechaCorta, enLista, tamano } from '../dominio/textos';
import type { FilaPaquete } from '../datos/base';
import { useVigentes } from '../estado/selectores';
import { abrirAuto, agregarDiagrama, cargarEjemplos, importar, nav, quitarAuto, revisarAuto, useTienda, usarAnterior } from '../estado/tienda';
import { Icono } from './comunes/Icono';
import { plural } from './comunes/datos';
import { Nota } from './NotasDe';

/** Abre un .vwpack, un .vwnotas o un diagrama. No filtra por extensión: Android no las conoce y las mostraría en gris. */
export function BotonAbrir({ lleno, texto = 'Abrir un archivo' }: { lleno?: boolean; texto?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  return <>
    <button className={`btn ancho ${lleno ? 'lleno' : ''}`} onClick={() => ref.current?.click()}><Icono de="abrir" />{texto}</button>
    <input ref={ref} type="file" hidden data-prueba="abrir-archivo" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void importar(f); }} />
  </>;
}

function Tarjeta({ fila }: { fila: FilaPaquete }) {
  const { manifest: m, auto: a, ...resto } = fila.contenido, anterior = useTienda((s) => s.conAnterior[fila.id]), abierto = useTienda((s) => s.auto?.fila.id === fila.id);
  const falta = a.falta, mas = huecos({ manifest: m, auto: a, ...resto });
  const notas = useVigentes(), lugar = useTienda((s) => s.ajustes.ensamblado[fila.id]) ?? a.ensamblado[0]?.id ?? null, vistos = useMemo(() => revisados(notas, fila), [notas, fila]);
  const enDudaYSinVer = resto.circuitos.flatMap((c) => c.cables).filter((k) => !vistos.has(k.id) && enDuda(k, lugar)).length;
  return (
    <article className="tarjeta" data-auto={fila.id}>
      <h2>{a.marca} {a.modelo} {a.generacion}</h2>
      <p className="gris">{a.motor.nombre}{a.motor.familia ? ` ${a.motor.familia}` : ''}, {a.anio_desde === a.anio_hasta ? a.anio_desde : `${a.anio_desde} a ${a.anio_hasta}`}. Armado en {enLista(a.ensamblado.map((e) => e.pais), 'o')}</p>
      <p className={`confianza ${m.ficticio ? 'inventado' : ''}`}>{m.ficticio ? 'Auto inventado, para practicar. No midas con estos datos.' : resumenConfianza(fila.conteo, fila.contenido)}</p>
      <button className="btn lleno ancho" onClick={() => void abrirAuto(fila.id)}>{abierto ? 'Seguir con este' : 'Abrir'}</button>
      {enDudaYSinVer > 0 && <button className="btn ancho" onClick={() => void revisarAuto(fila.id)}>Comparar con el diagrama ({plural(enDudaYSinVer, 'cable', 'cables')})</button>}
      {(falta.length > 0 || mas.length > 0) && (
        <details><summary>Falta: {plural(falta.length || mas.length, 'cosa', 'cosas')}</summary>
          {falta.length > 0 && <ul className="lista">{falta.map((f) => <li key={f.que}>{f.que}. {f.como_conseguirlo && <span className="gris">{f.como_conseguirlo}</span>}</li>)}</ul>}
          {mas.length > 0 && <p className="gris con-aire">En los datos hay: {enLista(mas)}.</p>}
        </details>
      )}
      <details><summary className="suave">Versión {fila.version}, {tamano(fila.tamano)}</summary>
        {!!m.novedades?.length && <ul className="lista">{m.novedades.map((n) => <li key={n}>{n}</li>)}</ul>}
        <p className="gris con-aire">Abierto el {fechaCorta(fila.instalado)}.</p>
        <div className="botonera">
          {anterior && <button className="btn" onClick={() => void usarAnterior(fila.id)}>Usar la versión {anterior}</button>}
          <button className="btn" onClick={() => void quitarAuto(fila.id)}>Quitar este auto</button>
        </div>
      </details>
    </article>
  );
}

export function Carros() {
  const filas = useTienda((s) => s.filas), notas = useVigentes(), pedidos = notas.filter((e) => e.tipo === 'pedido_auto' && !filas.some((f) => f.id === idDePedido(e))).reverse();
  const nueva = useTienda((s) => s.versionNueva), plataforma = useTienda((s) => s.plataforma);
  return (
    <section className="vista"><div className="hoja">
      {nueva && (
        <div className="tarjeta novedad"><h2>Hay una versión nueva de la app: {nueva.version}</h2>
          {!!nueva.novedades.length && <ul className="lista">{nueva.novedades.map((n) => <li key={n}>{n}</li>)}</ul>}
          <button className="btn lleno ancho" onClick={() => void plataforma.abrirEnlace(nueva.enlace)}>Bajarla{nueva.tamano ? ` (${tamano(nueva.tamano)})` : ''}</button>
          <p className="gris con-aire">Instálala encima de esta. Tus notas quedan como están.</p></div>
      )}
      {filas.map((f) => <Tarjeta key={f.clave} fila={f} />)}
      {!filas.length && (
        <div className="tarjeta"><h2>Todavía no hay carros</h2><p>Cuando te manden un archivo de un carro por WhatsApp, guárdalo y ábrelo desde aquí.</p>
          <BotonAbrir lleno /><button className="btn ancho" onClick={() => void cargarEjemplos()}>Cargar los de ejemplo</button></div>
      )}
      <button className="btn ancho" onClick={() => nav.ir({ capa: { tipo: 'pedido' } })}><Icono de="mas" />Llega un carro nuevo</button>
      <button className="btn ancho" onClick={() => agregarDiagrama()}><Icono de="circuito" />Abrir un diagrama, en PDF o en foto</button>
      {!!filas.length && <BotonAbrir />}
      {!!pedidos.length && <><h2>Los que pediste</h2>
        {pedidos.map((e) => {
          const id = idDePedido(e), diagramas = laminasPropias(notas, id).length;
          return <div key={e.id}><Nota e={e} />
            <div className="tarjeta pegada">
              <div className="fila">{diagramas > 0 && <button className="btn lleno ancho" onClick={() => void abrirAuto(id)}>Abrir</button>}
                <button className="btn ancho" onClick={() => nav.ir({ capa: { tipo: 'lamina-nueva', carro: id } })}><Icono de="mas" />{diagramas ? 'Otro diagrama' : 'Agregar su diagrama'}</button></div>
              <p><b>Para armar su perfil hace falta:</b></p>
              <ul className="tildes">{paraArmarPerfil(e, diagramas).map((x) => <li key={x.que} className={x.listo ? 'listo' : ''}><Icono de={x.listo ? 'tilde' : 'menos'} grueso={2.6} />{x.que}</li>)}</ul>
              <p className="gris con-aire">Exporta las notas y mándalas. El carro vuelve en un archivo.</p></div>
          </div>;
        })}</>}
      <button className="btn ancho" onClick={() => nav.ir({ capa: { tipo: 'ajustes' } })}><Icono de="ajustes" />Ajustes y copia de seguridad</button>
    </div></section>
  );
}
