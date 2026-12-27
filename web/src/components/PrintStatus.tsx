import { useEffect, useState } from 'react'

export default function PrintStatus({ token }: { token: string }) {
  const [label, setLabel] = useState('Đang kiểm tra…')

  useEffect(() => {
    let controller: AbortController
    let timer: number | undefined

    async function refresh(signal: AbortSignal) {
      try {
        const res = await fetch(`/api/sessions/${encodeURIComponent(token)}/print-status`, {
          cache: 'no-store', signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
        })
        if (!res.ok) throw new Error('Print status unavailable')
        const { printed, pendingRequest } = await res.json()
        if (typeof printed !== 'boolean') throw new Error('Invalid print status')
        const state = printed ? 'Đã in' : 'Chưa in'
        if (!signal.aborted) setLabel(pendingRequest ? `${state} · Có yêu cầu chờ duyệt` : state)
      } catch {
        if (!signal.aborted) setLabel('Chưa xác định')
      }
      if (!signal.aborted) timer = window.setTimeout(() => refresh(signal), 5000)
    }

    function stop() {
      controller?.abort()
      window.clearTimeout(timer)
    }
    function onVisibility() {
      stop()
      if (!document.hidden) {
        controller = new AbortController()
        void refresh(controller.signal)
      }
    }
    onVisibility()
    document.addEventListener('visibilitychange', onVisibility)
    return () => { stop(); document.removeEventListener('visibilitychange', onVisibility) }
  }, [token])

  return <p className="side-note" role="status" lang="vi">Trạng thái in: <strong>{label}</strong></p>
}
