import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react'
import type { CropRect } from '../lib/geom'
import {
  MAX_CROP_ZOOM,
  defaultCropRect,
  panCropRect,
  zoomCropRect,
  type CapturedShot,
} from '../lib/crop'
import type { Rect } from '../lib/overlay'
import type { Template } from '../lib/templates'

type Props = {
  template: Template
  shots: CapturedShot[]
  crops: CropRect[]
  slots: Rect[]
  overlay: HTMLCanvasElement
  activeIndex: number
  busy: boolean
  error: string | null
  onActiveIndexChange: (index: number) => void
  onCropChange: (index: number, crop: CropRect) => void
  onDone: () => void
  onClose: () => void
}

const VIEW_HEIGHT = 540
const PREVIEW_MAX_W = 420
const PREVIEW_MAX_H = 480

export default function CropEditor({
  template,
  shots,
  crops,
  slots,
  overlay,
  activeIndex,
  busy,
  error,
  onActiveIndexChange,
  onCropChange,
  onDone,
  onClose,
}: Props) {
  const viewRef = useRef<HTMLCanvasElement>(null)
  const previewRef = useRef<HTMLCanvasElement>(null)
  const dragRef = useRef<{ pointerId: number; x: number; y: number } | null>(null)

  const activeShot = shots[activeIndex]
  const activeCrop = crops[activeIndex] ?? activeShot?.crop
  const cropRef = useRef<CropRect | undefined>(activeCrop)
  cropRef.current = activeCrop

  const srcW = activeShot?.source.width ?? 1
  const srcH = activeShot?.source.height ?? 1
  const aspect = activeShot?.aspect ?? 1
  const base = defaultCropRect(srcW, srcH, aspect)
  const zoom = activeCrop
    ? Math.min(MAX_CROP_ZOOM, Math.max(1, base.w / activeCrop.w))
    : 1
  const previewScale = Math.min(PREVIEW_MAX_W / overlay.width, PREVIEW_MAX_H / overlay.height)
  const previewW = Math.max(1, Math.round(overlay.width * previewScale))
  const previewH = Math.max(1, Math.round(overlay.height * previewScale))

  const updateCrop = (next: CropRect) => {
    const current = cropRef.current
    if (
      !current ||
      (next.x === current.x &&
        next.y === current.y &&
        next.w === current.w &&
        next.h === current.h)
    ) {
      return
    }
    cropRef.current = next
    onCropChange(activeIndex, next)
  }

  const applyZoom = (nextZoom: number) => {
    const current = cropRef.current
    if (!current || busy) return
    updateCrop(zoomCropRect(current, base, nextZoom, srcW, srcH))
  }

  useEffect(() => {
    const canvas = viewRef.current
    if (!canvas || !activeShot || !activeCrop) return
    const viewH = VIEW_HEIGHT
    const viewW = Math.max(1, Math.round(viewH * aspect))
    if (canvas.width !== viewW) canvas.width = viewW
    if (canvas.height !== viewH) canvas.height = viewH
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.fillStyle = '#111'
    ctx.fillRect(0, 0, viewW, viewH)
    ctx.drawImage(
      activeShot.source,
      activeCrop.x,
      activeCrop.y,
      activeCrop.w,
      activeCrop.h,
      0,
      0,
      viewW,
      viewH,
    )
  }, [activeShot, activeCrop, aspect])

  useEffect(() => {
    const canvas = previewRef.current
    if (!canvas) return
    if (canvas.width !== previewW) canvas.width = previewW
    if (canvas.height !== previewH) canvas.height = previewH
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.fillStyle = '#111'
    ctx.fillRect(0, 0, previewW, previewH)
    const sx = previewW / overlay.width
    const sy = previewH / overlay.height

    if (template.kind === 'strip') {
      slots.forEach((slot, i) => {
        const shot = shots[i]
        if (!shot) return
        const crop = crops[i] ?? shot.crop
        ctx.drawImage(
          shot.source,
          crop.x,
          crop.y,
          crop.w,
          crop.h,
          slot.x * sx,
          slot.y * sy,
          slot.w * sx,
          slot.h * sy,
        )
      })
    } else {
      const shot = shots[0]
      if (shot) {
        const crop = crops[0] ?? shot.crop
        ctx.drawImage(
          shot.source,
          crop.x,
          crop.y,
          crop.w,
          crop.h,
          0,
          0,
          previewW,
          previewH,
        )
      }
    }
    ctx.drawImage(overlay, 0, 0, previewW, previewH)
  }, [template.kind, shots, crops, slots, overlay, previewW, previewH])

  if (!activeShot || !activeCrop) return null

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (busy) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY }
  }

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    const canvas = viewRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const crop = cropRef.current
    if (!crop) return
    const dx = ((event.clientX - drag.x) / rect.width) * crop.w
    const dy = ((event.clientY - drag.y) / rect.height) * crop.h
    drag.x = event.clientX
    drag.y = event.clientY
    updateCrop(panCropRect(crop, -dx, -dy, srcW, srcH))
  }

  const handlePointerUp = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current?.pointerId !== event.pointerId) return
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    dragRef.current = null
  }

  return (
    <div
      className="crop-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Chỉnh ảnh trước khi ghép khung"
    >
      <div className="crop-dialog">
        <header className="crop-header">
          <span>CHỈNH ẢNH</span>
          <span>
            {activeIndex + 1}/{shots.length}
          </span>
        </header>

        {shots.length > 1 && (
          <div className="crop-tabs">
            {shots.map((_, i) => (
              <button
                key={i}
                type="button"
                className={`crop-tab${i === activeIndex ? ' active' : ''}`}
                onClick={() => onActiveIndexChange(i)}
                disabled={busy}
              >
                ẢNH {i + 1}
              </button>
            ))}
          </div>
        )}

        <div className="crop-body">
          <div className="crop-main">
            <canvas
              ref={viewRef}
              className="crop-view"
              aria-label="Vùng ảnh sẽ vào khung — kéo để di chuyển"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
            />
            <div className="crop-zoom">
              <button
                type="button"
                className="crop-step"
                aria-label="Thu nhỏ"
                onClick={() => applyZoom(zoom - 0.25)}
                disabled={busy || zoom <= 1}
              >
                −
              </button>
              <input
                type="range"
                min={1}
                max={MAX_CROP_ZOOM}
                step={0.01}
                value={zoom}
                disabled={busy}
                aria-label="Độ phóng to"
                onChange={(event) => applyZoom(Number(event.target.value))}
              />
              <button
                type="button"
                className="crop-step"
                aria-label="Phóng to"
                onClick={() => applyZoom(zoom + 0.25)}
                disabled={busy || zoom >= MAX_CROP_ZOOM}
              >
                +
              </button>
              <span className="crop-zoom-value">{zoom.toFixed(2)}×</span>
            </div>
            <p className="crop-hint">Kéo ảnh để chọn vùng · Dùng thanh trượt để phóng to</p>
          </div>

          <div className="crop-preview-panel">
            <span className="crop-preview-label">THÀNH PHẨM</span>
            <canvas
              ref={previewRef}
              className="crop-preview"
              width={previewW}
              height={previewH}
              aria-label="Xem trước ảnh trong khung"
            />
          </div>
        </div>

        {error && (
          <p className="crop-error" role="alert">
            {error}
          </p>
        )}

        <div className="crop-actions">
          <button
            type="button"
            className="crop-action ghost"
            onClick={() => updateCrop(base)}
            disabled={busy}
          >
            ĐẶT LẠI
          </button>
          <button
            type="button"
            className="crop-action pause"
            onClick={onClose}
            disabled={busy}
          >
            HỦY
          </button>
          <button
            type="button"
            className="crop-action start"
            onClick={onDone}
            disabled={busy}
          >
            {busy ? 'ĐANG LƯU…' : 'XONG — GHÉP KHUNG'}
          </button>
        </div>
      </div>
    </div>
  )
}
