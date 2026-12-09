import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4179'
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE

export default defineConfig({
  testDir: './e2e',
  testMatch: 'responsive.pw.mjs',
  workers: 1,
  retries: 0,
  use: {
    baseURL,
    browserName: 'chromium',
    launchOptions: executablePath ? { executablePath } : {},
  },
  projects: [
    { name: 'chromium-360x800', use: { viewport: { width: 360, height: 800 } } },
    { name: 'chromium-1440x900', use: { viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4179 --strictPort',
    url: baseURL,
    reuseExistingServer: false,
  },
})
