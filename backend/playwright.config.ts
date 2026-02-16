import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './src',
  timeout: 30000,
  retries: 1,
  use: {
    baseURL: 'http://localhost:3300',
    ignoreHTTPSErrors: true,
  },
  reporter: [['list'], ['html']],
});
