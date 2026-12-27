import { useCallback, useEffect, useReducer, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { updateSession, uploadSession, type CreatedSession } from '../lib/api'
import { uploadPhotoPack } from '../lib/photoPack'
import { chooseDefaultCamera, listCameras, runCaptureLoop, startCamera, type CameraDevice } from '../lib/capture'
import { applyOverlay } from '../lib/overlay'
import { canvasToJpegBlob, composeStrip, loadTemplateAssets } from '../lib/compose'
import CropEditor from '../components/CropEditor'
import { defaultCropRect, renderCrop, type CapturedShot } from '../lib/crop'
import { drawBoothOverlay, drawCropMask } from '../lib/drawOverlay'
import { cropRectForAspect, OUTPUT_H, OUTPUT_W, type CropRect } from '../lib/geom'
import { COUNTDOWN_SECONDS, evaluateInvertedS, STrigger } from '../lib/sPose'
import { BoothTiming, defaultPace } from '../lib/boothTiming'
import { pickupSettings } from '../lib/pickupSettings'
import { useBoothRemote } from '../lib/useBoothRemote'
import { useBoothStaffBridge } from '../lib/useBoothStaffBridge'
import { canApplyStaffCommand, type LiveSnapshot } from '../lib/staffLiveApi'
import { StaffPairing } from '../components/StaffPairing'
import './booth-capture.css'
import { TEMPLATES, type Template } from '../lib/templates'
import { listFrames, resolveFrame } from '../lib/frameCatalog'

type Sticker = {
  id: number
  src: string
  x: number
  y: number
  width: number
  rotation: number
}

function drawStickerLayer(
  canvas: HTMLCanvasElement,
  items: Sticker[],
  images: Record<string, HTMLImageElement>,
  sourceW = canvas.width,
  sourceH = canvas.height,
  crop: CropRect = { x: 0, y: 0, w: canvas.width, h: canvas.height },
) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const scaleX = crop.w > 0 ? canvas.width / crop.w : 1
  const scaleY = crop.h > 0 ? canvas.height / crop.h : 1
  for (const item of items) {
    const image = images[item.src]
    if (!image?.complete || !image.naturalWidth) continue
    const width = sourceW * item.width
    const height = width * (image.naturalHeight / image.naturalWidth)
    const drawWidth = width * scaleX
    const drawHeight = height * scaleY
    ctx.save()
    ctx.translate((sourceW * item.x - crop.x) * scaleX, (sourceH * item.y - crop.y) * scaleY)
    ctx.rotate((item.rotation * Math.PI) / 180)
    ctx.drawImage(image, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight)
    ctx.restore()
  }
}

const STICKERS = [
  { src: '/stickers/sticker-1.png', label: 'Rocket' },
  { src: '/stickers/sticker-2.png', label: 'Hero' },
  { src: '/stickers/sticker-3.png', label: 'RBS' },
  { src: '/stickers/sticker-4.png', label: 'Hero 2' },
  { src: '/stickers/laptop.png', label: 'RBS Laptop' },
  { src: '/stickers/rbs-bottle.png', label: 'RBS Bottle' },
]

export default function Booth() {
  const { templateId } = useParams()
  return <BoothRoute key={templateId} id={templateId ?? ''} />
}

function BoothRoute({ id }: { id: string }) {
  const [resolved, setResolved] = useState<Template | null>(() => TEMPLATES.find(t => t.id === id) ?? null)
  const [problem, setProblem] = useState('')
  useEffect(() => {
    if (TEMPLATES.some(frame => frame.id === id)) return
    const controller = new AbortController()
    void resolveFrame(id, controller.signal).then(async frame => {
      if (controller.signal.aborted) return
      if (!frame) { setProblem('Khung này không còn dùng được.'); return }
      await loadTemplateAssets(frame)
      if (!controller.signal.aborted) setResolved(frame)
    }).catch(() => { if (!controller.signal.aborted) setProblem('Không tải được khung.') })
    return () => controller.abort()
  }, [id])
  if (resolved) return <BoothCapture template={resolved} />
  return <main className="booth-pixel capture-page"><p role={problem ? 'alert' : 'status'}>{problem || 'Đang tải khung…'}</p><Link to="/">Về chọn khung</Link></main>
}

function BoothCapture({ template }: { template: Template }) {
  const navigate = useNavigate()
  const frameSearch = useRef<AbortController | null>(null)
  useEffect(() => () => frameSearch.current?.abort(), [])
  const nextFrame = useCallback(async () => {
    frameSearch.current?.abort()
    const controller = new AbortController()
    frameSearch.current = controller
    const run = runId.current
    const catalog = await listFrames(controller.signal).catch(() => null)
    if (!catalog || controller.signal.aborted || run !== runId.current || busyRef.current || timingRef.current.dueAt !== null) return
    const index = catalog.findIndex(frame => frame.id === template.id)
    navigate(`/booth/${catalog[(index + 1) % catalog.length].id}`)
  }, [navigate, template.id])
  const videoRef = useRef<HTMLVideoElement>(null)
  const overlayRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const stickerPanelRef = useRef<HTMLElement>(null)
  const triggerRef = useRef(new STrigger())
  const shotsRef = useRef<CapturedShot[]>([])
  const needed = template.kind === 'strip' ? template.photoSlots?.length ?? 6 : 1
  const timingRef = useRef(new BoothTiming(needed))
  const [, refreshTiming] = useReducer(n => n + 1, 0)
  const paceChosen = useRef(false)
  const readyRef = useRef(false)
  const [cameraReady, setCameraReady] = useState(false)
  const flashUntil = useRef(0)
  const busyRef = useRef(false)
  const stickersRef = useRef<Sticker[]>([])
  const stickerImagesRef = useRef<Record<string, HTMLImageElement>>({})
  const assetsRef = useRef<Awaited<ReturnType<typeof loadTemplateAssets>> | null>(null)
  const editorOpenRef = useRef(false)
  const runId = useRef('')
  const gestureEnabled = useRef(true)
  const strictCamera = useRef(false)
  const cameraSwitching = useRef(false)
  const liveStream = useRef<MediaStream | null>(null)

  // Keep upload ownership in this tab only; retry a failed pack under the same QR.
  const pendingUpload = useRef<CreatedSession | null>(null)
  const uploadVisit = useRef(0)
  useEffect(() => {
    pendingUpload.current = null
    return () => { uploadVisit.current++ }
  }, [template.id])

  const [stickers, setStickers] = useState<Sticker[]>([])
  const [cameras, setCameras] = useState<CameraDevice[]>([])
  const [selectedCameraId, setSelectedCameraId] = useState('')
  const [cameraAttempt, retryCamera] = useReducer(n => n + 1, 0)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [status, setStatus] = useState('Allow camera access')
  const [error, setError] = useState<string | null>(null)
  const [thumbs, setThumbs] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [count, setCount] = useState<number | null>(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [editorIndex, setEditorIndex] = useState(0)
  const [crops, setCrops] = useState<CropRect[]>([])
  const statusRef = useRef(status)
  const countRef = useRef<number | null>(null)

  const timing = timingRef.current
  const shotCount = timing.saved
  const canStart = cameraReady && timing.canStart && !editorOpen && !busy
  const startCountdown = useCallback(() => {
    if (!readyRef.current || busyRef.current || editorOpenRef.current) return
    if (timingRef.current.start(performance.now() / 1000)) { setError(null); refreshTiming() }
  }, [])
  useBoothRemote(canStart, startCountdown)

  const showReview = useCallback((index: number) => {
    editorOpenRef.current = true
    setEditorIndex(index)
    setEditorOpen(true)
  }, [])

  const cancelCountdown = useCallback((resumeSeries = true) => {
    const clock = timingRef.current
    const target = clock.retake
    clock.cancel(performance.now() / 1000, resumeSeries)
    triggerRef.current.reset(!resumeSeries)
    countRef.current = null
    setCount(null)
    if (target !== null && clock.saved === clock.slots) showReview(target)
    refreshTiming()
  }, [showReview])

  useEffect(() => {
    const clock = new BoothTiming(needed)
    timingRef.current = clock
    runId.current = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
    gestureEnabled.current = true
    strictCamera.current = false
    paceChosen.current = false
    let alive = true
    void pickupSettings().then(settings => {
      if (alive && !paceChosen.current) { clock.choosePace(defaultPace(settings)); refreshTiming() }
    })
    shotsRef.current = []
    setThumbs([])
    setCount(null)
    setError(null)
    triggerRef.current.reset()
    countRef.current = null
    busyRef.current = false
    setBusy(false)
    stickersRef.current = []
    setStickers([])
    assetsRef.current = null
    editorOpenRef.current = false
    setEditorOpen(false)
    setEditorIndex(0)
    setCrops([])
    return () => { alive = false }
  }, [template.id, needed])

  const finishUpload = async () => {
    if (busyRef.current) return
    const visit = uploadVisit.current
    busyRef.current = true
    setBusy(true)
    setError(null)
    try {
      const assets = await loadTemplateAssets(template)
      const finalShots = shotsRef.current.map((shot, i) =>
        renderCrop(shot.source, crops[i] ?? shot.crop),
      )
      const composed =
        template.kind === 'strip'
          ? composeStrip(finalShots, assets.overlay, assets.slots)
          : applyOverlay(finalShots[0], assets.overlay)
      const blob = await canvasToJpegBlob(composed)
      if (visit !== uploadVisit.current) return
      let session = pendingUpload.current
      if (session) await updateSession(session.token, session.editKey, blob)
      else session = await uploadSession(blob)
      if (visit !== uploadVisit.current) return
      pendingUpload.current = session
      await uploadPhotoPack(session, finalShots, composed)
      if (visit !== uploadVisit.current) return
      editorOpenRef.current = false
      setEditorOpen(false)
      navigate(`/result/${session.token}`)
    } catch (e) {
      if (visit !== uploadVisit.current) return
      busyRef.current = false
      setBusy(false)
      setError(e instanceof Error ? e.message : 'Upload failed')
    }
  }

  useEffect(() => {
    let cancelled = false
    const camera = new AbortController()
    const video = videoRef.current!
    const overlay = overlayRef.current!
    let stop: (() => void) | undefined
    let stream: MediaStream | undefined
    let waitingForCamera = false
    const releaseCamera = () => {
      if (liveStream.current === stream) liveStream.current = null
      stream?.getTracks().forEach(track => track.stop())
      if (stream && video.srcObject === stream) video.srcObject = null
      stream = undefined
    }

    const currentAspect = () => {
      const assets = assetsRef.current
      if (!assets) return OUTPUT_W / OUTPUT_H
      if (template.kind === 'strip') {
        const index = Math.min(timingRef.current.slot, Math.max(0, assets.slots.length - 1))
        const slot = assets.slots[index]
        return slot && slot.h > 0 ? slot.w / slot.h : OUTPUT_W / OUTPUT_H
      }
      return assets.overlay.width > 0 && assets.overlay.height > 0
        ? assets.overlay.width / assets.overlay.height
        : OUTPUT_W / OUTPUT_H
    }

    const snap = (frame: HTMLCanvasElement, now: number) => {
      const clock = timingRef.current
      const target = clock.slot
      const retaking = clock.retake !== null
      try {
        const aspect = currentAspect()
        const source = document.createElement('canvas')
        source.width = frame.width
        source.height = frame.height
        source.getContext('2d')!.drawImage(frame, 0, 0)
        drawStickerLayer(source, stickersRef.current, stickerImagesRef.current)
        const crop = defaultCropRect(source.width, source.height, aspect)
        const thumb = renderCrop(source, crop).toDataURL('image/jpeg', 0.55)
        if (thumb === 'data:,') throw new Error('Empty capture')
        // Commit together only after all canvas operations succeed. Other crops stay untouched.
        shotsRef.current = shotsRef.current.toSpliced(target, 1, { source, aspect, crop })
        setThumbs(prev => prev.toSpliced(target, 1, thumb))
        setCrops(prev => prev.toSpliced(target, 1, crop))
        clock.savedFrame(now)
        triggerRef.current.reset(retaking)
        flashUntil.current = now + 0.25
        if (clock.saved === needed) showReview(retaking ? target : 0)
        refreshTiming()
        return true
      } catch {
        cancelCountdown()
        if (retaking) triggerRef.current.reset(true)
        setError(retaking ? `Retake failed. Original shot ${target + 1} kept.` : 'Capture failed. Press Start to try again.')
        return false
      }
    }

    const refreshCameras = async () => {
      try {
        const available = await listCameras()
        if (cancelled) return
        setCameras(available)
        if (!stream && !waitingForCamera) return
        const activeId = stream?.getVideoTracks()[0]?.getSettings().deviceId
        const nextId = selectedCameraId && available.some(camera => camera.deviceId === selectedCameraId)
          ? selectedCameraId
          : chooseDefaultCamera(available, activeId)?.deviceId || ''
        if (!strictCamera.current && nextId !== selectedCameraId) {
          readyRef.current = false
          if (timingRef.current.dueAt !== null) cancelCountdown(false)
          setSelectedCameraId(nextId)
        } else if (!strictCamera.current && waitingForCamera && available.length) retryCamera()
      } catch {
        if (!cancelled) setCameras([])
      }
    }

    let track: MediaStreamTrack | undefined
    const onCameraEnded = () => {
      if (cancelled) return
      readyRef.current = false
      setCameraReady(false)
      cameraSwitching.current = false
      cancelCountdown(false)
      setCameraError('Camera disconnected. Select another source.')
      stop?.()
      releaseCamera()
      void refreshCameras()
    }
    const onDeviceChange = () => {
      if (track?.readyState === 'ended') onCameraEnded()
      else void refreshCameras()
    }
    navigator.mediaDevices?.addEventListener('devicechange', onDeviceChange)

    ;(async () => {
      try {
        const assets = await loadTemplateAssets(template)
        if (cancelled) return
        assetsRef.current = assets
        stream = await startCamera(video, camera.signal, selectedCameraId || undefined, strictCamera.current)
        if (cancelled) { releaseCamera(); return }
        track = stream.getVideoTracks()[0]
        track?.addEventListener('ended', onCameraEnded, { once: true })
        if (track?.readyState === 'ended') { onCameraEnded(); return }
        setCameraError(null)
        await refreshCameras()
        if (cancelled) return
        stop = await runCaptureLoop(video, overlay, ({ hands, now, frame }) => {
          if (cancelled || track?.readyState === 'ended') return
          if (!readyRef.current) {
            readyRef.current = true; cameraSwitching.current = false
            liveStream.current = stream ?? null; setCameraReady(true)
          }
          const clock = timingRef.current
          const ctx = overlay.getContext('2d')
          if (!ctx) return
          ctx.drawImage(frame, 0, 0)
          const crop = cropRectForAspect(frame.width, frame.height, currentAspect())
          drawCropMask(ctx, frame.width, frame.height, crop)

          const pose = evaluateInvertedS(hands, overlay.width, overlay.height)
          let countdown: number | null = null
          let msg: string
          if (busyRef.current) msg = 'Uploading…'
          else if (editorOpenRef.current) msg = 'Adjust photos, then press DONE'
          else if (clock.dueAt !== null) {
            const remaining = clock.dueAt - now
            if (remaining <= 0) {
              msg = snap(frame, now) ? `Saved ${clock.saved}/${needed}` : 'Capture failed'
            } else {
              countdown = Math.ceil(remaining)
              msg = clock.retake !== null ? `Retaking shot ${clock.slot + 1}/${needed}` : `Pose for shot ${clock.slot + 1}/${needed}`
            }
          } else if (!clock.canStart) msg = 'Review photos or choose a shot to retake'
          else if (!gestureEnabled.current) msg = 'Gesture paused. Press Start to take photos.'
          else {
            triggerRef.current.update(pose.match, now)
            if (triggerRef.current.locked) {
              startCountdown()
              msg = 'Inverted S locked — counting down'
            } else msg = pose.hint
          }

          const flash = flashUntil.current > now ? (flashUntil.current - now) / 0.25 : 0
          drawBoothOverlay(
            ctx,
            overlay.width,
            overlay.height,
            hands,
            pose,
            triggerRef.current.dwellProgress(),
            countdown,
            flash,
          )
          if (msg !== statusRef.current) {
            statusRef.current = msg
            setStatus(msg)
          }
          if (countdown !== countRef.current) {
            countRef.current = countdown
            setCount(countdown)
          }
        })
        if (cancelled) stop()
      } catch (e) {
        waitingForCamera = !stream && e instanceof DOMException && e.name === 'NotFoundError'
        releaseCamera()
        if (!cancelled) {
          cameraSwitching.current = false
          cancelCountdown(false)
          setCameraError(e instanceof Error ? e.message : 'Camera failed')
          void refreshCameras()
        }
      }
    })()

    const onKey = (ev: KeyboardEvent) => {
      if (editorOpenRef.current || (ev.target instanceof HTMLElement && ev.target.closest('input, select, textarea, dialog'))) return
      if (ev.key === 'r' || ev.key === 'R') cancelCountdown()
      if (ev.key === 'm' || ev.key === 'M') {
        void nextFrame()
      }
    }
    window.addEventListener('keydown', onKey)

    return () => {
      cancelled = true
      camera.abort()
      track?.removeEventListener('ended', onCameraEnded)
      readyRef.current = false
      setCameraReady(false)
      window.removeEventListener('keydown', onKey)
      navigator.mediaDevices?.removeEventListener('devicechange', onDeviceChange)
      stop?.()
      releaseCamera()
    }
  }, [template, needed, nextFrame, selectedCameraId, cameraAttempt, startCountdown, cancelCountdown, showReview])

  useEffect(() => {
    for (const sticker of STICKERS) {
      const image = new Image()
      image.src = sticker.src
      stickerImagesRef.current[sticker.src] = image
    }
  }, [])

  const addSticker = (src: string, x = 0.82, y = 0.2) => {
    const width = src === '/stickers/rbs-bottle.png' ? 0.05 : 0.18
    const next = [...stickersRef.current, { id: Date.now(), src, x, y, width, rotation: 0 }]
    stickersRef.current = next
    setStickers(next)
  }

  const removeSticker = (id: number) => {
    const next = stickersRef.current.filter((item) => item.id !== id)
    stickersRef.current = next
    setStickers(next)
  }

  const moveSticker = (id: number, clientX: number, clientY: number) => {
    const stage = stageRef.current
    const panel = stickerPanelRef.current
    if (panel) {
      const panelRect = panel.getBoundingClientRect()
      const insidePanel = clientX >= panelRect.left && clientX <= panelRect.right && clientY >= panelRect.top && clientY <= panelRect.bottom
      if (insidePanel) {
        removeSticker(id)
        return
      }
    }
    if (!stage) return
    const rect = stage.getBoundingClientRect()
    const next = stickersRef.current.map((item) => item.id === id
      ? { ...item, x: Math.max(0.08, Math.min(0.92, (clientX - rect.left) / rect.width)), y: Math.max(0.08, Math.min(0.92, (clientY - rect.top) / rect.height)) }
      : item)
    stickersRef.current = next
    setStickers(next)
  }

  const rotateSticker = (id: number, clientX: number, clientY: number) => {
    const stage = stageRef.current
    if (!stage) return
    const sticker = stickersRef.current.find((item) => item.id === id)
    if (!sticker) return
    const rect = stage.getBoundingClientRect()
    const centerX = rect.left + sticker.x * rect.width
    const centerY = rect.top + sticker.y * rect.height
    const angle = Math.atan2(clientY - centerY, clientX - centerX) * (180 / Math.PI) + 90
    const next = stickersRef.current.map((item) => item.id === id ? { ...item, rotation: angle } : item)
    stickersRef.current = next
    setStickers(next)
  }

  const handleStickerPointerMove = (event: ReactPointerEvent<HTMLElement>, stickerId: number, mode: 'move' | 'rotate') => {
    if (mode === 'rotate') rotateSticker(stickerId, event.clientX, event.clientY)
    else moveSticker(stickerId, event.clientX, event.clientY)
  }

  const retakeShot = (index: number) => {
    if (!readyRef.current || busyRef.current || !timingRef.current.startRetake(index, performance.now() / 1000)) return
    triggerRef.current.reset()
    setError(null)
    editorOpenRef.current = false
    setEditorOpen(false)
    refreshTiming()
  }

  const snapshot = (): LiveSnapshot => {
    const clock = timingRef.current
    const track = liveStream.current?.getVideoTracks()[0]
    return {
      runId: runId.current || null,
      phase: busyRef.current ? 'uploading' : cameraSwitching.current ? 'switching' : cameraError ? 'error'
        : !readyRef.current ? 'starting' : clock.dueAt !== null ? 'countdown' : clock.saved === needed ? 'review' : 'ready',
      saved: clock.saved, slots: needed, slot: clock.slot < needed ? clock.slot : null,
      countdown: clock.dueAt === null ? null : Math.max(0, Math.ceil(clock.dueAt - performance.now() / 1000)),
      cameraId: track?.getSettings().deviceId || null, cameras: cameras.filter(device => device.deviceId),
      gestureEnabled: gestureEnabled.current,
    }
  }
  const chooseCamera = (deviceId: string, strict = false) => {
    strictCamera.current = strict
    cameraSwitching.current = true
    readyRef.current = false; setCameraReady(false)
    setCameraError(null); cancelCountdown(false)
    if (deviceId === selectedCameraId) retryCamera()
    else setSelectedCameraId(deviceId)
  }
  const staffBridge = useBoothStaffBridge({ snapshot, stream: () => liveStream.current, thumbnails: () => thumbs,
    apply: command => {
      if (!canApplyStaffCommand(snapshot(), command)) return false
      switch (command.action) {
        case 'start': startCountdown(); break
        case 'cancel': cancelCountdown(false); break
        case 'retake': retakeShot(command.slot!); break
        case 'camera': chooseCamera(command.deviceId!, true); break
        case 'gesture': gestureEnabled.current = command.enabled!; triggerRef.current.reset(true); break
      }
      return true
    },
  })
  const editorAssets = editorOpen ? assetsRef.current : null

  return (
    <main className="booth-pixel capture-page">
      <div className="sky-deco" aria-hidden="true" />

      <div className="booth-layout">
        <section className="win main-win">
          <header className="win-bar">
            <span>CAMERA</span>
            <span role="status">{shotCount} / {needed}</span>
            <span className="win-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          </header>
          <div className="win-body">
            <div className="preview-stage sticker-stage" ref={stageRef}>
              <video ref={videoRef} playsInline muted className="hidden-video" />
              <canvas ref={overlayRef} className="stage" />
              {stickers.map((sticker) => (
                <div
                  key={sticker.id}
                  className="placed-sticker-wrap"
                  style={{ left: `${sticker.x * 100}%`, top: `${sticker.y * 100}%`, width: `${sticker.width * 100}%`, transform: `translate(-50%, -50%) rotate(${sticker.rotation}deg)` }}
                >
                  <img className="placed-sticker" src={sticker.src} alt="" draggable={false} />
                  <button
                    type="button"
                    className="sticker-rotate-handle"
                    aria-label={`Rotate ${sticker.src}`}
                    onPointerDown={(event) => {
                      event.preventDefault()
                      event.stopPropagation()
                      event.currentTarget.setPointerCapture(event.pointerId)
                    }}
                    onPointerMove={(event) => {
                      if (event.currentTarget.hasPointerCapture(event.pointerId)) handleStickerPointerMove(event, sticker.id, 'rotate')
                    }}
                    onPointerUp={(event) => {
                      if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
                    }}
                  />
                  <div
                    className="sticker-drag-target"
                    onPointerDown={(event) => {
                      event.preventDefault()
                      event.currentTarget.setPointerCapture(event.pointerId)
                    }}
                    onPointerMove={(event) => {
                      if (event.currentTarget.hasPointerCapture(event.pointerId)) handleStickerPointerMove(event, sticker.id, 'move')
                    }}
                    onPointerUp={(event) => {
                      if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
                    }}
                  />
                </div>
              ))}
            </div>
            <div className="pixel-controls">
              <button type="button" className="px-btn stop" onClick={() => navigate('/')}>
                HOME
              </button>
              {shotCount === needed && timing.retake === null ? (
                <button type="button" className="px-btn start" onClick={() => showReview(editorIndex)}>REVIEW</button>
              ) : (
                <button type="button" className="px-btn start" onClick={startCountdown} disabled={!canStart}>
                  {shotCount ? 'RESUME' : 'START'}
                </button>
              )}
              <button type="button" className="px-btn pause" onClick={() => cancelCountdown()} disabled={timing.dueAt === null}>
                {timing.retake !== null ? 'CANCEL RETAKE' : 'RESET'}
              </button>
            </div>
            <section className="win info-panel" hidden>
              <header className="win-bar">INFORMATION</header>
              <div className="win-body info-body">
                <p>
                  <strong>FRAME</strong>
                  <span>{template.name}</span>
                </p>
                <p>
                  <strong>STATUS</strong>
                  <span role="status">{busy ? 'Uploading…' : status}</span>
                </p>
                <p>
                  <strong>SHOT</strong>
                  <span>
                    {shotCount}/{needed}
                    {count ? ` · ${count}` : ''}
                  </span>
                </p>
                <button
                  type="button"
                  className="px-btn ghost"
                  onClick={() => void nextFrame()}
                >
                  NEXT FRAME
                </button>
              </div>
            </section>
          </div>
        </section>

        <aside className="booth-side">
          <section className="win">
            <header className="win-bar">SHOT PREVIEW</header>
            <div className="win-body">
              {template.kind === 'strip' && (
                <label className="camera-picker capture-pace">
                  <span>TIME BETWEEN SHOTS</span>
                  <select value={timing.pace} disabled={!timing.canChoosePace} onChange={event => {
                    const clock = timingRef.current
                    if (!clock.canChoosePace) return
                    paceChosen.current = true
                    clock.choosePace(event.target.value === '5' ? 5 : 15)
                    refreshTiming()
                  }}>
                    <option value={5}>Fast · 5 seconds</option>
                    <option value={15}>Relaxed · 15 seconds</option>
                  </select>
                </label>
              )}
              <p className="side-note">{shotCount ? 'Choose a saved shot to retake it.' : `First shot after ${COUNTDOWN_SECONDS} seconds.`}</p>
              {template.kind === 'strip' ? (
                <ol className="thumbs pixel-thumbs">
                  {Array.from({ length: needed }, (_, i) => (
                    <li key={i} className={thumbs[i] ? 'filled' : ''}>
                      {thumbs[i] ? (
                        <button type="button" className="shot-retake" aria-label={`Retake shot ${i + 1}`} onClick={() => retakeShot(i)} disabled={!cameraReady || timing.retake !== null || busy}>
                          <img src={thumbs[i]} alt="" /><span>Retake {i + 1}</span>
                        </button>
                      ) : i + 1}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="side-note">1 shot · adjust crop after capture</p>
              )}
            </div>
          </section>
          <div className="camera-picker camera-body">
            <select
              value={selectedCameraId}
              onChange={(event) => chooseCamera(event.target.value)}
              disabled={!cameras.length || busy}
              aria-label="Choose camera"
            >
              {!cameras.length && <option value="">No cameras listed</option>}
              {cameras.map((camera) => (
                <option key={camera.deviceId} value={camera.deviceId}>{camera.label}</option>
              ))}
            </select>
          </div>
          <StaffPairing {...staffBridge} />
          <section className="win sticker-panel" ref={stickerPanelRef} hidden>
            <header className="win-bar">STICKERS</header>
            <div className="win-body">
              <p className="side-note">Drag a sticker onto the camera</p>
              <div className="sticker-palette">
                {STICKERS.map((sticker) => (
                  <button
                    key={sticker.src}
                    type="button"
                    className="sticker-option"
                    draggable
                    onClick={() => addSticker(sticker.src)}
                    onDragEnd={(e) => {
                      const stage = stageRef.current
                      if (!stage) return
                      const rect = stage.getBoundingClientRect()
                      addSticker(sticker.src, Math.max(0.08, Math.min(0.92, (e.clientX - rect.left) / rect.width)), Math.max(0.08, Math.min(0.92, (e.clientY - rect.top) / rect.height)))
                    }}
                    title={`Add ${sticker.label}`}
                  >
                    <img
                      className={sticker.label === 'RBS Bottle' ? 'sticker-thumb bottle-thumb' : 'sticker-thumb'}
                      src={sticker.src}
                      alt={sticker.label}
                    />
                  </button>
                ))}
              </div>
            </div>
          </section>
        </aside>
      </div>

      {editorOpen && editorAssets && (
        <CropEditor
          template={template}
          shots={shotsRef.current}
          crops={crops}
          slots={editorAssets.slots}
          overlay={editorAssets.overlay}
          activeIndex={Math.min(editorIndex, Math.max(0, shotsRef.current.length - 1))}
          busy={busy}
          error={error}
          onActiveIndexChange={setEditorIndex}
          onRetake={retakeShot}
          onCropChange={(index, crop) =>
            setCrops((prev) => prev.map((item, i) => (i === index ? crop : item)))
          }
          onDone={() => void finishUpload()}
          onClose={() => {
            editorOpenRef.current = false
            setEditorOpen(false)
          }}
        />
      )}
      {(cameraError || error) && !editorOpen && <p className="error pixel-error">{error || cameraError}</p>}
      <div className="cloud-band" aria-hidden="true" />
    </main>
  )
}
