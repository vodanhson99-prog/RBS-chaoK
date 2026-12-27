import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import Fastify from 'fastify'
import { PNG } from 'pngjs'
import { registerStaff } from '../staff.mjs'

const slots = [{ x: 0.1, y: 0.1, w: 0.8, h: 0.35 }, { x: 0.1, y: 0.55, w: 0.8, h: 0.35 }]
function art(color) {
  const png = new PNG({ width: 20, height: 20 })
  png.data.fill(color); png.data[3] = 0
  return PNG.sync.write(png)
}
async function setup(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'frames-test-'))
  process.env.PRINT_STAFF_PIN = 'frame-test-pin'
  const apps = []
  t.after(async () => { await Promise.all(apps.map(app => app.close())); await fs.rm(root, { force: true, recursive: true }) })
  let fail = false
  const atomicWrite = async (file, body) => {
    if (fail && file.endsWith('.json')) throw new Error('test disk unavailable')
    return fs.writeFile(file, body)
  }
  async function restart() {
    const app = Fastify(); apps.push(app)
    let registerFrames
    try { ({ registerFrames } = await import('../frames.mjs')) } catch (err) { if (err.code !== 'ERR_MODULE_NOT_FOUND') throw err }
    await registerStaff(app, { root, atomicWrite, readSession: async () => null,
      registerFrames: ({ sessionExpiry }) => registerFrames?.(app, { root, atomicWrite, sessionExpiry }) })
    const login = await app.inject({ method: 'POST', url: '/api/staff/login', payload: { pin: 'frame-test-pin' } })
    const request = (method, url, payload, staff = true) => app.inject({ method, url, payload,
      headers: staff ? { authorization: `Bearer ${login.json().token}` } : {} })
    return request
  }
  return { request: await restart(), restart, failWrite: value => { fail = value } }
}
const payload = (name, png = art(180)) => ({ name, slots, pngBase64: png.toString('base64') })

test('only published versions are public; draft, replacement, hide and restart preserve version bytes', async t => {
  const { request, restart } = await setup(t)
  assert.equal((await request('GET', '/api/staff/frames', undefined, false)).statusCode, 401)
  const fresh = await request('POST', '/api/staff/frames', payload('Test'))
  assert.equal(fresh.statusCode, 201)
  let draft = fresh.json()
  const admin = `/api/staff/frames/${draft.id}`, url = `/api/frames/${draft.id}`
  assert.deepEqual((await request('GET', '/api/frames')).json(), [])
  assert.equal((await request('GET', `${url}/art/1.png`)).statusCode, 404)
  draft = (await request('POST', `${admin}/publish`, { revision: draft.revision })).json()
  const first = (await request('GET', url)).json()
  assert.equal(first.photoSlotMode, 'alpha')
  assert.deepEqual((await request('GET', first.src)).rawPayload, art(180))
  draft = (await request('PUT', admin, { ...payload('Changed', art(100)), revision: draft.revision })).json()
  assert.deepEqual((await request('GET', url)).json(), first)
  draft = (await request('POST', `${admin}/publish`, { revision: draft.revision })).json()
  const second = (await request('GET', url)).json()
  assert.notEqual(first.src, second.src)
  assert.deepEqual((await request('GET', second.src)).rawPayload, art(100))
  assert.equal((await request('POST', `${admin}/hide`, { revision: draft.revision })).statusCode, 200)
  const afterRestart = await restart()
  assert.equal((await afterRestart('GET', url)).statusCode, 404)
  assert.deepEqual((await afterRestart('GET', first.src)).rawPayload, art(180))
})

test('invalid PNGs, excessive dimensions and bad slot bounds fail without publishing', async t => {
  const { request } = await setup(t)
  const crc = art(180); crc[crc.length - 1] ^= 1
  const enormous = art(180); enormous.writeUInt32BE(9000, 16)
  // Valid interlaced, alpha PNG (ImageMagick): the sync decoder does not bound its inflate path.
  const interlaced = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAQAAAHxUUThAAAADElEQVR42mNgQAMAAA0AAT0lSdwAAAAASUVORK5CYII=', 'base64')
  for (const bad of [Buffer.from('not a png'), crc, enormous, interlaced, art(180).subarray(0, 45)]) {
    assert.equal((await request('POST', '/api/staff/frames', payload('invalid', bad))).statusCode, 400)
  }
  assert.equal((await request('POST', '/api/staff/frames', payload('oversize', Buffer.alloc(8 * 1024 * 1024 + 1)))).statusCode, 413)
  for (const bad of [[...slots, slots[0]], [{ ...slots[0], w: 1 }, slots[1]]]) {
    assert.equal((await request('POST', '/api/staff/frames', { ...payload('bad slots'), slots: bad })).statusCode, 400)
  }
  assert.deepEqual((await request('GET', '/api/frames')).json(), [])
})

test('stale writes and failed publication leave the previous snapshot intact', async t => {
  const { request, failWrite } = await setup(t)
  let draft = (await request('POST', '/api/staff/frames', payload('First'))).json()
  const url = `/api/staff/frames/${draft.id}`, pub = `/api/frames/${draft.id}`
  draft = (await request('POST', `${url}/publish`, { revision: draft.revision })).json()
  const edit = { ...payload('Second', art(90)), revision: draft.revision }
  assert.deepEqual((await request('GET', `${url}/art?revision=${edit.revision}`)).rawPayload, art(180))
  const writes = await Promise.all([request('PUT', url, edit), request('PUT', url, edit)])
  assert.deepEqual(writes.map(r => r.statusCode).sort(), [200, 409])
  assert.equal((await request('GET', `${url}/art?revision=${edit.revision}`)).statusCode, 409)
  draft = writes.find(r => r.statusCode === 200).json()
  failWrite(true)
  assert.equal((await request('POST', `${url}/publish`, { revision: draft.revision })).statusCode, 500)
  assert.equal((await request('GET', pub)).json().name, 'First')
  assert.equal((await request('GET', `${pub}/art/2.png`)).statusCode, 404)
})
