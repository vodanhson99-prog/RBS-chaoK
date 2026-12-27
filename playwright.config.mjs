import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './web/e2e',
  workers: 1,
  timeout: 90_000,
  use: {
    browserName: 'chromium',
    launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
    trace: 'retain-on-failure',
  },
})
