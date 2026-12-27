export type LiveSnapshot = {
  runId: string | null
  phase: 'idle' | 'starting' | 'ready' | 'countdown' | 'review' | 'switching' | 'uploading' | 'error'
  saved: number
  slots: number
  slot: number | null
  countdown: number | null
  cameraId: string | null
  cameras: { deviceId: string; label: string }[]
  gestureEnabled: boolean
}

export type LiveCommand = { id: string; runId: string; action: 'start' | 'cancel' | 'retake' | 'camera' | 'gesture'; slot?: number; deviceId?: string; enabled?: boolean }
export type Signal = { peerId: string; type: 'offer' | 'answer'; value: RTCSessionDescriptionInit } |
  { peerId: string; type: 'candidate'; value: RTCIceCandidateInit }
export type Ack = { id: string; result: 'applied' | 'rejected' }
export type LiveSync = { leaseMs: number; peerId: string | null; signals: Signal[]; iceServers: RTCIceServer[] }
export const idleSnapshot: LiveSnapshot = { runId: null, phase: 'idle', saved: 0, slots: 0, slot: null, countdown: null, cameraId: null, cameras: [], gestureEnabled: true }

export async function staffRequest<T>(route: string, token = '', body?: object, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`/api/staff/${route}`, {
    method: body ? 'POST' : 'GET', cache: 'no-store', signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(2000)]) : AbortSignal.timeout(2000),
    headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body && { 'Content-Type': 'application/json' }) },
    ...(body && { body: JSON.stringify(body) }),
  })
  const data = await res.json()
  if (!res.ok) throw Object.assign(new Error(res.status === 403 && route === 'login' ? 'PIN không đúng.' : data.error || 'Yêu cầu thất bại.'), { status: res.status })
  return data as T
}

export function livePost<T>(route: string, token: string, body: object, signal?: AbortSignal): Promise<T> {
  return staffRequest<T>(`live/${route}`, token, body, signal)
}

export function canApplyStaffCommand(s: LiveSnapshot, c: LiveCommand): boolean {
  if (!s.runId || s.runId !== c.runId) return false
  switch (c.action) {
    case 'start': return s.phase === 'ready' && s.saved < s.slots
    case 'cancel': return s.phase === 'countdown'
    case 'retake': return (s.phase === 'ready' || s.phase === 'review') && c.slot !== undefined && Number.isInteger(c.slot) && c.slot >= 0 && c.slot < s.saved
    case 'camera': return !['idle', 'uploading', 'switching'].includes(s.phase) && s.cameras.some(d => d.deviceId === c.deviceId)
    case 'gesture': return s.phase !== 'idle' && s.phase !== 'uploading' && typeof c.enabled === 'boolean'
    default: return false
  }
}
