import { createRoot } from 'react-dom/client'
import PickupStickers from '../src/components/PickupStickers'
import '../src/pages/download.css'

async function run() {
  const c = document.createElement('canvas'); c.width = 240; c.height = 600
  const original = c.toDataURL('image/png')
  createRoot(document.querySelector('#root')!).render(<PickupStickers photo={original} onClose={() => {}} />)
  async function waitFor<T extends Element>(selector: string) {
    for (let i = 0; i < 100; i++) {
      const el = document.querySelector<T>(selector); if (el) return el
      await new Promise(r => setTimeout(r, 50))
    }
    throw Error(selector)
  }
  ;(await waitFor<HTMLButtonElement>('[aria-label="Thêm Tên lửa"]')).click()
  await waitFor('.pickup-decal'); (await waitFor<HTMLButtonElement>('.pickup-editor .start')).click()
  const link = await waitFor<HTMLAnchorElement>('a[download="rbs-sticker.jpg"]')
  const img = new Image(); img.src = link.href; await img.decode()
  if (img.naturalWidth !== 240 || img.naturalHeight !== 600) throw Error('Wrong export dimensions')
  const ctx = c.getContext('2d')!; ctx.drawImage(img,0,0)
  if (!ctx.getImageData(80,250,80,100).data.some((v,i) => i%4 !== 3 && v > 50)) throw Error('No decal on JPEG')
  if (document.querySelector<HTMLImageElement>('.sticker-workspace > img')?.src !== original) throw Error('Original modified')
}
run().then(() => document.querySelector('#report')!.textContent='PASS').catch(e => document.querySelector('#report')!.textContent=String(e))
