// Las fotos del teléfono pesan 5 MB o más. Se achican antes de guardarlas para que el archivo de notas se pueda mandar.
const LADO = 1800;

export async function achicar(original: Blob, lado = LADO): Promise<Blob> {
  try {
    const img = await createImageBitmap(original, { imageOrientation: 'from-image' });
    const f = Math.min(1, lado / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * f));
    c.height = Math.max(1, Math.round(img.height * f));
    const x = c.getContext('2d')!;
    x.fillStyle = '#fff';
    x.fillRect(0, 0, c.width, c.height);
    x.drawImage(img, 0, 0, c.width, c.height);
    img.close();
    const jpg = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.82));
    if (jpg) return jpg;
  } catch (e) { console.warn('No se pudo achicar la foto', e); }
  throw new Error('Esa foto no se puede abrir. Prueba con otra, o saca la foto desde aquí.');
}

export async function medidas(b: Blob): Promise<{ ancho: number; alto: number }> {
  const img = await createImageBitmap(b);
  const r = { ancho: img.width, alto: img.height };
  img.close();
  return r;
}
