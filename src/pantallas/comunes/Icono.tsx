// Íconos de trazo. Los de estado se distinguen por forma, no por color.
import type { ReactNode } from 'react';

const TRAZOS = {
  // pestañas
  carros: <><path d="M3 13l2-6h14l2 6v5H3z" /><circle cx="7.5" cy="18" r="2" /><circle cx="16.5" cy="18" r="2" /></>,
  circuito: <><circle cx="5" cy="5" r="2.5" /><circle cx="19" cy="19" r="2.5" /><path d="M7.5 5H15v14h1.5" /></>,
  computadora: <><rect x="5" y="5" width="14" height="14" rx="1.5" /><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3" /></>,
  notas: <path d="M5 3h14v18H5zM9 8h6M9 12h6M9 16h3" />,
  // acciones
  buscar: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.500 15.500 21 21" /></>,
  tema: <><circle cx="12" cy="12" r="8.500" /><path d="M12 3.500a8.500 8.500 0 0 1 0 17z" fill="currentColor" /></>,
  cerrar: <path d="M5 5l14 14M19 5 5 19" />,
  volver: <path d="M15 4 7 12l8 8" />,
  seguir: <path d="m9 4 8 8-8 8" />,
  desplegar: <path d="m5 9 7 7 7-7" />,
  mas: <path d="M12 5v14M5 12h14" />,
  menos: <path d="M5 12h14" />,
  todo: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
  camara: <><path d="M3 7.500h4.500L9 5h6l1.500 2.500H21V19H3z" /><circle cx="12" cy="13" r="3.500" /></>,
  galeria: <><rect x="3" y="4.500" width="18" height="15" rx="1.500" /><path d="m3 16 5-5 4.500 4.500L15 13l6 5.500" /><circle cx="15.500" cy="9" r="1.500" /></>,
  codigo: <path d="M4 5v14M7.500 5v14M11 5v14M13 5v14M17 5v14M20 5v14" />,
  linterna: <path d="M8 3h8v3l-2 4v11h-4V10L8 6zM8 6h8" />,
  mandar: <path d="M12 15V3.500M7.500 8 12 3.500 16.500 8M5 13v7.500h14V13" />,
  abrir: <path d="M12 3.500V15M7.500 10.500 12 15l4.500-4.500M5 13v7.500h14V13" />,
  ajustes: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2.200" /><circle cx="9" cy="17" r="2.200" /></>,
  borrar: <path d="M4 6.500h16M9 6V3.500h6V6M6.500 6.500 7.500 20.500h9l1-14M10 10.500v6M14 10.500v6" />,
  tilde: <path d="m4.500 12.500 5 5L19.500 7" />,
  marcar: <path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M9 12h6M12 9v6" />,
  // peligro y estados
  peligro: <><path d="M12 3 2 21h20z" /><path d="M12 10v5M12 17.500v.6" /></>,
  medido: <><circle cx="12" cy="12" r="9.500" /><path d="m7.200 12.500 3.400 3.400L17 8.400" /></>,
  con_fuente: <><path d="M5 3h9.500L19 7.500V21H5z" /><path d="M8.500 11.500h7M8.500 15.500h7" /></>,
  sin_verificar: <circle cx="12" cy="12" r="9.500" strokeDasharray="3.700 3.770" />,
  contradictorio: <path d="M5 9h14M5 15h14M15.500 3.500l-7 17" />,
  no_encontrado: <path d="M5 12h14" />,
} satisfies Record<string, ReactNode>;

export type NombreIcono = keyof typeof TRAZOS;

export function Icono({ de, grueso = 2 }: { de: NombreIcono; grueso?: number }) {
  return (
    <svg className="icono" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={grueso} strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      {TRAZOS[de]}
    </svg>
  );
}
