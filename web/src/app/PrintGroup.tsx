import { useEffect, useState } from 'react'
import { encode } from './photos'
import { HttpError, json, kindLabel, request as httpRequest, stateLabel, type PrintRequest } from './http'
const request = (url: string, options: RequestInit = {}) => httpRequest(url, { ...options, signal: AbortSignal.timeout(15000) })
type StaffRequest = PrintRequest & { payment?: { confirmationId: string; method: string; amountVnd: number }; deliveredAt?: string }
type Payment = { confirmationId: string; sessionId: string; requestIds: string[]; amountVnd: number; method: 'cash' | 'transfer' }

export default function PrintGroup({ id, items, refresh, approve }: { id: string; items: StaffRequest[]; refresh: () => Promise<void>; approve: (ids: string[]) => void }) {
  const storageKey = `rbs-print-payment:${id}`, selectionKey = `rbs-print-selection:${id}`
  const [saved] = useState(() => {
    try { return { pending: JSON.parse(sessionStorage.getItem(storageKey) || 'null') as Payment | null, disputed: sessionStorage.getItem(storageKey + ':disputed') === 'yes', draft: JSON.parse(sessionStorage.getItem(selectionKey) || 'null') as { selected: string[]; amount?: number; method: Payment['method'] | '' } | null } }
    catch { return { pending: null, disputed: false, draft: null } }
  })
  const [selected, setSelected] = useState<string[]>(saved.draft?.selected ?? [])
  const [amount, setAmount] = useState<number | undefined>(saved.draft?.amount)
  const [method, setMethod] = useState<Payment['method'] | ''>(saved.draft?.method ?? '')
  const [failedPreviews, setFailedPreviews] = useState<string[]>([])
  const [loadedPreviews, setLoadedPreviews] = useState<string[]>([])
  const [previewVersion, setPreviewVersion] = useState<Record<string, number>>({})
  const [pending, setPending] = useState<Payment | null>(saved.pending)
  const [disputed, setDisputed] = useState(saved.disputed)
  const [delivered, setDelivered] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const waiting = items.filter(item => item.status === 'waiting')
  useEffect(() => { try { sessionStorage.setItem(selectionKey, JSON.stringify({ selected, amount, method })) } catch { /* Confirmation checks storage before submission. */ } }, [selectionKey, selected, amount, method])
  async function confirm() {
    if (busy || disputed) return
    let payment = pending
    if (!payment) {
      if (selected.some(key => !waiting.some(item => item.id === key))) { setSelected([]); setAmount(undefined); setMethod(''); setMessage('Các bản đã chọn thay đổi. Chọn lại và đối soát lại tổng tiền.'); return }
      if (selected.some(key => !loadedPreviews.includes(key))) { setMessage('Cần tải và kiểm tra ảnh xem trước của từng bản đã chọn.'); return }
      if (!amount || !Number.isSafeInteger(amount) || !selected.length || !method) return
      if (!window.confirm(`Xác nhận đã nhận ${amount.toLocaleString('vi-VN')} ₫ (${method === 'cash' ? 'tiền mặt' : 'chuyển khoản'}) cho bản ${selected.map(key => key.slice(0, 8)).join(', ')}?`)) return
      payment = { confirmationId: crypto.randomUUID(), sessionId: id, requestIds: [...selected], method, amountVnd: amount }
      try { sessionStorage.setItem(storageKey, JSON.stringify(payment)) } catch { setMessage('Không lưu được xác nhận để khôi phục. Kiểm tra bộ nhớ trình duyệt trước khi tiếp tục.'); return }
      setPending(payment)
    }
    setBusy(true); setMessage('')
    try {
      const receipt: { approvedIds: string[] } = await (await request('/api/staff/print-payments', json(payment))).json()
      approve(receipt.approvedIds); sessionStorage.removeItem(storageKey)
      setPending(null); setSelected([]); setAmount(undefined); setMethod(''); setMessage('Đã xác nhận tiền cho các bản đã chọn.'); await refresh()
    } catch (e) {
      if (e instanceof HttpError && [400, 404, 409].includes(e.status)) {
        setDisputed(true); try { sessionStorage.setItem(storageKey + ':disputed', 'yes') } catch { /* Stored payment remains for reconciliation. */ }
        setMessage('Chưa ghi được xác nhận. Giữ nguyên số tiền và bản đã chọn để đối soát; không thu thêm.'); await refresh()
      } else setMessage('Chưa rõ kết quả. Không thu lại; hãy thử lại cùng xác nhận.')
    } finally { setBusy(false) }
  }
  async function discard(item: PrintRequest) {
    if (busy || pending || !window.confirm('Bỏ yêu cầu bản ' + item.id.slice(0, 8) + '? Khách cần liên hệ nhân viên nếu muốn gửi lại bản này.')) return
    setBusy(true); setMessage('')
    try { await request(`/api/staff/print-requests/${item.id}/discard`, { method: 'POST' }); if (selected.includes(item.id)) setAmount(undefined); setSelected(value => value.filter(key => key !== item.id)); setMessage('Đã bỏ yêu cầu. Ảnh tải qua QR không đổi.') }
    catch { setMessage('Chưa bỏ được yêu cầu. Kiểm tra lại trạng thái.') } finally { await refresh(); setBusy(false) }
  }
  async function downloadPrint(item: StaffRequest) {
    if (busy) return
    setBusy(true); setMessage('')
    const path = `/api/staff/print-requests/${item.id}`
    try {
      const [photo, qr] = await Promise.all(['/download', '/qr'].map(suffix => request(path + suffix).then(response => response.blob())))
      if (photo.type !== 'image/jpeg' || qr.type !== 'image/png') throw new Error('Invalid print assets')
      const image = await createImageBitmap(photo)
      try {
        const marker = await createImageBitmap(qr)
        try {
          const size = Math.floor(image.width / 2), gap = Math.max(16, Math.ceil(size * .12))
          if (size < 1 || marker.width !== marker.height) throw new Error('Invalid print size')
          const canvas = document.createElement('canvas')
          canvas.width = image.width; canvas.height = image.height + size + gap * 2
          const ctx = canvas.getContext('2d')!
          ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height)
          ctx.drawImage(image, 0, 0); ctx.imageSmoothingEnabled = false
          ctx.drawImage(marker, Math.floor((image.width - size) / 2), image.height + gap, size, size)
          const url = URL.createObjectURL(await encode(canvas)), link = document.createElement('a')
          link.href = url; link.download = `RBS-print-${item.id.slice(0, 8)}.jpg`; link.click()
          setTimeout(() => URL.revokeObjectURL(url), 30000)
          setMessage('In trên một tờ. Chọn Khớp trang để không cắt mất mã QR.')
        } finally { marker.close() }
      } finally { image.close() }
    } catch (error) {
      setMessage(error instanceof HttpError && error.status === 404 ? 'Ảnh hoặc mã QR không còn khả dụng. Kiểm tra lại trước khi in.' : 'Chưa tạo được bản in có QR. Thử lại.')
    } finally { setBusy(false) }
  }
  async function deliver(item: StaffRequest) {
    if (busy || !window.confirm('Đã kiểm tra ảnh in và giao đúng bản ' + item.id.slice(0, 8) + ' cho khách?')) return
    setBusy(true); setMessage('')
    try { await request(`/api/staff/print-requests/${item.id}/deliver`, { method: 'POST' }); setDelivered(value => [...value, item.id]); setMessage('Đã ghi nhận kiểm tra và giao ảnh.'); await refresh() }
    catch { setMessage('Chưa ghi nhận được giao ảnh. Kiểm tra lại và thử lại.') } finally { setBusy(false) }
  }
  return <section className="group" aria-label={'Lượt ' + id.slice(0, 8)}><h3>Lượt <span className="reference">{id.slice(0, 8)}</span></h3><div className="cards">
    {items.map(item => <article className="card" key={item.id}>
      {item.status !== 'discarded' && (failedPreviews.includes(item.id) ? <><p role="alert">Không tải được ảnh xem trước. Không in khi chưa kiểm tra đúng ảnh.</p><button type="button" onClick={() => { setFailedPreviews(value => value.filter(key => key !== item.id)); setPreviewVersion(value => ({ ...value, [item.id]: (value[item.id] || 0) + 1 })) }}>Thử tải lại bản {item.id.slice(0, 8)}</button></> : <img loading="lazy" src={`/api/staff/print-requests/${item.id}/preview?v=${previewVersion[item.id] || 0}`} alt={`${kindLabel[item.kind]} · bản ${item.id.slice(0, 8)}`} onLoad={() => setLoadedPreviews(value => [...new Set([...value, item.id])])} onError={() => { setLoadedPreviews(value => value.filter(key => key !== item.id)); setFailedPreviews(value => [...value, item.id]) }} />)}
      <p><strong>{kindLabel[item.kind]} · bản {item.id.slice(0, 8)}</strong><br /><span>{stateLabel[item.status]}</span></p>
      {item.payment && <p>Đã nhận {item.payment.amountVnd.toLocaleString('vi-VN')} ₫ · {item.payment.method === 'cash' ? 'Tiền mặt' : 'Chuyển khoản'} · đợt {item.payment.confirmationId.slice(0, 8)} (tổng cả đợt)</p>}
      {item.status === 'approved' && <button type="button" disabled={busy} onClick={() => downloadPrint(item)}>Tải bản in có QR · {item.id.slice(0, 8)}</button>}
      {item.deliveredAt || delivered.includes(item.id) ? <p>Đã kiểm tra và giao{item.deliveredAt ? ' · ' + new Date(item.deliveredAt).toLocaleString('vi-VN') : ''}</p> : item.status === 'approved' && <><p>Đã xác nhận tiền, chưa ghi nhận giao ảnh.</p><button type="button" disabled={busy} onClick={() => deliver(item)}>Xác nhận đã kiểm tra và giao · bản {item.id.slice(0, 8)}</button></>}
      {item.status === 'waiting' && <><label><input type="checkbox" checked={selected.includes(item.id)} value={item.id} onChange={e => { const checked = e.target.checked; setSelected(value => checked ? [...value, item.id] : value.filter(key => key !== item.id)); setAmount(undefined) }} disabled={busy || Boolean(pending) || !loadedPreviews.includes(item.id)} />Chọn {kindLabel[item.kind]} · bản {item.id.slice(0, 8)}</label><button type="button" disabled={busy || Boolean(pending)} onClick={() => discard(item)}>Bỏ yêu cầu · bản {item.id.slice(0, 8)}</button></>}
    </article>)}
  </div>{(waiting.length > 0 || pending) && <form onSubmit={e => { e.preventDefault(); void confirm() }}><p className="muted">Hỏi khách muốn in bản nào. Chỉ xác nhận khi đã nhận đủ tiền cho các bản được chọn.</p>
    <label>Tổng đã nhận (₫) <input type="number" min="1" step="1" inputMode="numeric" required value={amount ?? ''} onChange={e => setAmount(e.target.value === '' ? undefined : e.target.valueAsNumber)} disabled={busy || Boolean(pending)} /></label>
    <label>Phương thức <select value={method} onChange={e => setMethod(e.target.value as typeof method)} required disabled={busy || Boolean(pending)}><option value="" disabled>Chọn phương thức đã nhận</option><option value="cash">Tiền mặt</option><option value="transfer">Chuyển khoản</option></select></label>
    {pending && <p>Đang đối soát xác nhận {pending.confirmationId.slice(0, 8)} cho bản {pending.requestIds.map(key => key.slice(0, 8)).join(', ')} · {pending.amountVnd.toLocaleString('vi-VN')} ₫. Không thu tiền lại.</p>}
    {disputed && pending ? <><p role="alert">Cần đối soát khoản đã nhận trước khi xử lý yêu cầu khác.</p><button type="button" onClick={() => { if (!window.confirm('Đã đối chiếu hoặc xử lý khoản tiền này theo quy trình của quầy?')) return; sessionStorage.removeItem(storageKey); sessionStorage.removeItem(storageKey + ':disputed'); setPending(null); setDisputed(false); setSelected([]); setAmount(undefined); setMethod(''); setMessage('Đã đóng việc đối soát trên máy này.') }}>Đã đối soát khoản này</button></> : <button className="primary" disabled={busy || (!pending && (!selected.length || selected.some(key => waiting.some(item => item.id === key) && !loadedPreviews.includes(key))))}>{pending ? 'Thử lại xác nhận' : 'Xác nhận tiền và cho phép in'}</button>}
  </form>}<p role="status">{message}</p></section>
}
