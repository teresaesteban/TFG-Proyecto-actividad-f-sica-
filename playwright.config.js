import { defineConfig, devices } from '@playwright/test';

// Pruebas E2E en un navegador real contra una copia aislada de ARAFIT, montada igual que la demo publicada:
// la API sirve también la web compilada (client/dist) en :3100, con base de datos EN MEMORIA (datos sintéticos
// nuevos en cada ejecución). No toca la base de datos local ni la demo. Ejecutar con: npm run e2e
const PORT = 3100;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'e2e-report' }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'es-ES',
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'escritorio', use: { ...devices['Desktop Chrome'] } },
    { name: 'movil', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'node dist/server',
    cwd: './server',
    port: PORT,
    reuseExistingServer: false,
    env: {
      PORT: String(PORT),
      ARAFIT_CLIENT_DIR: '../client/dist',
      ARAFIT_MEMORY: '1',
      ARAFIT_E2E: 'true',
      ARAFIT_DEMO_MODE: 'true',
      EXEC_ENVIRONMENT: 'TEST',
      LOG_LEVEL: 'warn',
      // Sin SMTP: los correos quedan en el buzón de pruebas (/api/e2e/correos), no se envían de verdad
      SMTP_USER: '',
      SMTP_HOST: '',
      APP_URL: `http://localhost:${PORT}`,
    },
  },
});
