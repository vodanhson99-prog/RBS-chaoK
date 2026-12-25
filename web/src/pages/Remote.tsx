import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { shareOrigin } from '../lib/api'
import { BOOTH_KEY, PHONE_KEY, remoteCall, stored } from '../lib/useBoothRemote'
import TetBackdrop from '../components/TetBackdrop'
import './remote.css'

const forbidden = (err: unknown) => err instanceof Error && err.message === '403'
type Info = { paired: boolean; inviting: boolean }

export function RemotePairing() {
  const [booth, setBooth] = useState(() => stored(BOOTH_KEY))
  const [qr, setQr] = useState('')
  const [paired, setPaired] = useState(false)
  const [working, setWorking] = useState(false)
  const [message, setMessage] = useState('')
  useEffect(() => {
    if (!booth) return
    let active = true
    let timer = 0
    async function check() {
      try {
        const info = await remoteCall<Info>('info', booth)
        if (!active) return
        setPaired(info.paired)
        if (qr && !info.inviting) {
          setQr('')
          setMessage(info.paired ? '' : 'Mã đã hết hạn. Tạo mã mới để ghép.')
        }
      } catch (err) {
        if (!active) return
        if (forbidden(err)) { setBooth(''); setQr(''); setPaired(false); return }
      }
      if (active && qr) timer = window.setTimeout(check, 1000)
    }
    void check()
    return () => { active = false; window.clearTimeout(timer) }
  }, [booth, qr])

  async function showInvite() {
    setWorking(true); setMessage(''); setQr('')
    try {
      let key = booth
      let invite: string | undefined
      if (key) {
        try { invite = (await remoteCall<{ invite: string }>('invite', key)).invite }
        catch (err) { if (!forbidden(err)) throw err }
      }
      if (!invite) {
        key = (await remoteCall<{ booth: string }>('create')).booth
        localStorage.setItem(BOOTH_KEY, key)
        setBooth(key)
        invite = (await remoteCall<{ invite: string }>('invite', key)).invite
      }
      setQr(await QRCode.toDataURL(`${await shareOrigin()}/remote#${invite}`, { width: 232, margin: 4 }))
    } catch { setMessage('Không tạo được mã. Kiểm tra kết nối rồi thử lại.') }
    finally { setWorking(false) }
  }
  return <details className="remote-setup">
    <summary>Điện thoại CLB{paired ? ' · Đã ghép' : ''}</summary>
    <p>{paired ? 'Mở lại bộ điều khiển trên điện thoại đã ghép.' : 'Dùng điện thoại CLB quét mã ghép một lần đầu buổi.'}</p>
    {qr ? <><img width="232" height="232" src={qr} alt="Mã QR ghép bộ điều khiển CLB" /><p>Mã riêng cho điện thoại CLB, có hiệu lực 2 phút. Không dùng để nhận ảnh.</p></> :
      <button type="button" disabled={working} onClick={showInvite}>{working ? 'Đang tạo mã…' : paired ? 'Ghép điện thoại thay thế' : 'Tạo mã ghép'}</button>}
    <span role="status">{message}</span>
  </details>
}

type Status = { state: 'ready'; ticket: string } | { state: 'busy' | 'offline' }
export default function Remote() {
  const [invite] = useState(() => location.hash.slice(1))
  const [phone, setPhone] = useState(() => invite ? '' : stored(PHONE_KEY))
  const [status, setStatus] = useState<Status>({ state: 'offline' })
  const [message, setMessage] = useState(invite ? 'Đang ghép điện thoại…' : '')
  const [retry, setRetry] = useState(0)
  const [retryable, setRetryable] = useState(false)
  const claiming = useRef<Promise<{ phone: string }> | null>(null)
  const sending = useRef(false)
  const version = useRef(0)
  useEffect(() => {
    if (!invite) return
    history.replaceState(history.state, '', location.pathname)
    let active = true
    claiming.current ??= remoteCall<{ phone: string }>('claim', invite)
    claiming.current.then(({ phone: key }) => {
      if (!active) return
      localStorage.setItem(PHONE_KEY, key); setPhone(key); setMessage('')
    }).catch(err => {
      if (!active) return
      claiming.current = null
      setRetryable(!forbidden(err))
      setMessage(forbidden(err) ? 'Mã đã dùng hoặc hết hạn. Quét mã ghép mới trên laptop.' : 'Không ghép được điện thoại. Kiểm tra kết nối rồi thử lại.')
    })
    return () => { active = false }
  }, [invite, retry])
  useEffect(() => {
    if (!phone) return
    let active = true
    let timer = 0
    async function check() {
      const before = version.current
      try {
        const next = await remoteCall<Status>('status', phone)
        if (active && !sending.current && before === version.current) { setStatus(next); setMessage('') }
      } catch (err) {
        if (!active) return
        setStatus({ state: 'offline' })
        if (forbidden(err)) {
          setMessage('Ghép nối đã hết hạn. Quét mã ghép mới trên laptop.'); setPhone(''); return
        }
        setMessage('Mất kết nối. Điện thoại đang thử kết nối lại.')
      }
      if (active) timer = window.setTimeout(check, 800)
    }
    void check()
    return () => { active = false; window.clearTimeout(timer) }
  }, [phone])
  async function shoot() {
    if (status.state !== 'ready' || sending.current) return
    sending.current = true; version.current++
    setStatus({ state: 'busy' }); setMessage('')
    try { await remoteCall('start', phone, { ticket: status.ticket }) }
    catch { setMessage('Kiểm tra camera laptop trước khi bấm lại.') }
    finally { sending.current = false; version.current++ }
  }
  const hint = message || (!phone ? 'Quét mã ghép điện thoại CLB trên laptop để dùng nút Chụp.' :
    status.state === 'ready' ? 'Bấm Chụp để bắt đầu một loạt ảnh.' : status.state === 'busy' ? 'Nhìn camera laptop' : 'Chờ camera laptop. Chọn khung trên laptop để bắt đầu.')
  return <main className="remote-phone"><TetBackdrop /><div className="remote-handset">
    <h1>Điều khiển chụp ảnh</h1>
    <button type="button" className="remote-shutter" disabled={!phone || status.state !== 'ready'} onClick={shoot}>
      <svg aria-hidden="true" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M3 7h4l2-3h6l2 3h4v13H3z" strokeLinejoin="round"/><circle cx="12" cy="13" r="3.5"/></svg>Chụp
    </button>
    <p role="status">{hint}</p>
    {retryable && !phone && <button type="button" onClick={() => { setRetryable(false); setRetry(n => n + 1) }}>Thử ghép lại</button>}
  </div></main>
}
