import { defineConfig } from '@playwright/test'
import { fileURLToPath } from 'node:url'

const operatorPort = Number(process.env.RBS_TEST_OPERATOR_PORT ?? 4181)
const launcher = fileURLToPath(new URL('./scripts/serve-e2e.mjs', import.meta.url))

export default defineConfig({
  testDir: './test', testMatch: ['foundation.spec.ts', 'handoff-recovery.spec.ts', 'pixel-theme.spec.ts'], timeout: 40000, workers: 1,
  use: { browserName: 'chromium', launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } },
  webServer: {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    command: `node "${launcher}"`,
    url: `http://127.0.0.1:${operatorPort}/booth`, timeout: 25000,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 4000 },
  },
})
