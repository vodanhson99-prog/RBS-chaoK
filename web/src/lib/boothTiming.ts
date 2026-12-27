import { COUNTDOWN_SECONDS } from './sPose'

export type Pace = 5 | 15
export function defaultPace(settings: unknown): Pace {
  return settings && typeof settings === 'object' && 'captureIntervalSeconds' in settings && settings.captureIntervalSeconds === 5 ? 5 : 15
}

// Deadlines use the camera's monotonic clock, in seconds. A retake never changes saved count.
export class BoothTiming {
  readonly slots: number
  pace: Pace = 15
  saved = 0
  dueAt: number | null = null
  retake: number | null = null
  private resumeAfterRetake = false

  constructor(slots: number) { this.slots = slots }
  get canChoosePace() { return !this.saved && this.dueAt === null }
  get canStart() { return this.dueAt === null && this.saved < this.slots }
  get slot() { return this.retake ?? this.saved }

  choosePace(pace: Pace) {
    if (this.canChoosePace) this.pace = pace
  }

  start(now: number) {
    if (!this.canStart) return false
    this.dueAt = now + COUNTDOWN_SECONDS
    return true
  }

  startRetake(index: number, now: number) {
    if (!Number.isInteger(index) || index < 0 || index >= this.saved || this.retake !== null) return false
    this.resumeAfterRetake = this.dueAt !== null
    this.retake = index
    this.dueAt = now + COUNTDOWN_SECONDS
    return true
  }

  cancel(now: number, resumeSeries = true) {
    this.dueAt = resumeSeries && this.retake !== null && this.resumeAfterRetake ? now + this.pace : null
    this.retake = null
    this.resumeAfterRetake = false
  }

  // Called only after the photo, sticker layer and thumbnail have all rendered successfully.
  savedFrame(now: number) {
    if (this.retake !== null) { this.cancel(now); return }
    this.saved++
    this.dueAt = this.saved < this.slots ? now + this.pace : null
  }
}
