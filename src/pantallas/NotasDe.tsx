import { useMemo } from 'react';
import { NOMBRE_RESULTADO, NOMBRE_TIPO, datosDe, pruebaDe, sobreQue, verPropuesta, vigentes } from '../dominio/registro';
import { verMedida } from '../dominio/medir';
import { fechaCorta, horaCorta } from '../dominio/textos';
import type { Evento, Sobre } from '../dominio/tipos';
import { useNotasDe } from '../estado/selectores';
import { anular, useTienda } from '../estado/tienda';
import { Fotitos } from './comunes/Fotos';
import { Icono } from './comunes/Icono';

/** Una nota, con todo lo que tiene. */
export function Nota({ e, conSobre = true }: { e: Evento; conSobre?: boolean }) {
  const delPaquete = useTienda((s) => s.filas.find((f) => f.id === e.paquete?.id)?.contenido), de = e.paquete?.id;
  // Las otras notas solo hacen falta para el nombre de un diagrama que agregó él, o de un carro sin paquete.
  const eventos = useTienda((s) => (de && (e.sobre?.lamina || !delPaquete) ? s.eventos : null));
  const datos = useMemo(() => (eventos && de ? datosDe(de, delPaquete, vigentes(eventos)) : delPaquete), [eventos, de, delPaquete]);
  const sobre = conSobre ? sobreQue(e, datos) : '', prueba = pruebaDe(e, datos), propuesta = verPropuesta(e, datos);
  const carro = [e.carro?.descripcion, e.carro?.vin && `VIN ${e.carro.vin}`, e.carro?.sano === true && 'anda bien', e.carro?.sano === false && 'tiene falla'].filter(Boolean).join(', ');
  return (
    <article className="nota" data-tipo={e.tipo}>
      <header>
        <p><b>{NOMBRE_TIPO[e.tipo]}</b>{sobre && <span className="gris"> {sobre}</span>}</p>
        <button className="redondo chico" onClick={() => void anular(e)} aria-label="Quitar esta nota"><Icono de="borrar" /></button>
      </header>
      {prueba && <p>{prueba}</p>}
      {e.medicion && <p className="valor">{verMedida(e.medicion)}{e.medicion.resultado && <span className="gris"> {NOMBRE_RESULTADO[e.medicion.resultado]}</span>}</p>}
      {propuesta && <p>{propuesta.charAt(0).toUpperCase() + propuesta.slice(1)}.</p>}
      {e.texto && <p className="texto">{e.texto}</p>}
      <Fotitos rutas={e.fotos ?? []} />
      <p className="gris pie">{fechaCorta(e.fecha)}, {horaCorta(e.fecha)}{carro && `. ${carro}`}</p>
    </article>
  );
}

/** Lo que él anotó sobre esto, dentro de la ficha. Las medidas ya se ven arriba, en su prueba. */
export function NotasDe({ sobre }: { sobre: Sobre }) {
  const notas = useNotasDe(sobre).filter((e) => e.tipo !== 'medicion');
  if (!notas.length) return null;
  return <><h3>Lo que anotaste</h3>{notas.map((e) => <Nota key={e.id} e={e} conSobre={false} />)}</>;
}
