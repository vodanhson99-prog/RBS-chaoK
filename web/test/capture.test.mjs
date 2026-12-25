import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
const vite = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, hmr: false, watch: null } })
const capture = await vite.ssrLoadModule('/src/lib/capture.ts')
await vite.close()

for (const [slots, total] of [[2, 4], [4, 8], [6, 12]]) {
  test(`${slots} slots: simultaneous starts produce exactly ${total} timed captures`, () => {
    const series = new capture.CaptureSeries(slots)
    assert.equal(series.takeIfDue(100), false)
    assert.deepEqual([100, 100, 100].map(t => series.start(t)), [true, false, false])
    assert.equal(series.countdown(101.1), 4)
    assert.equal(series.takeIfDue(104.99), false)
    for (let i = 0; i < total; i++) {
      const now = 105 + 15 * i
      assert.equal(series.takeIfDue(now), true)
      assert.equal(series.takeIfDue(now), false)
      assert.equal(series.start(now), false)
      if (i === 0) {
        assert.equal(series.countdown(106), 14)
        assert.equal(series.countdown(119.9), 1)
        assert.equal(series.takeIfDue(119.99), false)
      }
      if (i < total - 1) assert.equal(series.countdown(now), 15)
    }
    assert.equal(series.takeIfDue(10000), false)
    assert.equal(series.countdown(10000), null)
  })
}

test('late camera permission after leaving never attaches a stream', async () => {
  let stopped = false
  const stream = { getTracks: () => [{ stop: () => { stopped = true } }] }
  const restore = Object.getOwnPropertyDescriptor(navigator, 'mediaDevices')
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => stream } })
  try {
    const controller = new AbortController()
    const video = { srcObject: null, play: async () => {} }
    const starting = capture.startCamera(video, controller.signal)
    controller.abort()
    await assert.rejects(starting, { name: 'AbortError' })
    assert.equal(stopped, true)
    assert.equal(video.srcObject, null)
  } finally {
    if (restore) Object.defineProperty(navigator, 'mediaDevices', restore)
    else delete navigator.mediaDevices
  }
})

test('stored camera is preferred, not required: unplugging it permits browser fallback', async () => {
  const controller = new AbortController()
  const requests = []
  const stream = { getTracks: () => [] }
  const previous = Object.getOwnPropertyDescriptor(navigator, 'mediaDevices')
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async options => { requests.push(options); return stream } } })
  try {
    const video = { srcObject: null, play: async () => {} }
    await capture.startCamera(video, controller.signal, 'usb-camera')
    assert.deepEqual(requests[0].video.deviceId, { ideal: 'usb-camera' })
    assert.equal(video.srcObject, stream)
  } finally {
    controller.abort()
    if (previous) Object.defineProperty(navigator, 'mediaDevices', previous)
    else delete navigator.mediaDevices
  }
})

test('framing guide fits all destinations, even for mixed slot aspects', () => {
  assert.deepEqual(capture.safeFraming(1200, 800, [{ w: 2, h: 1 }, { w: 1, h: 1 }]),
    { x: 200, y: 100, w: 800, h: 600 })
  assert.deepEqual(capture.safeFraming(1920, 1080, [{ w: 2, h: 3 }]),
    { x: 600, y: 0, w: 720, h: 1080 })
})
