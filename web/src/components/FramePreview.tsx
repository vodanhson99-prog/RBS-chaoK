import { useEffect, useRef } from 'react'
import { drawShot, frameSlots, type EditedShot, type FrameAssets } from '../lib/photoFrame'

export default function FramePreview({ shots, assets }: { shots: EditedShot[]; assets: FrameAssets }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const { overlay } = assets
    const scale = Math.min(520 / overlay.width, 720 / overlay.height, 1)
    canvas.width = Math.round(overlay.width * scale)
    canvas.height = Math.round(overlay.height * scale)
    ctx.scale(canvas.width / overlay.width, canvas.height / overlay.height)
    ctx.fillStyle = '#cbd5df'
    ctx.fillRect(0, 0, overlay.width, overlay.height)
    frameSlots(assets).forEach((slot, i) => { if (shots[i]) drawShot(ctx, shots[i], slot) })
    ctx.drawImage(overlay, 0, 0)
  }, [shots, assets])
  return <canvas ref={ref} className="photo-frame-preview" role="img" aria-label="Bản xem trước khung ảnh" />
}
