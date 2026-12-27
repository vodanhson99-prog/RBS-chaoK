import { useLayoutEffect, useRef } from 'react'
import { idleSnapshot, livePost, staffRequest, type Ack, type LiveCommand, type LiveSnapshot, type LiveSync, type Signal } from './staffLiveApi'
import { openStaffMedia } from './staffLiveMedia'

type BoothHandlers = {
  snapshot: () => LiveSnapshot
  apply: (command: LiveCommand) => boolean
  stream: () => MediaStream | null
  thumbnails: () => (string | null)[]
}
type Invitation = { boothKey?: string; invite: string; staffOrigin: string | null }
let boothKey = ''
let current: BoothHandlers | null = null
let running = false
let pairingGeneration = 0
let pairingPending = false
let closeMedia: (() => void) | undefined

function invalidatePairingSync() {
  pairingGeneration++
  closeMedia?.()
}

async function runBridge() {
  if (running) return
  running = true
  let ack: Ack | undefined
  let peer: ReturnType<typeof openStaffMedia> | undefined
  let peerId: string | null = null
  let signals: Signal[] = []
  let expiry = 0
  const close = () => { peer?.close(); peer = undefined; peerId = null; signals = []; window.clearTimeout(expiry) }
  closeMedia = () => { close(); ack = undefined }
  window.addEventListener('pagehide', invalidatePairingSync, { once: true })
  while (boothKey) {
    if (pairingPending) {
      await new Promise(resolve => window.setTimeout(resolve, 100))
      continue
    }
    const generation = pairingGeneration
    const key = boothKey
    const started = performance.now()
    try {
      const next = await livePost<LiveSync & { command?: LiveCommand & { ttlMs: number } }>('booth-sync', key, {
        snapshot: current?.snapshot() ?? idleSnapshot, ack, signals: signals.splice(0),
      })
      if (key !== boothKey || generation !== pairingGeneration) continue
      ack = undefined
      const command = next.command
      const elapsed = performance.now() - started
      if (command && current && elapsed < Math.min(command.ttlMs, next.leaseMs)) {
        ack = { id: command.id, result: current.apply(command) ? 'applied' : 'rejected' }
      }
      const left = next.leaseMs - elapsed
      if (!next.peerId || left <= 0 || !current) close()
      else {
        if (next.peerId !== peerId || !peer) {
          close(); peerId = next.peerId
          const id = peerId
          peer = openStaffMedia({ role: 'booth', peerId: id, iceServers: next.iceServers, sendSignal: signal => {
            if (signal.peerId === peerId && signals.length < 32) signals.push(signal)
          } })
        }
        window.clearTimeout(expiry); expiry = window.setTimeout(close, left)
        const run = current.snapshot().runId
        await peer.setTrack(current.stream()?.getVideoTracks()[0] ?? null)
        for (const signal of next.signals) await peer?.applySignal(signal)
        if (current?.snapshot().runId === run) peer?.setThumbnails(run, current?.thumbnails() ?? [])
      }
    } catch (error) {
      close(); ack = undefined
      if (key === boothKey && generation === pairingGeneration && (error as { status?: number }).status === 401) boothKey = ''
    }
    if (boothKey) await new Promise(resolve => window.setTimeout(resolve, 550))
  }
  close()
  window.removeEventListener('pagehide', invalidatePairingSync)
  closeMedia = undefined
  running = false
}

async function withPin<T>(pin: string, run: (token: string) => Promise<T>): Promise<T> {
  const { token } = await staffRequest<{ token: string }>('login', '', { pin })
  pairingPending = true
  invalidatePairingSync()
  try { return await run(token) }
  finally {
    pairingPending = false
    void staffRequest('lock', token, {}).catch(() => {})
  }
}

async function openPairing(pin: string): Promise<{ invite: string; url: string | null }> {
  const data = await withPin(pin, async token => {
    if (boothKey) {
      try { return await livePost<Invitation>('invite', token, { boothKey }) }
      catch (error) { if ((error as { status?: number }).status !== 404) throw error }
    }
    return livePost<Invitation>('open', token, {})
  })
  if (data.boothKey) boothKey = data.boothKey
  void runBridge()
  let url: string | null = null
  try {
    const destination = new URL('/staff', data.staffOrigin || location.origin)
    if (destination.protocol === 'https:' || (!data.staffOrigin && destination.origin === location.origin)) {
      destination.hash = new URLSearchParams({ invite: data.invite }).toString()
      url = destination.toString()
    }
  } catch { /* Manual pairing code still works. */ }
  return { invite: data.invite, url }
}

function revoke(pin: string) {
  return withPin(pin, async token => {
    if (boothKey) await livePost('revoke', token, { boothKey })
  })
}

export function useBoothStaffBridge(handlers: BoothHandlers) {
  const latest = useRef(handlers)
  useLayoutEffect(() => { latest.current = handlers })
  useLayoutEffect(() => {
    const attached: BoothHandlers = {
      snapshot: () => latest.current.snapshot(), apply: command => latest.current.apply(command),
      stream: () => latest.current.stream(), thumbnails: () => latest.current.thumbnails(),
    }
    current = attached
    return () => { if (current === attached) current = null }
  }, [])
  return { openPairing, revoke }
}
