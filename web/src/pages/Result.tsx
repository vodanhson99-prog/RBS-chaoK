import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import QRCode from 'qrcode'
import { fetchSession, sessionImageUrl, shareOrigin } from '../lib/api'
import { pickupSettings } from '../lib/pickupSettings'
import PrintStatus from '../components/PrintStatus'

export default function Result() {
  const { token = '' } = useParams()
  return <SessionResult key={token} token={token} />
}

function SessionResult({ token }: { token: string }) {
  const loc = useLocation() as { state?: { preview?: string } }
  const [qr, setQr] = useState('')
  const [shareUrl, setShareUrl] = useState('')
  const [copied, setCopied] = useState(false)
  const [printingEnabled, setPrintingEnabled] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const settings = await pickupSettings()
        if (alive) setPrintingEnabled(settings.printingEnabled === true)
        await fetchSession(token)
        const origin = await shareOrigin(settings)
        const url = `${origin}/p/${encodeURIComponent(token)}`
        const dataUrl = await QRCode.toDataURL(url, { width: 360, margin: 1 })
        if (alive) { setShareUrl(url); setQr(dataUrl) }
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : 'Could not load session')
      }
    })()
    return () => { alive = false }
  }, [token])

  return (
    <main className="booth-pixel result-pixel">
      <div className="sky-deco" aria-hidden="true" />
      <header className="booth-hero"><h1 className="pixel-title">SCAN TO KEEP IT</h1></header>
      <div className="booth-layout">
        <section className="win main-win">
          <header className="win-bar"><span>YOUR PRINT</span><span className="win-dots" aria-hidden="true"><i /><i /><i /></span></header>
          <div className="win-body"><div className="preview-stage print-pair">
            <img className="preview lean-left" src={loc.state?.preview || sessionImageUrl(token)} alt="Your photobooth print" />
            <img className="preview lean-right" src={loc.state?.preview || sessionImageUrl(token)} alt="" aria-hidden="true" />
          </div></div>
        </section>
        <aside className="booth-side">
          <section className="win">
            <header className="win-bar">Download QR Code</header>
            <div className="win-body qr-pane">
              {qr ? <img src={qr} alt="QR code for downloading your photo" /> : <p className="side-note">{error ? 'QR unavailable' : 'Making QR…'}</p>}
              <p className="url">{shareUrl || '…'}</p>
              <PrintStatus token={token} />
            </div>
          </section>
          {printingEnabled && <section className="win print-panel">
            <header className="win-bar">Print</header>
            <div className="win-body"><Link className="px-btn start full-w" to={`/print/${encodeURIComponent(token)}`}>PRINT</Link></div>
          </section>}
          <section className="win">
            <header className="win-bar">ACTIONS</header>
            <div className="win-body result-actions">
              <button type="button" className="px-btn start" disabled={!shareUrl} onClick={async () => {
                try { await navigator.clipboard.writeText(shareUrl); setCopied(true) }
                catch { setError('Could not copy link') }
              }}>{copied ? 'COPIED' : 'COPY LINK'}</button>
              <Link className="px-btn pause" to={`/p/${encodeURIComponent(token)}`}>DOWNLOAD</Link>
              <Link className="px-btn stop" to="/">NEW SESSION</Link>
            </div>
          </section>
        </aside>
      </div>
      {error && <p className="error pixel-error" role="alert">{error}</p>}
      <div className="cloud-band" aria-hidden="true" />
    </main>
  )
}
