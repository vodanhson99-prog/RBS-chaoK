import test from 'node:test'
import assert from 'node:assert/strict'
import Fastify from 'fastify'
import remote from './remote.mjs'

import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

async function relay(t) {
  if (!t.remoteFile) {
    const dir = await mkdtemp(join(tmpdir(), 'booth-test-'))
    t.remoteFile = join(dir, 'pairs.json')
    t.after(() => rm(dir, { recursive: true, force: true }))
  }
  const app = Fastify()
  await app.register(remote, { prefix: '/api/remote', remoteFile: t.remoteFile })
  t.after(() => app.close())
  return (route, token, payload = {}) => app.inject({ method: 'POST', url: `/api/remote/${route}`, payload,
    headers: token ? { authorization: `Bearer ${token}` } : {} })
}
async function pair(t) {
  const post = await relay(t)
  const { booth } = (await post('create')).json()
  const { invite } = (await post('invite', booth)).json()
  const claim = await post('claim', invite)
  assert.equal(claim.statusCode, 200)
  const { phone } = claim.json()
  return { post, booth, phone, invite, poll: (phase, ready = true) => post('sync', booth, { phase, ready }),
    status: async () => (await post('status', phone)).json(), tap: ticket => post('start', phone, { ticket }) }
}

test('only dedicated phone credential controls camera; invite is consumed once', async t => {
  const { post, booth, phone, invite } = await pair(t)
  assert.notEqual(booth, phone)
  assert.equal((await post('claim', invite)).statusCode, 403)
  for (const token of [booth, invite, 'guest-image-token', undefined]) {
    assert.equal((await post('status', token)).statusCode, 403)
  }
  assert.equal((await post('invite', phone)).statusCode, 403)
  assert.equal((await post('sync', phone, { ready: true, phase: 'one' })).statusCode, 403)
  assert.equal((await post('status', phone)).headers['cache-control'], 'no-store')
})

test('one tap per ready phase; busy and old phases cannot queue shots', async t => {
  const { poll, tap, status } = await pair(t)
  await poll('one')
  const { state, ticket } = await status()
  assert.equal(state, 'ready')
  assert.equal((await tap(ticket)).statusCode, 200)
  assert.equal((await tap(ticket)).statusCode, 409)
  assert.equal((await poll('one')).json().start, true)
  assert.equal((await poll('one')).json().start, false)
  await poll('busy', false)
  assert.equal((await tap(ticket)).statusCode, 409)
  assert.equal((await poll('two')).json().start, false)
  assert.equal((await tap(ticket)).statusCode, 409)
  await tap((await status()).ticket)
  assert.equal((await poll('three')).json().start, false)
})

test('stale tap, undelivered command, offline booth lease and old invite expire', async t => {
  const { post, booth, status, poll, tap } = await pair(t)
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() })
  await poll('one')
  const { ticket } = await status()
  t.mock.timers.tick(10_000)
  assert.equal((await status()).state, 'offline')
  await poll('one')
  assert.equal((await tap(ticket)).statusCode, 409)
  await tap((await status()).ticket)
  t.mock.timers.tick(10_000)
  assert.equal((await poll('one')).json().start, false)
  const other = (await post('create')).json().booth
  assert.notEqual(other, booth)
  const { invite } = (await post('invite', other)).json()
  t.mock.timers.tick(600_000)
  assert.equal((await post('claim', invite)).statusCode, 403)
})

test('replacement phone revokes old phone, and credentials expire at end of day', async t => {
  const { post, booth, phone } = await pair(t)
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() })
  const { invite } = (await post('invite', booth)).json()
  const next = (await post('claim', invite)).json().phone
  assert.notEqual(next, phone)
  assert.equal((await post('status', phone)).statusCode, 403)
  assert.equal((await post('status', next)).statusCode, 200)
  t.mock.timers.tick(24 * 60 * 60_000)
  assert.equal((await post('status', next)).statusCode, 403)
  assert.equal((await post('invite', booth)).statusCode, 403)
})

test('fresh server reconnects existing pair only after laptop resumes; commands not restored', async t => {
  const { booth, phone, poll, tap, status } = await pair(t)
  await poll('one')
  await tap((await status()).ticket)
  const fresh = await relay(t)
  assert.equal((await fresh('status', phone)).json().state, 'offline')
  assert.equal((await fresh('sync', booth, { ready: true, phase: 'relaunch' })).json().start, false)
  assert.equal((await fresh('status', phone)).json().state, 'ready')
})
