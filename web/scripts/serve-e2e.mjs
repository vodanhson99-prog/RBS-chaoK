// Launches the native booth.exe for Playwright E2E with isolated config/data.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const bin = process.execPath
const operatorPort = Number(process.env.RBS_TEST_OPERATOR_PORT ?? 4181)
const guestPort = Number(process.env.RBS_TEST_GUEST_PORT ?? 4182)

if (!existsSync(bin)) {
  console.error(`Missing native backend ${bin}; build booth.exe first`)
  process.exit(1)
}

const temp = mkdtempSync(join(tmpdir(), 'rbs-e2e-'))
const configDir = join(temp, 'config')
const dataDir = join(temp, 'data')
mkdirSync(configDir)
mkdirSync(dataDir)

// Isolated fixture config: never read the repo's .env.
const passwords = {
  RBS_OPERATOR_PASSWORD: 'fixture-only-password',
  RBS_STAFF_PASSWORD: 'fixture-staff-password',
}
writeFileSync(join(configDir, '.env'), Object.entries(passwords).map(([k, v]) => `${k}=${v}`).join('\n') + '\n')

const origin = `http://127.0.0.1:${operatorPort}`
const child = spawn(bin, [join(root, 'web/scripts/run.mjs'), 'start', '-data', dataDir], {
  cwd: configDir,
  env: { ...process.env, ...passwords, RBS_OPERATOR_ORIGIN: origin, RBS_PUBLIC_ORIGIN: `http://localhost:${operatorPort}`, RBS_BACKEND_ORIGIN: `http://127.0.0.1:${guestPort}`, RBS_CONFIG_ROOT: configDir },
  stdio: 'inherit',
  windowsHide: true,
})

let exiting = false
function shutdown(code) {
  if (exiting) return
  exiting = true
  const finish = () => {
    try { rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }) } catch {}
    process.exit(code)
  }
  if (child.exitCode !== null || child.signalCode !== null) return finish()
  child.once('exit', finish)
  child.kill('SIGTERM')
  setTimeout(() => {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL')
  }, 3000).unref()
}

child.on('error', error => {
  console.error(`Failed to start ${bin}: ${error.message}`)
  shutdown(1)
})
child.on('exit', (code, signal) => {
  if (exiting) return
  exiting = true
  try { rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }) } catch {}
  process.exit(signal ? 1 : code ?? 0)
})
for (const signal of ['SIGINT', 'SIGTERM', 'SIGBREAK']) process.on(signal, () => shutdown(0))
