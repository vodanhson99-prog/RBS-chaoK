import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { FrameEditor } from '../components/FrameEditor'
import { StaffLive } from '../components/StaffLive'
import './staff.css'

type JobState = 'requested' | 'sending' | 'sent' | 'printed' | 'failed' | 'manual' | 'unconfirmed'
type Status = { printerName: string | null; canOpenFolder: boolean; captureIntervalSeconds: 5 | 15; jobs: { id: string; name: string; displayName?: string; file: string; createdAt: string; status: JobState }[] }
const labels: Record<JobState, string> = { requested: 'Chờ xác nhận thanh toán', sending: 'Đang gửi', sent: 'Đã gửi máy in', printed: 'Nhân viên đã xác nhận', failed: 'Gửi thất bại', manual: 'Chờ in thủ công', unconfirmed: 'Cần kiểm tra máy in' }

function CameraCheck() {
  const [message, setMessage] = useState('Kiểm tra camera của trình duyệt này. Không chụp hoặc tải ảnh lên.')
  const [busy, setBusy] = useState(false)
  async function check() {
    setBusy(true)
    let stream: MediaStream | undefined
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('secure context required')
      stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      const track = stream.getVideoTracks()[0]
      const { width, height } = track.getSettings()
      setMessage(`Đã kết nối: ${track.label || 'Camera'}${width && height ? ` (${width} × ${height})` : ''}. Đã tắt camera.`)
    } catch {
      setMessage('Không mở được camera. Kiểm tra kết nối, quyền truy cập và dùng HTTPS hoặc localhost.')
    } finally { stream?.getTracks().forEach(track => track.stop()); setBusy(false) }
  }
  return <section><h2>Camera tại máy này</h2><p role="status">{message}</p>
    <button type="button" onClick={check} disabled={busy}>{busy ? 'Đang mở camera…' : 'Kiểm tra camera'}</button></section>
}

export default function Staff() {
  const token = useRef('')
  const [pin, setPin] = useState('')
  const [section, setSection] = useState<'live' | 'frames' | 'jobs'>('live')
  const [invitation] = useState(() => new URLSearchParams(location.hash.slice(1)).get('invite') ?? '')
  const expires = useRef(0)
  useEffect(() => {
    if (invitation) history.replaceState(history.state, '', location.pathname + location.search)
  }, [invitation])
  const [status, setStatus] = useState<Status | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')

  function lock() {
    const key = token.current
    token.current = ''; setStatus(null); setPin(''); setError(''); setNote('')
    if (key) void fetch('/api/staff/lock', { method: 'POST', headers: { Authorization: `Bearer ${key}` }, keepalive: true }).catch(() => {})
  }
  // A locked screen and a server-side expiry, even if an operator leaves the booth open.
  const unlocked = status !== null
  useEffect(() => {
    if (!unlocked) return
    const expiry = window.setTimeout(lock, Math.max(0, Math.min(15 * 60_000, expires.current - Date.now())))
    window.addEventListener('pagehide', lock)
    return () => { window.clearTimeout(expiry); window.removeEventListener('pagehide', lock) }
  }, [unlocked])

  async function request(route: string, method = 'GET', data?: object, signal?: AbortSignal) {
    const res = await fetch(`/api/staff/${route}`, { method, signal, cache: 'no-store', headers: {
      ...(token.current && { Authorization: `Bearer ${token.current}` }), ...(data && { 'Content-Type': 'application/json' }),
    }, ...(data && { body: JSON.stringify(data) }) })
    if (res.status === 401) { lock(); throw new Error('Phiên đã hết hạn. Nhập lại PIN nhân viên.') }
    if (res.status === 403) throw new Error('PIN không đúng.')
    if (res.status === 429) throw new Error(`Quá nhiều lần thử. Thử lại sau ${res.headers.get('Retry-After') || '60'} giây.`)
    if (res.status === 503 && route === 'login') throw new Error('Chưa cấu hình PRINT_STAFF_PIN trên máy chủ.')
    const result = await res.json()
    if (!res.ok) throw new Error(result.error || 'Yêu cầu thất bại.')
    return result
  }
  const [queueStale, setQueueStale] = useState(false)
  async function refresh(signal?: AbortSignal) {
    const key = token.current
    const next: Status = await request('status', 'GET', undefined, signal)
    if (key && key === token.current && !signal?.aborted) { setStatus(next); setQueueStale(false) }
  }
  const pollQueue = useEffectEvent(async (signal: AbortSignal) => {
    try { await refresh(AbortSignal.any([signal, AbortSignal.timeout(10_000)])) }
    catch { if (!signal.aborted) setQueueStale(true) }
  })
  useEffect(() => {
    if (!unlocked || section !== 'jobs' || busy) return
    const controller = new AbortController()
    let timer: number
    async function poll() {
      if (!document.hidden) await pollQueue(controller.signal)
      if (!controller.signal.aborted) timer = window.setTimeout(poll, 5000)
    }
    void poll()
    return () => { controller.abort(); window.clearTimeout(timer) }
  }, [unlocked, section, busy])
  async function action(work: () => Promise<void>) {
    if (busy) return
    setBusy(true); setError(''); setNote('')
    try { await work() } catch (e) { setError(e instanceof Error ? e.message : 'Không kết nối được máy chủ.') }
    finally { setBusy(false) }
  }
  function unlock(e: FormEvent) {
    e.preventDefault()
    void action(async () => {
      const entered = pin; setPin('')
      const result = await request('login', 'POST', { pin: entered })
      token.current = result.token
      expires.current = result.expiresAt || Date.now() + 15 * 60_000
      await refresh()
    })
  }
  function setIntervalSeconds(seconds: number) {
    void action(async () => {
      await request('settings', 'PUT', { captureIntervalSeconds: seconds })
      setStatus(s => s && { ...s, captureIntervalSeconds: seconds as 5 | 15 }); setNote('Đã lưu nhịp chụp mặc định.')
    })
  }
  function updateJob(id: string, operation: 'approve' | 'reject' | 'retry' | 'confirm') {
    void action(async () => {
      try {
        await request(`jobs/${encodeURIComponent(id)}/${operation}`, 'POST')
        setNote({ approve: 'Đã duyệt yêu cầu in.', reject: 'Đã từ chối yêu cầu in.', retry: 'Đã gửi lại máy in.', confirm: 'Đã xác nhận in thủ công.' }[operation])
      }
      finally { await refresh() }
    })
  }
  return <main className="staff-page"><div className="staff-console">
    <nav><Link to="/" onClick={lock}>Về chọn khung</Link>{status && <button type="button" onClick={lock}>Khóa bảng</button>}</nav>
    <header><h1>Bảng nhân viên</h1></header>
    {error && <p className="staff-error" role="alert">{error}</p>}
    {note && <p className="staff-note" role="status">{note}</p>}
    {status && <div className="staff-tabs" role="group" aria-label="Mục quản lý">
      <button type="button" aria-pressed={section === 'live'} onClick={() => setSection('live')}>Booth trực tiếp</button>
      <button type="button" aria-pressed={section === 'frames'} onClick={() => setSection('frames')}>Khung ảnh</button>
      <button type="button" aria-pressed={section === 'jobs'} onClick={() => setSection('jobs')}>Hàng đợi in</button>
    </div>}
    <StaffLive token={status ? token.current : null} active={section === 'live'} requestUnlock={lock} invitation={invitation} />
    {status && section === 'frames' && <FrameEditor token={token.current} requestUnlock={lock} />}
    {!status ? <form className="staff-login" onSubmit={unlock}>
      <p>Nhập PIN nhân viên để xem hàng đợi in và cài đặt buồng chụp.</p>
      <label htmlFor="staff-access-pin">PIN nhân viên</label>
      <input id="staff-access-pin" type="password" value={pin} onChange={e => setPin(e.target.value)} required autoComplete="off" disabled={busy} />
      <button type="submit" className="staff-primary" disabled={busy || !pin}>{busy ? 'Đang mở…' : 'Mở bảng nhân viên'}</button>
    </form> : section === 'jobs' && <div className="staff-workspace">
      <section className="staff-jobs"><div className="staff-section-head"><h2>Hàng đợi in</h2><button type="button" disabled={busy} onClick={() => void action(refresh)}>Làm mới</button></div>
        <p>{status.printerName ? <>Máy in đã cấu hình: <strong>{status.printerName}</strong></> : 'In thủ công · Chưa cấu hình máy in tự động.'}</p>
        {status.canOpenFolder && <button type="button" disabled={busy} onClick={() => void action(async () => {
          await request('open-print-folder', 'POST')
          setNote('Đã gửi lệnh mở thư mục in trên máy booth.')
        })}>Mở thư mục in trên máy booth</button>}
        {queueStale && <p role="status">Chưa cập nhật được hàng đợi. Bấm Làm mới để thử lại.</p>}
        {status.jobs.length ? <ol>{status.jobs.map(job => <li key={job.id}>
          <div><strong>{job.displayName || job.name}</strong><small>{new Date(job.createdAt).toLocaleString('vi-VN')}</small>
            {job.status === 'manual' && <small>{job.file}</small>}</div>
          <div><span data-state={job.status}>{job.status === 'sent' || job.status === 'printed' ? 'Đã in' : 'Chưa in'}</span>
            <small>{labels[job.status]}</small>
            {job.status === 'requested' && <>
              <button type="button" className="staff-primary" disabled={busy} onClick={() => updateJob(job.id, 'approve')}>Đã kiểm tra thanh toán · Duyệt in</button>
              <button type="button" disabled={busy} onClick={() => {
                if (window.confirm(`Từ chối yêu cầu in của ${job.displayName || job.name}? Yêu cầu này sẽ bị xóa khỏi hàng đợi.`)) updateJob(job.id, 'reject')
              }}>Từ chối</button>
            </>}
            {job.status === 'manual' && <button type="button" disabled={busy} onClick={() => updateJob(job.id, 'confirm')} aria-label={`Xác nhận đã in cho ${job.displayName || job.name}`}>Xác nhận đã in</button>}
            {job.status === 'failed' && status.printerName && <button type="button" disabled={busy} onClick={() => updateJob(job.id, 'retry')} aria-label={`In lại cho ${job.displayName || job.name}`}>Thử lại</button>}
          </div>
        </li>)}</ol> : <p className="staff-empty">Chưa có yêu cầu in. Khi khách gửi yêu cầu, yêu cầu sẽ xuất hiện ở đây.</p>}
      </section>
      <aside><section><h2>Nhịp chụp mặc định</h2><p>Khoảng nghỉ giữa hai ảnh cho lượt chụp mới.</p>
        <div className="staff-options" role="group" aria-label="Khoảng nghỉ giữa hai ảnh">{([5, 15] as const).map(sec => <button key={sec} type="button" aria-pressed={status.captureIntervalSeconds === sec} disabled={busy} onClick={() => setIntervalSeconds(sec)}>{sec} giây</button>)}</div>
      </section><CameraCheck /></aside>
    </div>}
  </div></main>
}
