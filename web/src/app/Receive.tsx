import { useEffect, useRef, useState } from 'react'
import { HttpError, request } from './http'
import Finish from './Finish'
import { clearEditDraft } from './editDraft'
import DitherTransition, { browserNavigate, ditherNavigate, useScrollReveal } from './DitherTransition'

export default function Receive({ invite }: { invite: string }) {
  const endpoint = `/api/edit/${invite}`
  const controller = useRef(new AbortController())
  const ownerKey = useRef('')
  const photos = useRef<HTMLCanvasElement[]>([])
  const busyRef = useRef(false)
  const [sources, setSources] = useState<HTMLCanvasElement[]>([])
  const [slots, setSlots] = useState(0)
  const [total, setTotal] = useState(0)
  const [frameId, setFrameId] = useState<string>()
  const [loaded, setLoaded] = useState(0)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [reference, setReference] = useState('')
  const [retryable, setRetryable] = useState(true)
  function delivered(url: string) {
    clearEditDraft(endpoint)
    try { localStorage.removeItem('rbs-edit-owner:' + endpoint); sessionStorage.removeItem(endpoint) } catch { /* Storage may be unavailable. */ }
    ditherNavigate(url, true)
  }
  async function receive() {
    if (busyRef.current) return
    const active = controller.current
    const get = (path: string, method = 'GET') => request(endpoint + path, { method, headers: { Authorization: `Bearer ${ownerKey.current}` }, signal: AbortSignal.any([active.signal, AbortSignal.timeout(30000)]) })
    busyRef.current = true; setBusy(true); setError(''); setRetryable(true)
    let fetchingSource = false
    try {
      try {
        const storageKey = 'rbs-edit-owner:' + endpoint
        let previous = ''
        try { previous = sessionStorage.getItem(endpoint) || '' } catch { /* Legacy storage may be unavailable. */ }
        ownerKey.current = localStorage.getItem(storageKey) || previous || Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2, '0')).join('')
        localStorage.setItem(storageKey, ownerKey.current)
        if (localStorage.getItem(storageKey) !== ownerKey.current) throw new Error('storage unavailable')
      } catch {
        setError('Không thể lưu quyền nhận ảnh trên điện thoại này. Bật bộ nhớ trình duyệt rồi thử lại; nếu không, nhờ nhân viên hỗ trợ.')
        return
      }
      const data = await (await get('')).json()
      if (data.reference) setReference(data.reference)
      if (data.url) { delivered(data.url); return }
      if (data.hasFinal) { const delivery = await (await get('/resume-final', 'POST')).json(); delivered(delivery.url); return }
      setSlots(data.slots); setTotal(data.total); setFrameId(data.frameId)
      fetchingSource = true
      for (let i = photos.current.length; i < data.total; i++) {
        const image = new Image()
        image.src = URL.createObjectURL(await (await get(`/sources/${i}`)).blob())
        try {
          await image.decode()
          const canvas = document.createElement('canvas')
          canvas.width = image.naturalWidth; canvas.height = image.naturalHeight
          canvas.getContext('2d')!.drawImage(image, 0, 0)
          photos.current.push(canvas); setLoaded(photos.current.length)
        } finally { URL.revokeObjectURL(image.src) }
      }
      fetchingSource = false
      if (!data.claimed) await get('/claim', 'POST')
      setSources([...photos.current])
    } catch (cause) {
      if (active.signal.aborted) return
      if (cause instanceof HttpError && cause.status === 403 && cause.response) {
        try { const data = await cause.response.json(); if (data.reference) setReference(data.reference) } catch { /* Response may not contain a support code. */ }
      }
      setRetryable(!(cause instanceof HttpError && ([403, 409].includes(cause.status) || (cause.status === 404 && !fetchingSource))))
      setError(cause instanceof HttpError && cause.status === 404
        ? fetchingSource ? 'Chưa lấy được ảnh gốc tiếp theo. Thử lại hoặc nhờ nhân viên hỗ trợ; các ảnh đã nhận vẫn được giữ trên trang này.' : 'Link không còn hiệu lực hoặc đã hết hạn. Nhờ nhân viên hỗ trợ.'
        : cause instanceof HttpError && [403, 409].includes(cause.status)
          ? 'Phiên đã được nhận trên thiết bị khác hoặc không còn quyền truy cập. Nhờ nhân viên hỗ trợ.'
          : 'Chưa nhận đủ ảnh. Kiểm tra kết nối rồi thử lại trên điện thoại này.')
    } finally { if (!active.signal.aborted) { busyRef.current = false; setBusy(false) } }
  }
  useEffect(() => { const active = new AbortController(); controller.current = active; void receive(); return () => { active.abort(); busyRef.current = false } }, [endpoint])
  useScrollReveal()
  if (sources.length) return <Finish sources={sources} slots={slots} frameId={frameId} endpoint={endpoint} ownerKey={ownerKey.current} done={delivery => delivered(delivery.url)} />
  return <><main className="panel narrow"><h1 className="m-rise">Nhận ảnh từ RBS</h1>
    {reference && <p>Mã hỗ trợ: <strong className="reference">{reference}</strong></p>}
    <p>Giữ trang này và trang trên máy ảnh mở cho đến khi nhận đủ ảnh. Sau đó chọn ảnh và chỉnh sửa trên điện thoại này.</p>
    {error ? <><p role="alert">{error}</p>{retryable && <button className="primary" disabled={busy} onClick={receive}>Thử lại</button>}</> : <><p role="status">{slots ? `Đang nhận ${loaded} / ${total} ảnh` : 'Đang mở phiên ảnh…'}</p><progress aria-label="Nhận ảnh" value={slots ? loaded : undefined} max={total} /></>}
  </main><DitherTransition onNavigate={browserNavigate} /></>
}
