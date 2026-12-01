import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.js',
  timeout: 60_000,
  fullyParallel: true,
  reporter: [['list'], ['json', { outputFile: 'results/results.json' }]],
  use: {
    baseURL: 'http://127.0.0.1:8765',
    channel: 'chrome',
    locale: 'pt-BR',
    viewport: { width: 390, height: 844 },
  },
  webServer: {
    command: 'python3 -m http.server 8765 --bind 127.0.0.1 --directory ..',
    url: 'http://127.0.0.1:8765/index.html',
    reuseExistingServer: true,
  },
});
