// El botón «?» y la ventana que explica un término difícil, en palabras simples.
import { hayAyuda, verAyuda, type Tema } from '../../dominio/glosario';
import { nav } from '../../estado/tienda';
import { Capa } from './Capa';

/** Un «?» chico al lado de una palabra difícil. Si no hay explicación de ese término, no aparece. */
export function Ayuda({ tema, que }: { tema: Tema; que?: string }) {
  if (!hayAyuda(tema)) return null;
  const titulo = que ?? verAyuda(tema)!.titulo;
  return (
    <button
      type="button"
      className="ayuda"
      aria-label={`Qué es: ${titulo}`}
      onClick={(e) => { e.stopPropagation(); nav.ir({ capa: { tipo: 'ayuda', tema } }); }}
    >?</button>
  );
}

/** La ventana que se abre al tocar un «?». */
export function PantallaAyuda({ tema }: { tema: string }) {
  const a = verAyuda(tema);
  if (!a) return <Capa titulo="Ayuda"><p>No hay una explicación para esto todavía.</p></Capa>;
  return (
    <Capa titulo={a.titulo} bajada="Qué quiere decir">
      <div className="ayuda-texto">
        <p>{a.texto}</p>
        {a.mas?.map((m, i) => <p key={i} className="gris">{m}</p>)}
      </div>
    </Capa>
  );
}
