import fs from 'node:fs/promises'
import path from 'node:path'
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { execFile, spawn } from 'node:child_process'
import { once } from 'node:events'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import { validJpeg } from './bundle.mjs'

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

async function openInExplorer(directory) {
  const child = spawn(path.join(process.env.SystemRoot, 'explorer.exe'), [directory], { stdio: 'ignore' })
  await once(child, 'spawn')
  child.unref()
}

export async function registerStaff(app, { root, atomicWrite, readSession, sendToPrinter = printImage, openFolder = process.platform === 'win32' ? openInExplorer : null, registerLive, registerFrames, now = Date.now }) {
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
  // Job records are authoritative. Rebuild once on startup, never scan them on guest polls.
  const printed = new Set()
  const pending = new Map() // session hash => persisted requested job ID
  const uploads = new Map()
  const makeJob = (sessionHash, name, status) => ({ id: newId(), sessionHash, name: safeName(name), createdAt: new Date().toISOString(), status, attempts: 0 })
  function indexJob(job) {
    if (!job?.sessionHash) return
    if (job.status === 'sent' || job.status === 'printed') printed.add(job.sessionHash)
    if (job.status === 'requested') pending.set(job.sessionHash, job.id)
    else if (pending.get(job.sessionHash) === job.id) pending.delete(job.sessionHash)
  }
  async function save(job) {
    await atomicWrite(path.join(records, `${job.id}.json`), JSON.stringify(job))
    indexJob(job)
  }
  async function load(id) {
    if (!validId.test(id)) return null
    try {
      const job = JSON.parse(await fs.readFile(path.join(records, `${id}.json`), 'utf8'))
      if (job?.id !== id || typeof job.name !== 'string' || safeName(job.name) !== job.name) return null
      return job
    } catch (e) {
      if (e.code === 'ENOENT') return null
      if (e instanceof SyntaxError) { app.log.warn({ id }, 'Invalid print job record'); return null }
      throw e
    }
  }
  for (const file of await fs.readdir(records)) {
    if (file.endsWith('.json')) indexJob(await load(file.slice(0, -5)))
  }
  app.get('/api/sessions/:token/print-status', async (req, reply) => {
    const { token } = req.params
    if (!await readSession(token)) return fail(reply, 404, 'Session not found')
    const hash = digest(token).toString('hex')
    return { printed: printed.has(hash), ...(pending.has(hash) && { pendingRequest: true }) }
  })

  if (!app.hasContentTypeParser('image/jpeg')) app.addContentTypeParser('image/jpeg', { parseAs: 'buffer' }, (_req, body, done) => done(null, body))
  app.post('/api/sessions/:token/print-request', {
    bodyLimit: 8 * 1024 ** 2,
    async onRequest(req, reply) {
      if (!process.env.PRINT_STAFF_PIN?.trim()) return fail(reply, 503, 'Staff printing not configured')
      const { token } = req.params
      if (!await readSession(token)) return fail(reply, 404, 'Session not found')
      const hash = digest(token).toString('hex')
      if (pending.has(hash) || uploads.has(hash)) return fail(reply, 409, 'Print request already pending')
      if (pending.size + uploads.size >= 64) return fail(reply, 429, 'Print request queue full')
      if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'image/jpeg') return fail(reply, 415, 'Expected image/jpeg')
      const { name } = req.query
      if (typeof name !== 'string' || !name.trim() || name.length > 60 || /[\p{Cc}\p{Cf}]/u.test(name)) return fail(reply, 400, 'Expected name of 1–60 characters')
      if (reply.raw.destroyed) return
      // Claim before Fastify buffers the upload. Release on parser errors, disconnects and stalled clients.
      uploads.set(hash, req)
      const timeout = setTimeout(() => req.raw.destroy(), 60_000).unref()
      const abandon = () => {
        clearTimeout(timeout)
        if (uploads.get(hash) === req) uploads.delete(hash)
      }
      reply.raw.once('close', abandon)
      req.beginQueueWrite = () => {
        clearTimeout(timeout)
        reply.raw.removeListener('close', abandon)
        return uploads.get(hash) === req
      }
    },
  }, async (req, reply) => {
    if (!req.beginQueueWrite?.()) return fail(reply, 408, 'Print upload interrupted')
    const { token } = req.params
    const hash = digest(token).toString('hex')
    try {
      if (!Buffer.isBuffer(req.body) || !validJpeg(req.body, false)) return fail(reply, 400, 'Invalid JPEG')
      if (!await readSession(token)) return fail(reply, 404, 'Session expired')
      if (!process.env.PRINT_STAFF_PIN?.trim()) return fail(reply, 503, 'Staff printing not configured')
      const job = makeJob(hash, req.query.name, 'requested')
      job.displayName = req.query.name.trim().normalize('NFC')
      const image = path.join(queue, nameOf(job))
      const handle = await fs.open(image, 'wx', 0o600)
      try {
        try { await handle.writeFile(req.body) } finally { await handle.close() }
        await save(job)
      } catch (e) { await fs.rm(image, { force: true }); throw e }
      return { ok: true, status: 'requested' }
    } catch { return fail(reply, 500, 'Failed to queue print request') }
    finally { uploads.delete(hash) }
  })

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
    const job = makeJob(digest(token).toString('hex'), customerName, 'manual')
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
      if (job) jobs.push({ id: job.id, name: job.name, ...(job.displayName && { displayName: job.displayName }), file: nameOf(job), createdAt: job.createdAt, attempts: job.attempts,
        status: job.status === 'sending' && !active.has(job.id) ? 'unconfirmed' : job.status })
    }
    return { printerName: printer || null, canOpenFolder: Boolean(openFolder), captureIntervalSeconds: await interval(), jobs }
  })
  app.post('/api/staff/open-print-folder', async (req, reply) => {
    if (!authorized(req, reply)) return
    if (!openFolder) return fail(reply, 503, 'Chỉ mở được thư mục trên máy booth Windows.')
    try { await openFolder(queue) }
    catch { return fail(reply, 503, 'Không mở được File Explorer. Hãy mở thư mục print-queue trực tiếp trên máy booth.') }
    return { ok: true }
  })
  app.put('/api/staff/settings', async (req, reply) => {
    if (!authorized(req, reply)) return
    const value = req.body?.captureIntervalSeconds
    if (!validInterval(value)) return fail(reply, 400, 'Choose 5 or 15 seconds')
    await atomicWrite(settingsPath, JSON.stringify({ captureIntervalSeconds: value }))
    return { captureIntervalSeconds: value }
  })
  app.post('/api/staff/jobs/:id/confirm', async (req, reply) => {
    if (!authorized(req, reply)) return
    const job = await load(req.params.id)
    if (!job) return fail(reply, 404, 'Job not found')
    if (job.status !== 'manual') return fail(reply, 409, 'Only manual jobs can be confirmed')
    job.status = 'printed'
    await save(job)
    return { ok: true }
  })
  for (const action of ['retry', 'approve', 'reject']) {
    app.post(`/api/staff/jobs/:id/${action}`, async (req, reply) => {
      if (!authorized(req, reply)) return
      const { id } = req.params
      if (!validId.test(id)) return fail(reply, 404, 'Job not found')
      if (active.has(id)) return fail(reply, 409, 'Job already in progress')
      active.add(id)
      try {
        const job = await load(id)
        if (!job) return fail(reply, 404, 'Job not found')
        if (action === 'retry') {
          if (job.status !== 'failed') return fail(reply, 409, 'Only failed jobs can be retried')
          if (!printer) return fail(reply, 503, 'No printer configured')
        } else {
          if (job.status !== 'requested') return fail(reply, 409, 'Job is not awaiting approval')
          if (action === 'reject') {
            await fs.rm(path.join(queue, nameOf(job)), { force: true })
            await fs.unlink(path.join(records, `${id}.json`))
            pending.delete(job.sessionHash)
            return { ok: true }
          }
          if (!printer) {
            job.status = 'manual'
            await save(job)
            return { ok: true, file: nameOf(job) }
          }
        }
        return await dispatch(job, reply)
      } finally { active.delete(id) }
    })
  }
  registerLive?.({ sessionExpiry })
  await registerFrames?.({ sessionExpiry })
  return interval
}
