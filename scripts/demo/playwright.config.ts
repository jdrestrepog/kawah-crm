import { defineConfig } from '@playwright/test';

/**
 * Grabación de los videos de ayuda (H-08) con la empresa demo de DEV.
 * Uso: npm run videos:grabar  (ver scripts/demo/README.md)
 */
const port = 5179;

export default defineConfig({
  testDir: '.',
  testMatch: 'record-videos.spec.ts',
  outputDir: './out/playwright',
  timeout: 120_000,
  workers: 1,
  fullyParallel: false,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    viewport: { width: 1280, height: 800 },
    locale: 'es-CO',
    timezoneId: 'America/Bogota',
    colorScheme: 'light',
  },
  webServer: {
    command: `npx vite --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: true,
    cwd: '../..',
  },
});
