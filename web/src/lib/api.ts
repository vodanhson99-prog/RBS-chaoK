import { pickupSettings } from './pickupSettings.ts'

export type SessionMeta = {
  token: string
  url: string
  expiresAt: string
}

export async function fetchLanHost(): Promise<string | null> {
  try {
    const res = await fetch('/api/lan')
    if (!res.ok) return null
    const data = (await res.json()) as { host?: string | null }
    return data.host || null
  } catch {
    return null
  }
}

/** Prefer the public deployment; never put the booth's loopback address in a phone QR. */
export async function shareOrigin(settings?: Awaited<ReturnType<typeof pickupSettings>>): Promise<string> {
  const { publicBase } = settings ?? await pickupSettings()
  const localOnly = (host: string) => host === 'localhost' || host.endsWith('.localhost') || host === '[::1]' || host === '0.0.0.0' || /^127\.\d+\.\d+\.\d+$/.test(host)
  if (publicBase) {
    try {
      const url = new URL(publicBase)
      if (['https:', 'http:'].includes(url.protocol) && !localOnly(url.hostname)) return url.origin
    } catch { /* Fall back to the booth address on invalid configuration. */ }
  }
  const { protocol, hostname, port, origin } = window.location
  if (!localOnly(hostname)) return origin
  const lan = await fetchLanHost()
  if (!lan) throw new Error('No phone-reachable host configured')
  return `${protocol}//${lan}${port ? `:${port}` : ''}`
}

export type CreatedSession = SessionMeta & { editKey: string }

export async function uploadSession(blob: Blob): Promise<CreatedSession> {
  const res = await fetch('/api/sessions', {
    method: 'POST',
    headers: { 'Content-Type': blob.type || 'image/jpeg' },
    body: blob,
    signal: AbortSignal.timeout(60_000),
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(text || `Upload failed (${res.status})`)
  }
  return res.json()
}

export async function updateSession(token: string, editKey: string, blob: Blob): Promise<SessionMeta> {
  const res = await fetch(sessionImageUrl(token), {
    method: 'PUT',
    headers: { 'Content-Type': blob.type || 'image/jpeg', Authorization: `Bearer ${editKey}` },
    body: blob,
    signal: AbortSignal.timeout(60_000),
  })
  if (!res.ok) throw new Error(`Update failed (${res.status})`)
  return res.json()
}

export async function fetchSession(token: string): Promise<SessionMeta> {
  const res = await fetch(`/api/sessions/${encodeURIComponent(token)}`, { cache: 'no-store' })
  if (res.status === 404) throw new Error('Link expired or not found')
  if (!res.ok) throw new Error(`Failed to load session (${res.status})`)
  return res.json()
}

export function sessionImageUrl(token: string): string {
  return `/api/sessions/${encodeURIComponent(token)}/image`
}

export type PrintJobResult = {
  ok: boolean
  file?: string
  error?: string
}

export async function requestPrint(token: string, customerName: string, pin: string): Promise<PrintJobResult> {
  const res = await fetch('/api/print', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, customerName, pin }),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error || `Print failed (${res.status})`)
  return data as PrintJobResult
}
