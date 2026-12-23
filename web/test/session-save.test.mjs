import test from 'node:test'
import assert from 'node:assert/strict'
import { uploadSession, updateSession } from '../src/lib/api.ts'

for (const save of [uploadSession, updateSession.bind(null, 'token', 'editKey')]) {
  test(`${save.name} rejects a stalled save so the draft can be retried`, async t => {
    const timeout = new DOMException('Timed out', 'TimeoutError')
    t.mock.method(AbortSignal, 'timeout', () => AbortSignal.abort(timeout))
    t.mock.method(globalThis, 'fetch', async (_, { signal }) => {
      signal?.throwIfAborted()
      return Response.json({})
    })
    await assert.rejects(save(new Blob(['photo'])), { name: 'TimeoutError' })
  })
}
