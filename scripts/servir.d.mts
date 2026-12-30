export function servir(carpeta: string | (() => string), puerto?: number, ruta?: string): Promise<{ puerto: number; cerrar(): Promise<void> }>;
