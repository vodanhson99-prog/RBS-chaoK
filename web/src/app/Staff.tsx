import { useEffect, useRef, useState } from 'react'
import { HttpError, json, request as httpRequest, type Delivery, type PrintRequest } from './http'
import PrintGroup from './PrintGroup'

const request = (url: string, options: RequestInit = {}) => httpRequest(url, { ...options, signal: AbortSignal.timeout(15000) })
type Session = { id: string; status: 'active' | 'revoked' | 'unissued'; expiresAt: string }

export default function Staff() {
  const [requests, setRequests] = useState<PrintRequest[]>([])
  const [sessions, setSessions] = useState<Session[]>([])
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [notice, setNotice] = useState('')
  const [updatedLink, setUpdatedLink] = useState<Delivery>()
  const [updatedSession, setUpdatedSession] = useState('')
  const refreshVersion = useRef(0)
  const [accepting, setAccepting] = useState(false)
  const [capture, setCapture] = useState<{ welcomeEnabled: boolean; captureInterval: number }>()
  const [captureNotice, setCaptureNotice] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | 'waiting' | 'approved' | 'discarded'>('all')
  const [lastUpdated, setLastUpdated] = useState('')
  const [recoveryReference, setRecoveryReference] = useState('')
  const [recovery, setRecovery] = useState<{ url: string; qr: string; reference: string }>()
  const recoveryPanel = useRef<HTMLDetailsElement>(null)
  const recoveryVersion = useRef(0)
  const [recoveryNotice, setRecoveryNotice] = useState('')
  const reissues = useRef(new Map<string, string>())
  function clearRecovery() { recoveryVersion.current++; setRecovery(undefined); setRecoveryNotice('') }
  const groups = new Map<string, PrintRequest[]>()
  for (const item of requests) {
    const group = groups.get(item.sessionId)
    if (group) group.push(item); else groups.set(item.sessionId, [item])
  }
  for (const [id, items] of groups) {
    const matches = items.some(item => (filter === 'all' || item.status === filter) && (item.sessionId.toLowerCase().includes(search.toLowerCase().trim()) || item.id.toLowerCase().includes(search.toLowerCase().trim())))
    let pending = false
    try { pending = Boolean(sessionStorage.getItem(`rbs-print-payment:${id}`) || sessionStorage.getItem(`rbs-print-selection:${id}`) && JSON.parse(sessionStorage.getItem(`rbs-print-selection:${id}`)!).selected.length) } catch { /* Storage unavailable. */ }
    if (!matches && !pending) groups.delete(id)
  }
  async function captureSetting(change?: { welcomeEnabled?: boolean; captureInterval?: number; start?: boolean }) {
    if (change) { setBusy(true); setCaptureNotice('') }
    try {
      const result = await request('/api/staff/capture-settings', change ? { ...json(change), method: 'PUT' } : {})
      setCapture(await result.json())
      if (change?.start) setCaptureNotice('Đã gửi lệnh. Booth chỉ nhận khi camera sẵn sàng.')
    } catch { setProblem('Chưa tải hoặc gửi được điều khiển booth.') }
    finally { if (change) setBusy(false) }
  }
  async function refresh() {
    const stamp = ++refreshVersion.current
    try {
      const [r, s, settings] = await Promise.all([request('/api/staff/print-requests'), request('/api/staff/sessions'), request('/api/staff/print-settings')])
      const [nextRequests, nextSessions, nextSettings] = await Promise.all([r.json(), s.json(), settings.json()])
      if (stamp !== refreshVersion.current) return
      setRequests(nextRequests); setSessions(nextSessions); setAccepting(nextSettings.accepting); setProblem(''); setLastUpdated(new Date().toLocaleTimeString('vi-VN'))
    } catch { if (stamp === refreshVersion.current) setProblem('Chưa cập nhật được danh sách. Kiểm tra phiên đăng nhập và thử lại.') }
  }
  useEffect(() => {
    void captureSetting(); void refresh()
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void refresh() }, 15000)
    const focused = () => { void refresh() }
    window.addEventListener('focus', focused)
    return () => { refreshVersion.current++; recoveryVersion.current++; clearInterval(timer); window.removeEventListener('focus', focused) }
  }, [])
  async function toggleAccepting() {
    if (busy || !window.confirm(accepting ? 'Tạm ngưng nhận yêu cầu in mới? Khách vẫn tải ảnh và xem lịch sử được.' : 'Đã kiểm tra máy in, vật tư và quy trình thanh toán, giao ảnh trước khi nhận yêu cầu?')) return
    setBusy(true)
    try { await request('/api/staff/print-settings', { ...json({ accepting: !accepting }), method: 'PUT' }); await refresh() }
    catch { setProblem('Chưa đổi được trạng thái nhận yêu cầu in.') } finally { setBusy(false) }
  }
  async function recover() {
    clearRecovery()
    const reference = recoveryReference.trim().toLowerCase(), stamp = recoveryVersion.current
    if (busy || !window.confirm(`Đã xác minh đúng nhóm và đối chiếu mã ${reference}?`)) return
    setBusy(true)
    try { const result = await (await request('/api/staff/drafts/recover', json({ reference }))).json(); if (stamp === recoveryVersion.current && recoveryPanel.current?.open) setRecovery({ ...result, reference }) }
    catch { if (stamp === recoveryVersion.current) setRecoveryNotice('Không khôi phục được link. Kiểm tra mã và quyền truy cập.') } finally { setBusy(false) }
  }
  function approve(ids: string[]) {
    refreshVersion.current++
    const approved = new Set(ids)
    setRequests(items => items.map(item => approved.has(item.id) ? { ...item, status: 'approved' } : item))
  }
  async function logout(destination: string) {
    refreshVersion.current++; recoveryVersion.current++
    try { await request('/api/staff/logout', { method: 'POST' }); location.assign(destination) } catch { setProblem('Chưa đăng xuất được.') }
  }
  async function change(item: Session, action: 'revoke' | 'reissue') {
    const note = action === 'revoke' ? `Thu hồi link của lượt ${item.id}?` : `Bạn đã xác minh đúng nhóm cho lượt ${item.id} theo quy trình của trường chưa? Link cũ sẽ không dùng được.`
    const prior = action === 'reissue' ? reissues.current.get(item.id) : undefined
    if (busy || (!prior && !window.confirm(note))) return
    setBusy(true); setNotice(''); setUpdatedLink(undefined); setUpdatedSession(item.id)
    try {
      const operation = prior ?? crypto.randomUUID()
      if (action === 'reissue') reissues.current.set(item.id, operation)
      const response = await request(`/api/staff/sessions/${item.id}/${action}`, action === 'reissue' ? json({ operation }) : { method: 'POST' })
      if (action === 'reissue') { setUpdatedLink(await response.json()); reissues.current.delete(item.id) }
      if (action === 'revoke') reissues.current.delete(item.id)
      setNotice(action === 'revoke' ? `Đã thu hồi link lượt ${item.id}.` : `Đã cấp link lượt ${item.id}, không gia hạn lượt đã phát trước đó.`)
      await refresh()
    } catch (error) {
      if (error instanceof HttpError && [400, 404, 409].includes(error.status)) reissues.current.delete(item.id)
      setNotice(`Lượt ${item.id}: chưa hoàn tất. Nếu mất phản hồi khi cấp link, thử lại cùng thao tác.`)
    } finally { setBusy(false) }
  }
  return <main className="panel">
    <div className="level"><h1>Màn hình staff</h1><button type="button" onClick={() => logout('/booth')}>Đăng xuất và về màn chụp</button></div>
    <div className="actions"><button type="button" onClick={refresh}>Cập nhật danh sách</button><button type="button" onClick={() => logout('/staff')}>Đăng xuất</button></div>
    <p role="status">{problem}</p><h2>Chế độ chụp</h2><p>Chỉ áp dụng cho lượt mới.</p>
    <h2>Điều khiển booth</h2>
    {capture ? <div className="actions"><label><input type="checkbox" checked={capture.welcomeEnabled} disabled={busy} onChange={e => void captureSetting({ welcomeEnabled: e.currentTarget.checked })} /> Hiện màn chào</label><label>Giữa các tấm <select value={capture.captureInterval} disabled={busy} onChange={e => void captureSetting({ captureInterval: Number(e.currentTarget.value) })}><option value={5}>5 giây</option><option value={15}>15 giây</option></select></label><button type="button" disabled={busy} onClick={() => void captureSetting({ start: true })}>Bắt đầu chụp từ xa</button></div> : <button type="button" onClick={() => void captureSetting()}>Tải điều khiển booth</button>}
    {captureNotice && <p role="status">{captureNotice}</p>}
    <h2>Yêu cầu in</h2><p>Nhận yêu cầu mới: <strong>{accepting ? 'Đang bật' : 'Đang tạm ngưng'}</strong> · cập nhật {lastUpdated || 'chưa có'}</p>
    <button type="button" disabled={busy} onClick={toggleAccepting}>{accepting ? 'Tạm ngưng nhận in' : 'Bật nhận yêu cầu in'}</button>
    <div className="actions"><label>Tìm mã lượt hoặc bản <input type="search" value={search} onChange={e => setSearch(e.target.value)} /></label><label>Trạng thái <select value={filter} onChange={e => setFilter(e.target.value as typeof filter)}><option value="all">Tất cả</option><option value="waiting">Chờ</option><option value="approved">Đã xác nhận</option><option value="discarded">Đã bỏ</option></select></label></div>
    <p className="muted">Danh sách theo thứ tự yêu cầu cũ trước; tự cập nhật khi màn hình đang mở.</p>
    {!requests.length && !problem && <p>Chưa có yêu cầu in.</p>}
    {[...groups].map(([id, items]) => <PrintGroup key={id} id={id} items={items} refresh={refresh} approve={approve} />)}
    <details ref={recoveryPanel} onToggle={e => { if (!e.currentTarget.open) clearRecovery() }}><summary>Khôi phục link theo mã khách cung cấp</summary><p>Chỉ dùng sau khi xác minh đúng nhóm. Không chia sẻ link với người khác.</p>
      <form onSubmit={e => { e.preventDefault(); void recover() }}><label>Mã khôi phục <input required pattern="[0-9a-fA-F]{8}" maxLength={8} value={recoveryReference} onChange={e => { setRecoveryReference(e.target.value); clearRecovery() }} /></label><button disabled={busy}>Khôi phục link</button></form>
      {recovery && <><label>Link khôi phục · mã {recovery.reference} <input readOnly value={recovery.url} onClick={e => e.currentTarget.select()} /></label><img className="qr" src={'data:image/png;base64,' + recovery.qr} alt={'QR khôi phục cho mã ' + recovery.reference} /></>}<p role="status">{recoveryNotice}</p>
    </details>
    <details><summary>Quản lý link nhận ảnh</summary>{sessions.map(item => <div className="level" key={item.id}><span><strong className="reference">{item.id.slice(0, 8)}</strong> · {item.status === 'active' ? 'Đang hoạt động' : item.status === 'revoked' ? 'Đã thu hồi' : 'Đã lưu, chưa phát link'}</span><div className="actions">{item.status === 'active' && <button type="button" disabled={busy} onClick={() => change(item, 'revoke')}>Thu hồi · lượt {item.id}</button>}<button type="button" disabled={busy} onClick={() => change(item, 'reissue')}>{item.status === 'unissued' ? 'Phát link' : 'Cấp lại'} · lượt {item.id}</button></div></div>)}<p role="status">{notice}</p>{updatedLink && <label>Link cấp lại · lượt {updatedSession} <input readOnly value={updatedLink.url} onClick={e => e.currentTarget.select()} /></label>}</details>
  </main>
}
