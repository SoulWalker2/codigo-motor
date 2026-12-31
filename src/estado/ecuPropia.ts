// Las computadoras que cargó él desde el teléfono. Viajan en una nota hasta que vuelven en un paquete.
import type { Cara, Evento } from '../dominio/tipos';

export type SiNoNoSe = 'sí' | 'no' | '';
export interface PiezaPropia {
  id: string; x: number; y: number; w: number; h: number;
  que_es: string; marcado?: string; para_que_sirve?: string;
  hay_repuesto?: SiNoNoSe; conviene_cambiarla?: SiNoNoSe; hay_que_reprogramar?: SiNoNoSe;
}
export interface EcuPropia {
  marca: string;
  familia: string;
  numeros: string[];
  medidas_mm?: { ancho: number; alto: number; fondo: number };
  fotos: Partial<Record<Cara, string>>;
  placa: { cara: string; imagen: string; piezas: PiezaPropia[] }[];
}

export const ECU_VACIA: EcuPropia = { marca: '', familia: '', numeros: [], fotos: {}, placa: [] };

export function ecuDe(e: Evento): EcuPropia | null {
  const p = e.propuesta as { campo?: string; valor?: Partial<EcuPropia> } | null | undefined;
  return p?.campo === 'ecu' && p.valor ? { ...ECU_VACIA, ...p.valor } : null;
}

export const fotosDeEcu = (e: EcuPropia): string[] => [...Object.values(e.fotos), ...e.placa.map((l) => l.imagen)].filter((x): x is string => Boolean(x));

export function ecusPropias(notas: Evento[], auto: string | null): { evento: Evento; ecu: EcuPropia }[] {
  return notas.flatMap((evento) => { const ecu = ecuDe(evento); return ecu && (!evento.sobre?.auto || evento.sobre.auto === auto) ? [{ evento, ecu }] : []; }).reverse();
}
