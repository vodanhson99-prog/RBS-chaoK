import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { TEMPLATES } from '../src/lib/templates.ts'
test('menu offers two-, four- and six-photo strips with real frames', async () => {
  const strips = TEMPLATES.filter(t => t.kind === 'strip')
  assert.deepEqual([...new Set(strips.map(t => t.photoSlots.length))].sort(), [2,4,6])
  const files = await readdir(new URL('../public/frames/', import.meta.url))
  assert.deepEqual(files.sort(), strips.map(t => t.src.split('/').pop()).sort())
  for (const t of strips) {
    assert.ok((await readFile(new URL(`../public${t.src}`, import.meta.url))).length > 100)
    for (const s of t.photoSlots) assert.ok(s.x >= 0 && s.y >= 0 && s.w > 0 && s.h > 0 && s.x+s.w <= 1 && s.y+s.h <= 1)
  }
})

test('custom frames never substitute another frame when hidden or malformed', async t => {
  const { listFrames, resolveFrame } = await import('../src/lib/frameCatalog.ts')
  const id = 'custom-abcdefgh1234'
  const slots = [{ x: 0.1, y: 0.1, w: 0.8, h: 0.3 }, { x: 0.1, y: 0.5, w: 0.8, h: 0.3 }]
  const good = { id, version: 2, kind: 'strip', name: 'Example', photoSlots: slots, photoSlotMode: 'alpha', src: `/api/frames/${id}/art/2.png` }
  const fetch = t.mock.method(globalThis, 'fetch', async () => { throw new Error('offline') })
  assert.deepEqual(await listFrames(), TEMPLATES)
  fetch.mock.mockImplementation(async () => new Response(null, { status: 404 }))
  assert.equal(await resolveFrame(id), null)
  fetch.mock.mockImplementation(async () => Response.json(good))
  assert.equal((await resolveFrame(id)).version, 2)
  fetch.mock.mockImplementation(async () => Response.json({ ...good, src: '/api/frames/custom-other0000000/art/2.png' }))
  await assert.rejects(resolveFrame(id))
})
