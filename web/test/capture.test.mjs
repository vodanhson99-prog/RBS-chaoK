import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { cropRectForAspect } from '../src/lib/geom.ts'

const vite = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, ws: false, watch: null } })
const { startCamera } = await vite.ssrLoadModule('/src/lib/capture.ts')
await vite.close()

function camera(t, getUserMedia) {
  const previous = Object.getOwnPropertyDescriptor(navigator, 'mediaDevices')
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } })
  t.after(() => {
    if (previous) Object.defineProperty(navigator, 'mediaDevices', previous)
    else delete navigator.mediaDevices
  })
}

test('late camera permission after leaving stops the stream without attaching it', async t => {
  let stops = 0
  const stream = { getTracks: () => [{ stop: () => { stops++ } }] }
  const permission = Promise.withResolvers()
  camera(t, () => permission.promise)
  const controller = new AbortController()
  const video = { srcObject: null, play: async () => assert.fail('video must not play') }
  const starting = startCamera(video, controller.signal)
  controller.abort()
  permission.resolve(stream)
  await assert.rejects(starting, { name: 'AbortError' })
  assert.equal(stops, 1)
  assert.equal(video.srcObject, null)
})

for (const missing of [null, 'NotFoundError', 'OverconstrainedError']) {
  test(missing ? `missing camera (${missing}) falls back to default` : 'selected camera wins over resolution preferences', async t => {
    const stream = { getTracks: () => [] }
    const devices = []
    camera(t, async ({ video }) => {
      devices.push(video.deviceId)
      if (missing && devices.length === 1) {
        throw Object.assign(new DOMException('Camera missing', missing), { constraint: 'deviceId' })
      }
      return stream
    })
    const video = { srcObject: null, play: async () => {} }
    assert.equal(await startCamera(video, new AbortController().signal, 'usb-camera'), stream)
    assert.deepEqual(devices, missing ? [{ exact: 'usb-camera' }, undefined] : [{ exact: 'usb-camera' }])
    assert.equal(video.srcObject, stream)
  })
}

test('missing explicitly selected staff camera does not silently use another source', async t => {
  let calls = 0
  camera(t, async () => {
    if (++calls === 1) throw new DOMException('Camera missing', 'NotFoundError')
    return { getTracks: () => [] }
  })
  const video = { srcObject: null, play: async () => {} }
  await assert.rejects(startCamera(video, new AbortController().signal, 'missing-camera', true), { name: 'NotFoundError' })
  assert.equal(calls, 1)
  assert.equal(video.srcObject, null)
})

test('failed playback detaches and stops the acquired stream', async t => {
  let stops = 0
  const stream = { getTracks: () => [{ stop: () => { stops++ } }] }
  const failure = new Error('Cannot play camera')
  camera(t, async () => stream)
  const video = { srcObject: null, play: async () => { throw failure } }
  await assert.rejects(startCamera(video, new AbortController().signal), error => error === failure)
  assert.equal(stops, 1)
  assert.equal(video.srcObject, null)
})

test('switching cameras while playback is pending releases only the old stream', async t => {
  let stops = 0
  const stream = { getTracks: () => [{ stop: () => { stops++ } }] }
  const playing = Promise.withResolvers()
  const ready = Promise.withResolvers()
  camera(t, async () => stream)
  const controller = new AbortController()
  const video = { srcObject: null, play: () => { ready.resolve(); return playing.promise } }
  const starting = startCamera(video, controller.signal)
  await ready.promise
  const replacement = { getTracks: () => [] }
  video.srcObject = replacement
  controller.abort()
  const stopsAtAbort = stops
  playing.resolve()
  await assert.rejects(starting, { name: 'AbortError' })
  assert.equal(stopsAtAbort, 1)
  assert.equal(stops, 1)
  assert.equal(video.srcObject, replacement)
})

test('denied permission remains denied without retry', async t => {
  let requests = 0
  const failure = new DOMException('Permission denied', 'NotAllowedError')
  camera(t, async () => { requests++; throw failure })
  const video = { srcObject: null }
  await assert.rejects(startCamera(video, new AbortController().signal, 'usb-camera'), error => error === failure)
  assert.equal(requests, 1)
  assert.equal(video.srcObject, null)
})

test('framing guide follows the active slot aspect', () => {
  assert.deepEqual(cropRectForAspect(1200, 800, 2), { x: 0, y: 100, w: 1200, h: 600 })
  assert.deepEqual(cropRectForAspect(1920, 1080, 2 / 3), { x: 600, y: 0, w: 720, h: 1080 })
})
