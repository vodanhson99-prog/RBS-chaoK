import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { PhotoFrame } from './frames'
import portrait from '../assets/pixel/frames/sample-portrait.svg'
import { renderFrame } from './photos'
import './PixelFrame.css'

export default function PixelFrame({ frame, mode = 'empty' }: { frame: PhotoFrame; mode?: 'sample' | 'empty' | 'order' }) {
  const layer = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const target = layer.current
    if (mode !== 'sample' || !target) return
    setFailed(false)
    const image = new Image()
    image.src = typeof portrait === 'string' ? portrait : portrait.src
    let cancelled = false
    void image.decode().then(() => renderFrame(frame, (g, _, x, y, w, h) => {
      const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight)
      g.imageSmoothingEnabled = false
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip()
      g.drawImage(image, x + (w - image.naturalWidth * scale) / 2, y + (h - image.naturalHeight * scale) / 2, image.naturalWidth * scale, image.naturalHeight * scale)
      g.restore()
    }, 600)).then(canvas => { if (!cancelled) target.replaceChildren(canvas) }).catch(() => { if (!cancelled) setFailed(true) })
    return () => { cancelled = true; target.replaceChildren() }
  }, [frame, mode])
  return <div className="pixel-frame">
    <div className="art" style={{ '--ratio': frame.width / frame.height } as CSSProperties}>
      <img src={frame.src} alt={'Khung ' + frame.name} width={frame.width} height={frame.height} />
      {mode === 'sample' ? <div className="sample" aria-hidden="true" ref={layer} /> : mode === 'order' && frame.slots.map((slot, i) => <span key={i} style={{ left: (slot.x + slot.w / 2) * 100 + '%', top: (slot.y + slot.h / 2) * 100 + '%' }}>{i + 1}</span>)}
    </div>
    {failed && mode === 'sample' && <p role="status">Chưa mở được ảnh mẫu. Bạn vẫn có thể xem khung trống.</p>}
  </div>
}
