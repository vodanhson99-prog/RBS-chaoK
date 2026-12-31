import { useLayoutEffect, useRef, useState } from 'react'
import { ditherNavigate } from './DitherTransition'
import Palette from './PixelFrame'
import { photoFrames, type PhotoFrame } from './frames'
import './PixelLobby.css'

export default function PixelLobby({ theme, frameId, onTheme, onFrame, busy, message, welcomeEnabled = true }: {
  theme: 'tet' | 'lab'; frameId?: string; busy: boolean; message: string; welcomeEnabled?: boolean
  onTheme: (value: 'tet' | 'lab') => void
  onFrame: (frame: PhotoFrame) => void
}) {
  const [index, setIndex] = useState(0), [mode, setMode] = useState<'sample' | 'empty' | 'order'>('sample')
  const [openPreview, setOpenPreview] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null), library = useRef<HTMLHeadingElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)
  const choice = photoFrames[index]

  useLayoutEffect(() => { if (openPreview) dialog.current?.showModal() }, [openPreview])
  useLayoutEffect(() => { library.current?.focus({ preventScroll: true }) }, [])
  function choose(frame: PhotoFrame, target: HTMLElement) {
    setIndex(photoFrames.indexOf(frame)); setMode('sample'); returnFocus.current = target; setOpenPreview(true)
  }
  function closePreview() { dialog.current?.close(); setOpenPreview(false); returnFocus.current?.focus() }
  return <main className="pixel-lobby" data-theme={theme} aria-labelledby="library-title">
    <div className="pixel-edge" aria-hidden="true" />
    <div className="lobby-shell">
      <div className="lobby-tools"><div className="booth-theme" role="group" aria-label="Giao diện">{(['tet', 'lab'] as const).map(value => <button key={value} type="button" aria-pressed={theme === value} onClick={() => onTheme(value)}>{value === 'tet' ? 'Tết' : 'LAB RBS'}</button>)}</div>{welcomeEnabled && <button type="button" onClick={() => ditherNavigate('/welcome')}>Về màn chào</button>}</div>
      <section className="frame-step m-stagger" aria-labelledby="library-title">
        <h1 id="library-title" tabIndex={-1} ref={library}>Chọn khung ảnh</h1>
        <div className="frame-grid m-stagger">{photoFrames.map(frame => <button key={frame.id} type="button" className={'frame-tile' + (frame.id === frameId ? ' chosen' : '')} aria-label={'Xem khung ' + frame.name + (frame.id === frameId ? ', đang chọn' : '')} onClick={e => choose(frame, e.currentTarget)}><span className="tile-art"><img src={frame.src} alt="" width={frame.width} height={frame.height} loading="lazy" />{frame.id === frameId && <span className="selection-label">Đang chọn</span>}</span><span className="tile-caption"><strong>{frame.name}</strong><small>{frame.slots.length} ô ảnh · xem trước</small></span></button>)}</div>
      </section>
    </div>
    <dialog className="pixel-window frame-dialog" data-motion-dialog ref={dialog} aria-labelledby="frame-title" onCancel={event => { if (busy) event.preventDefault() }} onClose={() => { setOpenPreview(false); returnFocus.current?.focus({ preventScroll: true }) }}>
      <div className="dialog-head"><div><h2 id="frame-title">{choice.name}</h2></div><button type="button" disabled={busy} onClick={closePreview}>Quay lại</button></div>
      <div className="dialog-modes" role="group" aria-label="Chế độ xem khung">{(['sample', 'empty', 'order'] as const).map((value, i) => <button key={value} type="button" aria-pressed={mode === value} onClick={() => setMode(value)}>{['Ảnh mẫu', 'Khung trống', 'Thứ tự chụp'][i]}</button>)}</div>
      <div className="preview-row"><button type="button" aria-label="Khung trước" onClick={() => setIndex((index - 1 + photoFrames.length) % photoFrames.length)}>‹</button><Palette frame={choice} mode={mode} /><button type="button" aria-label="Khung sau" onClick={() => setIndex((index + 1) % photoFrames.length)}>›</button></div>
      <p className="frame-meta">{choice.slots.length} ô ảnh · chụp {choice.slots.length} tấm</p>
      <p>Chỉ tiếp tục khi mọi người đồng ý chụp.</p>
      {message && <p role="alert">{message}</p>}
      <button type="button" className="primary confirm-frame" disabled={busy} onClick={() => onFrame(choice)}>{busy ? 'Đang mở…' : 'Dùng khung này'}</button>
    </dialog>
  </main>
}
