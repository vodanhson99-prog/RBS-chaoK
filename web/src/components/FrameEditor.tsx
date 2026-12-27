import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { composeStrip, loadTemplateAssets } from '../lib/compose'
import { TEMPLATES, type Template, type TemplateSlot } from '../lib/templates'

type Slot = Pick<TemplateSlot, 'x' | 'y' | 'w' | 'h'>
type Frame = { id: string; revision: number; name: string; slots: Slot[]; hasPng: boolean; publishedVersion: number | null; visible: boolean }
type Draft = { frame: Frame | null; name: string; slots: Slot[]; art: Blob | null; replaced: boolean }
const maxBytes = 8 * 1024 * 1024
const bounds = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const round = (value: number) => Math.round(value * 1000) / 1000
function slotsFor(count: number): Slot[] {
  const cols = count === 2 ? 1 : 2, rows = count / cols
  return Array.from({ length: count }, (_, i) => ({ x: round(0.04 + (i % cols) / cols), y: round(0.06 + (Math.floor(i / cols) * 0.9) / rows), w: round(1 / cols - 0.08), h: round(0.9 / rows - 0.05) }))
}
const empty = (): Draft => ({ frame: null, name: '', slots: slotsFor(2), art: null, replaced: false })

function base64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
    reader.onerror = () => reject(new Error('Không đọc được PNG.'))
    reader.readAsDataURL(blob)
  })
}

function resizeSlot(slot: Slot, axis: keyof Slot, value: number): Slot {
  if (!Number.isFinite(value)) return slot
  const ceiling = axis === 'w' ? 1 - slot.x : axis === 'h' ? 1 - slot.y : axis === 'x' ? 1 - slot.w : 1 - slot.h
  return { ...slot, [axis]: round(bounds(value, axis === 'w' || axis === 'h' ? 0.01 : 0, ceiling)) }
}

export function FrameEditor({ token, requestUnlock }: { token: string; requestUnlock: () => void }) {
  const [catalog, setCatalog] = useState<Frame[]>([])
  const [draft, setDraft] = useState<Draft>(empty)
  const [active, setActive] = useState(0)
  const [artUrl, setArtUrl] = useState('')
  const [aspect, setAspect] = useState(2 / 3)
  const [warning, setWarning] = useState('')
  const [builtIn, setBuiltIn] = useState(TEMPLATES[0].id)
  const [busy, setBusy] = useState(false)
  const [changed, setChanged] = useState(false)
  const [stale, setStale] = useState(false)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const preview = useRef<HTMLCanvasElement>(null)
  const surface = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; index: number; x: number; y: number; slot: Slot; size: boolean } | null>(null)
  const requestUnlockRef = useRef(requestUnlock)
  useEffect(() => { requestUnlockRef.current = requestUnlock }, [requestUnlock])

  async function access<T>(route: string, method = 'GET', body?: object, signal?: AbortSignal): Promise<T> {
    const res = await fetch(`/api/staff/frames${route}`, { method, cache: 'no-store', signal,
      headers: { Authorization: `Bearer ${token}`, ...(body && { 'Content-Type': 'application/json' }) },
      ...(body && { body: JSON.stringify(body) }) })
    if (res.status === 401) requestUnlockRef.current()
    if (!res.ok) {
      const problem = await res.json().catch(() => ({}))
      throw Object.assign(new Error(problem.error || 'Không tải được dữ liệu khung.'), { status: res.status })
    }
    return (route.includes('/art?') ? await res.blob() : await res.json()) as T
  }
  useEffect(() => {
    const controller = new AbortController()
    void fetch('/api/staff/frames', { signal: controller.signal, cache: 'no-store', headers: { Authorization: `Bearer ${token}` } })
      .then(async res => {
        if (res.status === 401) requestUnlockRef.current()
        if (!res.ok) throw new Error('Không tải được danh sách khung.')
        const frames = await res.json() as Frame[]
        if (!controller.signal.aborted) setCatalog(frames)
      }).catch(e => { if (!controller.signal.aborted) setError(e.message) })
    return () => controller.abort()
  }, [token])
  useEffect(() => {
    if (!draft.art) { setArtUrl(''); return }
    const url = URL.createObjectURL(draft.art)
    setArtUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [draft.art])
  useEffect(() => {
    if (!artUrl) return
    let alive = true
    const frame: Template = { id: 'draft', kind: 'strip', name: '', src: artUrl, photoSlots: draft.slots, photoSlotMode: 'alpha' }
    void loadTemplateAssets(frame, { cache: false }).then(({ overlay, slots }) => {
      if (!alive || !preview.current) return
      setAspect(overlay.width / overlay.height)
      const sample = ['#377670', '#bc704c', '#476399', '#a46982', '#7a7542', '#6d638a']
      const photos = slots.map((_, index) => {
        const image = document.createElement('canvas'); image.width = 160; image.height = 130
        const ctx = image.getContext('2d')!
        ctx.fillStyle = sample[index]; ctx.fillRect(0, 0, 160, 130)
        ctx.fillStyle = '#fff'; ctx.font = 'bold 28px system-ui'; ctx.textAlign = 'center'; ctx.fillText(String(index + 1), 80, 75)
        return image
      })
      const image = composeStrip(photos, overlay, slots)
      const view = preview.current
      const scale = Math.min(1, 450 / Math.max(image.width, image.height))
      view.width = Math.max(1, Math.round(image.width * scale)); view.height = Math.max(1, Math.round(image.height * scale))
      view.getContext('2d')?.drawImage(image, 0, 0, view.width, view.height)
      const mask = document.createElement('canvas'); mask.width = view.width; mask.height = view.height
      const ctx = mask.getContext('2d', { willReadFrequently: true })!
      ctx.drawImage(overlay, 0, 0, mask.width, mask.height)
      const covered = slots.flatMap((slot, i) => {
        const center = ctx.getImageData(Math.floor((slot.x + slot.w / 2) * scale), Math.floor((slot.y + slot.h / 2) * scale), 1, 1).data[3]
        return center > 220 ? [i + 1] : []
      })
      setWarning(covered.length ? `PNG che giữa ô ${covered.join(', ')}. Kiểm tra ảnh xem thử.` : '')
    }).catch(() => { if (alive) setWarning('Không đọc được PNG. Chọn ảnh khác.') })
    return () => { alive = false }
  }, [artUrl, draft.slots])

  const run = async (work: () => Promise<void>) => {
    if (busy) return
    setBusy(true); setError(''); setNote('')
    try { await work() }
    catch (e) {
      if ((e as { status?: number }).status === 409) setStale(true)
      setError(e instanceof Error ? e.message : 'Thao tác thất bại.')
    } finally { setBusy(false) }
  }
  const apply = (frame: Frame) => {
    setCatalog(items => items.some(f => f.id === frame.id) ? items.map(f => f.id === frame.id ? frame : f) : [...items, frame])
    setDraft(current => ({ ...current, frame, replaced: false })); setStale(false); setChanged(false)
  }
  async function select(id: string, duplicate = false) {
    await run(async () => {
      const frames = await access<Frame[]>('')
      setCatalog(frames)
      const item = frames.find(f => f.id === id)
      if (!item) throw new Error('Không tìm thấy khung.')
      const art = item.hasPng ? await access<Blob>(`/${id}/art?revision=${item.revision}`) : null
      setDraft({ frame: duplicate ? null : item, name: duplicate ? `${item.name.slice(0, 68)} (bản sao)` : item.name,
        slots: item.slots, art, replaced: duplicate })
      setActive(0); setChanged(duplicate); setStale(false)
    })
  }
  const updateSlot = (index: number, update: (slot: Slot) => Slot) => {
    setDraft(current => ({ ...current, slots: current.slots.map((slot, i) => i === index ? update(slot) : slot) }))
    setChanged(true); setNote('')
  }
  const begin = (event: PointerEvent<HTMLButtonElement>, index: number, size: boolean) => {
    if (busy || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    setActive(index)
    drag.current = { id: event.pointerId, index, x: event.clientX, y: event.clientY, slot: draft.slots[index], size }
  }
  const move = (event: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current, area = surface.current?.getBoundingClientRect()
    if (!d || d.id !== event.pointerId || !area?.width || !area.height) return
    const first = d.size ? 'w' : 'x', second = d.size ? 'h' : 'y'
    const x = (event.clientX - d.x) / area.width, y = (event.clientY - d.y) / area.height
    updateSlot(d.index, () => resizeSlot(resizeSlot(d.slot, first, d.slot[first] + x), second, d.slot[second] + y))
  }
  const end = (event: PointerEvent<HTMLButtonElement>) => { if (drag.current?.id === event.pointerId) drag.current = null }
  const slot = draft.slots[active] ?? draft.slots[0]

  return <section className="staff-frame-editor" aria-labelledby="frame-editor-title">
    <h2 id="frame-editor-title">Khung ảnh</h2>
    <p>Dùng PNG trong suốt. Đặt ô theo thứ tự chụp, xem thử trước khi xuất bản.</p>
    {error && <p className="staff-error" role="alert">{error}</p>}
    {note && <p className="staff-note" role="status">{note}</p>}
    <div className="staff-frame-layout">
      <aside className="staff-frame-list">
        <button type="button" disabled={busy} onClick={() => { setDraft(empty()); setActive(0); setStale(false); setChanged(false); setError(''); setNote('') }}>Thêm khung</button>
        <label>Khung có sẵn <select value={builtIn} onChange={e => setBuiltIn(e.target.value)}>{TEMPLATES.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
        <button type="button" disabled={busy} onClick={() => void run(async () => {
          const item = TEMPLATES.find(t => t.id === builtIn)!
          const { overlay, slots } = await loadTemplateAssets(item)
          const art = await new Promise<Blob>((resolve, reject) => overlay.toBlob(blob => blob ? resolve(blob) : reject(new Error('Không nhân bản được khung.')), 'image/png'))
          setDraft({ frame: null, name: `${item.name} (bản sao)`, slots: slots.map(s => ({ x: s.x / overlay.width, y: s.y / overlay.height, w: s.w / overlay.width, h: s.h / overlay.height })), art, replaced: true })
          setActive(0); setChanged(true); setStale(false)
        })}>Nhân bản khung có sẵn</button>
        {catalog.length > 0 && <ul>{catalog.map(frame => <li key={frame.id}>
          <button type="button" disabled={busy} aria-pressed={draft.frame?.id === frame.id} onClick={() => void select(frame.id)}>{frame.name}</button>
          <small>{frame.visible ? 'Đang hiển thị' : frame.publishedVersion ? 'Đã ẩn' : 'Nháp'}</small>
        </li>)}</ul>}
      </aside>
      <div className="staff-frame-work">
        <div className="staff-frame-fields">
          <label>Tên khung <input value={draft.name} maxLength={80} onChange={e => { setDraft(d => ({ ...d, name: e.target.value })); setChanged(true); setNote('') }} disabled={busy} /></label>
          <label>PNG khung <input type="file" accept="image/png,.png" disabled={busy} onChange={e => {
            const file = e.target.files?.[0]; e.target.value = ''
            if (!file) return
            setError(''); setNote('')
            if (file.size > maxBytes) { setError('PNG vượt quá 8 MiB.'); return }
            setWarning(''); setDraft(d => ({ ...d, art: file, replaced: true })); setChanged(true)
          }} /></label>
          <label>Số ô ảnh <select value={draft.slots.length} disabled={busy} onChange={e => {
            const slots = slotsFor(Number(e.target.value)); setDraft(d => ({ ...d, slots })); setActive(0); setChanged(true); setNote('')
          }}>{[2, 4, 6].map(n => <option key={n}>{n}</option>)}</select></label>
        </div>
        <div className="staff-frame-compose">
          {artUrl ? <div className="staff-frame-stage" ref={surface} style={{ aspectRatio: aspect, '--frame-aspect': aspect } as CSSProperties}>
            <canvas ref={preview} aria-label="Xem thử khung" role="img" />
            {draft.slots.map((s, i) => <div key={i} className="staff-frame-slot" data-active={i === active} style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%`, width: `${s.w * 100}%`, height: `${s.h * 100}%` }}>
              <button type="button" aria-label={`Di chuyển ô ${i + 1}`} onFocus={() => setActive(i)} onPointerDown={e => begin(e, i, false)} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>{i + 1}</button>
              {i === active && <button type="button" className="staff-frame-resize" aria-label={`Đổi kích thước ô ${i + 1}`} onPointerDown={e => begin(e, i, true)} onPointerMove={move} onPointerUp={end} onPointerCancel={end} />}
            </div>)}
          </div> : <p className="staff-empty">Tải PNG để xem thử khung.</p>}
          <div>
            {warning && <p role="status" className="staff-frame-warning">{warning}</p>}
            <div className="staff-options staff-frame-actions" role="group" aria-label="Chọn ô ảnh">
              {draft.slots.map((_, index) => <button type="button" key={index} aria-pressed={active === index} onClick={() => setActive(index)}>Ô {index + 1}</button>)}
            </div>
            <div className="staff-frame-numbers">{([['x', 'X'], ['y', 'Y'], ['w', 'Rộng'], ['h', 'Cao']] as const).map(([axis, name]) => <label key={axis}>{name} (%)
              <input type="number" step="0.1" min={axis === 'w' || axis === 'h' ? 1 : 0} max={100} value={Math.round(slot[axis] * 1000) / 10} disabled={busy} onChange={e => {
                const value = e.target.valueAsNumber / 100; updateSlot(active, s => resizeSlot(s, axis, value))
              }} />
            </label>)}</div>
            <div className="staff-options staff-frame-actions">
              {[-1, 1].map(step => <button type="button" key={step} disabled={busy || active + step < 0 || active + step >= draft.slots.length} onClick={() => {
                const index = active + step; const next = [...draft.slots]; [next[index], next[active]] = [next[active], next[index]]
                setDraft(d => ({ ...d, slots: next })); setActive(index); setChanged(true)
              }}>{step < 0 ? 'Chụp sớm hơn' : 'Chụp muộn hơn'}</button>)}
            </div>
          </div>
        </div>
        <div className="staff-options staff-frame-actions">
          {stale && draft.frame && <button type="button" disabled={busy} onClick={() => void select(draft.frame!.id)}>Tải lại bản nháp</button>}
          <button type="button" className="staff-primary" disabled={busy || stale || !draft.name.trim() || !draft.art} onClick={() => void run(async () => {
            const item = draft.frame
            const frame = await access<Frame>(item ? `/${item.id}` : '', item ? 'PUT' : 'POST', {
              name: draft.name, slots: draft.slots, revision: item?.revision,
              ...((!item || draft.replaced) && draft.art && { pngBase64: await base64(draft.art) }),
            })
            apply(frame); setNote('Đã lưu nháp.')
          })}>Lưu nháp</button>
          <button type="button" disabled={busy || stale || changed || !draft.frame?.hasPng} onClick={() => void run(async () => {
            const { id, revision } = draft.frame!; apply(await access<Frame>(`/${id}/publish`, 'POST', { revision })); setNote('Đã xuất bản khung.')
          })}>Xuất bản</button>
          {draft.frame?.visible && <button type="button" disabled={busy || stale || changed} onClick={() => {
            if (!window.confirm('Ẩn khung khỏi các lượt mới? Lượt đang chụp giữ nguyên.')) return
            void run(async () => { const { id, revision } = draft.frame!; apply(await access<Frame>(`/${id}/hide`, 'POST', { revision })); setNote('Đã ẩn khung.') })
          }}>Ẩn khỏi menu khách</button>}
          {draft.frame && <button type="button" disabled={busy} onClick={() => void select(draft.frame!.id, true)}>Nhân bản khung này</button>}
        </div>
      </div>
    </div>
  </section>
}
