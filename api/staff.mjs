import fs from 'node:fs/promises'
import path from 'node:path'
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'

const digest = value => createHash('sha256').update(value).digest()
const run = promisify(execFile)
const script = fileURLToPath(new URL('./print-image.ps1', import.meta.url))
const validId = /^\d{8}-\d{6}-[A-Za-z0-9_-]{12}$/
const newId = () => new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15) + '-' + randomBytes(9).toString('base64url')
const safeName = value => value.normalize('NFD').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) || 'guest'
const nameOf = job => `${job.name}-${job.id}.jpg`
const validInterval = value => value === 5 || value === 15
const fail = (reply, status, error) => reply.code(status).send({ error })

async function printImage(image, printer) {
  await run('powershell', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script, '-ImagePath', image, '-PrinterName', printer], { timeout: 120_000 })
}

export async function registerStaff(app, { root, atomicWrite, readSession, sendToPrinter = printImage, registerLive, registerFrames, now = Date.now }) {
  const queue = path.resolve(root, 'print-queue')
  const records = path.resolve(root, 'print-jobs')
  const settingsPath = path.resolve(root, 'capture-settings.json')
  const printer = process.env.CANON_PRINTER_NAME?.trim() || ''
  await Promise.all([queue, records].map(dir => fs.mkdir(dir, { recursive: true })))

  async function interval() {
    try {
      const { captureIntervalSeconds } = JSON.parse(await fs.readFile(settingsPath, 'utf8'))
      if (!validInterval(captureIntervalSeconds)) throw new Error('Invalid capture settings')
      return captureIntervalSeconds
    } catch (e) { if (e.code === 'ENOENT') return 15; throw e }
  }

  // One throttle for every route accepting the booth PIN, independent of proxy headers and guest IDs.
  let failures = 0, windowEnd = 0
  function checkPin(pin, reply) {
    const expected = process.env.PRINT_STAFF_PIN
    if (!expected?.trim()) { fail(reply, 503, 'Staff printing not configured'); return false }
    if (Date.now() >= windowEnd) { failures = 0; windowEnd = Date.now() + 60_000 }
    if (failures >= 5) {
      reply.header('Retry-After', Math.ceil((windowEnd - Date.now()) / 1000) || 1)
      fail(reply, 429, 'Too many PIN attempts'); return false
    }
    if (!timingSafeEqual(digest(typeof pin === 'string' ? pin : ''), digest(expected))) {
      failures++; fail(reply, 403, 'Staff PIN required'); return false
    }
    failures = 0
    return true
  }

  const sessions = new Map()
  function sessionExpiry(token) {
    const expiry = sessions.get(token)
    return process.env.PRINT_STAFF_PIN?.trim() && expiry > now() ? expiry : null
  }
  function authorized(req, reply) {
    const token = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization || '')?.[1]
    if (!sessionExpiry(token)) {
      fail(reply, 401, 'Unlock staff controls again'); return false
    }
    return true
  }
  app.post('/api/staff/login', { bodyLimit: 4096 }, async (req, reply) => {
    if (!checkPin(req.body?.pin, reply)) return
    const token = randomBytes(32).toString('base64url')
    if (sessions.size >= 32) sessions.delete(sessions.keys().next().value)
    const expiresAt = now() + 15 * 60_000
    sessions.set(token, expiresAt)
    return { token, expiresAt }
  })
  app.post('/api/staff/lock', async (req, reply) => {
    if (!authorized(req, reply)) return
    sessions.delete(req.headers.authorization.slice(7))
    return { ok: true }
  })

  const active = new Set()
  let tail = Promise.resolve()
  const save = job => atomicWrite(path.join(records, `${job.id}.json`), JSON.stringify(job))
  async function load(id) {
    if (!validId.test(id)) return null
    try {
      const job = JSON.parse(await fs.readFile(path.join(records, `${id}.json`), 'utf8'))
      if (job.id !== id || typeof job.name !== 'string' || safeName(job.name) !== job.name) return null
      return job
    } catch (e) { if (e.code === 'ENOENT') return null; throw e }
  }
  async function dispatch(job, reply) {
    const file = nameOf(job)
    const image = path.join(queue, file)
    job.attempts++
    // Persist claim before touching hardware. Crash/ambiguous spooler outcome must never auto-reprint.
    job.status = 'sending'
    await save(job)
    const attempt = tail.then(async () => {
      const stat = await fs.lstat(image)
      if (!stat.isFile()) throw Object.assign(new Error('Not a queue image'), { code: 'ENOENT' })
      await sendToPrinter(image, printer)
    })
    tail = attempt.catch(() => {})
    try { await attempt; job.status = 'sent' }
    catch (e) {
      // Script exit 2 = error before Print(); timeouts and post-submission errors are ambiguous.
      job.status = e.code === 2 || e.code === 'ENOENT' ? 'failed' : 'unconfirmed'
    }
    await save(job)
    if (job.status !== 'sent') return reply.code(500).send({ ok: false, error: job.status === 'failed' ? 'Print failed before submission' : 'Print outcome unknown; check printer queue', file })
    return { ok: true, file }
  }

  app.post('/api/print', async (req, reply) => {
    const { token, customerName, pin } = req.body || {}
    if (!checkPin(pin, reply)) return
    if (typeof customerName !== 'string' || !customerName.trim()) return fail(reply, 400, 'Missing customer name')
    if (!await readSession(token)) return fail(reply, 404, 'Session not found')
    const job = { id: newId(), name: safeName(customerName), createdAt: new Date().toISOString(), status: 'manual', attempts: 0 }
    const file = nameOf(job)
    try { await fs.copyFile(path.resolve(root, 'sessions', `${token}.jpg`), path.join(queue, file), fs.constants.COPYFILE_EXCL) }
    catch { return fail(reply, 500, 'Failed to queue print file') }
    if (!printer) { await save(job); return { ok: true, file } }
    active.add(job.id)
    try { return await dispatch(job, reply) } finally { active.delete(job.id) }
  })

  app.get('/api/staff/status', async (req, reply) => {
    if (!authorized(req, reply)) return
    const jobs = []
    const files = (await fs.readdir(records)).filter(f => f.endsWith('.json')).sort().reverse()
    for (const f of files) {
      const job = await load(f.slice(0, -5))
      if (job) jobs.push({ id: job.id, name: job.name, file: nameOf(job), createdAt: job.createdAt, attempts: job.attempts,
        status: job.status === 'sending' && !active.has(job.id) ? 'unconfirmed' : job.status })
    }
    return { printerName: printer || null, captureIntervalSeconds: await interval(), jobs }
  })
  app.put('/api/staff/settings', async (req, reply) => {
    if (!authorized(req, reply)) return
    const value = req.body?.captureIntervalSeconds
    if (!validInterval(value)) return fail(reply, 400, 'Choose 5 or 15 seconds')
    await atomicWrite(settingsPath, JSON.stringify({ captureIntervalSeconds: value }))
    return { captureIntervalSeconds: value }
  })
  app.post('/api/staff/jobs/:id/retry', async (req, reply) => {
    if (!authorized(req, reply)) return
    const { id } = req.params
    if (!validId.test(id)) return fail(reply, 404, 'Job not found')
    if (active.has(id)) return fail(reply, 409, 'Job already in progress')
    active.add(id)
    try {
      const job = await load(id)
      if (!job) return fail(reply, 404, 'Job not found')
      if (job.status !== 'failed') return fail(reply, 409, 'Only failed jobs can be retried')
      if (!printer) return fail(reply, 503, 'No printer configured')
      return await dispatch(job, reply)
    } finally { active.delete(id) }
  })
  registerLive?.({ sessionExpiry })
  await registerFrames?.({ sessionExpiry })
  return interval
}
