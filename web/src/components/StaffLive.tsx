import { useEffect, useRef, useState, type FormEvent } from 'react'
import { canApplyStaffCommand, livePost, type Ack, type LiveCommand, type LiveSnapshot, type LiveSync, type Signal } from '../lib/staffLiveApi'
import { openStaffMedia } from '../lib/staffLiveMedia'

type Props = { token: string | null; active: boolean; requestUnlock: () => void; invitation: string }
type Pair = { resumeKey: string; pairedUntil: number }
type CommandInput = Omit<LiveCommand, 'id' | 'runId'>
type Status = LiveSync & { snapshot: LiveSnapshot | null; ack?: Ack }

export function StaffLive({ token, active, requestUnlock, invitation }: Props) {
  const session = useRef<Pair & { token: string } | null>(null)
  const view = useRef<HTMLVideoElement>(null)
  const restart = useRef(false)
  const currentRun = useRef<string | null>(null)
  const pendingRef = useRef('')
  const requestUnlockRef = useRef(requestUnlock)
  const [invite, setInvite] = useState(invitation)
  const [paired, setPaired] = useState(false)
  const [snapshot, setSnapshot] = useState<LiveSnapshot | null>(null)
  const [online, setOnline] = useState(false)
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [playing, setPlaying] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const [mediaError, setMediaError] = useState(false)
  const [images, setImages] = useState<Record<number, string>>({})
  const [selected, setSelected] = useState('')
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState('')
  useEffect(() => { requestUnlockRef.current = requestUnlock }, [requestUnlock])

  useEffect(() => {
    if (!active || !token || !paired) return
    const controller = new AbortController()
    let peer: ReturnType<typeof openStaffMedia> | undefined
    let peerId: string | null = null
    let signals: Signal[] = []
    let timer = 0, deadline = 0
    const close = () => {
      peer?.close(); peer = undefined; peerId = null; signals = []
      setStream(null); setPlaying(false); setBlocked(false); setImages({})
    }
    const offline = () => {
      if (peerId) restart.current = true
      close(); setOnline(false); setSnapshot(null); currentRun.current = null
      if (pendingRef.current) setError('Mất kết nối. Kiểm tra booth trước khi gửi lệnh mới.')
      pendingRef.current = ''; setPending('')
    }
    async function tick() {
      const pair = session.current
      if (!pair || controller.signal.aborted || !token) return
      const started = performance.now()
      try {
        if (pair.token !== token) {
          const next = await livePost<Pair>('resume', token, { resumeKey: pair.resumeKey }, controller.signal)
          if (controller.signal.aborted) return
          session.current = { ...next, token }
        }
        const result = await livePost<Status>('staff-sync', token, {
          resumeKey: session.current?.resumeKey, signals: signals.splice(0), restartMedia: restart.current || undefined,
        }, controller.signal)
        if (controller.signal.aborted) return
        restart.current = false
        const left = result.leaseMs - (performance.now() - started)
        if (left <= 0) offline()
        else {
          window.clearTimeout(deadline); deadline = window.setTimeout(offline, left)
          setOnline(true); setSnapshot(result.snapshot)
          if (currentRun.current !== result.snapshot?.runId) {
            close(); currentRun.current = result.snapshot?.runId ?? null
            setSelected(''); setMediaError(false)
          }
          if (result.ack && result.ack.id === pendingRef.current) {
            if (result.ack.result === 'rejected') setError('Booth đã đổi trạng thái. Kiểm tra rồi thử lại.')
            else setNote('Booth đã nhận thao tác.')
            pendingRef.current = ''; setPending('')
          }
          if (!result.peerId) close()
          else {
            try {
              if (result.peerId !== peerId || !peer) {
                close(); peerId = result.peerId
                peer = openStaffMedia({ role: 'staff', peerId, iceServers: result.iceServers, sendSignal: signal => {
                  if (signal.peerId === peerId && signals.length < 32) signals.push(signal)
                }, onVideo: setStream, onThumbnail: ({ runId, index, image }) => {
                  if (runId === currentRun.current) setImages(previous => ({ ...previous, [index]: image }))
                }, onState: state => {
                  if (state === 'failed' || state === 'disconnected') { setMediaError(true); setPlaying(false) }
                  else if (state === 'connected') setMediaError(false)
                } })
              }
              for (const signal of result.signals) await peer.applySignal(signal)
            } catch { close(); setMediaError(true) }
          }
        }
      } catch (e) {
        if (controller.signal.aborted) return
        offline()
        const status = (e as { status?: number }).status
        if (status === 401) { requestUnlockRef.current(); return }
        if (status === 404) { session.current = null; setPaired(false); setError('Ghép đã hết hạn. Lấy mã mới ở booth.'); return }
      }
      if (!controller.signal.aborted) timer = window.setTimeout(() => { void tick() }, 550)
    }
    void tick()
    return () => { controller.abort(); window.clearTimeout(timer); window.clearTimeout(deadline); offline() }
  }, [active, paired, token])

  useEffect(() => {
    const video = view.current
    if (!video || !stream) return
    let current = true
    video.srcObject = stream
    const videoProgress = () => {
      const quality = video.getVideoPlaybackQuality?.()
      return quality ? quality.totalVideoFrames - quality.droppedVideoFrames : video.currentTime
    }
    let frames = videoProgress()
    let lastFrame = performance.now()
    const watch = window.setInterval(() => {
      const now = performance.now(), progress = videoProgress()
      if (!video.paused && progress !== frames) {
        frames = progress; lastFrame = now; setPlaying(true)
      } else if (now - lastFrame >= 2000) setPlaying(false)
    }, 500)
    void video.play().catch(() => { if (current) setBlocked(true) })
    return () => {
      current = false; window.clearInterval(watch)
      if (video.srcObject === stream) video.srcObject = null
    }
  }, [stream])

  useEffect(() => {
    if (!pending) return
    const timer = window.setTimeout(() => {
      if (pendingRef.current !== pending) return
      pendingRef.current = ''; setPending(''); setError('Chưa xác nhận thao tác. Kiểm tra booth trước khi thử lại.')
    }, 3000)
    return () => window.clearTimeout(timer)
  }, [pending])

  async function claim(e: FormEvent) {
    e.preventDefault()
    if (!token || busy || !invite.trim()) return
    setBusy(true); setError('')
    try {
      const result = await livePost<Pair>('claim', token, { invite: invite.trim() })
      session.current = { ...result, token }; setInvite(''); setPaired(true)
    } catch (e) { setError(e instanceof Error ? e.message : 'Không ghép được booth.') }
    finally { setBusy(false) }
  }
  async function leave() {
    if (!token || !session.current || busy) return
    setBusy(true); setError('')
    try { await livePost('leave', token, { resumeKey: session.current.resumeKey }); session.current = null; setPaired(false) }
    catch (e) { setError(e instanceof Error ? e.message : 'Không thể ngắt ghép.') }
    finally { setBusy(false) }
  }
  function allowed(action: CommandInput) {
    return Boolean(online && snapshot?.runId && !pending && canApplyStaffCommand(snapshot, { ...action, id: 'new', runId: snapshot.runId }))
  }
  async function command(action: CommandInput) {
    if (!token || !session.current || !snapshot?.runId || pendingRef.current || !allowed(action)) return
    const id = crypto.randomUUID()
    pendingRef.current = id; setPending(id); setError(''); setNote('')
    try { await livePost('command', token, { resumeKey: session.current.resumeKey, command: { ...action, id, runId: snapshot.runId } }) }
    catch (e) {
      if (pendingRef.current !== id) return
      pendingRef.current = ''; setPending(''); setError(e instanceof Error ? e.message : 'Không gửi được thao tác.')
    }
  }

  if (!active || !token) return null
  return <section className="staff-live" aria-labelledby="staff-live-title">
    <div className="staff-section-head"><h2 id="staff-live-title">Booth trực tiếp</h2>
      {paired && <button type="button" disabled={busy} onClick={() => void leave()}>Ngắt ghép</button>}</div>
    {error && <p className="staff-error" role="alert">{error}</p>}
    {!paired ? <form onSubmit={claim} className="staff-inline-form">
      <p>Lấy mã ghép trên máy booth. Camera điện thoại không được mở.</p>
      <label>Mã ghép <input autoComplete="off" value={invite} onChange={e => setInvite(e.target.value)} required /></label>
      <button type="submit" className="staff-primary" disabled={busy || !invite.trim()}>{busy ? 'Đang ghép…' : 'Ghép booth'}</button>
    </form> : <>
      <p role="status">{!online ? 'Booth mất kết nối hoặc đang đồng bộ.' : !snapshot?.runId ? 'Đã ghép · Đang chờ lượt chụp' :
        `${snapshot.cameras.find(c => c.deviceId === snapshot.cameraId)?.label ?? 'Chưa có nguồn camera'} · ${snapshot.saved}/${snapshot.slots} ảnh${snapshot.countdown !== null ? ` · Chụp sau ${snapshot.countdown} giây` : ''}`}</p>
      {online && snapshot?.runId && <div className="staff-live-layout">
        <div>
          <div className="staff-video">
            <video ref={view} muted playsInline aria-label="Video từ camera booth" onPlaying={() => { setPlaying(true); setBlocked(false) }} onWaiting={() => setPlaying(false)} />
            {(!playing || mediaError) && <p>{mediaError ? 'Mất video. Điều khiển booth vẫn hoạt động.' : snapshot.phase === 'switching' ? 'Đang đổi camera…' : 'Đang chờ hình từ camera.'}</p>}
          </div>
          {blocked && <button type="button" onClick={() => void view.current?.play().catch(() => setBlocked(true))}>Phát video</button>}
          {(!playing || mediaError) && <button type="button" onClick={() => { restart.current = true; setMediaError(false); setPlaying(false) }}>Kết nối lại video</button>}
          <ol className="staff-live-shots">{Array.from({ length: snapshot.slots }, (_, index) => <li key={index}>
            <button type="button" aria-label={`Chụp lại ô ${index + 1}`} disabled={!allowed({ action: 'retake', slot: index })}
              onClick={() => void command({ action: 'retake', slot: index })}>
              {images[index] && <img src={images[index]} alt="" />}<span>Ô {index + 1}</span>
            </button>
          </li>)}</ol>
        </div>
        <div className="staff-live-controls">
          {(snapshot.phase === 'error' || snapshot.phase === 'switching') && <p>{snapshot.phase === 'error' ? 'Camera lỗi. Chọn nguồn khác để chụp tiếp.' : 'Đang mở camera. Ảnh cũ vẫn được giữ.'}</p>}
          <button type="button" className="staff-primary" disabled={!allowed({ action: 'start' })} onClick={() => void command({ action: 'start' })}>Chụp tay</button>
          <button type="button" disabled={!allowed({ action: 'cancel' })} onClick={() => void command({ action: 'cancel' })}>Hủy đếm ngược</button>
          <label>Camera trên máy booth <select value={selected || snapshot.cameraId || ''} onChange={e => setSelected(e.target.value)}>
            <option value="">Chọn nguồn</option>{snapshot.cameras.map(d => <option key={d.deviceId} value={d.deviceId}>{d.label}</option>)}
          </select></label>
          <button type="button" disabled={!allowed({ action: 'camera', deviceId: selected || snapshot.cameraId || '' })}
            onClick={() => void command({ action: 'camera', deviceId: selected || snapshot.cameraId || '' })}>Đổi camera</button>
          <button type="button" aria-pressed={!snapshot.gestureEnabled} disabled={!allowed({ action: 'gesture', enabled: !snapshot.gestureEnabled })}
            onClick={() => void command({ action: 'gesture', enabled: !snapshot.gestureEnabled })}>{snapshot.gestureEnabled ? 'Tạm tắt cử chỉ' : 'Bật lại cử chỉ'}</button>
          <p role="status">{pending ? 'Đang chờ booth xác nhận…' : note}</p>
        </div>
      </div>}
    </>}
  </section>
}
