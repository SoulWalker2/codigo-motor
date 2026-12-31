import { Component, StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/b612/latin-400.css';
import '@fontsource/b612/latin-700.css';
import '@fontsource/b612-mono/latin-700.css';
import './estilos/app.css';
import { App, Rota } from './App';
import { arrancar, useTienda } from './estado/tienda';

class Red extends Component<{ children: ReactNode }, { error: string | null }> {
  override state = { error: null as string | null };
  static getDerivedStateFromError(e: unknown) { return { error: String((e as Error)?.stack ?? e) }; }
  override render() { return this.state.error ? <Rota que={this.state.error} /> : this.props.children; }
}

function Inicio() {
  const listo = useTienda((s) => s.listo), roto = useTienda((s) => s.roto);
  return roto ? <Rota que={roto} /> : listo ? <App /> : <p className="abriendo">Abriendo…</p>;
}

document.documentElement.dataset.tema = useTienda.getState().tema;
void arrancar();
createRoot(document.getElementById('app')!).render(<StrictMode><Red><Inicio /></Red></StrictMode>);
