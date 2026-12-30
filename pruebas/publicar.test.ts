import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { armarVersion } from '../scripts/armar-version.mjs';
import { buscarApksigner, comparar, huellasDe } from '../scripts/comparar-huella.mjs';
import { revisarVersion } from '../scripts/hay-version.mjs';
import { leerVersion } from '../src/datos/version';

const A = 'a'.repeat(64), B = 'b'.repeat(64);
const salida = (...h: string[]) => h.map((x, i) => `Signer #${i + 1} certificate DN: CN=Punta a Punta\nSigner #${i + 1} certificate SHA-256 digest: ${x}\nSigner #${i + 1} certificate SHA-1 digest: ${x.slice(0, 40)}`).join('\n');

describe('la firma del APK', () => {
  it('deja pasar solo la clave de siempre', () => {
    expect(comparar(salida(A), `${A}\n`)).toBe(A);
    expect(() => comparar(salida(B), A)).toThrow(/NO es la de siempre/);
  });
  it('falla si falta la huella, si está mal escrita o si el APK no está firmado', () => {
    for (const mala of ['', null, undefined, 'hola', A.slice(1)]) expect(() => comparar(salida(A), mala)).toThrow(/huella-firma/);
    expect(() => comparar('DOES NOT VERIFY', A)).toThrow(/firma del APK/);
  });
  it('falla si hay más de un firmante', () => expect(() => comparar(salida(A, B), A)).toThrow(/más de una firma/));
  it('acepta la huella con dos puntos y en mayúsculas', () => {
    const conPuntos = A.toUpperCase().match(/../g)!.join(':');
    expect(huellasDe(salida(conPuntos))).toEqual([A]);
    expect(comparar(salida(A), conPuntos)).toBe(A);
  });

  // Con el SDK de Android a mano, la misma prueba con dos claves y un APK de verdad.
  const apksigner = buscarApksigner(), aapt2 = apksigner.replace(/apksigner(\.bat)?$/, 'aapt2'), plataforma = join(process.env.ANDROID_HOME ?? '', 'platforms/android-37.0/android.jar');
  it.runIf(existsSync(apksigner) && existsSync(aapt2) && existsSync(plataforma))('con un APK firmado de verdad: pasa con su clave y falla con otra', () => {
    const d = mkdtempSync(join(tmpdir(), 'firma-')), corre = (p: string, a: string[]) => { const r = spawnSync(p, a, { encoding: 'utf8' }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    writeFileSync(join(d, 'AndroidManifest.xml'), '<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="a.b"><uses-sdk android:minSdkVersion="26" android:targetSdkVersion="37"/><application/></manifest>');
    corre(aapt2, ['link', '-I', plataforma, '--manifest', join(d, 'AndroidManifest.xml'), '-o', join(d, 'base.apk')]);
    const firmar = (n: string) => {
      const ks = join(d, `${n}.p12`), apk = join(d, `${n}.apk`);
      corre('keytool', ['-genkeypair', '-keystore', ks, '-storetype', 'PKCS12', '-alias', 'x', '-keyalg', 'RSA', '-keysize', '2048', '-dname', `CN=${n}`, '-storepass', 'prueba123', '-keypass', 'prueba123']);
      copyFileSync(join(d, 'base.apk'), apk);
      corre(apksigner, ['sign', '--ks', ks, '--ks-pass', 'pass:prueba123', apk]);
      return corre(apksigner, ['verify', '--print-certs', apk]);
    };
    const una = firmar('una'), otra = firmar('otra'), [huella] = huellasDe(una);
    expect(comparar(una, huella)).toBe(huella);
    expect(() => comparar(otra, huella)).toThrow(/NO es la de siempre/);
  }, 60_000);
});

describe('cuándo se publica', () => {
  const novedades = { '0.0.2': ['Algo nuevo'] };
  it('solo si el número es nuevo', () => {
    expect(revisarVersion({ version: '0.0.2', etiquetas: ['v0.0.1'], novedades })).toBe(true);
    expect(revisarVersion({ version: '0.0.2', etiquetas: ['v0.0.1', 'v0.0.2'], novedades })).toBe(false);
  });
  it('no deja ir para atrás, ni publicar sin contar qué trae', () => {
    expect(() => revisarVersion({ version: '0.0.2', etiquetas: ['v0.0.10'], novedades })).toThrow(/más vieja que la 0.0.10/);
    expect(() => revisarVersion({ version: '0.0.3', etiquetas: [], novedades })).toThrow(/novedades/);
    expect(() => revisarVersion({ version: '0.100.0', etiquetas: [], novedades })).toThrow(/99/);
    expect(() => revisarVersion({ version: '1.0', etiquetas: [], novedades })).toThrow(/1\.2\.3/);
  });
});

describe('el aviso de versión nueva', () => {
  const publicada = armarVersion({ version: '0.0.2', novedades: ['Algo'], fecha: '2026-12-30', descarga: 'https://github.com/x/y/releases/download/v0.0.2', pagina: 'https://github.com/x/y/releases/tag/v0.0.2', archivos: [{ nombre: 'punta-a-punta-0.0.2.apk', datos: new Uint8Array(10) }] });
  it('cada aparato recibe su archivo, y el que no tiene no recibe nada', () => {
    expect(publicada.apk).toEqual({ url: 'https://github.com/x/y/releases/download/v0.0.2/punta-a-punta-0.0.2.apk', tamano: 10, sha256: '01d448afd928065458cf670b60f5a594d735af0172c8d67f22a81680132681ca' });
    expect(leerVersion(publicada, '0.0.1', 'android')).toEqual({ version: '0.0.2', novedades: ['Algo'], enlace: publicada.apk!.url, tamano: 10 });
    expect(leerVersion(publicada, '0.0.1', 'windows')).toBeNull();
  });
  it('no molesta si ya está al día', () => { expect(leerVersion(publicada, '0.0.2', 'android')).toBeNull(); expect(leerVersion(publicada, '0.1.0', 'android')).toBeNull(); });
  it('ignora un archivo roto o con enlaces raros', () => {
    for (const malo of [null, {}, [], 'x', { version: 5 }, { version: '9.9.9' }, { version: '9.9.9', apk: { url: 'javascript:alert(1)' } }, { version: '9.9.9', apk: { url: 'http://x.com/a.apk' } }]) expect(leerVersion(malo, '0.0.1', 'android')).toBeNull();
  });
});
