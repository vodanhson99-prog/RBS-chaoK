import { useEffect, useState } from 'react'

// Preview and actions use the same decoded bytes, even if the booth replaces a file.
export function usePickupPhoto(url: string | null) {
  const [photo, setPhoto] = useState<{ url: string; src: string | null } | null>(null)
  useEffect(() => {
    setPhoto(null)
    if (!url) return
    const controller = new AbortController()
    const { signal } = controller
    let src = ''
    ;(async () => {
      const res = await fetch(url, { cache: 'no-store', signal })
      if (!res.ok) throw new Error('Image unavailable')
      const blob = await res.blob()
      if (signal.aborted) return
      src = URL.createObjectURL(blob)
      const img = new Image()
      img.src = src
      await img.decode()
      if (!signal.aborted) setPhoto({ url, src })
    })().catch(() => { if (!signal.aborted) setPhoto({ url, src: null }) })
    return () => { controller.abort(); if (src) URL.revokeObjectURL(src) }
  }, [url])
  return photo && photo.url === url ? photo.src : undefined
}
