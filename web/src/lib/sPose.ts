import { dist } from './geom'
import type { TrackedHand } from './hands'

export const COUNTDOWN_SECONDS = 5
export const CAPTURE_INTERVAL_SECONDS = 15
export const POSE_DWELL_SECONDS = 0.55
const TRACK_GRACE = 0.22 // seconds; tolerate a blink, never credit it as a hold

export type SEval = {
  match: boolean
  score: number
  upper: TrackedHand | null
  lower: TrackedHand | null
  hint: string
}

// Middle two of four fingers: one occluded pinky or jumping fingertip cannot steer a hand.
function median4(values: number[]) {
  values.sort((a, b) => a - b)
  return (values[1] + values[2]) / 2
}

function measure(hand: TrackedHand, sign: number) {
  const scale = median4(hand.knuckles.map(p => dist(hand.wrist, p)))
  const dx = sign * median4(hand.tips.map(p => p.x - hand.wrist.x))
  const dy = median4(hand.tips.map(p => p.y - hand.wrist.y))
  const reach = Math.hypot(dx, dy)
  const opening = median4(hand.tips.map(p => dist(hand.thumb, p)))
  // Straight fingers on a flat palm have no bend at the middle joint. Use a
  // broad screen-space check only for long fingers, not for foreshortened hands.
  const bend = median4(hand.tips.map((tip, i) => {
    const base = hand.knuckles[i], joint = hand.joints[i]
    return (dist(base, joint) + dist(joint, tip) - dist(base, tip)) / scale
  }))
  return { scale, direction: dx / Math.max(1, reach), extent: reach / scale, opening: opening / scale, bend }
}

/** Input is already mirrored by the capture loop. Left/right mean what guests see. */
export function evaluateInvertedS(hands: TrackedHand[], frameW: number, frameH: number): SEval {
  const [upper, lower] = [...hands].sort((a, b) => a.palm.y - b.palm.y)
  const result = (hint: string, score = 0, match = false): SEval => ({ upper: upper ?? null, lower: lower ?? null, hint, score, match })
  if (!lower) return result('Show both hands or press START')
  const top = measure(upper, -1), bottom = measure(lower, 1)
  const span = (top.scale + bottom.scale) / 2
  if (Math.min(top.scale, bottom.scale) < Math.max(5, Math.min(frameW, frameH) * 0.012)) return result('Bring both hands closer to the camera')
  const dy = (lower.palm.y - upper.palm.y) / span
  const dx = Math.abs(lower.wrist.x - upper.wrist.x) / span
  if (dy < 0.45 || dy > 5.8 || dx > 3) return result('Stack one hand above the other, not side by side')
  if ([top, bottom].some(h => h.extent < 0.83 || h.opening < 0.38 || (h.extent > 1.65 && h.bend < 0.025))) return result('Open both hands into loose curves')
  // Require *both* hands to point outward. Placement alone cannot compensate for a wrong direction.
  const direction = Math.min(top.direction, bottom.direction)
  if (direction < 0.40) return result(top.direction < bottom.direction ? 'Turn the upper fingertips left' : 'Turn the lower fingertips right')
  return result('Hold the inverted S', direction, true)
}

export class STrigger {
  locked = false
  private held = 0
  private lastFrame: number | null = null
  private lastMatch: number | null = null

  private waitForRelease = false

  reset(waitForRelease = false): void {
    this.waitForRelease = waitForRelease
    this.locked = false
    this.held = 0
    this.lastFrame = this.lastMatch = null
  }

  dwellProgress(): number { return Math.min(1, this.held / POSE_DWELL_SECONDS) }

  update(match: boolean, now: number): void {
    if (this.waitForRelease) {
      if (!match) this.waitForRelease = false
      return
    }
    if (this.locked) return
    if (this.lastMatch !== null && (now - this.lastMatch > TRACK_GRACE || now < this.lastMatch)) this.reset()
    if (match) {
      if (this.lastFrame !== null && this.lastFrame === this.lastMatch) this.held += now - this.lastFrame
      this.lastMatch = now
      this.locked = this.held >= POSE_DWELL_SECONDS
    }
    this.lastFrame = now
  }
}
