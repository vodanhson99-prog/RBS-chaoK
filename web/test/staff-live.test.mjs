import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const vite = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, ws: false, watch: null } })
const { BoothTiming } = await vite.ssrLoadModule('/src/lib/boothTiming.ts')
await vite.close()

const snapshot = { runId: 'current', phase: 'countdown', saved: 1, slots: 2, slot: 1, countdown: 4,
  cameraId: 'USB', cameras: [{ deviceId: 'USB', label: 'USB' }], gestureEnabled: true }

test('staff cancellation clears a countdown even during a retake of an earlier slot', () => {
  const clock = new BoothTiming(4)
  clock.start(0); clock.savedFrame(5); clock.startRetake(0, 6); clock.cancel(7, false)
  assert.equal(clock.dueAt, null)
  assert.equal(clock.saved, 1)
  assert.equal(clock.slot, 1)
})

test('booth refuses stale staff clicks and disallows retake during countdown', async () => {
  const { canApplyStaffCommand } = await import('../src/lib/staffLiveApi.ts')
  assert.equal(canApplyStaffCommand(snapshot, { id: 'x', runId: 'old', action: 'cancel' }), false)
  assert.equal(canApplyStaffCommand(snapshot, { id: 'x', runId: 'current', action: 'retake', slot: 0 }), false)
  assert.equal(canApplyStaffCommand(snapshot, { id: 'x', runId: 'current', action: 'cancel' }), true)
  assert.equal(canApplyStaffCommand({ ...snapshot, phase: 'error' }, { id: 'x', runId: 'current', action: 'camera', deviceId: 'USB' }), true)
})

test('media swap replaces the sender track without owning or stopping the camera', async t => {
  const { openStaffMedia, readStaffThumbnail } = await import('../src/lib/staffLiveMedia.ts')
  const oldTrack = { getSettings: () => ({ height: 1080 }), stop: () => assert.fail('camera owned by booth') }
  const replacement = { getSettings: () => ({ height: 720 }), stop: () => assert.fail('camera owned by booth') }
  const replaced = []
  let closed = false
  t.mock.method(globalThis, 'setTimeout', globalThis.setTimeout)
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'RTCPeerConnection')
  t.after(() => descriptor ? Object.defineProperty(globalThis, 'RTCPeerConnection', descriptor) : delete globalThis.RTCPeerConnection)
  Object.defineProperty(globalThis, 'RTCPeerConnection', { configurable: true, value: class {
    addTransceiver() { return { sender: { replaceTrack: async track => replaced.push(track), getParameters: () => ({ encodings: [{}] }), setParameters: async () => {} } } }
    createDataChannel() { return { close() {} } }
    async createOffer() { return { type: 'offer', sdp: 'fixture' } }
    async setLocalDescription() {}
    close() { closed = true }
  } })
  const media = openStaffMedia({ role: 'booth', peerId: 'peer', iceServers: [], sendSignal() {} })
  await media.setTrack(oldTrack); await media.setTrack(replacement); media.close()
  assert.deepEqual(replaced, [oldTrack, replacement])
  assert.equal(closed, true)
  const jpeg = 'data:image/jpeg;base64,AA=='
  assert.deepEqual(readStaffThumbnail(JSON.stringify({ runId: 'a', index: 0, image: jpeg })), { runId: 'a', index: 0, image: jpeg })
  assert.equal(readStaffThumbnail(JSON.stringify({ runId: 'a', index: 6, image: jpeg })), null)
  assert.equal(readStaffThumbnail(JSON.stringify({ runId: 'a', index: 0, image: 'data:image/svg+xml,anything' })), null)
})
