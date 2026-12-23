import { useLayoutEffect, useRef } from 'react'

export const BOOTH_KEY = 'rbs.remote.booth.v1'
export const PHONE_KEY = 'rbs.remote.phone.v1'

export function stored(key: string) {
  try { return localStorage.getItem(key) || '' } catch { return '' }
}

export async function remoteCall<T>(path: string, token = '', body = {}): Promise<T> {
  const res = await fetch(`/api/remote/${path}`, {
    method: 'POST', cache: 'no-store', credentials: 'omit', redirect: 'error',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body), signal: AbortSignal.timeout(4000),
  })
  if (!res.ok) throw new Error(String(res.status))
  return res.json()
}

// New phase on each ready/busy transition, reconnect and mount: never drain yesterday's clicks.
export function useBoothRemote(ready: boolean, onStart: () => void) {
  const start = useRef(onStart)
  useLayoutEffect(() => { start.current = onStart }, [onStart])
  useLayoutEffect(() => {
    const booth = stored(BOOTH_KEY)
    if (!booth) return
    const newPhase = () => crypto.getRandomValues(new Uint32Array(4)).join('-')
    let phase = newPhase()
    let alive = true
    let timer = 0
    async function tick() {
      try {
        const data = await remoteCall<{ start: boolean }>('sync', booth, { ready, phase })
        if (!alive) return
        if (ready && data.start) start.current()
      } catch (error) {
        if (error instanceof Error && error.message === '403') return
        phase = newPhase()
      }
      if (alive) timer = window.setTimeout(tick, 550)
    }
    void tick()
    return () => { alive = false; window.clearTimeout(timer) }
  }, [ready])
}
