import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { fileURLToPath } from 'node:url'

const vite = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, server: { middlewareMode: true, hmr: false, watch: null } })
const { evaluateInvertedS, STrigger } = await vite.ssrLoadModule('/src/lib/sPose.ts')
const { getTrackedHands } = await vite.ssrLoadModule('/src/lib/hands.ts')
await vite.close()

// Synthetic MediaPipe landmarks in mirrored preview order, not handedness-label order.
function hand(x, y, size, direction, { straight = false, angle = 0 } = {}) {
  const point = (a, b) => ({ x: (x + size * (direction * a * Math.cos(angle) - b * Math.sin(angle))) / 640,
    y: (y + size * (direction * a * Math.sin(angle) + b * Math.cos(angle))) / 480 })
  const lm = Array.from({ length: 21 }, () => point(0, 0))
  lm[4] = point(1.2, .55)
  for (let f = 0; f < 4; f++) {
    const k = 5 + 4 * f, offset = .12 * (f - 1.5)
    lm[k] = point(1, offset); lm[k + 1] = point(1.5, straight ? offset : offset - .42)
    lm[k + 3] = point(straight ? 2 : 1.65, offset)
  }
  return lm
}
const match = (...landmarks) => evaluateInvertedS(getTrackedHands({ landmarks }, 640, 480), 640, 480).match

test('accepts mirrored sign at multiple sizes, with tilt, swapped detections and one noisy fingertip', () => {
  for (const size of [8, 23, 56]) {
    const upper = hand(300, 155, size, -1, {angle: .45})
    upper[20].x += .12
    assert.ok(match(hand(313, 155 + size * 2, size, 1), upper))
  }
})
test('rejects ordinary S, same direction, side by side, flat hands, fist and missing hand', () => {
  const top = hand(320, 200, 26, -1), bottom = hand(320, 285, 26, 1)
  assert.ok(match(top, bottom))
  for (const pose of [[bottom], [hand(320, 200, 26, 1), hand(320, 285, 26, -1)], [top, hand(320, 285, 26, -1)],
    [top, hand(460, 210, 26, 1)], [hand(320, 200, 26, -1, {straight:true}), bottom]]) assert.equal(match(...pose), false)
  for (const i of [8,12,16,20]) top[i] = top[4]
  assert.equal(match(top, bottom), false)
})
test('brief dropout pauses hold, longer loss or frame stall resets it', () => {
  const t = new STrigger()
  for (const time of [0,.1,.2,.3]) t.update(true,time)
  t.update(false,.35); const before = t.dwellProgress(); t.update(true,.45)
  assert.equal(t.dwellProgress(),before)
  for (const time of [.55,.65,.75]) t.update(true,time)
  assert.ok(t.locked)
  t.reset(); t.update(true,1); t.update(true,1.1); t.update(false,1.2); t.update(true,1.6)
  assert.equal(t.dwellProgress(),0); t.update(true,10); assert.equal(t.locked,false)
})

test('requiring a fresh pose ignores a held gesture until release', () => {
  const t = new STrigger()
  t.reset(true)
  for (let i = 0; i < 20; i++) t.update(true, i / 10)
  assert.equal(t.locked, false)
  t.update(false, 2)
  for (let i = 21; i < 35; i++) t.update(true, i / 10)
  assert.equal(t.locked, true)
})
