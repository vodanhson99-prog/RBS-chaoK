import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { fileURLToPath } from 'node:url'

const vite = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, server: { middlewareMode: true, hmr: false, watch: null } })
const { evaluateInvertedS, STrigger } = await vite.ssrLoadModule('/src/lib/sPose.ts')
await vite.close()

const hand = (x, y, tipX) => ({ label: '', wrist: { x, y }, tipCentroid: { x: tipX, y }, palm: { x, y }, tips: [] })
test('accepts a smaller but correctly oriented S, rejects wrong direction', () => {
  assert.equal(evaluateInvertedS([hand(320, 200, 280), hand(320, 290, 360)], 640, 480).match, true)
  assert.equal(evaluateInvertedS([hand(320, 200, 360), hand(320, 290, 280)], 640, 480).match, false)
  assert.equal(evaluateInvertedS([hand(320, 200, 280)], 640, 480).match, false)
})
test('brief tracking dropout does not reset dwell, sustained loss does', () => {
  const trigger = new STrigger()
  trigger.update(true, 0)
  trigger.update(false, 0.3)
  trigger.update(true, 0.4)
  trigger.update(true, 0.95)
  assert.equal(trigger.locked, true)
  trigger.reset()
  trigger.update(true, 1)
  trigger.update(false, 1.2)
  trigger.update(false, 1.5)
  trigger.update(true, 1.6)
  assert.equal(trigger.locked, false)
})
