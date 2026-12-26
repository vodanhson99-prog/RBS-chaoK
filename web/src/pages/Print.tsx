import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { fetchSession, requestPrint } from '../lib/api'
import { pickupSettings } from '../lib/pickupSettings'

export default function Print() {
  const { token = '' } = useParams()
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [name, setName] = useState('')
  const [pin, setPin] = useState('')
  const [pending, setPending] = useState(false)
  const [done, setDone] = useState(false)
  const busy = useRef(false)

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const settings = await pickupSettings()
        if (!settings.printingEnabled) throw new Error('Staff printing is unavailable')
        await fetchSession(token)
        if (alive) setReady(true)
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : 'Could not load session')
      }
    })()
    return () => { alive = false }
  }, [token])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy.current || !ready || !name.trim() || !pin) return
    busy.current = true
    setPending(true)
    setError('')
    try {
      const result = await requestPrint(token, name.trim(), pin)
      if (!result.ok) throw new Error(result.error || 'Print request failed')
      setPin('')
      setDone(true)
    } catch (e) {
      setPin('')
      setError(e instanceof Error ? e.message : 'Print request failed')
    } finally {
      busy.current = false
      setPending(false)
    }
  }

  return (
    <main className="booth-pixel result-pixel">
      <div className="sky-deco" aria-hidden="true" />
      <header className="booth-hero"><h1 className="pixel-title">PRINT YOUR PHOTO</h1></header>
      <div className="booth-layout download-layout">
        <section className="win main-win">
          <header className="win-bar">PRINT PAYMENT</header>
          <div className="win-body">
            {ready && !done && <form className="print-form" onSubmit={submit}>
              <img className="payment-qr" src="/payment-qr.png" alt="Payment QR code" onError={() => setError('Payment QR unavailable. Ask staff for help.')} />
              <p className="side-note">Scan to pay. Staff must verify payment before entering their PIN.</p>
              <label htmlFor="print-name">Customer name</label>
              <input id="print-name" className="print-name-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required disabled={pending} />
              <label htmlFor="staff-pin">Staff PIN</label>
              <input id="staff-pin" className="print-name-input" type="password" autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value)} required disabled={pending} />
              <button className="px-btn start full-w" type="submit" disabled={pending || !name.trim() || !pin}>{pending ? 'SENDING…' : 'REQUEST PRINT'}</button>
            </form>}
            {done && <p className="side-note" role="status">Print request sent.</p>}
            {error && <p className="side-note print-error" role="alert">{error}</p>}
            {!ready && !error && <p className="side-note" role="status">Loading…</p>}
            <Link className="px-btn stop" to={`/result/${encodeURIComponent(token)}`}>BACK TO RESULT</Link>
          </div>
        </section>
      </div>
      <div className="cloud-band" aria-hidden="true" />
    </main>
  )
}
