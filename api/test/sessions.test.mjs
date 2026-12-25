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
