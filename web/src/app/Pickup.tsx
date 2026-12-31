import { useEffect, useRef, useState } from 'react'
import { HttpError, json, request as httpRequest, kindLabel, stateLabel, type PrintRequest } from './http'
import { stickerPhoto, type Sticker } from './photos'
import DitherTransition, { browserNavigate, ditherNavigate, useScrollReveal } from './DitherTransition'

export default function Pickup({ token }: { token: string }) {
  const path = `/p/${token}`
  const printPath = `/api/sessions/${token}/print-requests`
  const image = useRef<HTMLImageElement>(null)
  const controller = useRef(new AbortController())
  const previewRef = useRef('')
  const version = useRef(0)
  const loadVersion = useRef(0)
  const infoRef = useRef<{ printAvailable: boolean; printAccepting: boolean; reference: string; expiresAt?: string } | undefined>(undefined)
  const [imageFailed, setImageFailed] = useState(false)
  const [info, setInfo] = useState(infoRef.current)
  const [unavailable, setUnavailable] = useState(false)
  const [edit, setEdit] = useState(false)
  const [shape, setShape] = useState<Sticker>()
  const [x, setX] = useState(100)
  const [y, setY] = useState(100)
  const [rendering, setRendering] = useState(false)
  const [busy, setBusy] = useState(false)
  const [initializing, setInitializing] = useState(true)
  const [message, setMessage] = useState('')
  const [preview, setPreview] = useState('')
  const [file, setFile] = useState<Blob>()
  const [requests, setRequests] = useState<PrintRequest[]>([])
  const request = (url: string, options: RequestInit = {}) => httpRequest(url, { ...options, signal: AbortSignal.any([controller.current.signal, AbortSignal.timeout(15000)]) })
  function clearPreview() {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    previewRef.current = ''; setPreview('')
  }
  async function load() {
    const stamp = ++loadVersion.current
    try {
      const next = await (await request(`/api/pickup/${token}`)).json()
      if (stamp !== loadVersion.current) return
      infoRef.current = next; setInfo(next); setUnavailable(false)
      if (next.printAvailable) {
        try {
          const history: PrintRequest[] = await (await request(printPath)).json()
          if (stamp === loadVersion.current) setRequests(history)
        } catch { if (stamp === loadVersion.current) setMessage('Chưa cập nhật được trạng thái; vẫn hiển thị lịch sử đã tải.') }
      }
    } catch (error) {
      if (stamp !== loadVersion.current) return
      if (error instanceof HttpError && error.status === 404) {
        version.current++; infoRef.current = undefined; setInfo(undefined); setRequests([]); setFile(undefined); setEdit(false); clearPreview(); setUnavailable(true)
      } else if (!infoRef.current) setUnavailable(true)
      else setMessage('Chưa cập nhật được trạng thái; vẫn hiển thị thông tin đã tải.')
    } finally { if (stamp === loadVersion.current) setInitializing(false) }
  }
  useEffect(() => {
    controller.current = new AbortController()
    void load()
    const refresh = () => { if (document.visibilityState === 'visible') void load() }
    window.addEventListener('focus', refresh); document.addEventListener('visibilitychange', refresh)
    return () => { controller.current.abort(); version.current++; loadVersion.current++; if (previewRef.current) URL.revokeObjectURL(previewRef.current); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh) }
  }, [token])
  function invalidatePreview() { version.current++; setFile(undefined); setRendering(true); clearPreview() }
  async function decorate(next: Sticker, nextX = x, nextY = y) {
    const stamp = ++version.current
    setShape(next); setRendering(true); setFile(undefined); setMessage(''); clearPreview()
    try {
      if (!image.current) throw new Error('Image unavailable')
      await image.current.decode()
      const made = await stickerPhoto(image.current, next, nextX, nextY)
      if (stamp === version.current) { previewRef.current = URL.createObjectURL(made); setPreview(previewRef.current); setFile(made) }
    } catch { if (stamp === version.current) setMessage('Chưa tạo được bản sticker. Bạn vẫn có thể tải ảnh hoặc in bản nguyên.') }
    finally { if (stamp === version.current) setRendering(false) }
  }
  async function send(sticker: boolean) {
    if (initializing || busy || (sticker && !file)) return
    setBusy(true); setMessage('')
    try {
      const receipt: PrintRequest = await (await request(printPath, sticker ? { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: file } : json({ kind: 'original' }))).json()
      loadVersion.current++
      setRequests(previous => [...previous.filter(r => r.id !== receipt.id), receipt])
      setMessage(receipt.status === 'discarded' ? 'Yêu cầu này đã được bỏ tại quầy. Hỏi nhân viên nếu muốn gửi lại bản này.' : receipt.status === 'approved' ? 'Bản này đã được xác nhận tiền. Không cần thanh toán lại.' : 'Đã gửi yêu cầu. Đến quầy để chọn bản và xác nhận thanh toán.')
    } catch (err) {
      if (!controller.current.signal.aborted) setMessage(err instanceof HttpError && err.status === 409 ? 'Quầy đang tạm ngưng nhận yêu cầu in. Bạn vẫn có thể tải ảnh.' : err instanceof HttpError && err.status === 404 ? 'Yêu cầu in không còn khả dụng. Nếu link còn hạn, bạn vẫn có thể tải ảnh.' : 'Chưa nhận được xác nhận. Thử lại cùng bản ảnh để không tạo yêu cầu trùng.')
    } finally { setBusy(false) }
  }
  useScrollReveal()
  return <><main className="panel narrow">
    <h1 className="m-rise">Ảnh của bạn</h1>
    {unavailable ? <p role="status">Không mở được thông tin ảnh. Kiểm tra mạng rồi tải lại trang; link có thể đã hết hạn.</p> : info ? <>
      <p className="muted">Mã lượt <strong className="reference">{info.reference}</strong> · Link nhận ảnh không nên đăng công khai.</p>
      {info.expiresAt && <p>Link hết hạn: {new Date(info.expiresAt).toLocaleString('vi-VN')}.</p>}
      <p>Ảnh tải xuống thường nằm trong Downloads/Tệp tải về; trên điện thoại, mở Tệp hoặc ứng dụng Ảnh và lưu ảnh vào thư viện nếu cần.</p>
      {info.printAvailable && <p>Hỏi giá tại quầy trước khi thanh toán. Quầy nhận tiền mặt hoặc chuyển khoản; nhân viên phải kiểm tra đã nhận tiền trước khi cho phép in.</p>}
      {imageFailed ? <p role="alert">Không tải được ảnh xem trước. Kiểm tra mạng hoặc thử tải ảnh trực tiếp.</p> : <img className="photo m-rise" ref={image} src={path + '/image'} alt="Bản ảnh đã chốt tại booth" onError={() => setImageFailed(true)} />}
      <div className="actions"><a className="button primary" href={path + '/download'} download onClick={event => { event.preventDefault(); ditherNavigate(path + '/download') }}>Tải ảnh</a>
        {info.printAvailable && info.printAccepting && <><button type="button" disabled={initializing || busy || requests.some(r => r.kind === 'original')} onClick={() => send(false)}>Yêu cầu in bản nguyên</button><button type="button" aria-expanded={edit} disabled={imageFailed} onClick={() => setEdit(!edit)}>{edit ? 'Ẩn sticker' : 'Thêm sticker'}</button></>}
      </div>
      {info.printAvailable && !info.printAccepting && <p>Quầy đang tạm ngưng nhận yêu cầu in. Bạn vẫn có thể tải ảnh và xem yêu cầu đã gửi.</p>}
      {info.printAvailable && info.printAccepting && edit && <section className="m-rise" aria-label="Trang trí bản in"><h2>Sticker cho bản in</h2><p className="muted">Tùy chọn. Không thay ảnh tải xuống.</p>
        {shape && <><label>Vị trí ngang <input type="range" min="0" max="100" value={x} onChange={event => { const value = Number(event.currentTarget.value); setX(value); invalidatePreview(); void decorate(shape, value, y) }} disabled={busy} /></label><label>Vị trí dọc <input type="range" min="0" max="100" value={y} onChange={event => { const value = Number(event.currentTarget.value); setY(value); invalidatePreview(); void decorate(shape, x, value) }} disabled={busy} /></label></>}
        <div className="actions"><button type="button" aria-pressed={shape === 'star'} disabled={busy} onClick={() => decorate('star')}>Ngôi sao</button><button type="button" aria-pressed={shape === 'heart'} disabled={busy} onClick={() => decorate('heart')}>Trái tim</button></div>
        {preview && <img src={preview} className="photo" alt="Bản xem trước có sticker" />}
        <button type="button" className="primary" disabled={!file || busy || rendering || initializing} onClick={() => send(true)}>Yêu cầu in bản sticker</button>
      </section>}
      {!!requests.length && <section className="m-reveal"><h2>Yêu cầu của bạn</h2><ul>{requests.map(item => <li key={item.id}>{kindLabel[item.kind]} · bản {item.id.slice(0, 8)}: {stateLabel[item.status]}{item.status === 'approved' ? ' — Đã xác nhận thanh toán, không cần gửi hoặc trả tiền lại.' : item.status === 'waiting' ? ' — Đã gửi, chờ nhân viên xác nhận tiền.' : ' — Bản này đã bỏ; hỏi nhân viên nếu muốn in.'}</li>)}</ul></section>}
      {info.printAvailable && <button type="button" onClick={load}>Cập nhật trạng thái in</button>}
      <p role="status">{message || (rendering ? 'Đang tạo bản xem trước…' : busy ? 'Đang gửi yêu cầu…' : '')}</p>
    </> : <p role="status">Đang mở ảnh…</p>}
  </main><DitherTransition onNavigate={browserNavigate} /></>
}
