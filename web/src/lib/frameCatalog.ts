import { TEMPLATES, type Template } from './templates.ts'

const customId = /^custom-[\w-]{12}$/
function isFrame(input: unknown): input is Template {
  if (!input || typeof input !== 'object') return false
  const t = input as Template
  return typeof t.id === 'string' && customId.test(t.id) && Number.isSafeInteger(t.version) && t.version! > 0 &&
    typeof t.name === 'string' && t.name.trim().length > 0 && t.kind === 'strip' && t.photoSlotMode === 'alpha' &&
    t.src === `/api/frames/${t.id}/art/${t.version}.png` && Array.isArray(t.photoSlots) && [2, 4, 6].includes(t.photoSlots.length) &&
    t.photoSlots.every(s => s && [s.x, s.y, s.w, s.h].every(Number.isFinite) && s.x >= 0 && s.y >= 0 && s.w > 0 && s.h > 0 && s.x + s.w <= 1 && s.y + s.h <= 1)
}

export async function listFrames(signal?: AbortSignal): Promise<Template[]> {
  try {
    const res = await fetch('/api/frames', { cache: 'no-store', signal })
    if (res.ok) {
      const frames: unknown = await res.json()
      if (Array.isArray(frames)) return [...TEMPLATES, ...frames.filter(isFrame)]
    }
  } catch (error) { if (signal?.aborted) throw error }
  return TEMPLATES
}

export async function resolveFrame(id: string, signal?: AbortSignal): Promise<Template | null> {
  const builtin = TEMPLATES.find(frame => frame.id === id)
  if (builtin) return builtin
  if (!customId.test(id)) return null
  const res = await fetch(`/api/frames/${id}`, { cache: 'no-store', signal })
  if (res.status === 404) return null
  if (!res.ok) throw new Error('Không tải được khung.')
  const frame: unknown = await res.json()
  if (!isFrame(frame) || frame.id !== id) throw new Error('Không tải được khung.')
  return frame
}
