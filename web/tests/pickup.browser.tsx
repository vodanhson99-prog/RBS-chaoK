// Open /tests/pickup.html on Vite. No booth, printer, or live guest photos needed.
import { createRoot } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import Result from '../src/pages/Result'
import Download from '../src/pages/Download'

const root = createRoot(document.querySelector('#root')!)
const report = document.querySelector('#report')!
const q = (selector: string) => document.querySelector(selector)
function check(value: unknown, message: string) { if (!value) throw Error(message) }
async function until(predicate: () => unknown, message: string) {
  const end = Date.now() + 4000
  while (!predicate()) { check(Date.now() < end, message); await new Promise(r => setTimeout(r, 20)) }
}
async function run() {
  const canvas = document.createElement('canvas')
  const photo = await new Promise<Blob>(resolve => canvas.toBlob(b => resolve(b!), 'image/jpeg'))
  let valid = false, print = false
  const nativeFetch = window.fetch.bind(window)
  window.fetch = async (path, init) => {
    if (String(path).includes('/image')) return new Response(valid ? photo : 'not a photo')
    if (path === '/api/health') return Response.json({publicBase:'https://photos.example', printingEnabled:print})
    if (String(path).startsWith('/api/sessions/')) return Response.json({token:'test'})
    return nativeFetch(path, init)
  }
  try {
    for (const page of ['result', 'p', 'result-print']) {
      valid = false; print = page === 'result-print'
      const guest = page === 'p'
      root.render(<MemoryRouter key={page} initialEntries={['/test']}><Routes><Route path="/:token" element={guest ? <Download/> : <Result/>}/></Routes></MemoryRouter>)
      await until(() => q('[role="alert"] button'), `${page}: broken image needs retry`)
      check(!q('.pickup-qr, a[download], .pickup-print'), `${page}: offered pickup or print before image decoded`)
      valid = true; document.querySelector<HTMLButtonElement>('[role="alert"] button')!.click()
      await until(() => q(guest ? 'a[download]' : '.pickup-qr'), `${page}: retry did not recover`)
      if (!guest) {
        check(q('a[href="https://photos.example/p/test"]'), 'Missing public pickup link')
        check(!!q('.pickup-print') === print, 'Payment availability does not match server')
      }
    }
    report.textContent = 'PASS'
  } finally { window.fetch = nativeFetch }
}
run().catch(e => { report.textContent = String(e) })
