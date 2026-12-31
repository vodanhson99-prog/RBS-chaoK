import { useEffect, useRef, useState } from 'react'
import type { HandLandmarker } from '@mediapipe/tasks-vision'
import { isSStroke, type StrokePoint } from './sGesture'
import wasmLoaderPath from '../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.js?url&no-inline'
import wasmBinaryPath from '../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.wasm?url&no-inline'

export function useSGesture(video: HTMLVideoElement, { enabled, onTrigger }: { enabled: boolean; onTrigger: () => void }) {
  const trigger = useRef(onTrigger)
  useEffect(() => { trigger.current = onTrigger }, [onTrigger])
  const [available, setAvailable] = useState(false)
  useEffect(() => {
    if (!enabled) return
    let stopped = false, frame = 0, last = -Infinity, lastFrame = -1
    let landmarker: HandLandmarker | undefined
    const points: StrokePoint[] = []
    function tick(now: number) {
      frame = requestAnimationFrame(tick)
      if (!landmarker || document.hidden || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) { points.length = 0; return }
      if (now - last < 75 || video.currentTime === lastFrame) return
      last = now; lastFrame = video.currentTime
      try {
        const hand = landmarker.detectForVideo(video, now).landmarks[0]
        if (!hand) { points.length = 0; return }
        const distance = (i: number) => Math.hypot((hand[i].x - hand[0].x) * video.videoWidth / video.videoHeight, hand[i].y - hand[0].y)
        // Require a pointing index finger rather than interpreting every moving hand as input.
        if (distance(8) < distance(6) * 1.25 || distance(12) > distance(10) * 1.15) { points.length = 0; return }
        const point = { x: hand[8].x * video.videoWidth / video.videoHeight, y: hand[8].y, at: now }
        const previous = points.at(-1)
        if (previous && (now - previous.at > 250 || Math.hypot(point.x - previous.x, point.y - previous.y) > .22)) points.length = 0
        points.push(point)
        while (points.length && now - points[0].at > 2200) points.shift()
        if (isSStroke(points)) { cancelAnimationFrame(frame); trigger.current() }
      } catch {
        // One dropped frame must not disable gesture input for this capture.
        points.length = 0
      }
    }
    setAvailable(false)
    void import('@mediapipe/tasks-vision').then(async ({ HandLandmarker }) => {
      if (stopped) return
      const model = await HandLandmarker.createFromOptions({ wasmLoaderPath, wasmBinaryPath }, {
        baseOptions: { modelAssetPath: '/hand-runtime/hand_landmarker.task', delegate: 'CPU' },
        runningMode: 'VIDEO', numHands: 1, minHandDetectionConfidence: .65, minHandPresenceConfidence: .65, minTrackingConfidence: .65,
      })
      if (stopped) { model.close(); return }
      landmarker = model; setAvailable(true); frame = requestAnimationFrame(tick)
    }).catch(() => { /* Local buttons and staff control remain available. */ })
    return () => { stopped = true; cancelAnimationFrame(frame); landmarker?.close() }
  }, [video, enabled])
  return enabled && available
}
