import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { authenticated, HttpError, json, request } from './http'

export default function OperatorGate({ children, staff = false }: { children: ReactNode; staff?: boolean }) {
  const path = staff ? '/api/staff' : '/api'
  const [mounted, setMounted] = useState(false)
  const [ready, setReady] = useState(false)
  const [signedIn, setSignedIn] = useState(false)
  const [password, setPassword] = useState('')
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const previous = useRef<HTMLElement | null>(null)
  const signedInRef = useRef(false)
  useLayoutEffect(() => {
    signedInRef.current = signedIn
    if (ready && !signedIn) input.current?.focus()
    if (signedIn && previous.current) { previous.current.focus(); previous.current = null }
  }, [ready, signedIn])
  useEffect(() => {
    let active = true
    const reauthenticate = (event: Event) => {
      if ((event as CustomEvent<string>).detail === path && signedInRef.current) {
        previous.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
        setSignedIn(false)
      }
    }
    window.addEventListener('rbs-auth-needed', reauthenticate)
    void request(path + '/operator', { signal: AbortSignal.timeout(10000) }).then(() => {
      if (active) { setMounted(true); setSignedIn(true) }
    }, cause => {
      if (active && !(cause instanceof HttpError && cause.status === 401)) setProblem('Không kết nối được máy chủ. Kiểm tra kết nối rồi thử đăng nhập.')
    }).finally(() => { if (active) setReady(true) })
    return () => { active = false; window.removeEventListener('rbs-auth-needed', reauthenticate) }
  }, [path])
  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true); setProblem('')
    try {
      await request(path + '/login', { ...json({ password }), signal: AbortSignal.timeout(10000) })
      authenticated(path); setPassword(''); setMounted(true); setSignedIn(true)
    } catch (cause) {
      setProblem(cause instanceof HttpError && (cause.status === 401 || cause.status === 403) ? 'Mật khẩu không đúng. Hãy thử lại.' : 'Không kết nối được máy chủ. Kiểm tra kết nối rồi thử đăng nhập.')
    } finally { setBusy(false) }
  }
  return <>
    {mounted && <div hidden={!signedIn}>{children}</div>}
    {!ready ? <p className="panel" role="status">Đang kiểm tra phiên…</p> : !signedIn && <main className="panel narrow">
      <h1>{staff ? 'Đăng nhập staff' : 'Vận hành booth'}</h1>
      {mounted && <p>Phiên đã hết. Đăng nhập lại rồi thử lại thao tác đang dở.</p>}
      <form onSubmit={login}>
        <label>Mật khẩu vận hành <input ref={input} type="password" autoComplete="current-password" value={password} required aria-invalid={Boolean(problem)} aria-describedby={problem ? 'login-error' : undefined} onChange={event => { setPassword(event.currentTarget.value); setProblem('') }} /></label>
        <button className="primary" disabled={busy}>Đăng nhập</button>
      </form>
      <p id="login-error" role="status">{problem}</p>
    </main>}
  </>
}
