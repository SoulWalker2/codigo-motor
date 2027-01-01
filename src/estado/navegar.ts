// Ir y volver. La app lleva su propia pila de pantallas; el navegador solo avisa cuando alguien toca «atrás».
import type { Elegido, Pestana, Vista } from './tipos';

export const VISTA_INICIAL: Vista = { pestana: 'carros', circuito: null, lamina: null, modo: 'circuito', ecu: null, ecuModo: 'pines', elegido: null, capa: null };

interface Pila { leer(): Vista[]; poner(pila: Vista[]): void }

export function crearNavegacion({ leer, poner }: Pila) {
  let conHistorial = false;
  let despues: (() => void) | null = null;
  const arriba = () => leer().at(-1)!;
  const recortar = (largo: number) => {
    if (leer().length > largo) poner(leer().slice(0, Math.max(1, largo)));
    const hacer = despues; despues = null; hacer?.();
  };

  /** Saca `n` pantallas. Devuelve false si ya no hay a dónde volver. */
  const volver = (n = 1): boolean => {
    const largo = leer().length;
    if (largo <= 1) return false;
    const cuantas = Math.min(n, largo - 1);
    if (conHistorial) history.go(-cuantas); else recortar(largo - cuantas);
    return true;
  };

  /** Cambia la pantalla actual sin agregar un paso atrás. */
  const cambiar = (c: Partial<Vista>) => poner([...leer().slice(0, -1), { ...arriba(), ...c }]);

  const ir = (c: Partial<Vista>) => {
    poner([...leer(), { ...arriba(), ...c }]);
    if (conHistorial) history.pushState({ n: leer().length }, '');
  };

  /** Las cuatro pestañas no se apilan: «atrás» desde cualquiera sale de la app. La ficha sí, así «atrás» la cierra. */
  const irAPestana = (pestana: Pestana, mas: Partial<Vista> = {}) => {
    // La lámina que se estaba viendo sigue siendo esa al volver, aunque se haya abierto desde la lista.
    const { elegido = null, ...resto } = mas, { lamina, modo } = arriba();
    const hacer = () => { cambiar({ lamina, modo, pestana, capa: null, elegido: null, ...resto }); if (elegido) ir({ elegido }); };
    const sobran = leer().length - 1;
    if (!sobran) return hacer();
    despues = hacer;
    volver(sobran);
  };

  return {
    volver, cambiar, ir, irAPestana,
    /** Conecta el «atrás» del navegador. En una vista previa puede estar prohibido: entonces no se usa. */
    conectarHistorial() {
      try {
        history.replaceState({ n: 1 }, '');
        addEventListener('popstate', (e) => recortar((e.state as { n?: number } | null)?.n ?? 1));
        conHistorial = true;
      } catch { conHistorial = false; }
    },
    /** Abre una lámina, o pasa de una a otra. Si se vino de la lista que ocupa toda la pantalla, «atrás» vuelve a ella. */
    verLamina(lamina: string) {
      if (arriba().pestana !== 'circuito') return irAPestana('circuito', { modo: 'lamina', lamina });
      const pila = leer(), limpia = { modo: 'lamina', lamina, elegido: null, capa: null } as const;
      let n = 0;
      while (n < pila.length - 1 && (pila[pila.length - 1 - n]!.elegido || pila[pila.length - 1 - n]!.capa)) n++;
      const hacer = () => { if (arriba().lamina) cambiar(limpia); else ir(limpia); };
      if (!n) return hacer();
      despues = hacer;
      volver(n);
    },
    elegir(nuevo: Elegido) {
      const a = arriba(), ya = a.elegido, desde = ya?.tipo === 'pin' ? ya.desde : ya?.tipo === 'linea' || ya?.tipo === 'texto' ? ya : undefined;
      // Ver un pin desde su cable no apaga el cable.
      const elegido = nuevo.tipo === 'pin' && desde ? { ...nuevo, desde } : nuevo;
      if (a.capa === null && JSON.stringify(ya) === JSON.stringify(elegido)) return;
      ir({ elegido, capa: null });
    },
    /** La X de la ficha cierra todas las que se abrieron en cadena, no solo la última. */
    cerrarFicha() {
      const pila = leer();
      let n = 0;
      while (n < pila.length - 1 && pila[pila.length - 1 - n]!.elegido) n++;
      if (n && !pila[pila.length - 1 - n]!.elegido) volver(n); else cambiar({ elegido: null });
    },
    /** Vuelve a lo que había debajo, que puede ser otra pantalla de estas. */
    cerrarCapa() { if (!volver()) cambiar({ capa: null }); },
  };
}
