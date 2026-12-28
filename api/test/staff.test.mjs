import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import Fastify from 'fastify'
import { registerStaff } from '../staff.mjs'

// No hardware or subprocess. Every printer outcome below comes from an injected stub.
async function booth(t, sendToPrinter, printerName = 'Test queue', openFolder) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'staff-test-'))
  process.env.PRINT_STAFF_PIN = 'unit-only-pin'
  process.env.CANON_PRINTER_NAME = printerName
  const image = path.join(root, 'sessions', 'guestTOKEN123.jpg')
  await fs.mkdir(path.dirname(image)); await fs.writeFile(image, 'frozen queue image')
  const app = Fastify()
  const options = { root, readSession: async id => id === 'guestTOKEN123', atomicWrite: fs.writeFile, sendToPrinter, openFolder }
  const interval = await registerStaff(app, options)
  app.get('/api/health', async () => ({ captureIntervalSeconds: await interval() }))
  t.after(async () => { await app.close(); await fs.rm(root, { recursive: true, force: true }) })
  let headers = {}
  const req = (method, url, payload) => app.inject({ method, url, headers, payload })
  const login = async () => {
    const result = await req('POST', '/api/staff/login', { pin: process.env.PRINT_STAFF_PIN })
    assert.equal(result.statusCode, 200)
    headers = { authorization: `Bearer ${result.json().token}` }
  }
  const status = () => req('GET', '/api/staff/status')
  const print = () => req('POST', '/api/print', { token: 'guestTOKEN123', customerName: 'My guest', pin: process.env.PRINT_STAFF_PIN })
  return { req, login, status, print, root, image, options }
}

test('authentication protects all staff operations, shared throttle, no PIN fallback', async t => {
  const { req, status, login } = await booth(t, assert.fail)
  assert.equal((await status()).statusCode, 401)
  assert.equal((await req('PUT', '/api/staff/settings', { captureIntervalSeconds: 5 })).statusCode, 401)
  assert.equal((await req('POST', '/api/staff/jobs/unknown/retry')).statusCode, 401)
  await login()
  assert.equal((await status()).statusCode, 200)
  assert.equal((await req('POST', '/api/staff/lock')).statusCode, 200)
  assert.equal((await status()).statusCode, 401)
  delete process.env.PRINT_STAFF_PIN
  assert.equal((await req('POST', '/api/staff/login', { pin: '' })).statusCode, 503)
  process.env.PRINT_STAFF_PIN = 'unit-only-pin'
  for (let i=0; i<5; i++) assert.equal((await req('POST', i % 2 ? '/api/print' : '/api/staff/login', { pin: 'wrong' })).statusCode, 403)
  const blocked = await req('POST', '/api/staff/login', { pin: process.env.PRINT_STAFF_PIN })
  assert.equal(blocked.statusCode, 429); assert.ok(Number(blocked.headers['retry-after']) > 0)
})

test('only unlocked staff can open the configured print queue, not a client-selected path', async t => {
  const opened = []
  const { req, login, root } = await booth(t, assert.fail, '', directory => opened.push(directory))
  const open = () => req('POST', '/api/staff/open-print-folder', { path: 'elsewhere' })
  assert.equal((await open()).statusCode, 401)
  await login()
  assert.equal((await open()).statusCode, 200)
  await req('POST', '/api/staff/lock')
  assert.equal((await open()).statusCode, 401)
  assert.deepEqual(opened, [path.join(root, 'print-queue')])
})

test('only 5 or 15 seconds persisted, read on restart, public health has no secrets', async t => {
  const { req, login, status, root, options } = await booth(t, assert.fail)
  await login()
  assert.deepEqual((await req('GET', '/api/health')).json(), { captureIntervalSeconds: 15 })
  for (const value of ['5', 10, null]) assert.equal((await req('PUT', '/api/staff/settings', { captureIntervalSeconds: value })).statusCode, 400)
  for (const value of [5, 15, 5]) {
    assert.equal((await req('PUT', '/api/staff/settings', { captureIntervalSeconds: value, pin: 'never persist' })).statusCode, 200)
    assert.equal((await status()).json().captureIntervalSeconds, value)
    assert.deepEqual((await req('GET', '/api/health')).json(), { captureIntervalSeconds: value })
  }
  assert.deepEqual(JSON.parse(await fs.readFile(path.join(root, 'capture-settings.json'))), { captureIntervalSeconds: 5 })
  const restart = Fastify(); t.after(() => restart.close())
  const read = await registerStaff(restart, options); assert.equal(await read(), 5)
})

test('retry frozen image without QR, concurrent retry rejected, sent jobs stay final', async t => {
  let calls = 0, release, started
  const running = new Promise(r => { started = r })
  const finish = new Promise(r => { release = r })
  const { req, login, status, print, image, root } = await booth(t, async (file, printer) => {
    assert.equal(printer, 'Test queue'); assert.equal(path.dirname(file), path.join(root, 'print-queue'))
    assert.equal(await fs.readFile(file, 'utf8'), 'frozen queue image')
    if (++calls === 1) throw Object.assign(new Error('Pre-submission failure'), { code: 2 })
    started(); await finish
  })
  const guestStatus = () => req('GET', '/api/sessions/guestTOKEN123/print-status')
  await login(); assert.equal((await print()).statusCode, 500)
  assert.deepEqual((await guestStatus()).json(), { printed: false })
  await fs.rm(image)
  const job = (await status()).json().jobs[0]; assert.equal(job.status, 'failed')
  const url = `/api/staff/jobs/${job.id}/retry`
  const pending = req('POST', url, { path: '../../ignored.jpg' }).then(r => r.statusCode)
  await running
  assert.equal((await req('POST', url)).statusCode, 409); release()
  assert.equal(await pending, 200); assert.equal((await req('POST', url)).statusCode, 409)
  assert.equal((await status()).json().jobs[0].status, 'sent'); assert.equal(calls, 2)
  assert.deepEqual((await guestStatus()).json(), { printed: true })
  assert.equal((await req('POST', '/api/staff/jobs/%2e%2e%2fsecret/retry')).statusCode, 404)
})

test('restored guest request only reaches printer once after staff approval', async t => {
  let calls = 0
  const { req, status, login, print, root, options } = await booth(t, async () => { calls++ }, '')
  await login(); await print()
  const [job] = (await status()).json().jobs
  const file = path.join(root, 'print-jobs', `${job.id}.json`)
  const record = JSON.parse(await fs.readFile(file, 'utf8'))
  await fs.writeFile(file, JSON.stringify({ ...record, status: 'requested' }))
  process.env.CANON_PRINTER_NAME = 'Test queue'
  const restart = Fastify(); t.after(() => restart.close())
  await registerStaff(restart, options)
  const url = `/api/staff/jobs/${job.id}/approve`
  assert.equal((await restart.inject('/api/sessions/guestTOKEN123/print-status')).json().pendingRequest, true)
  assert.equal((await req('POST', '/api/staff/lock')).statusCode, 200)
  assert.equal((await restart.inject({ method: 'POST', url })).statusCode, 401)
  assert.equal(calls, 0)
  const auth = await restart.inject({ method: 'POST', url: '/api/staff/login', payload: { pin: process.env.PRINT_STAFF_PIN } })
  const approve = () => restart.inject({ method: 'POST', url, headers: { authorization: `Bearer ${auth.json().token}` } })
  const results = await Promise.all([approve(), approve()])
  assert.deepEqual(results.map(r => r.statusCode).sort(), [200, 409])
  assert.equal(calls, 1)
  assert.deepEqual((await restart.inject('/api/sessions/guestTOKEN123/print-status')).json(), { printed: true })
})

test('manual, unknown and interrupted outcomes cannot be retried', async t => {
  for (const mode of ['manual', 'unconfirmed']) {
    const { req, login, status, print, root } = await booth(t, async () => { throw new Error('Unknown outcome') }, mode === 'manual' ? '' : 'Test queue')
    await login(); assert.equal((await print()).statusCode, mode === 'manual' ? 200 : 500)
    const job = (await status()).json().jobs[0]; assert.equal(job.status, mode)
    const retry = () => req('POST', `/api/staff/jobs/${job.id}/retry`)
    assert.equal((await retry()).statusCode, 409)
    const record = path.join(root, 'print-jobs', `${job.id}.json`)
    await fs.writeFile(record, JSON.stringify({ ...job, status: 'sending' }))
    assert.equal((await status()).json().jobs[0].status, 'unconfirmed'); assert.equal((await retry()).statusCode, 409)
    await fs.writeFile(record, JSON.stringify({ ...job, name: '../../outside', status: 'failed' }))
    assert.equal((await retry()).statusCode, 404)
  }
})
