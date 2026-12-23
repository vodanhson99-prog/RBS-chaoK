import assert from 'node:assert/strict'
import { test } from 'node:test'
import { shareOrigin } from '../src/lib/api.ts'

for (const [label, booth, base, lan, expected] of [
  ['configured public base overrides localhost', 'http://localhost:5173', 'https://photos.example/', '10.0.0.12', 'https://photos.example'],
  ['configured loopback cannot override a reachable booth', 'https://booth.example', 'http://127.0.0.1:8787', null, 'https://booth.example'],
  ['hosted fallback when health unavailable', 'https://booth.example', null, null, 'https://booth.example'],
  ['LAN fallback for localhost', 'http://localhost:5173', null, '10.0.0.12', 'http://10.0.0.12:5173'],
  ['no unusable loopback QR', 'http://localhost:5173', null, null, null],
]) {
  test(label, async t => {
    globalThis.window = { location: new URL(booth) }
    t.after(() => { delete globalThis.window })
    t.mock.method(globalThis, 'fetch', async path => path === '/api/lan' ? Response.json({host: lan}) : base ? Response.json({publicBase: base}) : new Response(null,{status:503}))
    if (expected) assert.equal(await shareOrigin(), expected)
    else await assert.rejects(shareOrigin())
  })
}
