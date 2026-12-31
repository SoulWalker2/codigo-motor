// De los textos sueltos de un PDF, o de los que leyó el teléfono, a la lista que se guarda con la lámina.
// No importa nada: así también la usa herramientas/textos-pdf.mjs, sin compilar.

/** Un texto y su rectángulo, en partes de la imagen (0 a 1). `v`: está escrito de costado. */
export interface TextoLamina { t: string; x: number; y: number; w: number; h: number; v?: 1 }
/** Como sale del PDF o del teléfono: en píxeles de la imagen. */
export interface TextoSuelto { t: string; x: number; y: number; ancho: number; alto: number; v: boolean }

/** Una hoja grande trae unos cientos. Más que esto es un texto corrido, y no sirve para buscar. */
const MAXIMO = 3000, LARGO = 120;

/** Dónde queda en la imagen un texto del PDF. `m` dice dónde empieza su renglón, para qué lado va y de qué tamaño es la letra. */
export function enLaHoja(t: string, m: number[], largo: number): TextoSuelto {
  const [a, b, c, d, e, f] = m as [number, number, number, number, number, number], alto = Math.hypot(c, d) || Math.hypot(a, b), giro = Math.atan2(b, a), ux = Math.cos(giro), uy = Math.sin(giro);
  // Desde el renglón, la letra sube unas tres cuartas partes de su tamaño y baja un poco.
  const puntas = [[0, 0.76], [0, -0.16], [largo, 0.76], [largo, -0.16]].map(([u, v]) => [e + ux * u! + uy * v! * alto, f + uy * u! - ux * v! * alto] as const);
  const xs = puntas.map((p) => p[0]), ys = puntas.map((p) => p[1]), x = Math.min(...xs), y = Math.min(...ys);
  return { t, x, y, ancho: Math.max(...xs) - x, alto: Math.max(...ys) - y, v: Math.abs(uy) > 0.7 };
}

/**
 * Junta los pedazos que son un mismo texto: hay PDF que traen «J» y «220» por separado.
 * Devuelve los rectángulos en partes de la imagen y redondeados, porque van adentro de una nota y tienen que pesar poco.
 */
export function armarTextos(sueltos: TextoSuelto[], ancho: number, alto: number): TextoLamina[] {
  // De costado se lee de abajo hacia arriba: se lo trata igual que a uno derecho, mirando la hoja girada.
  const derecho = (t: TextoSuelto) => (t.v ? { t: t.t, a: -t.y - t.alto, b: -t.y, c: t.x + t.ancho / 2, g: t.ancho } : { t: t.t, a: t.x, b: t.x + t.ancho, c: t.y + t.alto / 2, g: t.alto });
  const salida: TextoLamina[] = [], r = (n: number) => Math.round(Math.max(0, Math.min(1, n)) * 1e4) / 1e4;
  for (const v of [false, true]) {
    const filas = sueltos.filter((t) => t.v === v && t.t.trim()).map(derecho).sort((p, q) => p.a - q.a), abiertos: typeof filas = [];
    for (const t of filas) {
      const antes = abiertos.find((o) => Math.abs(o.c - t.c) < Math.min(o.g, t.g) * 0.4 && Math.max(o.g, t.g) < Math.min(o.g, t.g) * 1.5 && t.a - o.b < o.g * 0.4 && t.a - o.b > -o.g * 0.3);
      if (antes) { antes.t += t.a - antes.b > antes.g * 0.16 ? ` ${t.t}` : t.t; antes.b = Math.max(antes.b, t.b); } else abiertos.push({ ...t });
    }
    for (const { t, a, b, c, g } of abiertos) {
      const limpio = t.trim().replace(/\s+/g, ' ').slice(0, LARGO);
      const [x, y, w, h] = v ? [c - g / 2, -b, g, b - a] : [a, c - g / 2, b - a, g];
      if (limpio && w > 0 && h > 0) salida.push({ t: limpio, x: r(x / ancho), y: r(y / alto), w: r(w / ancho), h: r(h / alto), ...(v ? { v: 1 as const } : {}) });
    }
  }
  return salida.sort((p, q) => p.y - q.y || p.x - q.x).slice(0, MAXIMO);
}
