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
