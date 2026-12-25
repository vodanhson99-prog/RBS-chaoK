import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import QRCode from 'qrcode'
import { ResultEditorAction } from '../components/ShotSelection'
import { requestPrint, shareOrigin } from '../lib/api'
import { pickupSettings } from '../lib/pickupSettings'
import { usePickupPhoto } from '../lib/usePickupPhoto'
import TetBackdrop from '../components/TetBackdrop'
import './result-redesign.css'

export default function Result() {
  const { token = '' } = useParams()
  return <BoothPickup key={token} token={token} />
}

function BoothPickup({ token }: { token: string }) {
  const [attempt, retry] = useState(0)
  const [revision, setRevision] = useState(0)
  const src = usePickupPhoto(token, revision + attempt)
  const [share, setShare] = useState<{ url: string; qr: string; printingEnabled: boolean } | null>(null)
  const [failed, setFailed] = useState(false)
  const [printing, setPrinting] = useState(false)
  const [sent, setSent] = useState(false)
  const [name, setName] = useState('')
  const [pin, setPin] = useState('')
  const [printError, setPrintError] = useState('')
  useEffect(() => {
    let current = true
    setFailed(false)
    ;(async () => {
      const settings = await pickupSettings()
      const url = `${await shareOrigin(settings)}/p/${encodeURIComponent(token)}`
      const qr = await QRCode.toDataURL(url, { width: 384, margin: 4 })
      if (current) setShare({ url, qr, printingEnabled: settings.printingEnabled === true })
    })().catch(() => { if (current) setFailed(true) })
    return () => { current = false }
  }, [token, attempt])

  return <main className="pickup">
    <TetBackdrop />
    <header><strong>RBS Photobooth</strong><Link to="/" replace>Kết thúc lượt</Link></header>
    <section className="pickup-grid">
      {src && <img className="finished-strip" src={src} alt="Ảnh ghép của bạn" />}
      <div className="pickup-tools"><h1>Quét để nhận ảnh</h1>
        {failed || src === null ? <p role="alert">{failed ? 'Chưa tạo được liên kết cho điện thoại. Kiểm tra địa chỉ công khai hoặc kết nối mạng của laptop.' : 'Chưa tải được ảnh hoặc liên kết đã hết hạn.'} <button onClick={() => { setShare(null); retry(x => x+1) }}>Thử lại</button></p>
        : !share || !src ? <p role="status">Đang chuẩn bị ảnh và mã QR…</p> : <>
          <img className="pickup-qr" src={share.qr} alt="Mã QR để tải ảnh về điện thoại" />
          <p>Mở camera điện thoại và hướng vào mã QR. Ảnh được giữ 48 giờ.</p>
          <p><a href={share.url} target="_blank" rel="noreferrer">Mở liên kết nhận ảnh (tab mới)</a></p>
          <ResultEditorAction token={token} onSaved={() => setRevision(n => n+1)} />
          {share.printingEnabled && <details className="pickup-print"><summary>In ảnh</summary>
            {sent ? <p role="status">Đã gửi yêu cầu in.</p> : <form onSubmit={async e => {
              e.preventDefault(); if (printing || !name.trim() || !pin) return
              setPrinting(true); setPrintError('')
              try { await requestPrint(token,name.trim(),pin); setSent(true); setPin('') }
              catch { setPrintError('Chưa gửi được lệnh in. Nhờ nhân viên kiểm tra mã PIN và máy in.') }
              finally { setPrinting(false) }
            }}>
              <p>Quét mã thanh toán, sau đó nhờ nhân viên xác nhận.</p><img src="/payment-qr.png" alt="Mã thanh toán tiền in, không phải mã nhận ảnh" />
              <label>Tên nhận ảnh<input required value={name} maxLength={60} onChange={e => setName(e.target.value)} /></label>
              <label>PIN nhân viên<input required type="password" autoComplete="off" value={pin} onChange={e => setPin(e.target.value)} /></label>
              {printError && <p role="alert">{printError}</p>}
              <button disabled={printing}>{printing ? 'Đang gửi…' : 'Xác nhận đã thanh toán và in'}</button>
            </form>}
          </details>}
        </>}
      </div>
    </section>
  </main>
}
