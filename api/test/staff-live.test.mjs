import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import Fastify from 'fastify'
import { registerStaff } from '../staff.mjs'

async function setup(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'staff-live-'))
  const app = Fastify()
  process.env.PRINT_STAFF_PIN = 'test-live-pin'
  t.after(async () => { await app.close(); await fs.rm(root, { recursive: true, force: true }) })
  let time = 10_000
  const { registerStaffLive } = await import('../staff-live.mjs')
  const now = () => time
  await registerStaff(app, { root, readSession: async () => null, atomicWrite: fs.writeFile, now,
    registerLive: ({ sessionExpiry }) => registerStaffLive(app, { sessionExpiry, now }) })
  const post = (url, token, payload = {}) => app.inject({ method: 'POST', url, payload,
    headers: token ? { authorization: `Bearer ${token}` } : {} })
  const call = (route, token, payload) => post(`/api/staff/live/${route}`, token, payload)
  const login = async () => (await post('/api/staff/login', '', { pin: 'test-live-pin' })).json().token
  const open = async () => (await call('open', await login())).json()
  return { call, open, login, post, advance: ms => { time += ms } }
}

const snap = { runId: 'run-a', phase: 'ready', saved: 0, slots: 2, slot: 0, countdown: null,
  cameraId: 'camera-a', cameras: [{ deviceId: 'camera-a', label: 'USB' }], gestureEnabled: true }

test('staff pairing requires PIN and consumes an invite once', async t => {
  const { call, open, login, advance } = await setup(t)
  assert.equal((await call('open')).statusCode, 401)
  const { boothKey, invite } = await open()
  const staff = await login()
  assert.equal((await call('claim', boothKey, { invite })).statusCode, 401)
  const claims = await Promise.all([call('claim', staff, { invite }), call('claim', staff, { invite })])
  assert.deepEqual(claims.map(r => r.statusCode).sort(), [200, 404])
  const fresh = (await call('invite', staff, { boothKey })).json().invite
  advance(120_000)
  assert.equal((await call('claim', staff, { invite: fresh })).statusCode, 404)
})

test('locking stops media lease; reauth resumes only a non-revoked pairing', async t => {
  const { call, open, login, post } = await setup(t)
  const { boothKey, invite } = await open()
  const staff = await login()
  const { resumeKey } = (await call('claim', staff, { invite })).json()
  await call('booth-sync', boothKey, { snapshot: snap })
  const paired = (await call('staff-sync', staff, { resumeKey })).json()
  assert.ok(paired.leaseMs > 0)
  await post('/api/staff/lock', staff)
  assert.equal((await call('booth-sync', boothKey, { snapshot: snap })).json().leaseMs, 0)
  assert.equal((await call('staff-sync', staff, { resumeKey })).statusCode, 401)
  const next = await login()
  const resumed = (await call('resume', next, { resumeKey })).json()
  assert.equal(resumed.resumeKey, resumeKey)
  assert.equal((await call('resume', next, { resumeKey })).json().resumeKey, resumeKey)
  assert.equal((await call('staff-sync', await login(), { resumeKey })).statusCode, 404)
  await call('revoke', next, { boothKey })
  assert.equal((await call('resume', next, { resumeKey: resumed.resumeKey })).statusCode, 404)
})

test('wrong-run, duplicate and expired shutter commands never reach booth', async t => {
  const { call, open, login, advance } = await setup(t)
  const { boothKey, invite } = await open(); const staff = await login()
  const { resumeKey } = (await call('claim', staff, { invite })).json()
  const sync = async (snapshot = snap) => (await call('booth-sync', boothKey, { snapshot })).json()
  await sync(); await call('staff-sync', staff, { resumeKey })
  const start = (id, runId = 'run-a') => call('command', staff, { resumeKey, command: { id, runId, action: 'start' } })
  assert.equal((await start('shot-a', 'run-b')).statusCode, 409)
  assert.equal((await start('shot-a')).statusCode, 202)
  assert.equal((await sync()).command.id, 'shot-a')
  assert.equal((await sync()).command, undefined)
  assert.equal((await start('shot-a')).statusCode, 409)
  advance(3000); await sync(); await call('staff-sync', staff, { resumeKey })
  assert.equal((await start('shot-b')).statusCode, 202)
  advance(2000)
  assert.equal((await sync()).command, undefined)
  assert.equal((await start('shot-c')).statusCode, 202)
  assert.equal((await sync({ ...snap, runId: 'run-b' })).command, undefined)
})
