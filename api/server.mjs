import fs from 'node:fs/promises'
import os from 'node:os'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { fileURLToPath, pathToFileURL } from 'node:url'
import Fastify from 'fastify'
import fastifyStatic from '@fastify/static'
import remoteRouter from './remote.mjs'
import bundleRoutes from './bundle.mjs'
import { registerStaff } from './staff.mjs'
import { registerStaffLive } from './staff-live.mjs'
import { registerFrames } from './frames.mjs'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const WEB_DIST = path.join(ROOT, '..', 'web', 'dist')
const DATA_ROOT = process.env.PHOTOBOOTH_DATA_DIR || path.join(ROOT, 'data')
const DATA = path.join(DATA_ROOT, 'sessions')
const TTL_MS = 48 * 60 * 60 * 1000
const MAX_BYTES = 12 * 1024 * 1024
const PUBLIC_BASE = process.env.PUBLIC_BASE_URL || process.env.COOLIFY_URL || ''

await fs.mkdir(DATA, { recursive: true })

export const app = Fastify({ logger: true, bodyLimit: MAX_BYTES, trustProxy: true })

app.addContentTypeParser('image/jpeg', { parseAs: 'buffer' }, (_req, body, done) => {
  done(null, body)
})
app.addContentTypeParser('image/png', { parseAs: 'buffer' }, (_req, body, done) => {
  done(null, body)
})

app.addHook('onRequest', async (req, reply) => {
  reply.header('Access-Control-Allow-Origin', '*')
  if (/^\/api\/(sessions|staff|print|health)\b/.test(req.url)) reply.header('Cache-Control', 'no-store')
  if (req.method === 'OPTIONS') {
    reply.header('Access-Control-Allow-Headers', 'Content-Type, Authorization')
    reply.header('Access-Control-Allow-Methods', 'GET, HEAD, POST, PUT, OPTIONS')
    return reply.code(204).send()
  }
})

await app.register(remoteRouter, { prefix: '/api/remote', remoteFile: path.join(DATA_ROOT, 'remote-pairs.json') })

const sessionId = /^[A-Za-z0-9_-]{12}$/
const digest = value => createHash('sha256').update(value).digest()

async function readSession(id) {
  if (typeof id !== 'string' || !sessionId.test(id)) return null
  try {
    const raw = JSON.parse(await fs.readFile(path.join(DATA, `${id}.json`), 'utf8'))
    // A case-insensitive filesystem can resolve another token's file. Never delete it.
    if (raw.token !== id) return null
    if (Date.parse(raw.expiresAt) > Date.now()) return raw
    await fs.rm(path.join(DATA, `${id}.bundle`), { force: true })
    await fs.rm(path.join(DATA, `${id}.jpg`), { force: true })
    await fs.rm(path.join(DATA, `${id}.json`), { force: true })
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  return null
}

async function sweep() {
  const names = await fs.readdir(DATA)
  await Promise.all(names.filter(n => n.endsWith('.json')).map(n => readSession(n.slice(0, -5))))
}

async function atomicWrite(file, body) {
  const temp = `${file}.${token()}.tmp`
  try {
    await fs.writeFile(temp, body, { flag: 'wx', mode: 0o600 })
    await fs.rename(temp, file)
  } finally {
    await fs.rm(temp, { force: true })
  }
}

function publicMeta(req, { token, expiresAt }) {
  const origin = PUBLIC_BASE || `${req.protocol}://${req.headers.host}`
  return { token, url: `${origin}/p/${token}`, expiresAt }
}

function validImage(body) {
  return Buffer.isBuffer(body) && body.length >= 32
}

function token() {
  return randomBytes(9).toString('base64url')
}

function lanIPv4() {
  const nets = os.networkInterfaces()
  const addrs = []
  for (const list of Object.values(nets)) {
    for (const a of list || []) {
      const family = a.family === 'IPv4' || a.family === 4
      if (family && !a.internal) addrs.push(a.address)
    }
  }
  return (
    addrs.find((ip) => ip.startsWith('192.168.')) ||
    addrs.find((ip) => ip.startsWith('10.')) ||
    addrs[0] ||
    null
  )
}

const captureInterval = await registerStaff(app, {
  root: DATA_ROOT, atomicWrite, readSession,
  registerLive: ({ sessionExpiry }) => registerStaffLive(app, { sessionExpiry }),
  registerFrames: ({ sessionExpiry }) => registerFrames(app, { root: DATA_ROOT, atomicWrite, sessionExpiry }),
})

app.get('/api/health', async () => ({
  ok: true,
  captureIntervalSeconds: await captureInterval(),
  printer: Boolean(process.env.CANON_PRINTER_NAME),
  printingEnabled: Boolean(process.env.PRINT_STAFF_PIN?.trim()),
  publicBase: PUBLIC_BASE || null,
}))

app.get('/api/lan', async () => ({
  host: lanIPv4(),
}))

app.post('/api/sessions', async (req, reply) => {
  if (!validImage(req.body)) return reply.code(400).send({ error: 'Expected image body' })
  await sweep()
  const id = token()
  const editKey = randomBytes(32).toString('base64url')
  const meta = {
    token: id, createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + TTL_MS).toISOString(),
    editHash: digest(editKey).toString('hex'),
  }
  const image = path.join(DATA, `${id}.jpg`)
  await fs.writeFile(image, req.body, { flag: 'wx', mode: 0o600 })
  try {
    await atomicWrite(path.join(DATA, `${id}.json`), JSON.stringify(meta))
  } catch (error) {
    await fs.rm(image, { force: true })
    throw error
  }
  return { ...publicMeta(req, meta), editKey }
})

await app.register(bundleRoutes, { data: DATA, readSession, atomicWrite })

app.get('/api/sessions/:token', async (req, reply) => {
  const meta = await readSession(req.params.token)
  if (!meta) return reply.code(404).send({ error: 'not found' })
  return publicMeta(req, meta)
})

app.get('/api/sessions/:token/image', async (req, reply) => {
  const meta = await readSession(req.params.token)
  if (!meta) return reply.code(404).send({ error: 'not found' })
  const file = await fs.readFile(path.join(DATA, `${meta.token}.jpg`))
  return reply.type(file[0] === 0x89 ? 'image/png' : 'image/jpeg').send(file)
})

app.put('/api/sessions/:token/image', async (req, reply) => {
  const meta = await readSession(req.params.token)
  if (!meta) return reply.code(404).send({ error: 'not found' })
  const key = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization || '')?.[1]
  if (!key || !meta.editHash || !timingSafeEqual(digest(key), Buffer.from(meta.editHash, 'hex'))) {
    return reply.code(403).send({ error: 'Owner credential required' })
  }
  if (!validImage(req.body)) return reply.code(400).send({ error: 'Expected image body' })
  await atomicWrite(path.join(DATA, `${meta.token}.jpg`), req.body)
  return publicMeta(req, meta)
})

/* ── Static web (production) ─────────────────── */
let servingWeb = false
try {
  await fs.access(path.join(WEB_DIST, 'index.html'))
  await app.register(fastifyStatic, { root: WEB_DIST })
  app.setNotFoundHandler((req, reply) => {
    if (req.url.startsWith('/api') || req.url.startsWith('/assets/') || (req.method !== 'GET' && req.method !== 'HEAD')) {
      return reply.code(404).send({ error: 'not found' })
    }
    return reply.sendFile('index.html')
  })
  servingWeb = true
} catch {
  app.log.warn('web/dist missing — API-only. Run `npm run build` at repo root for full deploy.')
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  // An already-open Windows launcher may not inherit a newly saved user PIN.
  if (process.platform === 'win32' && process.env.PRINT_STAFF_PIN === undefined) {
    const powershell = path.join(process.env.SystemRoot, 'System32/WindowsPowerShell/v1.0/powershell.exe')
    try {
      process.env.PRINT_STAFF_PIN = execFileSync(powershell, ['-NoProfile', '-NonInteractive', '-Command',
        "[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false); [Console]::Write([Environment]::GetEnvironmentVariable('PRINT_STAFF_PIN', 'User'))"],
      { encoding: 'utf8', timeout: 5000, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] })
    } catch { app.log.warn('Could not read Windows user staff PIN; staff access remains disabled') }
  }
  const port = Number(process.env.PORT || 8787)
  await app.listen({ port, host: process.env.PHOTOBOOTH_HOST || '0.0.0.0' })
  console.log(`photobooth ${servingWeb ? 'app' : 'api'} on :${port}`)
}
