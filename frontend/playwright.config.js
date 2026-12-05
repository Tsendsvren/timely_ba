import { defineConfig, devices } from '@playwright/test';

// Бүх урсгал бодит backend + MongoDB дээр (backend: түр сан + demo seed).
const API = 'http://localhost:4100';

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  retries: 0,
  workers: 1, // нэг сан хуваалцдаг тул дараалан
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure',
    // Суулгасан Chromium-ийг ашиглах бол: PW_CHROMIUM=/path/to/chrome
    launchOptions: process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {},
  },
  webServer: [
    {
      command: 'npm --prefix ../backend run start:e2e',
      url: `${API}/api/health`,
      reuseExistingServer: false,
      timeout: 180_000,
    },
    {
      command: 'npm run build && npm run preview -- --port 4173 --strictPort',
      url: 'http://localhost:4173',
      env: { API_TARGET: API },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 800 } } },
  ],
});
