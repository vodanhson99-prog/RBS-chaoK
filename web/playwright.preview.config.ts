import { defineConfig } from '@playwright/test'
import { fileURLToPath } from 'node:url'

const port = Number(process.env.RBS_PREVIEW_TEST_PORT ?? 4183)
const baseURL = `http://127.0.0.1:${port}`
export default defineConfig({
  testDir: './test',
  testMatch: 'capture.spec.ts',
  timeout: 10000,
  expect: { timeout: 3000 },
  use: { baseURL, browserName: 'chromium' },
  webServer: {
    cwd: fileURLToPath(new URL('.', import.meta.url)),
    command: 'node dist-astro/server/entry.mjs',
    env: { HOST: '127.0.0.1', PORT: String(port), RBS_OPERATOR_ORIGIN: baseURL, RBS_PUBLIC_ORIGIN: baseURL },
    url: baseURL + '/preview/',
    reuseExistingServer: false,
  },
})
