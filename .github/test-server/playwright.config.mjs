import {defineConfig, devices} from '@playwright/test';

export default defineConfig({
  testMatch: 'storefront.spec.mjs',
  // The last test changes the server
  workers: 1,
  timeout: 120_000,
  use: {
    ...devices['Desktop Chrome'],
    baseURL: process.env.STOREFRONT_URL ?? 'http://localhost:3001',
    trace: 'retain-on-failure',
  },
});
