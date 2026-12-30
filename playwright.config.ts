import { defineConfig, devices } from '@playwright/test';

// En la nube ya hay un Chrome instalado y CHROME_PATH dice dónde. En GitHub y en la PC se usa el de Playwright.
const executablePath = process.env.CHROME_PATH;
// Sin placa de video, el 3D se dibuja con el procesador: hay que pedírselo.
const lanzar = { launchOptions: { args: ['--enable-unsafe-swiftshader'], ...(executablePath ? { executablePath } : {}) } };
const PUERTO = 4179;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: `http://localhost:${PUERTO}`, trace: 'retain-on-failure', locale: 'es-AR', timezoneId: 'America/Caracas' },
  projects: [
    { name: 'telefono', testIgnore: /pc\.spec/, use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, ...lanzar } },
    { name: 'pc', testMatch: /pc\.spec/, use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 }, ...lanzar } },
  ],
  webServer: { command: `node scripts/servir.mjs dist ${PUERTO}`, url: `http://localhost:${PUERTO}`, reuseExistingServer: !process.env.CI },
});
