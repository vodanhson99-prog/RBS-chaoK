import type { Sticker } from './photos'

export type Decoration = { shape: Sticker, x: number, y: number, size: number }
export type Edit = { zoom: number, x: number, y: number, stickers: Decoration[] }
type Draft = { order: number[], edits: Edit[] }
const prefix = 'rbs-edit:'
const ttl = 24 * 60 * 60 * 1000

export function clearEditDraft(key: string) {
  try { sessionStorage.removeItem(prefix + key) } catch { /* Storage can be unavailable. */ }
}
export function loadEditDraft(key: string, slots: number, count: number): Draft | undefined {
  try {
    const value = JSON.parse(sessionStorage.getItem(prefix + key) || 'null')
    const number = (n: unknown, min: number, max: number) => typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max
    if (!value || !number(value.saved, Date.now() - ttl, Date.now()) || !Array.isArray(value.order) || value.order.length !== slots || new Set(value.order).size !== slots || !value.order.every((n: unknown) => typeof n === 'number' && Number.isInteger(n) && number(n, 0, count - 1)) || !Array.isArray(value.edits) || value.edits.length !== count || !value.edits.every((e: Edit) => e && number(e.zoom, 1, 3) && number(e.x, -100, 100) && number(e.y, -100, 100) && Array.isArray(e.stickers) && e.stickers.length <= 100 && e.stickers.every(s => s && (s.shape === 'star' || s.shape === 'heart') && number(s.x, 0, 100) && number(s.y, 0, 100) && number(s.size, 3, 50)))) {
      clearEditDraft(key); return undefined
    }
    return { order: value.order, edits: value.edits }
  } catch { clearEditDraft(key); return undefined }
}
export function saveEditDraft(key: string, draft: Draft) {
  try { sessionStorage.setItem(prefix + key, JSON.stringify({ ...draft, saved: Date.now() })) } catch { /* Editing remains available without storage. */ }
}
