import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { fileURLToPath, pathToFileURL } from 'node:url'
import Fastify from 'fastify'
import fastifyStatic from '@fastify/static'
import remoteRouter from './remote.mjs'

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
  if (req.url.startsWith('/api/sessions')) reply.header('Cache-Control', 'no-store')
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
    if (raw.token === id && Date.parse(raw.expiresAt) > Date.now()) return raw
    await fs.rm(path.join(DATA, `${id}.json`), { force: true })
    await fs.rm(path.join(DATA, `${id}.jpg`), { force: true })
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

app.get('/api/health', async () => ({
  ok: true,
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

/* ── Print queue ─────────────────────────────── */
const PRINT_DIR = path.join(DATA_ROOT, 'print-queue')
await fs.mkdir(PRINT_DIR, { recursive: true })

const PRINTER_NAME = process.env.CANON_PRINTER_NAME || ''
let printBusy = false

function sanitizeName(raw) {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9 _-]/g, '')
    .replace(/\s+/g, '')
    .slice(0, 40) || 'guest'
}

function timestampStr() {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
}

// One staff PIN for this booth, so changing guest sessions or proxy headers cannot reset the limit.
let pinFailures = 0
let pinWindowEnd = 0
app.post('/api/print', async (req, reply) => {
  const { token: id, customerName, pin } = req.body || {}
  const expected = process.env.PRINT_STAFF_PIN
  if (!expected?.trim()) return reply.code(503).send({ error: 'Staff printing not configured' })
  const now = Date.now()
  if (now >= pinWindowEnd) { pinFailures = 0; pinWindowEnd = now + 60_000 }
  if (pinFailures >= 5) {
    return reply.header('Retry-After', Math.ceil((pinWindowEnd - now) / 1000)).code(429).send({ error: 'Too many PIN attempts' })
  }
  if (typeof pin !== 'string' || !timingSafeEqual(digest(pin), digest(expected))) {
    pinFailures++
    return reply.code(403).send({ error: 'Staff PIN required' })
  }
  pinFailures = 0
  if (!customerName || typeof customerName !== 'string' || !customerName.trim())
    return reply.code(400).send({ error: 'Missing customer name' })
  if (!await readSession(id)) return reply.code(404).send({ error: 'Session not found' })
  const imgPath = path.join(DATA, `${id}.jpg`)

  const safeName = sanitizeName(customerName)
  const filename = `${safeName}-${timestampStr()}.jpg`
  const dest = path.join(PRINT_DIR, filename)

  try {
    await fs.copyFile(imgPath, dest)
  } catch {
    return reply.code(500).send({ error: 'Failed to queue print file' })
  }

  if (PRINTER_NAME) {
    const waitForPrint = () =>
      new Promise((resolve) => {
        if (printBusy) {
          const check = setInterval(() => {
            if (!printBusy) { clearInterval(check); resolve() }
          }, 500)
        } else resolve()
      })
    await waitForPrint()
    printBusy = true
    try {
      const { execFile } = await import('node:child_process')
      const { promisify } = await import('node:util')
      const execFileAsync = promisify(execFile)
      const psScript = path.join(ROOT, 'print-image.ps1')
      await execFileAsync('powershell', [
        '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', psScript,
        '-ImagePath', dest,
        '-PrinterName', PRINTER_NAME,
      ], { timeout: 120_000 })
    } catch (e) {
      printBusy = false
      return reply.code(500).send({ ok: false, error: `Print failed: ${e.message}`, file: filename })
    }
    printBusy = false
  }

  return { ok: true, file: filename }
})

/* ── Static web (production) ─────────────────── */
let servingWeb = false
try {
  await fs.access(path.join(WEB_DIST, 'index.html'))
  await app.register(fastifyStatic, {
    root: WEB_DIST,
    wildcard: false,
  })
  app.setNotFoundHandler((req, reply) => {
    if (req.url.startsWith('/api') || (req.method !== 'GET' && req.method !== 'HEAD')) {
      return reply.code(404).send({ error: 'not found' })
    }
    return reply.sendFile('index.html')
  })
  servingWeb = true
} catch {
  app.log.warn('web/dist missing — API-only. Run `npm run build` at repo root for full deploy.')
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const port = Number(process.env.PORT || 8787)
  await app.listen({ port, host: '0.0.0.0' })
  console.log(`photobooth ${servingWeb ? 'app' : 'api'} on :${port}`)
}
