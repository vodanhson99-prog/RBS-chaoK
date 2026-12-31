import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { HttpError, json, request } from './http'
import { encode } from './photos'
import './Handoff.css'

type Props = {
  frames: HTMLCanvasElement[]; slots: number; frameId?: string; message: string
  onPC: (endpoint: string) => void; onPhone: () => void; onRetake: (index: number) => void
  onDraft: (path: string) => void; onClose: () => void
  initialEndpoint?: string; initialSent?: number; verifiedPhone?: boolean
  persistFrame?: (index: number, frame: HTMLCanvasElement) => Promise<void>
}
function Thumb({ frame, ...props }: { frame: HTMLCanvasElement; className?: string; 'aria-label'?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const canvas = ref.current!
    canvas.width = 300; canvas.height = Math.round(300 * frame.height / frame.width)
    canvas.getContext('2d')!.drawImage(frame, 0, 0, canvas.width, canvas.height)
  }, [frame])
  return <canvas ref={ref} {...props} />
}
export default function Handoff({ frames, slots, frameId, message, onPC, onPhone, onRetake, onDraft, onClose, initialEndpoint = '', initialSent = 0, verifiedPhone = false, persistFrame }: Props) {
  const [sent, setSent] = useState(initialSent)
  const [invite, setInvite] = useState<{ url: string; qr: string; reference?: string }>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [offline, setOffline] = useState(false)
  const [phoneReceiving, setPhoneReceiving] = useState(false)
  const [retake, setRetake] = useState<number>()
  const [inspected, setInspected] = useState<number>()
  const [closing, setClosing] = useState(false)
  const [retry, setRetry] = useState<'save' | 'pc' | 'retake' | 'close' | ''>('')
  const heading = useRef<HTMLHeadingElement>(null)
  const endpoint = useRef(initialEndpoint)
  const actionVersion = useRef(0)
  const timer = useRef<number | undefined>(undefined)
  const controller = useRef<AbortController>(undefined)
  const latest = useRef({ busy, closing, retry }); latest.current = { busy, closing, retry }
  let localOnly = false
  if (invite) try { localOnly = ['localhost', '127.0.0.1', '[::1]', '::1'].includes(new URL(invite.url).hostname) } catch { /* invalid URL */ }
  useLayoutEffect(() => { heading.current?.focus() }, [])
  function send(path: string, options: RequestInit = {}) {
    return request(endpoint.current + path, { ...options, signal: AbortSignal.any([controller.current!.signal, AbortSignal.timeout(options.method === 'PUT' ? 60000 : 10000)]) })
  }
  async function poll() {
    const signal = controller.current!.signal
    if (signal.aborted || latest.current.busy || latest.current.retry === 'retake' || latest.current.closing) return
    const version = actionVersion.current
    try {
      const { claimed, recoveryPending, phoneReceiving: receiving } = await (await send('')).json()
      if (signal.aborted || version !== actionVersion.current || latest.current.busy || latest.current.closing) return
      if (claimed === 'phone' || recoveryPending) { onPhone(); return }
      if (claimed === 'pc') { onPC(endpoint.current); return }
      setPhoneReceiving(Boolean(receiving)); setOffline(false)
    } catch { if (version === actionVersion.current) setOffline(true) }
    if (!signal.aborted && version === actionVersion.current && !latest.current.busy && !latest.current.closing) timer.current = window.setTimeout(poll, 1000)
  }
  async function save() {
    if (latest.current.busy) return
    const signal = controller.current!.signal
    latest.current.busy = true; setBusy(true); setError(''); setRetry('')
    let count = sent, nextInvite: typeof invite = undefined
    try {
      if (!endpoint.current) {
        const { id } = await (await send('/api/booth/drafts', json({ slots, frameId }))).json()
        endpoint.current = `/api/booth/drafts/${id}`; onDraft(endpoint.current)
      } else {
        const status = await (await send('')).json()
        if (status.claimed === 'phone' || status.recoveryPending) { onPhone(); return }
        if (status.claimed === 'pc' || status.hasFinal) { onPC(endpoint.current); return }
        count = status.uploaded; setSent(count)
      }
      while (count < frames.length) {
        if (persistFrame) await persistFrame(count, frames[count])
        else await send(`/sources/${count}`, { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body: await encode(frames[count]) })
        setSent(++count)
      }
      nextInvite = await (await send('/invite', { method: 'POST' })).json(); setInvite(nextInvite)
    } catch (cause) {
      if (signal.aborted) return
      const status = cause instanceof HttpError ? cause.status : 0
      setRetry([400, 403, 404, 413].includes(status) ? '' : 'save')
      setError(status === 413 ? 'Ảnh gốc quá lớn để lưu. Ảnh vẫn trên máy; nhờ nhân viên hỗ trợ hoặc đóng phiên an toàn.' : status === 400 ? 'Máy chủ không chấp nhận ảnh hoặc phiên. Ảnh vẫn trên máy; nhờ nhân viên hỗ trợ hoặc đóng phiên an toàn.' : count < frames.length ? `Chưa lưu đủ ảnh${status ? ` (${status})` : ''}. Ảnh vẫn còn trên máy, không cần chụp lại.` : `Đã lưu ảnh nhưng chưa tạo được QR${status ? ` (${status})` : ''}.`)
    } finally {
      if (!signal.aborted) {
        latest.current.busy = false; setBusy(false)
        if (nextInvite) { clearTimeout(timer.current); void poll() }
      }
    }
  }
  async function choose(index?: number) {
    if (latest.current.busy || closing || (retake !== undefined && index !== retake)) return
    actionVersion.current++; clearTimeout(timer.current)
    if (index !== undefined) setRetake(index)
    latest.current.busy = true; setBusy(true); setError(''); setRetry('')
    let failed = false
    try {
      if (index === undefined) { await send('/claim', { method: 'POST' }); if (!controller.current!.signal.aborted) onPC(endpoint.current) }
      else { if (!persistFrame) { await send('/cancel', { method: 'POST' }); if (!controller.current!.signal.aborted) onDraft('') }; if (!controller.current!.signal.aborted) onRetake(index) }
    } catch (cause) {
      if (cause instanceof HttpError && cause.status === 409) {
        setInvite(undefined)
        try { const status = await (await send('')).json(); if (!controller.current!.signal.aborted && (status.claimed === 'phone' || status.recoveryPending)) { onPhone(); return } } catch { /* ownership unknown */ }
      }
      failed = true; setRetry(index === undefined ? 'pc' : 'retake')
      setError(index === undefined ? 'Chưa xác nhận được nhận phiên. Kiểm tra kết nối và thử lại.' : 'Chưa xác nhận được hủy phiên. QR đã ẩn; hãy thử hủy lại cùng tấm ảnh.')
    } finally { latest.current.busy = false; setBusy(false); if (index === undefined && failed && invite && !controller.current!.signal.aborted) void poll() }
  }
  async function closeDraft() {
    if (latest.current.busy || retake !== undefined || (!closing && !window.confirm('Kết thúc lượt và thu hồi mã chưa nhận? Ảnh đã lưu vẫn được giữ.'))) return
    actionVersion.current++; clearTimeout(timer.current); latest.current.busy = true; latest.current.closing = true; setClosing(true); setBusy(true); setError(''); setRetry('')
    try { if (endpoint.current) await send('/close', { method: 'POST' }); onDraft(''); onClose() }
    catch (cause) {
      if (cause instanceof HttpError && cause.status === 409) {
        setInvite(undefined)
        try { const status = await (await send('')).json(); if (!controller.current!.signal.aborted && (status.claimed === 'phone' || status.recoveryPending)) { onPhone(); return } } catch { /* ownership unknown */ }
      }
      setRetry('close'); setError('Chưa xác nhận được đóng phiên. QR đã ẩn; hãy thử đóng lại.')
    } finally { latest.current.busy = false; setBusy(false) }
  }
  useEffect(() => {
    const active = new AbortController()
    controller.current = active
    void save()
    return () => { active.abort(); latest.current.busy = false; clearTimeout(timer.current) }
  }, [])
  return <main className="panel transfer m-rise">
    <header><h1 tabIndex={-1} ref={heading}>Bàn giao {frames.length} ảnh</h1><p>Chọn {slots} ảnh để ghép sau khi mở trình chỉnh sửa.</p>{message && <p role="alert">{message}</p>}</header>
    <section className="transfer-path" aria-labelledby="transfer-title">
      <h2 id="transfer-title">{localOnly ? 'Chỉnh ảnh tại booth' : invite ? 'Chỉnh ảnh trên điện thoại' : 'Mở trình chỉnh ảnh'}</h2>
      <p className="sr-only" role="status">{invite && !closing && retake === undefined ? 'Mã nhận ảnh đã sẵn sàng.' : ''}</p>
      {invite && retake === undefined && !closing ? <>
        {!localOnly && <img className="qr" src={'data:image/png;base64,' + invite.qr} alt="QR chỉnh ảnh" width="280" height="280" />}
        {invite.reference && <p>Mã hỗ trợ: <strong className="reference">{invite.reference}</strong></p>}
        {localOnly ? <p>Mã thử chỉ mở được trên máy booth. Điện thoại không truy cập được.</p> : !verifiedPhone && <p>Chưa kiểm tra QR bằng điện thoại tại sự kiện này.</p>}
        {!localOnly && <p>Quét mã và giữ trang booth mở đến khi điện thoại nhận đủ ảnh.</p>}
        {phoneReceiving && <p role="status">Điện thoại đang nhận ảnh.</p>}{offline && <p role="status">Đang kết nối lại…</p>}
      </> : !error && retake === undefined && !closing && <><p role="status">{sent === frames.length ? 'Đang tạo QR…' : `Đang lưu ${sent} / ${frames.length} ảnh`}</p><progress aria-label="Lưu ảnh gốc" value={sent} max={frames.length} /></>}
      {error && <><p role="alert">{error}</p>{retry === 'save' ? <button disabled={busy} onClick={save}>Thử lại</button> : retry === 'pc' ? <button disabled={busy} onClick={() => choose()}>Thử nhận phiên lại</button> : retry === 'retake' ? <button disabled={busy} onClick={() => choose(retake)}>Thử chụp lại</button> : retry === 'close' && <p>Chọn “Thử đóng lại” để đóng phiên an toàn.</p>}</>}
      <div className="transfer-actions m-stagger"><button className={localOnly ? 'primary' : undefined} disabled={busy || closing || retake !== undefined || sent < frames.length} onClick={() => choose()}>Chỉnh trên máy này</button><button disabled={busy || retake !== undefined} onClick={closeDraft}>{closing ? 'Thử đóng lại' : 'Đóng phiên'}</button></div>
      {invite && retake === undefined && !closing && <details><summary>{localOnly ? 'Mở mã thử và link chỉnh ảnh trên máy này' : 'Link chỉnh ảnh'}</summary>{localOnly && <img className="qr" src={'data:image/png;base64,' + invite.qr} alt="QR chỉnh ảnh" width="280" height="280" />}<input readOnly aria-label="Link chỉnh ảnh" value={invite.url} /></details>}
    </section>
    <section aria-labelledby="review-title"><h2 id="review-title">Xem lại ảnh chụp</h2><div className="shots">{frames.map((frame, i) => <button key={i} disabled={busy || closing || retake !== undefined} aria-label={'Xem tấm ' + (i + 1)} aria-pressed={inspected === i} onClick={() => setInspected(i)}><Thumb frame={frame} /><span>{i + 1}</span></button>)}</div>
      {inspected !== undefined ? <><p role="status">Đang xem tấm {inspected + 1}. Xem ảnh không thay đổi phiên.</p><Thumb className="inspect" aria-label={'Ảnh xem trước tấm ' + (inspected + 1)} frame={frames[inspected]} />{retake === undefined ? <button disabled={busy || closing || sent < frames.length} onClick={() => setRetake(inspected)}>Chụp lại tấm {inspected + 1}</button> : retry !== 'retake' && <><p role="alert">Xác nhận chụp lại tấm {retake + 1}? QR cũ hết hiệu lực khi ảnh mới được lưu.</p><div className="actions"><button className="primary" disabled={busy} onClick={() => choose(retake)}>Xác nhận chụp lại</button><button disabled={busy} onClick={() => setRetake(undefined)}>Giữ ảnh</button></div></>}</> : <p className="muted">Chạm vào ảnh để xem trước khi chọn chụp lại.</p>}
    </section>
  </main>
}
