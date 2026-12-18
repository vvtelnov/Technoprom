import { defineConfig } from '@playwright/test';

// Тесты идут по собранному сайту: сначала npm run build.
export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4322',
    // Системный Edge: отдельные браузеры скачивать не нужно
    channel: process.env.PW_CHANNEL ?? 'msedge',
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
  },
  webServer: {
    command: 'npm run preview -- --port 4322',
    url: 'http://localhost:4322',
    reuseExistingServer: false,
  },
});
