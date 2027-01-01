import { useEffect, type ReactNode } from 'react';
import { carrosDe, conLista } from './dominio/laminas';
import { aniosAuto, nombreAuto } from './dominio/textos';
import { useAuto } from './estado/selectores';
import { cambiarTema, nav, useTienda, useVista } from './estado/tienda';
import type { Capa as DatosCapa, Pestana } from './estado/tipos';
import { Ajustes, Exportar } from './pantallas/Ajustes';
import { Buscador } from './pantallas/Buscador';
import { Carros } from './pantallas/Carros';
import { Circuito } from './pantallas/Circuito';
import { Computadora } from './pantallas/Computadora';
import { Corte } from './pantallas/Corte';
import { Ficha } from './pantallas/Ficha';
import { FormCarro, FormNota, FormPedido } from './pantallas/Formularios';
import { ElegirLamina } from './pantallas/Laminas';
import { MarcarZona } from './pantallas/MarcarZona';
import { Notas } from './pantallas/Notas';
import { NuevaEcu } from './pantallas/NuevaEcu';
import { NuevaLamina } from './pantallas/NuevaLamina';
import { Revision } from './pantallas/Revision';
import { Icono, type NombreIcono } from './pantallas/comunes/Icono';
import { Pregunta } from './pantallas/comunes/Pregunta';
import { PantallaAyuda } from './pantallas/comunes/Ayuda';

const PESTANAS: [Pestana, string, NombreIcono][] = [['carros', 'Carros', 'carros'], ['circuito', 'Circuito', 'circuito'], ['computadora', 'Computadora', 'computadora'], ['notas', 'Notas', 'notas']];
const PANTALLA: Record<Pestana, () => ReactNode> = { carros: () => <Carros />, circuito: () => <Circuito />, computadora: () => <Computadora />, notas: () => <Notas /> };

function QueCapa({ capa }: { capa: DatosCapa }): ReactNode {
  const auto = useAuto();
  switch (capa.tipo) {
    case 'buscador': return <Buscador inicial={capa.texto} />;
    case 'ayuda': return <PantallaAyuda tema={capa.tema} />;
    case 'ajustes': return <Ajustes />;
    case 'exportar': return <Exportar />;
    case 'pedido': return <FormPedido />;
    case 'nota': return <FormNota key={JSON.stringify(capa)} capa={capa} />;
    case 'nueva-ecu': return <NuevaEcu capa={capa} />;
    case 'lamina-nueva': return <NuevaLamina capa={capa} />;
    // Las que siguen necesitan un auto abierto.
    case 'laminas': return auto && <ElegirLamina />;
    case 'carro': return auto && <FormCarro />;
    case 'corte': return auto && <Corte key={JSON.stringify(capa.objetivo ?? null)} capa={capa} />;
    case 'revision': return auto && <Revision capa={capa} />;
    case 'zona': return auto && <MarcarZona capa={capa} />;
  }
}

export function App() {
  const { pestana, elegido, capa, circuito, modo, lamina } = useVista(), auto = useAuto();
  const { tema, aviso, ocupado, plataforma, versionNueva } = useTienda();
  const conFicha = Boolean(auto && elegido && (pestana === 'circuito' || pestana === 'computadora'));
  useEffect(() => { void plataforma.mantenerEncendida(conFicha || capa?.tipo === 'corte' || capa?.tipo === 'revision'); }, [conFicha, capa?.tipo, plataforma]);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape' && conFicha && !capa) nav.cerrarFicha(); if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!capa) nav.ir({ capa: { tipo: 'buscador' } }); } };
    addEventListener('keydown', tecla);
    return () => removeEventListener('keydown', tecla);
  }, [conFicha, capa]);

  const a = auto?.datos.auto, hoja = modo === 'lamina' && auto?.datos.laminas.find((l) => l.id === lamina), deQuien = hoja && conLista(auto!.datos.laminas) && carrosDe(hoja);
  // Si se elige de la lista grande, el título ya está encima del dibujo. Aquí va de qué carros es la hoja: si no es de este, se nota.
  const bajada = !a ? 'Taller' : pestana === 'circuito'
    ? (hoja ? deQuien ? `Para ${deQuien}` : hoja.titulo : modo === 'circuito' ? auto.datos.circuitos.find((c) => c.id === circuito)?.titulo : null) ?? aniosAuto(a)
    : aniosAuto(a);
  return (
    <div className="app" inert={Boolean(ocupado)}>
      <header className="cab" inert={Boolean(capa)}>
        <div><h1 className={a && pestana !== 'carros' && pestana !== 'notas' ? undefined : 'marca'}>{a && pestana !== 'carros' && pestana !== 'notas' ? nombreAuto(a) : 'Código Motor'}</h1><p>{pestana === 'carros' ? 'Carros del taller' : pestana === 'notas' ? 'Lo que anotaste' : bajada}</p></div>
        <button className="redondo" onClick={() => nav.ir({ capa: { tipo: 'buscador' } })} aria-label="Buscar"><Icono de="buscar" grueso={2.4} /></button>
        <button className="redondo" onClick={() => cambiarTema()} aria-label={`Pasar a pantalla ${tema === 'oscuro' ? 'clara' : 'oscura'}`}><Icono de="tema" /></button>
      </header>
      <main className={`cont ${conFicha ? 'con-ficha' : ''}`} inert={Boolean(capa)}>
        {auto?.aviso && (pestana === 'circuito' || pestana === 'computadora') && <div className="franja">{auto.aviso}</div>}
        {PANTALLA[pestana]()}
        {conFicha && <Ficha />}
      </main>
      <nav className="nav" aria-label="Pantallas" inert={Boolean(capa)}>
        {PESTANAS.map(([id, nombre, icono]) => (
          <button key={id} aria-current={pestana === id ? 'page' : undefined} onClick={() => { if (id !== pestana || elegido || capa) nav.irAPestana(id); }}>
            <Icono de={icono} />{nombre}{id === 'carros' && versionNueva && <span className="punto" aria-label="Hay una versión nueva" />}
          </button>
        ))}
      </nav>
      {capa && <QueCapa capa={capa} />}
      <div className="avisos" role="status" aria-live="polite">{aviso && <p key={aviso.id}>{aviso.texto}</p>}</div>
      {ocupado && <div className="ocupado" role="status">{ocupado}</div>}
      <Pregunta />
    </div>
  );
}

/** Si la app no pudo arrancar, dice qué pasó y cómo salvar lo guardado. */
export function Rota({ que }: { que: string }) {
  return (
    <div className="rota"><h1>La app no pudo abrir</h1><p>Ciérrala del todo y ábrela otra vez. Si sigue igual, no la desinstales: tus notas están adentro. Manda este texto a quien te la pasó.</p><pre>{que}</pre><button className="btn lleno" onClick={() => location.reload()}>Probar otra vez</button></div>
  );
}
