import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { after, test } from 'node:test'

const data = await fs.mkdtemp(path.join(os.tmpdir(), 'photobooth-test-'))
process.env.PHOTOBOOTH_DATA_DIR = data
process.env.CANON_PRINTER_NAME = ''
process.env.PRINT_STAFF_PIN = 'test-staff-pin'
const { app } = await import('../server.mjs')
after(async () => { await app.close(); await fs.rm(data, { recursive: true, force: true }) })

const jpeg = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAj/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAAAP/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AJ/AB//Z', 'base64')
// A second JPEG with a comment segment.
const edited = Buffer.concat([jpeg.subarray(0, 2), Buffer.from([255, 254, 0, 3, 65]), jpeg.subarray(2)])
const headers = { 'content-type': 'image/jpeg' }
const create = async () => (await app.inject({ method: 'POST', url: '/api/sessions', headers, payload: jpeg })).json()
const route = id => `/api/sessions/${id}`
const image = id => app.inject(`${route(id)}/image`)
const replace = (id, key, payload = edited) => app.inject({ method: 'PUT', url: `${route(id)}/image`, headers: { ...headers, ...(key && { authorization: `Bearer ${key}` }) }, payload })
const print = (token, pin) => app.inject({ method: 'POST', url: '/api/print', payload: { token, customerName: 'Guest', pin } })

test('health advertises manual print queue only when staff printing is enabled', async () => {
  const pin = process.env.PRINT_STAFF_PIN
  try {
    assert.equal((await app.inject('/api/health')).json().printingEnabled, true)
    process.env.PRINT_STAFF_PIN = '   '
    assert.equal((await app.inject('/api/health')).json().printingEnabled, false)
  } finally { process.env.PRINT_STAFF_PIN = pin }
})

test('creation gives booth a private key; guest QR and expiry survive replacement', async () => {
  const { token, url, expiresAt, editKey } = await create()
  assert.equal(typeof editKey, 'string')
  assert.notEqual(editKey, token)
  assert.equal(new URL(url).pathname, `/p/${token}`)
  const expected = { token, url, expiresAt }
  const first = await image(token)
  assert.deepEqual(first.rawPayload, jpeg)
  assert.match(first.headers['cache-control'], /no-store/)
  const saved = await replace(token, editKey)
  assert.equal(saved.statusCode, 200)
  assert.deepEqual(saved.json(), expected)
  assert.deepEqual((await app.inject(route(token))).json(), expected)
  assert.deepEqual((await image(token)).rawPayload, edited)
  const job = await print(token, process.env.PRINT_STAFF_PIN)
  assert.equal(job.statusCode, 200)
  assert.deepEqual(await fs.readFile(path.join(data, 'print-queue', job.json().file)), edited)
})

test('manual confirmation updates only that guest and never submits another copy', async () => {
  const { token } = await create()
  const other = await create()
  const state = async id => (await app.inject(`${route(id)}/print-status`)).json()
  const pin = process.env.PRINT_STAFF_PIN
  const queuedFile = (await print(token, pin)).json().file
  assert.deepEqual(await state(token), { printed: false })
  const login = await app.inject({ method: 'POST', url: '/api/staff/login', payload: { pin } })
  const headers = { authorization: `Bearer ${login.json().token}` }
  const { jobs } = (await app.inject({ url: '/api/staff/status', headers })).json()
  const job = jobs.find(j => j.status === 'manual' && j.file === queuedFile)
  const url = `/api/staff/jobs/${job.id}/confirm`
  assert.equal((await app.inject({ method: 'POST', url })).statusCode, 401)
  assert.equal((await app.inject({ method: 'POST', url, headers })).statusCode, 200)
  assert.deepEqual(await state(token), { printed: true })
  assert.deepEqual(await state(other.token), { printed: false })
  const confirmed = (await app.inject({ url: '/api/staff/status', headers })).json().jobs.find(j => j.id === job.id)
  assert.equal(confirmed.status, 'printed')
  assert.equal(confirmed.attempts, 0)
})

test('phone queues selected JPEG once, needs staff approval, leaves original untouched', async () => {
  const { token } = await create()
  const submit = (id = token, body = edited) => app.inject({ method: 'POST', url: `${route(id)}/print-request?name=MobileGuest`, headers, payload: body })
  const state = async () => (await app.inject(`${route(token)}/print-status`)).json()
  const pin = process.env.PRINT_STAFF_PIN
  try {
    delete process.env.PRINT_STAFF_PIN
    assert.equal((await submit()).statusCode, 503)
  } finally { process.env.PRINT_STAFF_PIN = pin }
  assert.equal((await submit('noSession000')).statusCode, 404)
  assert.equal((await submit(token, Buffer.alloc(64))).statusCode, 400)
  const results = await Promise.all([submit(), submit()])
  assert.equal(results.filter(r => r.statusCode >= 200 && r.statusCode < 300).length, 1)
  assert.ok(results.some(r => r.statusCode === 409))
  assert.deepEqual((await image(token)).rawPayload, jpeg)
  assert.deepEqual(await state(), { printed: false, pendingRequest: true })
  const login = await app.inject({ method: 'POST', url: '/api/staff/login', payload: { pin } })
  const auth = { authorization: `Bearer ${login.json().token}` }
  const current = async () => (await app.inject({ url: '/api/staff/status', headers: auth })).json().jobs.find(j => j.name === 'MobileGuest' && j.status === 'requested')
  const job = await current()
  assert.equal(job.attempts, 0)
  assert.deepEqual(await fs.readFile(path.join(data, 'print-queue', job.file)), edited)
  const action = (id, op, headers) => app.inject({ url: `/api/staff/jobs/${id}/${op}`, method: 'POST', headers })
  for (const op of ['approve', 'reject']) assert.equal((await action(job.id, op)).statusCode, 401)
  assert.equal((await action(job.id, 'confirm', auth)).statusCode, 409)
  assert.equal((await action(job.id, 'reject', auth)).statusCode, 200)
  await assert.rejects(fs.access(path.join(data, 'print-queue', job.file)), { code: 'ENOENT' })
  assert.ok((await submit()).statusCode < 300)
  const next = await current()
  assert.equal((await action(next.id, 'approve', auth)).statusCode, 200)
  assert.equal((await action(next.id, 'approve', auth)).statusCode, 409)
  assert.equal((await state()).printed, false)
  assert.equal((await action(next.id, 'confirm', auth)).statusCode, 200)
  assert.equal((await state()).printed, true)
})

test('wrong and missing keys, foreign owner and rejected body preserve published image', async () => {
  const owner = await create()
  const other = await create()
  for (const key of [undefined, owner.token, other.editKey]) {
    assert.equal((await replace(owner.token, key)).statusCode, 403)
  }
  assert.equal((await replace(owner.token, owner.editKey, Buffer.alloc(1))).statusCode, 400)
  assert.deepEqual((await image(owner.token)).rawPayload, jpeg)
})

test('storage failure leaves last published bytes available for retry', async t => {
  const { token, editKey } = await create()
  const fault = t.mock.method(fs, 'rename', async () => { throw new Error('test storage unavailable') })
  assert.equal((await replace(token, editKey)).statusCode, 500)
  fault.mock.restore()
  assert.deepEqual((await image(token)).rawPayload, jpeg)
  assert.equal((await replace(token, editKey)).statusCode, 200)
})

test('photo session cannot control paired remote', async () => {
  const { editKey } = await create()
  const reply = await app.inject({ method: 'POST', url: '/api/remote/info', headers: { authorization: `Bearer ${editKey}` } })
  assert.equal(reply.statusCode, 403)
})

test('old links remain readable but have no edit permission', async () => {
  const id = 'legacyTOKEN1'
  await fs.writeFile(path.join(data, 'sessions', `${id}.json`), JSON.stringify({ token: id, expiresAt: '2099-01-01T00:00:00Z' }))
  await fs.writeFile(path.join(data, 'sessions', `${id}.jpg`), jpeg)
  assert.deepEqual((await image(id)).rawPayload, jpeg)
  assert.equal((await replace(id, undefined)).statusCode, 403)
})

test('invalid IDs and expired or invalid expiry cannot be read, edited or printed', async () => {
  for (const [id, expiresAt] of [['short', '2099-01-01'], ['expired12345', '2000-01-01'], ['badexpiry123', 'invalid']]) {
    await fs.writeFile(path.join(data, 'sessions', `${id}.json`), JSON.stringify({ token: id, expiresAt }))
    await fs.writeFile(path.join(data, 'sessions', `${id}.jpg`), jpeg)
    assert.equal((await app.inject(route(id))).statusCode, 404)
    assert.equal((await app.inject(`${route(id)}/print-status`)).statusCode, 404)
    assert.equal((await image(id)).statusCode, 404)
    assert.equal((await replace(id, 'wrong')).statusCode, 404)
    assert.equal((await print(id, process.env.PRINT_STAFF_PIN)).statusCode, 404)
  }
})

test('print fails closed without configuration and throttles repeated PIN failures', async () => {
  const { token } = await create()
  const queue = path.join(data, 'print-queue')
  const before = await fs.readdir(queue)
  const pin = process.env.PRINT_STAFF_PIN
  delete process.env.PRINT_STAFF_PIN
  try { assert.equal((await print(token, pin)).statusCode, 503) }
  finally { process.env.PRINT_STAFF_PIN = pin }
  assert.equal((await print(token)).statusCode, 403)
  for (let n = 1; n < 5; n++) assert.equal((await print(token, 'wrong')).statusCode, 403)
  const blocked = await print(token, pin)
  assert.equal(blocked.statusCode, 429)
  assert.ok(Number(blocked.headers['retry-after']) > 0)
  assert.deepEqual(await fs.readdir(queue), before)
  assert.equal((await image(token)).statusCode, 200)
})
