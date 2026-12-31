import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))
const web = fileURLToPath(new URL('../', import.meta.url))
const backend = fileURLToPath(new URL('../../backend/', import.meta.url))
const [mode, ...args] = process.argv.slice(2)
const env = { ...process.env }
const bindHost = env.RBS_BIND_HOST ?? '127.0.0.1'
const operator = new URL(env.RBS_OPERATOR_ORIGIN ?? 'http://127.0.0.1:3000')
const upstream = new URL(env.RBS_BACKEND_ORIGIN ?? 'http://127.0.0.1:8888')
let publicOrigin = env.RBS_PUBLIC_ORIGIN ?? operator.origin
let receiveOnly = false
const backendArgs = []
for (let i = 0; i < args.length; i++) {
  const arg = args[i]
  if (arg === '-public-origin') publicOrigin = args[++i] ?? ''
  else if (arg.startsWith('-public-origin=')) publicOrigin = arg.slice('-public-origin='.length)
  else if (arg === '-receive-only') receiveOnly = true
  else backendArgs.push(arg)
}
publicOrigin = new URL(publicOrigin).origin
const bin = env.RBS_BACKEND_EXECUTABLE ?? `${backend}booth.exe`
const children = []
let stopping = false
function stop(code) {
  if (stopping) return
  stopping = true
  process.exitCode = code
  for (const child of children) child.kill()
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGBREAK']) process.on(signal, () => stop(0))
function run(exe, flags, cwd, childEnv) {
  const child = spawn(exe, flags, { cwd, env: childEnv, stdio: 'inherit', windowsHide: true })
  children.push(child)
  child.once('error', error => { console.error(error.message); stop(1) })
  return child
}
if (mode === 'dev' && !existsSync(bin)) {
  const [code] = await once(run('pwsh', ['-NoProfile', '-File', 'backend/build.ps1'], root, env), 'exit')
  if (code) stop(code)
}
if (!stopping) {
  const runtimeEnv = { ...env, HOST: bindHost, PORT: operator.port || '3000', RBS_BIND_HOST: bindHost, RBS_OPERATOR_ORIGIN: operator.origin, RBS_PUBLIC_ORIGIN: publicOrigin, RBS_BACKEND_ORIGIN: upstream.origin, RBS_RECEIVE_ONLY: String(receiveOnly) }
  const server = run(bin, ['-listen', upstream.host, '-operator-origin', operator.origin, '-public-origin', publicOrigin, ...backendArgs, ...(receiveOnly ? ['-receive-only'] : [])], env.RBS_CONFIG_ROOT ?? backend, runtimeEnv)
  const frontend = run(process.execPath, mode === 'dev' ? ['node_modules/astro/bin/astro.mjs', 'dev', '--port', runtimeEnv.PORT, ...(bindHost === '127.0.0.1' ? [] : ['--ignore-lock'])] : ['dist-astro/server/entry.mjs'], web, runtimeEnv)
  for (const child of [server, frontend]) child.once('exit', code => stop(code || 1))
  console.log(`Frontend: ${operator.origin} | Blood API: ${upstream.origin}`)
}
