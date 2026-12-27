import type { Signal } from './staffLiveApi'

type Thumbnail = { runId: string; index: number; image: string }
const maxImage = 16 * 1024

export function readStaffThumbnail(input: unknown): Thumbnail | null {
  if (typeof input !== 'string' || input.length > maxImage + 256) return null
  try {
    const v = JSON.parse(input)
    return v && typeof v.runId === 'string' && Number.isInteger(v.index) && v.index >= 0 && v.index < 6 &&
      typeof v.image === 'string' && v.image.length <= maxImage && /^data:image\/jpeg;base64,[\w+/]+={0,2}$/.test(v.image) ? v : null
  } catch { return null }
}

async function smallImage(source: string): Promise<string | null> {
  const img = new Image()
  img.src = source
  await img.decode()
  const canvas = document.createElement('canvas')
  const scale = Math.min(1, 160 / Math.max(img.width, img.height))
  canvas.width = Math.max(1, Math.round(img.width * scale)); canvas.height = Math.max(1, Math.round(img.height * scale))
  canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height)
  for (const quality of [0.65, 0.4, 0.25]) {
    const jpeg = canvas.toDataURL('image/jpeg', quality)
    if (jpeg.length <= maxImage && jpeg !== 'data:,') return jpeg
  }
  return null
}

type Options = {
  role: 'booth' | 'staff'; peerId: string; iceServers: RTCIceServer[]
  sendSignal: (signal: Signal) => void
  onVideo?: (stream: MediaStream) => void
  onThumbnail?: (image: Thumbnail) => void
  onState?: (state: RTCPeerConnectionState) => void
}

export function openStaffMedia({ role, peerId, iceServers, sendSignal, onVideo, onThumbnail, onState }: Options) {
  const pc = new RTCPeerConnection({ iceServers })
  const sender = role === 'booth' ? pc.addTransceiver('video', { direction: 'sendonly' }).sender : null
  let channel = role === 'booth' ? pc.createDataChannel('thumbnails') : null
  let closed = false
  let track: MediaStreamTrack | null = null
  let candidates: RTCIceCandidateInit[] = []
  let cells: (string | null)[] = []
  let run: string | null = null
  let generation = 0
  const queued = new Set<number>()
  const sent = new Map<number, string>()

  const offer = async () => {
    const description = await pc.createOffer()
    await pc.setLocalDescription(description)
    if (!closed) sendSignal({ peerId, type: 'offer', value: description })
  }
  pc.onicecandidate = ({ candidate }) => {
    if (!closed && candidate) sendSignal({ peerId, type: 'candidate', value: candidate.toJSON() })
  }
  pc.onconnectionstatechange = () => { if (!closed) onState?.(pc.connectionState) }
  pc.ontrack = ({ track, streams }) => { if (!closed) onVideo?.(streams[0] ?? new MediaStream([track])) }
  pc.ondatachannel = ({ channel: remote }) => {
    if (closed || remote.label !== 'thumbnails') { remote.close(); return }
    channel = remote
    remote.onmessage = ({ data }) => {
      const result = readStaffThumbnail(data)
      if (!closed && result) onThumbnail?.(result)
    }
  }
  async function sendImages() {
    if (!run || channel?.readyState !== 'open' || channel.bufferedAmount > 48 * 1024) return
    const id = run, version = generation
    for (const [index, source] of cells.entries()) {
      if (!source || sent.get(index) === source || queued.has(index)) continue
      queued.add(index)
      const image = await smallImage(source).catch(() => null)
      if (version !== generation) return
      queued.delete(index)
      if (closed || !image || cells[index] !== source || channel?.readyState !== 'open') continue
      if (channel.bufferedAmount > 48 * 1024) return
      channel.send(JSON.stringify({ runId: id, index, image }))
      sent.set(index, source)
    }
  }
  if (channel) channel.onopen = () => { void sendImages() }
  return {
    async setTrack(next: MediaStreamTrack | null) {
      if (!sender || closed || next === track) return
      const first = !pc.localDescription
      await sender.replaceTrack(next)
      track = next
      if (next) {
        const params = sender.getParameters()
        if (params.encodings[0]) {
          params.encodings[0].scaleResolutionDownBy = Math.max(1, (next.getSettings().height ?? 480) / 480)
          params.encodings[0].maxFramerate = 15
          await sender.setParameters(params).catch(() => {})
        }
        if (first && !closed) await offer()
      }
    },
    async applySignal(signal: Signal) {
      if (closed || signal.peerId !== peerId) return
      if (signal.type === 'candidate') {
        if (pc.remoteDescription) await pc.addIceCandidate(signal.value)
        else if (candidates.length < 64) candidates.push(signal.value)
        return
      }
      if (signal.type !== (role === 'staff' ? 'offer' : 'answer')) return
      await pc.setRemoteDescription(signal.value)
      for (const candidate of candidates.splice(0)) await pc.addIceCandidate(candidate).catch(() => {})
      if (role === 'staff' && !closed) {
        const description = await pc.createAnswer()
        await pc.setLocalDescription(description)
        if (!closed) sendSignal({ peerId, type: 'answer', value: description })
      }
    },
    setThumbnails(runId: string | null, images: (string | null)[]) {
      if (role !== 'booth' || closed) return
      if (runId !== run) { generation++; sent.clear(); queued.clear() }
      run = runId; cells = images.slice(0, 6)
      void sendImages()
    },
    close() {
      if (closed) return
      closed = true; generation++; cells = []; candidates = []; sent.clear(); queued.clear()
      channel?.close(); pc.close()
    },
  }
}
