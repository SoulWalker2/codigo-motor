import { defineConfig } from 'vitest/config';
import taller from './scripts/vite-taller.mjs';

export default defineConfig({
  plugins: [taller()],
  test: { include: ['pruebas/**/*.test.ts'], environment: 'node' },
});
