import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import './DitherTransition.css'

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const CELL = 4
const COLOR = 0xff2e1e09 // #091e2e, ABGR for a Uint32 view of ImageData
const DURATION = 360

export default function DitherTransition({ onNavigate }: { onNavigate: (path: string, replace?: boolean) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const frame = useRef(0)
  const navigate = useRef(onNavigate)
  navigate.current = onNavigate
  const navigating = useRef(false)
  const [active, setActive] = useState(() => typeof window !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches)

  function paint(coverage: number) {
    const node = canvas.current
    if (!node) return
    const width = node.width = Math.max(1, Math.ceil(innerWidth / CELL)), height = node.height = Math.max(1, Math.ceil(innerHeight / CELL))
    const context = node.getContext('2d')
    if (!context) return
    const image = context.createImageData(width, height), pixels = new Uint32Array(image.data.buffer)
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      if (coverage > (BAYER[(x & 3) + ((y & 3) << 2)] + .5) / 16) pixels[y * width + x] = COLOR
    }
    context.putImageData(image, 0, 0)
  }
  function animate(from: number, to: number, done: () => void) {
    cancelAnimationFrame(frame.current)
    const started = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - started) / DURATION)
      paint(from + (to - from) * t)
      if (t < 1) frame.current = requestAnimationFrame(step)
      else done()
    }
    frame.current = requestAnimationFrame(step)
  }

  // Appear: start covered and dissolve the pixel dither away.
  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setActive(false); return }
    animate(1, 0, () => { setActive(false); const node = canvas.current; if (node) { node.width = 1; node.height = 1 } })
    return () => cancelAnimationFrame(frame.current)
  }, [])
  // Disappear: cover with the same dither, then navigate.
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const run = (event: Event) => {
      const detail = (event as CustomEvent).detail
      const path = typeof detail === 'string' ? detail : detail?.path
      const replace = typeof detail === 'object' && detail?.replace === true
      if (!path) return
      if (motion.matches || !canvas.current) { navigate.current(path, replace); return }
      if (navigating.current) return
      navigating.current = true
      setActive(true)
      animate(0, 1, () => navigate.current(path, replace))
    }
    window.addEventListener('rbs-dither-navigate', run)
    return () => { window.removeEventListener('rbs-dither-navigate', run); cancelAnimationFrame(frame.current) }
  }, [])

  return <canvas className="dither-transition" width="1" height="1" data-active={active} ref={canvas} aria-hidden="true" />
}

export function useScrollReveal(selector = '.m-reveal') {
  useEffect(() => {
    let observer: IntersectionObserver | undefined
    const reveal = (element: HTMLElement) => { element.dataset.revealed = '' }
    const attach = () => {
      const elements = Array.from(document.querySelectorAll<HTMLElement>(selector)).filter(element => !element.dataset.revealBound)
      if (!elements.length) return
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) { elements.forEach(reveal); return }
      observer ??= new IntersectionObserver(entries => {
        for (const entry of entries) if (entry.isIntersecting) {
          reveal(entry.target as HTMLElement)
          observer?.unobserve(entry.target)
        }
      }, { rootMargin: '0px 0px -8% 0px', threshold: .08 })
      elements.forEach(element => { element.dataset.revealBound = ''; observer!.observe(element) })
    }
    attach()
    const mutations = new MutationObserver(attach)
    mutations.observe(document.body, { childList: true, subtree: true })
    return () => { mutations.disconnect(); observer?.disconnect() }
  }, [selector])
}

export function browserNavigate(path: string, replace?: boolean) { if (replace) window.location.replace(path); else window.location.assign(path) }

export function ditherNavigate(path: string, replace = false) {
  window.dispatchEvent(new CustomEvent('rbs-dither-navigate', { detail: { path, replace } }))
}
