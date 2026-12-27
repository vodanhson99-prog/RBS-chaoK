import { useEffect, useRef, useState, type FormEvent } from 'react'
import QRCode from 'qrcode'

type Props = {
  openPairing: (pin: string) => Promise<{ invite: string; url: string | null }>
  revoke: (pin: string) => Promise<void>
}

export function StaffPairing({ openPairing, revoke }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [pin, setPin] = useState('')
  const [invite, setInvite] = useState('')
  const [qr, setQr] = useState('')
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!invite) return
    const timer = window.setTimeout(() => { setInvite(''); setQr(''); setUrl('') }, 120_000)
    return () => window.clearTimeout(timer)
  }, [invite])
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const button = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
    setBusy(true); setError(''); setPin(''); setInvite(''); setQr(''); setUrl('')
    try {
      if (button?.value === 'revoke') await revoke(pin)
      else {
        const result = await openPairing(pin)
        setInvite(result.invite); setUrl(result.url ?? '')
        if (result.url) setQr(await QRCode.toDataURL(result.url, { width: 216 }))
      }
    } catch (e) { setError(e instanceof Error ? e.message : 'Không ghép được booth.') }
    finally { setBusy(false) }
  }
  return <>
    <button type="button" className="px-btn" onClick={() => dialog.current?.showModal()}>Ghép staff</button>
    <dialog className="booth-staff-pair" ref={dialog} onClose={() => { setPin(''); setInvite(''); setUrl(''); setQr(''); setError('') }} aria-labelledby="pair-title">
      <h2 id="pair-title">Ghép staff</h2>
      <p>Chỉ nhân viên được cấp PIN mới mở quyền xem camera.</p>
      <form onSubmit={submit}>
        <label>PIN nhân viên <input type="password" value={pin} onChange={e => setPin(e.target.value)} required disabled={busy} /></label>
        <button type="submit" value="open" disabled={busy || !pin}>Tạo mã ghép</button>
        <button type="submit" value="revoke" disabled={busy || !pin}>Thu hồi ghép</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {invite && <div><p>Mã dùng một lần, hết hạn sau hai phút.</p>
        {qr && <img src={qr} alt="QR ghép staff" />}
        {url && <a href={url} target="_blank" rel="noopener noreferrer">Mở staff trong tab mới</a>}
        <label>Mã ghép <input readOnly value={invite} onFocus={e => e.currentTarget.select()} /></label>
      </div>}
      <button type="button" disabled={busy} onClick={() => dialog.current?.close()}>Đóng</button>
    </dialog>
  </>
}
