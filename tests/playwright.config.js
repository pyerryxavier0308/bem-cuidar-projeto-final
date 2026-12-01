import { defineConfig } from '@playwright/test';

// Por padrão testa a cópia local; para testar o site publicado:
// BASE_URL=https://pyerryxavier0308.github.io/bem-cuidar-projeto-final/ npx playwright test
const BASE_URL = process.env.BASE_URL;

export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.js',
  timeout: 60_000,
  fullyParallel: true,
  reporter: [['list'], ['json', { outputFile: 'results/results.json' }]],
  use: {
    baseURL: BASE_URL || 'http://127.0.0.1:8765/',
    channel: 'chrome',
    locale: 'pt-BR',
    viewport: { width: 390, height: 844 },
  },
  webServer: BASE_URL ? undefined : {
    command: 'python3 -m http.server 8765 --bind 127.0.0.1 --directory ..',
    url: 'http://127.0.0.1:8765/index.html',
    reuseExistingServer: true,
  },
});
