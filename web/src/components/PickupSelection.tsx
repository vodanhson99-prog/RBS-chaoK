import { useEffect, useRef, useState, type FormEvent } from 'react'
import { photoPackUrl } from '../lib/api'
import { printJpeg } from '../lib/guestPrint'
import { pickupSettings } from '../lib/pickupSettings'
import { usePickupPhoto } from '../lib/usePickupPhoto'
import PickupStickers from './PickupStickers'

export default function PickupSelection({ token, strip, count }: { token: string; strip: string; count: number }) {
  const [choice, setChoice] = useState(0)
  const shot = usePickupPhoto(choice ? photoPackUrl(token, `photo-${choice}.jpg`) : null)
  const photo = choice ? shot : strip
  const label = choice ? `Ảnh ${choice}` : 'Dải ảnh'
  const [editing, setEditing] = useState(false)
  const [variant, setVariant] = useState('')
  const target = editing ? variant : photo
  const [enabled, setEnabled] = useState(false)
  const [name, setName] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'pending'>('idle')
  const [error, setError] = useState('')
  const upload = useRef<AbortController | null>(null)
  const sending = state === 'sending'
  useEffect(() => {
    let alive = true
    void pickupSettings().then(settings => { if (alive) setEnabled(settings.printingEnabled === true) })
    return () => { alive = false; upload.current?.abort() }
  }, [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!enabled || !target || !name.trim() || state !== 'idle' || upload.current) return
    const controller = new AbortController()
    upload.current = controller
    setState('sending'); setError('')
    try {
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(60_000)])
      const body = await printJpeg(target, signal)
      const res = await fetch(`/api/sessions/${encodeURIComponent(token)}/print-request?${new URLSearchParams({name: name.trim()})}`, {
        method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body, signal,
      })
      if (res.status === 409) setState('pending')
      else if (res.ok) setState('sent')
      else {
        setState('idle')
        setError(res.status === 404 ? 'Liên kết không còn hiệu lực. Vui lòng gặp nhân viên.' : 'Chưa gửi được yêu cầu in. Hãy thử lại hoặc gặp nhân viên.')
      }
    } catch {
      if (!controller.signal.aborted) {
        setState('idle')
        setError('Chưa gửi được ảnh. Kiểm tra kết nối rồi thử lại hoặc chọn ảnh khác.')
      }
    } finally { upload.current = null }
  }

  return <>
    {count > 0 && <label className="guest-choice">Chọn ảnh
      <select value={choice} disabled={editing || sending} onChange={e => { setChoice(+e.target.value); setError('') }}>
        <option value={0}>Dải ảnh</option>
        {Array.from({length: count}, (_, i) => <option key={i} value={i+1}>Ảnh {i+1}</option>)}
      </select>
    </label>}
    {photo === null ? <p role="alert">Không tải được {label.toLowerCase()}. Chọn ảnh khác hoặc quay lại dải ảnh.</p>
      : !photo ? <p role="status">Đang tải {label.toLowerCase()}…</p>
      : editing ? <fieldset className="guest-edit-lock" disabled={sending} aria-label="Trang trí ảnh đã chọn">
        <PickupStickers photo={photo} onRender={setVariant} onClose={() => { setEditing(false); setVariant(''); setError('') }} />
      </fieldset> : <>
        <div className="preview-stage"><img className="preview" src={photo} alt={choice ? label : 'Dải ảnh hoàn chỉnh của bạn'} /></div>
        <button className="px-btn" disabled={sending} onClick={() => { setEditing(true); setError('') }}>Thêm sticker</button>
      </>}
    {enabled && <section className="guest-print" aria-label="Yêu cầu in ảnh">
      {state === 'sent' || state === 'pending' ? <>
        <p role="status">{state === 'sent' ? 'Đã gửi yêu cầu in.' : 'Đã có yêu cầu in đang chờ.'} Gặp nhân viên để xác nhận thanh toán.</p>
        <button type="button" className="px-btn" onClick={() => setState('idle')}>Chuẩn bị yêu cầu khác</button>
      </> : <form onSubmit={submit}>
        <strong>Yêu cầu in: {label}{editing && ' có sticker'}</strong>
        <p>Nhân viên sẽ xác nhận thanh toán trước khi duyệt in.</p>
        <label>Tên của bạn<input value={name} onChange={e => setName(e.target.value)} maxLength={60} required autoComplete="name" disabled={sending} /></label>
        {editing && !variant && <p>Tạo bản có sticker trước khi gửi yêu cầu in.</p>}
        <button className="px-btn" disabled={!target || !name.trim() || sending}>{sending ? 'Đang gửi yêu cầu…' : 'Gửi yêu cầu in'}</button>
        {error && <p role="alert">{error}</p>}
      </form>}
    </section>}
  </>
}
