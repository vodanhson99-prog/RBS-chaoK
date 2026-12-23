import { cp, mkdir } from 'node:fs/promises'

const output = new URL('../public/hand-runtime/', import.meta.url)
const wasm = new URL('.', import.meta.resolve('@mediapipe/tasks-vision/vision_wasm_internal.wasm'))
await mkdir(output, { recursive: true })
await Promise.all([
  cp(wasm, new URL('wasm/', output), { recursive: true }),
  cp(new URL('../../models/hand_landmarker.task', import.meta.url), new URL('hand_landmarker.task', output)),
])
