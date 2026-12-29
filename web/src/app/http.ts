export class HttpError extends Error {
  constructor(public status: number, public response?: Response) { super(`HTTP ${status}`) }
}
const generations: Record<string, number> = { '/api': 0, '/api/staff': 0 }
export function authenticated(realm: string) { generations[realm] = (generations[realm] || 0) + 1 }
export async function request(path: string, options?: RequestInit) {
  const realm = path.startsWith('/api/staff/') ? '/api/staff' : '/api'
  const generation = generations[realm]
  const result = await fetch(path, options)
  if (result.status === 401 && generation === generations[realm] && !/\/(login|operator)$/.test(path)) {
    window.dispatchEvent(new CustomEvent('rbs-auth-needed', { detail: realm }))
  }
  if (!result.ok) throw new HttpError(result.status, result)
  return result
}
export function json(data: unknown): RequestInit {
  return { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }
}
export type Delivery = { url: string; expiresAt: string; qr: string }
export type PrintRequest = { id: string; sessionId: string; kind: 'original' | 'sticker'; status: 'waiting' | 'approved' | 'discarded' }
export const kindLabel = { original: 'Bản nguyên', sticker: 'Bản sticker' }
export const stateLabel = { waiting: 'Chờ thanh toán', approved: 'Được phép in', discarded: 'Đã bỏ' }
