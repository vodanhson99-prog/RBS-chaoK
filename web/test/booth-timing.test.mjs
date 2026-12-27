import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const vite = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, hmr: false, watch: null } })
const { BoothTiming, defaultPace } = await vite.ssrLoadModule('/src/lib/boothTiming.ts')
await vite.close()

test('health accepts numeric fast/relaxed only; unavailable or malformed defaults to relaxed', () => {
  assert.equal(defaultPace({ captureIntervalSeconds: 5 }), 5)
  for (const value of [15, '5', 6, null, false, undefined]) assert.equal(defaultPace({ captureIntervalSeconds: value }), 15)
  assert.equal(defaultPace(null), 15)
})

for (const slots of [2, 4, 6]) test(`${slots} slots: one start, fixed 5s lead-in, chosen interval locked through review`, () => {
  for (const pace of [5, 15]) {
    const series = new BoothTiming(slots)
    series.choosePace(pace)
    assert.equal(series.start(100), true)
    assert.equal(series.start(100), false)
    series.choosePace(pace === 5 ? 15 : 5)
    for (let i = 0; i < slots; i++) {
      assert.equal(series.slot, i)
      assert.equal(series.dueAt, 105 + i * pace)
      assert.equal(series.start(series.dueAt), false)
      series.savedFrame(series.dueAt)
    }
    assert.equal(series.saved, slots)
    assert.equal(series.dueAt, null)
    assert.equal(series.start(201), false)
  }
})

test('mid-series retake or cancel resumes at next empty slot; review retake captures only once', () => {
  for (const commit of [false, true]) {
    const series = new BoothTiming(3)
    series.start(0); series.savedFrame(5); series.savedFrame(20)
    assert.equal(series.startRetake(2, 21), false)
    for (const [when, saved] of [[21, 2], [48, 3]]) {
      assert.equal(series.startRetake(0, when), true)
      assert.equal(series.slot, 0)
      assert.equal(series.startRetake(1, when + 1), false)
      assert.equal(series.dueAt, when + 5)
      if (commit) series.savedFrame(when + 5)
      else series.cancel(when + 5)
      assert.equal(series.saved, saved)
      assert.equal(series.slot, saved)
      assert.equal(series.dueAt, saved === 2 ? when + 20 : null)
      if (series.dueAt !== null) series.savedFrame(series.dueAt)
    }
  }
})
