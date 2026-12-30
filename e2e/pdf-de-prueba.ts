// Un PDF hecho a mano, con un diagrama inventado al estilo de los de Volkswagen: cables de arriba abajo con el grueso y el color
// en el medio, conectores «T80/12», la regla de pistas abajo y la leyenda. Tres hojas: un índice y dos de diagrama.

const ANCHO = 842, ALTO = 595;
const n = (x: number) => String(Math.round(x * 100) / 100);

class Hoja {
  private s: string[] = [];
  linea(x1: number, y1: number, x2: number, y2: number, g = 1) { this.s.push(`${n(g)} w ${n(x1)} ${n(ALTO - y1)} m ${n(x2)} ${n(ALTO - y2)} l S`); }
  caja(x: number, y: number, w: number, h: number, g = 1.2) { this.s.push(`${n(g)} w ${n(x)} ${n(ALTO - y - h)} ${n(w)} ${n(h)} re S`); }
  texto(t: string, x: number, y: number, tam = 8, medio = false) {
    const suyo = t.replace(/[\\()]/g, '\\$&').replaceAll('–', '\\226'), ancho = t.length * tam * 0.5;
    this.s.push(`BT /F1 ${tam} Tf ${n(medio ? x - ancho / 2 : x)} ${n(ALTO - y)} Td (${suyo}) Tj ET`);
  }
  /** De costado, de abajo hacia arriba. */
  parado(t: string, x: number, y: number, tam = 8) { this.s.push(`BT /F1 ${tam} Tf 0 1 -1 0 ${n(x)} ${n(ALTO - y)} Tm (${t}) Tj ET`); }
  /** Un cable de arriba abajo, cortado por su grueso y su color. */
  cable(x: number, y1: number, y2: number, grueso: string, color: string) {
    const m = (y1 + y2) / 2;
    this.linea(x, y1, x, m - 11); this.linea(x, m + 11, x, y2);
    this.texto(grueso, x, m - 1.5, 7, true); this.texto(color, x, m + 7, 7, true);
  }
  pistas(desde: number, x0: number, paso: number) { this.linea(30, 520, 812, 520, 2); for (let i = 0; i < 14; i++) this.texto(String(desde + i), x0 + i * paso, 532, 8, true); }
  /** El recuadro que dice en qué pista sigue. */
  sigue(pista: number, x: number, y: number) { this.caja(x - 9, y, 18, 12, 0.8); this.texto(String(pista), x, y + 9, 8, true); }
  toString() { return this.s.join('\n'); }
}

export const X = (i: number): number => 70 + i * 54;

function hojas(): Hoja[] {
  const indice = new Hoja();
  indice.texto('Golf 1.6 – Esquemas elétricos', 60, 80, 20);
  indice.texto('Injeção eletrônica: folhas 2 e 3', 60, 120, 12);

  const a = new Hoja();
  a.caja(50, 60, 740, 70, 2); a.texto('J220', 400, 100, 14);
  // T80/8 va a G28. T80/12 sigue en la otra hoja, en la pista 19. T80/14 va a N30.
  for (const [i, pin, g, c, hasta] of [[1, 8, '0,35', 'sw/ge', 360], [4, 12, '0,5', 'ro/sw', 400], [8, 14, '0,5', 'br/bl', 360]] as const) {
    a.texto(`T80/${pin}`, X(i) + 4, 144, 7.5); a.cable(X(i), 130, hasta, g, c);
  }
  a.caja(X(1) - 22, 360, 44, 40); a.texto('G28', X(1) + 26, 385, 10); a.texto('1', X(1) + 3, 356, 6);
  a.sigue(19, X(4), 400);
  a.caja(X(8) - 22, 360, 44, 40); a.texto('N30', X(8) + 26, 385, 10); a.texto('2', X(8) + 3, 356, 6);
  a.pistas(1, X(0), 54);
  a.texto('G28 – Engine speed sender', 60, 552, 8); a.texto('J220 – Motronic control unit, in plenum chamber', 60, 563, 8); a.texto('N30 – Injector, cylinder 1', 60, 574, 8);
  a.parado('97-26883', 826, 580, 6);

  const b = new Hoja();
  // En la pista 19 llega el cable que viene de la 5.
  b.sigue(5, X(4), 60); b.cable(X(4), 72, 300, '0,5', 'ro/sw');
  b.caja(X(4) - 30, 300, 60, 40); b.texto('J17', X(4) + 36, 325, 10);
  b.cable(X(9), 90, 300, '1,0', 'br'); b.caja(X(9) - 20, 300, 40, 30); b.texto('G6', X(9) + 26, 318, 10); b.texto('31', X(9), 86, 8, true);
  b.pistas(15, X(0), 54);
  b.texto('J17 – Fuel pump relay', 60, 552, 8); b.texto('G6 – Fuel pump', 60, 563, 8);
  return [indice, a, b];
}

/** El archivo, sin comprimir. La letra es una de las que el PDF no trae adentro: la pone quien lo abre. */
export function pdfDePrueba(): Buffer {
  const paginas = hojas(), partes = ['<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Count ${paginas.length} /Kids [${paginas.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}] >>`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'];
  paginas.forEach((p, i) => {
    const dentro = Buffer.from(String(p), 'latin1');
    partes.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ANCHO} ${ALTO}] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`, `<< /Length ${dentro.length} >>\nstream\n${dentro.toString('latin1')}\nendstream`);
  });
  let salida = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
  const lugares = partes.map((p, i) => { const l = salida.length; salida += `${i + 1} 0 obj\n${p}\nendobj\n`; return l; }), xref = salida.length;
  salida += `xref\n0 ${partes.length + 1}\n0000000000 65535 f \n${lugares.map((l) => `${String(l).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${partes.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(salida, 'latin1');
}
