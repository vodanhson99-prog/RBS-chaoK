import { defineConfig } from '@playwright/test'
import { fileURLToPath } from 'node:url'

const operatorPort = Number(process.env.RBS_TEST_OPERATOR_PORT ?? 4181)
const guestPort = Number(process.env.RBS_TEST_GUEST_PORT ?? 4182)

export default defineConfig({
  testDir: './test', testMatch: ['foundation.spec.ts', 'handoff-recovery.spec.ts', 'pixel-theme.spec.ts'], timeout: 40000, workers: 1,
  use: { browserName: 'chromium', launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } },
  webServer: {
    cwd: fileURLToPath(new URL('../backend', import.meta.url)),
    command: `data=$(mktemp -d); trap 'rm -rf "$data"' EXIT; go build -o "$data/booth" ./cmd/booth && "$data/booth" -data "$data" -operator 127.0.0.1:${operatorPort} -guest 127.0.0.1:${guestPort}`,
    env: { RBS_OPERATOR_PASSWORD: 'fixture-only-password', RBS_STAFF_PASSWORD: 'fixture-staff-password' },
    url: `http://127.0.0.1:${operatorPort}/booth`, timeout: 25000,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 4000 },
  },
})
