import { useEffect, useRef, useState } from 'react'
import Arrange from './Arrange'
import { HttpError, request, type Delivery } from './http'
import { clearEditDraft } from './editDraft'

export default function Finish({ sources, slots, frameId, endpoint, ownerKey: accessKey, done, onExit }: {
  sources: HTMLCanvasElement[]; slots: number; frameId?: string; endpoint: string; ownerKey?: string; done: (delivery: Delivery, endpoint: string) => void; onExit?: () => void
}) {
  const [pending, setPending] = useState<Blob>()
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [recoverable, setRecoverable] = useState(false)
  const [permanent, setPermanent] = useState(false)
  const [checking, setChecking] = useState(!accessKey)
  const controller = useRef(new AbortController())
  const deadline = (ms: number) => AbortSignal.any([controller.current.signal, AbortSignal.timeout(ms)])
  const headers = (): Record<string, string> => accessKey ? { Authorization: `Bearer ${accessKey}` } : {}
  function complete(delivery: Delivery, path: string) {
    if (controller.current.signal.aborted) return
    clearEditDraft(path); done(delivery, path)
  }
  useEffect(() => {
    const current = new AbortController()
    controller.current = current
    if (!accessKey) void request(endpoint, { headers: {}, signal: AbortSignal.any([current.signal, AbortSignal.timeout(10000)]) }).then(async response => {
      const status = await response.json()
      if (status.hasFinal) setRecoverable(true)
    }).catch(() => {}).finally(() => { if (!current.signal.aborted) setChecking(false) })
    return () => current.abort()
  }, [endpoint, accessKey])
  function fail(cause: unknown) {
    const status = cause instanceof HttpError ? cause.status : 0
    setPermanent([400, 403, 404, 409, 413].includes(status))
    setError(status === 413 ? 'Thành phẩm quá lớn. Quay lại chỉnh sửa hoặc nhờ nhân viên hỗ trợ.' : status === 400 ? 'Thành phẩm không hợp lệ. Quay lại chỉnh sửa hoặc nhờ nhân viên hỗ trợ.' : [403, 404, 409].includes(status) ? 'Phiên không còn quyền truy cập hoặc đã thay đổi. Nhờ nhân viên hỗ trợ.' : 'Chưa xác nhận được thành phẩm. Thử lại để kiểm tra bản đã lưu; không cần chụp lại.')
  }
  async function resume() {
    if (sending) return
    setSending(true); setError('')
    try { complete(await (await request(endpoint + '/resume-final', { method: 'POST', headers: headers(), signal: deadline(10000) })).json(), endpoint) }
    catch (cause) { fail(cause) } finally { setSending(false) }
  }
  async function submit(jpeg: Blob) {
    if (sending) return
    const replay = pending === jpeg, path = endpoint
    setPending(jpeg); setSending(true); setError('')
    try {
      const status = await (await request(path, { headers: headers(), signal: deadline(10000) })).json()
      if (status.hasFinal) {
        if (!replay) { setPending(undefined); setRecoverable(true); return }
        complete(await (await request(path + '/resume-final', { method: 'POST', headers: headers(), signal: deadline(10000) })).json(), path); return
      }
      const response = await request(path + '/final', { method: 'PUT', body: jpeg, signal: deadline(60000), headers: { 'Content-Type': 'image/jpeg', ...headers() } })
      complete(await response.json(), path)
    } catch (cause) { fail(cause) } finally { setSending(false) }
  }
  if (checking) return <main className="panel narrow"><p role="status">Đang kiểm tra thành phẩm đã lưu…</p></main>
  if (pending) return <main className="panel narrow">{error ? <><p role="alert">{error}</p>{!permanent && <button className="primary" disabled={sending} onClick={() => void submit(pending)}>Gửi lại thành phẩm</button>}<button disabled={sending} onClick={() => { setPending(undefined); setError('') }}>Quay lại chỉnh sửa</button>{onExit && <button disabled={sending} onClick={onExit}>Thoát</button>}</> : <p role="status">Đang lưu thành phẩm…</p>}</main>
  if (recoverable) return <main className="panel narrow"><p>Đã có thành phẩm chưa hoàn tất. Tiếp tục nhận bản đã lưu?</p>{error && <p role="alert">{error}</p>}{!permanent && <button className="primary" disabled={sending} onClick={resume}>Tiếp tục nhận thành phẩm</button>}<button disabled={sending} onClick={() => { setRecoverable(false); setError('') }}>Quay lại chỉnh sửa</button>{onExit && <button disabled={sending} onClick={onExit}>Thoát</button>}</main>
  return <Arrange sources={sources} slots={slots} frameId={frameId} onExit={onExit} draftKey={endpoint} onConfirm={submit} />
}
