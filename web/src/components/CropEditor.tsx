import { useEffect, useRef, useState } from 'react'
import { panCropRect } from '../lib/crop'
import { cropRectForAspect } from '../lib/geom'
import { zoomCrop } from '../lib/shotSelection'
import { drawShot, type EditedShot, type FrameAssets, type Sticker } from '../lib/photoFrame'
import FramePreview from './FramePreview'

const stickers = [
  ['sticker-1', 'tên lửa'], ['sticker-2', 'nhân vật'], ['sticker-3', 'chữ RBS'],
  ['sticker-4', 'người hùng'], ['laptop', 'máy tính'], ['rbs-bottle', 'bình nước'],
]
const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as const

type Props = {
  initialShots: EditedShot[]; assets: FrameAssets; onClose: () => void
  onSave: (shots: EditedShot[]) => Promise<void>
}
export default function CropEditor({ initialShots, assets, onClose, onSave }: Props) {
  const [shots, setShots] = useState(initialShots)
  const [index, setIndex] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const [stickerError, setStickerError] = useState(false)
  const [loadingSticker, setLoadingSticker] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const view = useRef<HTMLCanvasElement>(null)
  const drag = useRef<{ id: number; x: number; y: number } | null>(null)
  const saving = useRef(false)
  const shot = shots[index]
  const { source, crop, aspect, sticker } = shot
  const base = cropRectForAspect(source.width, source.height, aspect)
  useEffect(() => {
    const modal = dialog.current!
    modal.showModal()
    return () => modal.close()
  }, [])
  useEffect(() => {
    const canvas = view.current!
    canvas.width = Math.min(760, Math.round(440 * aspect)); canvas.height = Math.round(canvas.width / aspect)
    drawShot(canvas.getContext('2d')!, shot, { x: 0, y: 0, w: canvas.width, h: canvas.height })
  }, [shot, aspect])
  const change = (patch: Partial<EditedShot>) => {
    if (saving.current) return
    setShots(prev => prev.map((s, i) => i === index ? { ...s, ...patch } : s))
  }
  const pan = (dx: number, dy: number) => change({crop: panCropRect(crop, dx * crop.w, dy * crop.h, source.width, source.height)})
  const addSticker = async (image: HTMLImageElement) => {
    setStickerError(false); setLoadingSticker(true)
    try {
      if (image.complete && !image.naturalWidth) image.src = image.currentSrc
      await image.decode()
      change({sticker: {image, corner: sticker?.corner ?? 'br'}})
    } catch { setStickerError(true) }
    finally { setLoadingSticker(false) }
  }
  const save = async () => {
    if (saving.current) return
    saving.current = true; setBusy(true); setError(false)
    try { await onSave(shots) }
    catch { setError(true) }
    finally { saving.current = false; setBusy(false) }
  }
  return <dialog className="photo-editor" ref={dialog} aria-labelledby="edit-title" onCancel={e => { e.preventDefault(); if (!saving.current) onClose() }}>
    <h2 id="edit-title">Chỉnh ảnh</h2><p>Lưu để cập nhật ảnh trên cùng mã QR. Ảnh đã tải về không thay đổi.</p>
    <div className="photo-editor-grid"><fieldset disabled={busy || loadingSticker} className="photo-tools">
      <legend>Chọn ô để chỉnh</legend>
      <div className="photo-slot-tabs">{shots.map((_, i) => <button type="button" className="photo-button" key={i} aria-pressed={index === i} onClick={() => setIndex(i)}>Ô {i + 1}</button>)}</div>
      <canvas ref={view} className="photo-crop-view" tabIndex={0} aria-label={`Ảnh ô ${index + 1}. Kéo hoặc dùng phím mũi tên để căn ảnh.`}
        onKeyDown={e => { if (e.key in directions) { e.preventDefault(); const [x,y] = directions[e.key as keyof typeof directions]; pan(-x * .03, -y * .03) } }}
        onPointerDown={e => { if (busy || !e.isPrimary) return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY } }}
        onPointerMove={e => {
          const p = drag.current
          if (!p || p.id !== e.pointerId) return
          const rect = e.currentTarget.getBoundingClientRect()
          pan((p.x - e.clientX) / rect.width, (p.y - e.clientY) / rect.height)
          p.x = e.clientX; p.y = e.clientY
        }}
        onLostPointerCapture={() => { drag.current = null }} />
      <label className="photo-zoom">Phóng to <input type="range" min="1" max="3" step="0.05" value={base.w / crop.w} onChange={e => change({crop: zoomCrop(source, base, crop, +e.target.value)})} /></label>
      <div className="photo-moves" aria-label="Di chuyển ảnh" role="group">{(['Trái', 'Phải', 'Lên', 'Xuống'] as const).map((label, i) => {
        const [x,y] = Object.values(directions)[i]
        return <button type="button" key={label} className="photo-button" onClick={() => pan(-x * .06, -y * .06)}>{label}</button>
      })}<button type="button" className="photo-button" onClick={() => change({crop: base})}>Căn lại</button></div>
      <h3>Hình dán</h3><div className="photo-palette">{stickers.map(([id, name]) => <button type="button" key={id} className="photo-button" aria-label={`Thêm ${name}`} aria-pressed={sticker?.image.src.endsWith(`/${id}.png`) ?? false}
        onClick={e => void addSticker(e.currentTarget.querySelector('img')!)}>
        <img src={`/stickers/${id}.png`} alt="" title={name} /></button>)}</div>
      {loadingSticker && <p role="status">Đang tải hình dán…</p>}
      {stickerError && <p role="alert">Hình dán chưa tải được. Hãy chọn lại.</p>}
      {sticker && <div className="photo-placement"><label>Vị trí hình dán <select value={sticker.corner} onChange={e => change({sticker: {...sticker, corner: e.target.value as Sticker['corner']}})}>
        <option value="tl">Trên trái</option><option value="tr">Trên phải</option><option value="bl">Dưới trái</option><option value="br">Dưới phải</option>
      </select></label><button type="button" className="photo-button" onClick={() => change({sticker: undefined})}>Xóa hình dán</button></div>}
    </fieldset><section className="photo-editor-proof"><h3>Xem trước khung</h3><div className="photo-proof-ground"><FramePreview shots={shots} assets={assets} /></div></section></div>
    {error && <p className="photo-error" role="alert">Chưa lưu được thay đổi. Bản chỉnh vẫn ở đây để bạn thử lại.</p>}
    <footer><button type="button" className="photo-button" disabled={busy} onClick={onClose}>Quay lại, không lưu</button><button type="button" className="photo-button photo-primary" disabled={busy || loadingSticker} onClick={save}>{busy ? 'Đang lưu…' : error ? 'Thử lưu lại' : 'Lưu thay đổi'}</button></footer>
  </dialog>
}
