import { cropRectForAspect } from './geom'
import type { TrackedHand } from './hands'
import { CAPTURE_INTERVAL_SECONDS, COUNTDOWN_SECONDS } from './sPose'

type Slot = { w: number; h: number }

// Destination depends on later selection. The bright region fits *every* slot.
export function safeFraming(width: number, height: number, slots: Slot[]) {
  let left = 0, top = 0, right = width, bottom = height
  for (const slot of slots) {
    const crop = cropRectForAspect(width, height, slot.w / slot.h)
    left = Math.max(left, crop.x)
    top = Math.max(top, crop.y)
    right = Math.min(right, crop.x + crop.w)
    bottom = Math.min(bottom, crop.y + crop.h)
  }
  return { x: left, y: top, w: right - left, h: bottom - top }
}

export class CaptureSeries {
  readonly total: number
  taken = 0
  started = false
  private next: number | null = null

  constructor(slots: number) { this.total = slots * 2 }

  start(now: number) {
    if (this.started) return false
    this.started = true
    this.next = now + COUNTDOWN_SECONDS
    return true
  }

  countdown(now: number) {
    return this.next === null ? null : Math.max(1, Math.ceil(this.next - now))
  }

  takeIfDue(now: number) {
    if (this.next === null || now < this.next) return false
    this.taken++
    this.next = this.taken === this.total ? null : now + CAPTURE_INTERVAL_SECONDS
    return true
  }
}

export async function startCamera(video: HTMLVideoElement, signal: AbortSignal, deviceId = '') {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { width: { ideal: 1920 }, height: { ideal: 1080 },
      ...(deviceId ? { deviceId: { ideal: deviceId } } : { facingMode: 'user' }),
    },
  })
  const release = () => {
    stream.getTracks().forEach(track => track.stop())
    if (video.srcObject === stream) video.srcObject = null
  }
  try {
    signal.throwIfAborted()
    signal.addEventListener('abort', release, { once: true })
    video.srcObject = stream
    await video.play()
    signal.throwIfAborted()
    return stream
  } catch (error) {
    signal.removeEventListener('abort', release)
    release()
    throw error
  }
}

type FrameInfo = { frame: HTMLCanvasElement; hands: TrackedHand[]; now: number }
export type GestureStatus = 'loading' | 'available' | 'unavailable'

export function runCaptureLoop(video: HTMLVideoElement, signal: AbortSignal,
  trackHands: () => boolean, onGesture: (status: GestureStatus) => void,
  onFrame: (info: FrameInfo) => void, onError: () => void) {
  const frame = document.createElement('canvas')
  const ctx = frame.getContext('2d')!
  let detector: Awaited<ReturnType<typeof import('./hands')['createHandLandmarker']>> | undefined
  let detect: ((now: number) => TrackedHand[]) | undefined
  let raf = 0, lastTime = -1

  // Never gate the camera on a model or WASM download.
  void import('./hands').then(async ({ createHandLandmarker, getTrackedHands }) => {
    if (signal.aborted) return
    const model = await createHandLandmarker()
    if (signal.aborted) { model.close(); return }
    detector = model
    detect = now => getTrackedHands(model.detectForVideo(frame, now), frame.width, frame.height)
    onGesture('available')
  }).catch(() => { if (!signal.aborted) onGesture('unavailable') })

  const tick = (now: number) => {
    if (signal.aborted) return
    try {
      if (video.readyState >= 2 && video.videoWidth && video.currentTime !== lastTime) {
        lastTime = video.currentTime
        if (frame.width !== video.videoWidth) frame.width = video.videoWidth
        if (frame.height !== video.videoHeight) frame.height = video.videoHeight
        ctx.setTransform(-1, 0, 0, 1, frame.width, 0)
        ctx.drawImage(video, 0, 0)
        let hands: TrackedHand[] = []
        if (detect && trackHands()) {
          try { hands = detect(now) } catch { detect = undefined; onGesture('unavailable') }
        }
        onFrame({ frame, hands, now: now / 1000 })
      }
      if (!signal.aborted) raf = requestAnimationFrame(tick)
    } catch { onError() }
  }
  signal.addEventListener('abort', () => { cancelAnimationFrame(raf); detector?.close() }, { once: true })
  raf = requestAnimationFrame(tick)
}
