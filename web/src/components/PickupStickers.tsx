import { useEffect, useRef, useState, type PointerEvent } from 'react'

const palette = [
  ['sticker-1', 'Tên lửa'], ['sticker-2', 'Hero'], ['sticker-3', 'RBS'],
  ['sticker-4', 'Hero 2'], ['laptop', 'Laptop'], ['rbs-bottle', 'Bình nước'],
] as const
const src = (file: string) => `/stickers/${file}.png`
const clamp = (n: number) => Math.max(0, Math.min(1, n))
type Item = { id: number; file: string; name: string; x: number; y: number; size: number; angle: number }

export default function PickupStickers({ photo, onClose, onRender }: { photo: string; onClose: () => void; onRender?: (src: string) => void }) {
  const [items, setItems] = useState<Item[]>([])
  const [active, select] = useState(0)
  const [saving, setSaving] = useState(false)
  const [output, setOutputUrl] = useState('')
  function setOutput(src: string) { setOutputUrl(src); onRender?.(src) }
  const [error, setError] = useState('')
  const stage = useRef<HTMLDivElement>(null)
  const base = useRef<HTMLImageElement>(null)
  const next = useRef(0)
  const drag = useRef<{ id: number; dx: number; dy: number; pointer: number } | null>(null)
  const current = items.find(item => item.id === active)
  useEffect(() => () => { if (output) URL.revokeObjectURL(output) }, [output])

  function change(id: number, patch: Partial<Item>) {
    setOutput(''); setItems(list => list.map(item => item.id === id ? { ...item, ...patch } : item))
  }
  function point(e: PointerEvent) {
    const r = stage.current!.getBoundingClientRect()
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]
  }
  async function save() {
    const image = base.current
    if (!image || saving) return
    setSaving(true); setError('')
    const canvas = document.createElement('canvas')
    try {
      await image.decode()
      canvas.width = image.naturalWidth; canvas.height = image.naturalHeight
      const ctx = canvas.getContext('2d')
      if (!ctx) throw Error()
      ctx.drawImage(image, 0, 0)
      for (const item of items) {
        const sticker = new Image(); sticker.src = src(item.file); await sticker.decode()
        const w = canvas.width * item.size / 100, h = w * sticker.naturalHeight / sticker.naturalWidth
        ctx.save(); ctx.translate(item.x * canvas.width, item.y * canvas.height); ctx.rotate(item.angle * Math.PI / 180)
        ctx.drawImage(sticker, -w / 2, -h / 2, w, h); ctx.restore()
      }
      const jpeg = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', .95))
      if (!jpeg) throw Error()
      if (stage.current) setOutput(URL.createObjectURL(jpeg))
    } catch { setError('Chưa tạo được ảnh. Sticker vẫn còn, hãy thử lại.') }
    finally { canvas.width = canvas.height = 0; setSaving(false) }
  }
  return <section className="pickup-editor" aria-label="Trang trí ảnh">
    <p>Chọn sticker rồi kéo đến vị trí muốn đặt. Ảnh gốc không đổi.</p>
    <div className="sticker-workspace" ref={stage}>
      <img ref={base} src={photo} alt="Ảnh đang trang trí" draggable={false} />
      {items.map(item => <button key={item.id} type="button" className="pickup-decal" disabled={saving}
        aria-label={`Chọn ${item.name} ${item.id}`} aria-pressed={active === item.id}
        style={{ left: `${item.x * 100}%`, top: `${item.y * 100}%`, width: `${item.size}%`, transform: `translate(-50%, -50%) rotate(${item.angle}deg)` }}
        onFocus={() => select(item.id)} onClick={() => select(item.id)}
        onPointerDown={e => { if (!e.isPrimary) return; const [x,y] = point(e); select(item.id); drag.current = {id:item.id, dx:x-item.x, dy:y-item.y, pointer:e.pointerId}; e.currentTarget.setPointerCapture(e.pointerId) }}
        onPointerMove={e => { const d = drag.current; if (d?.id !== item.id || d.pointer !== e.pointerId) return; const [x,y] = point(e); change(item.id, {x:clamp(x-d.dx), y:clamp(y-d.dy)}) }}
        onLostPointerCapture={() => { drag.current = null }}
        onKeyDown={e => { const delta: Record<string, number[]> = {ArrowLeft:[-.02,0],ArrowRight:[.02,0],ArrowUp:[0,-.02],ArrowDown:[0,.02]}; const d = delta[e.key]; if (d) { e.preventDefault(); change(item.id,{x:clamp(item.x+d[0]),y:clamp(item.y+d[1])}) } }}>
        <img src={src(item.file)} alt="" draggable={false} /></button>)}
    </div>
    <fieldset disabled={saving}><legend>Sticker RBS</legend><div className="pickup-palette">{palette.map(([file,name]) => <button key={file} type="button" aria-label={`Thêm ${name}`} onClick={() => {
      const id = ++next.current; setItems(list => [...list, {id,file,name,x:.5,y:.5,size:26,angle:0}]); select(id); setOutput('')
    }}><img src={src(file)} alt="" /></button>)}</div>
    {current && <><label>Kích thước <input type="range" min="10" max="80" value={current.size} onChange={e => change(active,{size:+e.target.value})} /></label>
      <label>Góc xoay <input type="range" min="-180" max="180" value={current.angle} onChange={e => change(active,{angle:+e.target.value})} /></label>
      <button type="button" onClick={() => { const rest = items.filter(i => i.id !== active); setItems(rest); select(rest[rest.length-1]?.id ?? 0); setOutput('') }}>Xóa sticker đã chọn</button></>}
    </fieldset>
    {error && <p role="alert">{error}</p>}
    {output ? <a className="px-btn start" href={output} download="rbs-sticker.jpg">Tải bản có sticker (.jpg)</a> : <button className="px-btn start" disabled={!items.length || saving} onClick={save}>{saving ? 'Đang tạo ảnh…' : 'Tạo bản có sticker'}</button>}
    <button type="button" disabled={saving} onClick={onClose}>Quay lại ảnh gốc</button>
  </section>
}
