import { useEffect, useState } from 'react';
import { fechaCorta, horaCorta, tamano } from '../dominio/textos';
import { resumen } from '../dominio/registro';
import { avisar, buscarVersion, cambiarTema, exportar, ponerNombre, respaldar, useTienda } from '../estado/tienda';
import { BotonAbrir } from './Carros';
import { Capa } from './comunes/Capa';
import { Partes, Plegado, plural } from './comunes/datos';
import { Icono } from './comunes/Icono';

export function Ajustes() {
  const { ajustes, tema, plataforma, protegido, queda, eventos, filas, versionNueva } = useTienda(), [nombre, setNombre] = useState(ajustes.nombre), [uso, setUso] = useState<number | null>(null);
  useEffect(() => { void navigator.storage?.estimate?.().then((e) => setUso(e.usage ?? null), () => {}); }, []);
  const guardado = !queda ? 'Esta vista previa no guarda: al cerrar se pierde.' : protegido ? 'El sistema prometió no borrar lo guardado.' : 'El sistema podría borrar lo guardado si se queda sin lugar. Haz copias seguido.';
  return (
    <Capa titulo="Ajustes">
      <div className="formulario">
        <label className="campo-con-nombre"><b>Tu nombre</b><span className="gris">Va al lado de los datos que confirmas.</span><input className="campo" value={nombre} onChange={(e) => setNombre(e.target.value)} onBlur={() => void ponerNombre(nombre)} autoComplete="given-name" /></label>
        <div><b>Pantalla</b><Partes ancho que="Pantalla" valor={tema} opciones={[['claro', 'Clara'], ['oscuro', 'Oscura']]} elegir={cambiarTema} /></div>
        <h3>Copia de seguridad</h3>
        <p>{plataforma.respaldar ? `${plataforma.copiaCada > 1 ? `Cada ${plataforma.copiaCada} notas, y al salir,` : 'Después de cada nota,'} la app guarda sola una copia de tus notas y fotos en Documentos.` : 'Aquí no hay copia automática. Exporta las notas seguido y guarda ese archivo.'}</p>
        <p className="gris">{ajustes.copia ? `Última copia: ${fechaCorta(ajustes.copia.fecha)}, ${horaCorta(ajustes.copia.fecha)}, en ${ajustes.copia.donde}.` : 'Todavía no hay ninguna copia.'}{ajustes.notasSinCopia ? ` ${ajustes.copia ? 'Desde entonces hay' : 'Tienes'} ${plural(ajustes.notasSinCopia, 'nota sin copiar', 'notas sin copiar')}.` : ''}</p>
        <button className="btn ancho" disabled={!eventos.length} onClick={() => void (plataforma.respaldar ? respaldar(true) : exportar())}>Hacer una copia ahora</button>
        <BotonAbrir texto="Recuperar una copia" />
        <h3>Lo que hay guardado</h3>
        <p>{plural(filas.length, 'carro', 'carros')}, {plural(eventos.length, 'nota', 'notas')}{uso ? `, ${tamano(uso)} en total` : ''}. {guardado}</p>
        <h3>La app</h3>
        <p>Versión {__VERSION__}{__CANAL__ ? ` (${__CANAL__})` : ''}. {versionNueva ? `Hay una más nueva: la ${versionNueva.version}.` : ''}</p>
        {plataforma.nombre === 'web' ? <p className="gris">{__CANAL__ ? 'Es para probar y mostrar. La que se instala abre también sin internet.' : 'La web se actualiza sola cuando hay internet.'}</p> : __URL_VERSION__ ? <button className="btn ancho" onClick={() => void buscarVersion(true)}>Ver si hay una versión nueva</button> : <p className="gris">Esta copia no avisa cuando hay una versión nueva.</p>}
        {versionNueva && <button className="btn lleno ancho" onClick={() => void plataforma.abrirEnlace(versionNueva.enlace)}>Bajar la {versionNueva.version}</button>}
        <p className="gris">Funciona sin internet y no manda nada a ningún lado. Solo consulta si hay una versión nueva.</p>
        <Plegado titulo="Programas libres que usa la app"><Licencias /></Plegado>
      </div>
    </Capa>
  );
}

/** El archivo lo arma scripts/licencias.mjs y viaja con la app. */
function Licencias() {
  const [texto, setTexto] = useState('');
  useEffect(() => {
    let vivo = true;
    void fetch('./licencias.txt').then((r) => (r.ok && !r.headers.get('content-type')?.includes('html') ? r.text() : '')).catch(() => '').then((t) => { if (vivo) setTexto(t || 'La lista viene con la app instalada. En esta vista previa no está.'); });
    return () => { vivo = false; };
  }, []);
  return <pre translate="no">{texto || 'Abriendo…'}</pre>;
}

export function Exportar() {
  const eventos = useTienda((s) => s.eventos), filas = useTienda((s) => s.filas), equipo = useTienda((s) => s.plataforma.equipo), [ahora] = useState(() => new Date().toISOString());
  const texto = resumen(eventos, (id) => filas.find((f) => f.id === id)?.contenido, ahora), fotos = new Set(eventos.flatMap((e) => e.fotos ?? [])).size;
  return (
    <Capa titulo="Exportar para la IA" bajada="Esto es lo que va en el archivo. Léelo antes de mandarlo." pie={<button className="btn lleno ancho" disabled={!eventos.length} onClick={() => void exportar()}><Icono de="mandar" />{equipo === 'telefono' ? 'Mandar el archivo' : 'Guardar el archivo'}</button>}>
      <p>Sale todo el registro{fotos ? ` con ${plural(fotos, 'foto', 'fotos')}` : ''}. Quien lo recibe descarta lo que ya procesó, así que puedes mandarlo cuantas veces quieras.</p>
      <button className="btn con-aire" onClick={() => void navigator.clipboard?.writeText(texto).then(() => avisar('Texto copiado.'), () => avisar('Aquí no se puede copiar.'))}>Copiar el texto</button>
      <pre>{texto}</pre>
    </Capa>
  );
}
