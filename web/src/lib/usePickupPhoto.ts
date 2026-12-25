import { useEffect, useState } from 'react'
import { sessionImageUrl } from './api'

// Preview and download use the same successfully decoded bytes, not a second network request.
export function usePickupPhoto(token: string, attempt: number) {
  const [photo, setPhoto] = useState<{ attempt: number; src: string | null } | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    let src = ''
    ;(async () => {
      const res = await fetch(sessionImageUrl(token), { cache: 'no-store', signal })
      if (!res.ok) throw new Error('Image unavailable')
      const blob = await res.blob()
      if (signal.aborted) return
      src = URL.createObjectURL(blob)
      const img = new Image()
      img.src = src
      await img.decode()
      if (!signal.aborted) setPhoto({ attempt, src })
    })().catch(() => { if (!signal.aborted) setPhoto({ attempt, src: null }) })
    return () => { controller.abort(); if (src) URL.revokeObjectURL(src) }
  }, [token, attempt])
  return photo?.attempt === attempt ? photo.src : undefined
}
