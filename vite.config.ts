import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import taller from './scripts/vite-taller.mjs';

const { version: deSiempre } = JSON.parse(readFileSync(new URL('package.json', import.meta.url), 'utf8')) as { version: string };
// Solo las pruebas la cambian, para comprobar que al actualizar no se pierde nada.
const version = process.env.VERSION_DE_PRUEBA ?? deSiempre;

// La app no carga nada de afuera ni ejecuta texto. Lo único que puede leer de internet es version.json.
function seguridad(conexiones: string): Plugin {
  const reglas = [
    "default-src 'none'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "font-src 'self' data:",
    "img-src 'self' blob: data:", `connect-src 'self' blob: ${conexiones}`.trim(), "manifest-src 'self'", "worker-src 'self'", "base-uri 'none'", "form-action 'none'",
  ].join('; ');
  return { name: 'seguridad', apply: 'build', transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: reglas }, injectTo: 'head-prepend' }] };
}

/**
 * Tres salidas del mismo código:
 *   vite build                  la que va adentro del APK y del .exe
 *   vite build --mode web       la web instalable, con el guardado para abrir sin internet
 *   vite build --mode muestra   la vista previa: scripts/una-pagina.mjs la deja en un solo archivo
 */
export default defineConfig(({ mode }) => {
  const urlVersion = process.env.URL_VERSION ?? '';
  return {
    base: mode === 'web' ? process.env.RUTA_WEB ?? '/' : './',
    plugins: [
      react(), taller({ unaPagina: mode === 'muestra' }),
      // Android usa https://localhost y Windows http://ipc.localhost para hablar con la parte de adentro.
      // La vista previa vive en una página que ya trae su propia política.
      mode !== 'muestra' && seguridad(`${urlVersion ? new URL(urlVersion).origin : ''} ${mode === 'web' ? '' : 'ipc: http://ipc.localhost https://ipc.localhost https://localhost'}`),
      ...(mode === 'web' ? [VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icono.svg', 'icono-192.png'],
        workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2,pfb,ttf,txt}'], navigateFallback: 'index.html', maximumFileSizeToCacheInBytes: 6_000_000 },
        manifest: {
          id: './', name: 'Punta a Punta', short_name: 'Punta a Punta', lang: 'es', start_url: './', scope: './', display: 'standalone',
          description: 'Toca un cable o una pieza y mira qué es, a dónde va y cuánto debe medir.', background_color: '#DCE2E6', theme_color: '#FFFFFF',
          icons: [{ src: 'icono-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icono-512.png', sizes: '512x512', type: 'image/png' }, { src: 'icono-recortable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
        },
      })] : []),
    ],
    define: { __VERSION__: JSON.stringify(version), __URL_VERSION__: JSON.stringify(urlVersion), __CANAL__: JSON.stringify(process.env.CANAL ?? (mode === 'muestra' ? 'vista previa' : '')) },
    build: {
      target: 'es2022', outDir: { web: 'dist-web', muestra: 'dist-muestra' }[mode] ?? 'dist', chunkSizeWarningLimit: 1500,
      ...(mode === 'muestra' ? { assetsInlineLimit: 10_000_000, rolldownOptions: { output: { codeSplitting: false } } } : {}),
    },
    server: { port: 5173, strictPort: true },
  };
});
