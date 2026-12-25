// Start Vite, then open /tests/shot-selection.html. Uses actual canvas, JPEG and dialog APIs.
import { createRoot } from 'react-dom/client'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import ShotSelection, { clearPhotoDraft, ResultEditorAction } from '../src/components/ShotSelection'
import { TEMPLATES } from '../src/lib/templates'
import { loadTemplateAssets } from '../src/lib/compose'
import '../src/index.css'

const root = createRoot(document.querySelector('#root')!)
const report = document.querySelector('#test-result')!
const button = (name: string) => [...document.querySelectorAll('button')].find(b => (b.ariaLabel ?? b.textContent)?.trim() === name)
function check(ok: unknown, message: string) { if (!ok) throw new Error(message) }
async function until(ok: () => unknown, message: string) {
  const end = Date.now() + 10000
  while (!ok()) { check(Date.now() < end, message); await new Promise(r => setTimeout(r, 20)) }
}
async function run() {
  const template = TEMPLATES.find(t => t.photoSlots?.length === 2)!
  const { slots } = await loadTemplateAssets(template)
  const shots = ['red', 'green', 'blue', 'yellow'].map(color => {
    const source = document.createElement('canvas'); source.width = 200; source.height = 160
    const ctx = source.getContext('2d')!; ctx.fillStyle = color; ctx.fillRect(0, 0, 200, 160)
    ctx.fillStyle = 'white'; ctx.fillRect(20, 0, 20, 160)
    return { source, aspect: 1, crop: { x: 20, y: 0, w: 160, h: 160 } }
  })
  const nativeFetch = window.fetch.bind(window)
  let uploads = 0, edits = 0, saved = 0
  let published: Blob, edited: Blob, failedEdit: Blob
  window.fetch = async (input, init) => {
    if (String(input).startsWith('/api/sessions') && init?.body instanceof Blob) {
      if (init.method === 'POST') {
        published = init.body
        if (++uploads === 1) return new Response('', {status: 503})
      } else {
        edited = init.body
        if (++edits === 1) { failedEdit = edited; return new Response('', {status: 503}) }
      }
      return Response.json({token:'test', editKey:'secret', url:'/p/test', expiresAt:'2099-01-01'})
    }
    return nativeFetch(input, init)
  }
  try {
    root.render(<MemoryRouter><Routes><Route path="/" element={<ShotSelection template={template} shots={shots} />} /><Route path="/result/test" element={<ResultEditorAction token="test" onSaved={() => saved++} />} /></Routes></MemoryRouter>)
    await until(() => button('Ảnh 4'), 'Thiếu ảnh đã chụp')
    button('Ảnh 4')!.click(); await until(() => button('Ảnh 4')?.ariaPressed === 'true', 'Không chọn được ảnh')
    check(button('Ghép ảnh')?.disabled, 'Ghép thiếu ảnh')
    button('Ảnh 2')!.click(); await until(() => !button('Ghép ảnh')?.disabled, 'Không cho ghép đủ ảnh')
    button('Ghép ảnh')!.click(); await until(() => document.querySelector('[role="alert"]'), 'Thiếu đề nghị thử lại')
    check(button('Ảnh 4')?.ariaPressed === 'true', 'Mất lựa chọn khi lưu lỗi')
    button('Thử ghép lại')!.click(); await until(() => button('Chỉnh ảnh'), 'Không chuyển sang nhận ảnh')
    const image = await createImageBitmap(published!); const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height
    const ctx = canvas.getContext('2d')!; ctx.drawImage(image, 0, 0)
    const colors = slots.map(s => ctx.getImageData(s.x+s.w/2,s.y+s.h/2,1,1).data)
    check(colors[0][1] > 100 && colors[0][0] < 25 && colors[1][0] > 220 && colors[1][1] > 220, 'Ảnh sai thứ tự trong JPEG')
    button('Chỉnh ảnh')!.click(); await until(() => document.querySelector('dialog[open]'), 'Thiếu trình sửa')
    const range = document.querySelector<HTMLInputElement>('input[type="range"]')!
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(range,'2'); range.dispatchEvent(new Event('input',{bubbles:true})); range.dispatchEvent(new Event('change',{bubbles:true}))
    await until(() => button('Thêm tên lửa')?.querySelector('img')?.naturalWidth, 'Thiếu hình dán')
    button('Thêm tên lửa')!.click(); await until(() => button('Xóa hình dán'), 'Không thêm được hình dán')
    button('Lưu thay đổi')!.click(); await until(() => document.querySelector('[role="alert"]'), 'Thiếu báo lỗi khi cập nhật')
    check(saved === 0 && range.value === '2' && button('Xóa hình dán'), 'Báo đã lưu hoặc mất bản chỉnh khi gặp lỗi')
    button('Thử lưu lại')!.click(); await until(() => saved === 1 && !document.querySelector('dialog[open]'), 'Thử lưu lại thất bại')
    const failedBytes = await failedEdit!.bytes(), savedBytes = await edited!.bytes()
    check(failedBytes.length === savedBytes.length && failedBytes.every((v,i) => v === savedBytes[i]), 'Bản thử lại đã thay đổi')
    const before = ctx.getImageData(0, 0, image.width, image.height)
    ctx.drawImage(await createImageBitmap(edited!), 0, 0)
    const after = ctx.getImageData(0, 0, image.width, image.height)
    const first = slots[0]
    const changedNear = (x: number, y: number) => {
      const offset = 4 * (Math.floor(first.x + x * first.w) + image.width * Math.floor(first.y + y * first.h))
      return [0,1,2].some(c => Math.abs(before.data[offset+c] - after.data[offset+c]) > 40)
    }
    check(changedNear(.15,.5), 'JPEG chưa áp dụng vùng cắt mới')
    check(Array.from({length: 100}, (_, i) => changedNear(.67+(i%10)*.03,.62+Math.floor(i/10)*.035)).some(Boolean), 'JPEG không có hình dán')
    clearPhotoDraft(); root.render(<ResultEditorAction token="test" onSaved={() => {}} />)
    await until(() => !button('Chỉnh ảnh'), 'Lộ bản nháp lượt trước')
    report.textContent = 'Đạt'
  } finally { window.fetch = nativeFetch }
}
run().catch(error => {report.textContent = String(error); console.error(error)})
