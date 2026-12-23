import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import ShotSelection from '../components/ShotSelection'
import { CaptureSeries, runCaptureLoop, safeFraming, startCamera, type GestureStatus } from '../lib/capture'
import { loadTemplateAssets } from '../lib/compose'
import type { CapturedShot } from '../lib/crop'
import { drawCropMask } from '../lib/drawOverlay'
import { COUNTDOWN_SECONDS, evaluateInvertedS, STrigger } from '../lib/sPose'
import { templateById, type Template } from '../lib/templates'
import { useBoothRemote } from '../lib/useBoothRemote'
import './booth-redesign.css'

function GestureGuide() {
  // Two open hands, fingertips left above and right below, as seen in the mirror.
  const hand = 'M38 9 L32 9 Q28 5 23 5 L14 5 Q12 5 12 7 L22 9 L8 7 Q5 7 6 10 L20 13 L5 11 Q2 11 3 14 L19 17 L7 15 Q4 15 5 18 L20 22 Q24 24 29 23 L23 27 Q21 30 24 30 L35 24 L40 19 Z'
  return <svg className="capture-hands" viewBox="0 0 68 65" aria-hidden="true">
    <g fill="currentColor"><path d={hand} transform="translate(9 0)" /><path d={hand} transform="translate(59 65) rotate(180)" /></g>
  </svg>
}

const cameraHelp = 'Kiểm tra webcam và cho phép trang này dùng camera trong phần quyền của trình duyệt, rồi thử lại.'

function Capture({ template }: { template: Template }) {
  const video = useRef<HTMLVideoElement>(null)
  const preview = useRef<HTMLCanvasElement>(null)
  const seriesRef = useRef<CaptureSeries | null>(null)
  const [shots, setShots] = useState<CapturedShot[] | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [deviceId, setDeviceId] = useState(() => {
    try { return localStorage.getItem('rbs.capture.camera') ?? '' } catch { return '' }
  })
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const [phase, setPhase] = useState<'loading' | 'ready' | 'running' | 'error'>('loading')
  const [error, setError] = useState(cameraHelp)
  const [gesture, setGesture] = useState<GestureStatus>('loading')
  const [holding, setHolding] = useState(false)
  const [countdown, setCountdown] = useState<number | null>(null)
  const [taken, setTaken] = useState(0)
  const [total, setTotal] = useState((template.photoSlots?.length ?? 6) * 2)

  const start = useCallback(() => {
    if (!seriesRef.current?.start(performance.now() / 1000)) return
    setPhase('running')
    setCountdown(COUNTDOWN_SECONDS)
  }, [])
  useBoothRemote(phase === 'ready' && !shots, start)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    const camera = video.current!
    const canvas = preview.current!
    // A frame click may still grant fullscreen; direct links use the full viewport instead.
    if (document.fullscreenEnabled && !document.fullscreenElement && navigator.userActivation?.isActive) {
      void canvas.closest('main')?.requestFullscreen().catch(() => {})
    }
    const captured: CapturedShot[] = []
    const trigger = new STrigger()
    const release = () => { seriesRef.current = null; controller.abort() }
    const fail = (message: string) => {
      if (signal.aborted) return
      release()
      setError(message)
      setPhase('error')
      setCountdown(null)
    }

    const setup = async () => {
      let assets: Awaited<ReturnType<typeof loadTemplateAssets>>
      try { assets = await loadTemplateAssets(template) }
      catch { fail('Chưa tải được khung ảnh. Kiểm tra kết nối rồi thử lại.'); return }
      if (signal.aborted) return
      const slots = assets.slots.length ? assets.slots : [{ w: assets.overlay.width, h: assets.overlay.height }]
      const series = new CaptureSeries(slots.length)
      setTotal(series.total)
      const stream = await startCamera(camera, signal, deviceId)
      if (signal.aborted) return
      stream.getVideoTracks()[0]?.addEventListener('ended', () => fail(cameraHelp), { signal })
      const ctx = canvas.getContext('2d')!
      let guide: ReturnType<typeof safeFraming> | undefined
      runCaptureLoop(camera, signal, () => !series.started, setGesture, ({ hands, now, frame }) => {
        if (!guide || canvas.width !== frame.width || canvas.height !== frame.height) {
          canvas.width = frame.width
          canvas.height = frame.height
          guide = safeFraming(frame.width, frame.height, slots)
        }
        ctx.drawImage(frame, 0, 0)
        drawCropMask(ctx, frame.width, frame.height, guide)
        if (!seriesRef.current) {
          seriesRef.current = series
          setPhase('ready')
        }
        if (!series.started) {
          const pose = evaluateInvertedS(hands, frame.width, frame.height)
          trigger.update(pose.match, now)
          setHolding(pose.match)
          if (trigger.locked) start()
        }
        if (series.takeIfDue(now)) {
          const source = document.createElement('canvas')
          source.width = frame.width
          source.height = frame.height
          source.getContext('2d')!.drawImage(frame, 0, 0)
          captured.push({ source, aspect: guide.w / guide.h, crop: { ...guide } })
          setTaken(series.taken)
          if (series.taken === series.total) {
            release()
            setShots(captured)
            return
          }
        }
        setCountdown(series.countdown(now))
      }, () => fail(cameraHelp))
    }
    void setup().catch(() => fail(cameraHelp))
    return release
  }, [attempt, deviceId, start, template])

  if (shots) return <ShotSelection template={template} shots={shots} />
  const running = phase === 'running'
  const retry = () => {
    setTaken(0); setGesture('loading'); setHolding(false); setPhase('loading'); setAttempt(n => n + 1)
  }
  return <main className="capture-room" aria-label="Buồng chụp ảnh">
    <video ref={video} hidden playsInline muted />
    <canvas ref={preview} className="capture-view" aria-label="Camera gương. Đứng trong viền sáng để vừa mọi ô ảnh." />
    <header className="capture-top">
      <Link className="capture-back" to="/">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6" /></svg>
        Đổi khung
      </Link>
      {(phase === 'ready' || phase === 'error') && <details className="capture-devices" onToggle={e => {
        if (e.currentTarget.open) void navigator.mediaDevices?.enumerateDevices().then(list => setDevices(list.filter(d => d.kind === 'videoinput' && d.deviceId))).catch(() => setDevices([]))
      }}>
        <summary>Camera</summary>
        <label>Nguồn camera<select value={devices.some(d => d.deviceId === deviceId) ? deviceId : ''} onChange={e => {
          if (seriesRef.current?.started) return
          seriesRef.current = null
          const id = e.currentTarget.value
          try { localStorage.setItem('rbs.capture.camera', id) } catch { /* Storage is optional. */ }
          setDeviceId(id); retry()
        }}>
          <option value="">Mặc định của trình duyệt</option>
          {devices.map((device, i) => <option key={device.deviceId} value={device.deviceId}>{device.label || `Camera ${i + 1}`}</option>)}
        </select></label>
      </details>}
      <div className="capture-count" role="status" aria-atomic="true">{running && countdown !== null && <>Chụp sau <strong>{countdown}</strong> giây</>}</div>
      <div className="capture-progress" role="status" aria-label={`Đã chụp ${taken} trong ${total} ảnh`}><span>Đã chụp</span> <b>{taken} / {total}</b></div>
    </header>
    {phase === 'error' ? <section className="capture-message" role="alert">
      <h1>Chưa thể chụp ảnh</h1><p>{error}</p><button type="button" onClick={retry}>Thử lại</button>
    </section> : <>
      {phase === 'loading' && <p className="capture-message" role="status">Đang mở camera…</p>}
      {running ? countdown !== null && countdown >= (taken ? 3 : 4) && <p className="capture-pose-cue" key={taken}>{taken ? 'Đổi dáng nhé!' : 'Hạ tay và nhìn camera laptop.'}</p> : <footer className="capture-controls">
        <div className="capture-hint">
          <GestureGuide />
          <div><strong>{gesture === 'available' ? (holding ? 'Giữ tay thêm chút nữa…' : 'Giơ dấu S ngược') : 'Bấm Chụp để bắt đầu'}</strong>
            <span>{gesture === 'available' ? 'Tay trên hướng trái, tay dưới hướng phải.' : gesture === 'loading' ? 'Đang tải nhận diện cử chỉ…' : 'Nhận diện cử chỉ không khả dụng.'}</span></div>
        </div>
        <button type="button" className="capture-shutter" disabled={phase !== 'ready'} onClick={start}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M3 7h4l2-3h6l2 3h4v13H3z" /><circle cx="12" cy="13" r="3.6" /></svg>
          Chụp
        </button>
      </footer>}
    </>}
  </main>
}

export default function Booth() {
  const template = templateById(useParams().templateId)
  return <Capture key={template.id} template={template} />
}
