<script lang="ts">
  import { onMount, tick, untrack } from 'svelte'
  import { composeFrame, composeStrip, drawSticker, type Sticker } from './photos'
  import { frameById } from './frames'
  import { loadEditDraft, saveEditDraft, type Edit } from './editDraft'

  let { sources, slots, frameId, draftKey, onExit, onConfirm }: { sources: HTMLCanvasElement[], slots: number, frameId?: string, draftKey: string, onExit?: () => void, onConfirm: (jpeg: Blob) => Promise<void> } = $props()
  const initial = untrack(() => ({ slots, sources, draftKey }))
  const draft = loadEditDraft(initial.draftKey, initial.slots, initial.sources.length)
  let order = $state(draft?.order ?? Array.from({ length: initial.slots }, (_, i) => i))
  let edits = $state<Edit[]>(draft?.edits ?? initial.sources.map(() => ({ zoom: 1, x: 0, y: 0, stickers: [] })))
  let previousOrder = $state<number[]>()
  let inspected = $state<number>()
  let dragEnabled = $state(false)
  let resultHeading = $state<HTMLHeadingElement>()
  let editorHeading = $state<HTMLHeadingElement>()
  let inspectDialog = $state<HTMLDialogElement>()
  let inspectReturn: HTMLButtonElement | undefined
  let inspectUrl = $state('')
  let inspectionRequest = 0
  let drag: { pointerId: number, startX: number, startY: number, x: number, y: number, index: number, moving: boolean } | undefined
  onMount(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : undefined
    editorHeading?.focus()
    return () => { inspectionRequest++; if (inspectUrl) URL.revokeObjectURL(inspectUrl); previous?.focus() }
  })
  $effect(() => { saveEditDraft(initial.draftKey, { order: $state.snapshot(order), edits: $state.snapshot(edits) }) })
  const positions = $derived(sources.map((_, i) => order.indexOf(i)))
  let selected = $state(0)
  let selectedSticker = $state(-1)
  let busy = $state(false)
  let error = $state('')
  let preview = $state<HTMLCanvasElement>()
  let result = $state<Blob>()
  let resultUrl = $state('')
  let fullSize = $state(false)
  $effect(() => {
    if (!result) return
    const url = URL.createObjectURL(result)
    resultUrl = url
    return () => URL.revokeObjectURL(url)
  })
  const thumbnails = initial.sources.map(source => {
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, 180 / Math.max(source.width, source.height))
    canvas.width = Math.max(1, Math.round(source.width * scale)); canvas.height = Math.max(1, Math.round(source.height * scale))
    canvas.getContext('2d')!.drawImage(source, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', .75)
  })
  let current = $derived(order[selected])
  let edit = $derived(edits[current])
  let sticker = $derived(edit.stickers[selectedSticker])
  let frame = $derived(frameById(frameId))
  let slotAspect = $derived(frame && frame.slots[selected]
    ? frame.slots[selected].w * frame.width / (frame.slots[selected].h * frame.height)
    : 948 / Math.min(Math.round(948 * sources[0].height / sources[0].width), Math.floor((12000 - 26) / slots) - 26))
  let cropScale = $derived(Math.min(slotAspect / sources[current].width, 1 / sources[current].height) * edit.zoom)
  let maxX = $derived(Math.max(0, (sources[current].width * cropScale / slotAspect - 1) * 50))
  let maxY = $derived(Math.max(0, (sources[current].height * cropScale - 1) * 50))

  function render(index: number, width: number, height: number, canvas = document.createElement('canvas')) {
    if (canvas.width !== width) canvas.width = width
    if (canvas.height !== height) canvas.height = height
    const g = canvas.getContext('2d')!
    const source = sources[index], e = edits[index]
    g.fillStyle = '#171924'; g.fillRect(0, 0, width, height)
    const scale = Math.min(width / source.width, height / source.height) * e.zoom
    const w = source.width * scale, h = source.height * scale
    const x = Math.max(-Math.max(0, (w - width) / 2), Math.min(Math.max(0, (w - width) / 2), e.x * width / 100))
    const y = Math.max(-Math.max(0, (h - height) / 2), Math.min(Math.max(0, (h - height) / 2), e.y * height / 100))
    const left = (width - w) / 2 + x, top = (height - h) / 2 + y
    g.drawImage(source, left, top, w, h)
    for (const item of e.stickers) drawSticker(g, item.shape, left + w * item.x / 100, top + h * item.y / 100, Math.min(w, h) * item.size / 100)
    return canvas
  }

  $effect(() => {
    if (!preview) return
    const width = Math.max(1, Math.round(720 * Math.min(1, slotAspect)))
    const height = Math.max(1, Math.round(720 * Math.min(1, 1 / slotAspect)))
    render(current, width, height, preview)
  })

  function assign(index: number) {
    previousOrder = [...order]
    const previous = order.indexOf(index)
    if (previous !== -1) order[previous] = order[selected]
    order[selected] = index
    selectedSticker = -1
  }
  function addSticker(shape: Sticker) {
    if (edit.stickers.length >= 100) return
    edit.stickers.push({ shape, x: 50, y: 50, size: 13 })
    selectedSticker = edit.stickers.length - 1
  }
  function reset() {
    edit.zoom = 1; edit.x = 0; edit.y = 0
  }
  function moveSticker(event: PointerEvent) {
    if (!preview || !drag || drag.pointerId !== event.pointerId || busy) return
    const dx = event.clientX - drag.startX, dy = event.clientY - drag.startY
    if (!drag.moving && Math.hypot(dx, dy) < 4) return
    drag.moving = true
    const bounds = preview.getBoundingClientRect(), source = sources[current]
    const scale = Math.min(bounds.width / source.width, bounds.height / source.height) * edit.zoom
    const item = edit.stickers[drag.index]
    if (!item) return
    item.x = Math.max(0, Math.min(100, drag.x + dx / (source.width * scale) * 100))
    item.y = Math.max(0, Math.min(100, drag.y + dy / (source.height * scale) * 100))
  }
  function startDrag(event: PointerEvent) {
    if (!preview || busy || event.button !== 0) return
    const bounds = preview.getBoundingClientRect(), source = sources[current]
    const scale = Math.min(bounds.width / source.width, bounds.height / source.height) * edit.zoom
    const width = source.width * scale, height = source.height * scale
    const left = (bounds.width - width) / 2 + Math.max(-Math.max(0, (width - bounds.width) / 2), Math.min(Math.max(0, (width - bounds.width) / 2), edit.x * bounds.width / 100))
    const top = (bounds.height - height) / 2 + Math.max(-Math.max(0, (height - bounds.height) / 2), Math.min(Math.max(0, (height - bounds.height) / 2), edit.y * bounds.height / 100))
    let index = edit.stickers.length - 1
    while (index >= 0) {
      const item = edit.stickers[index]
      if (Math.hypot(event.clientX - bounds.left - left - width * item.x / 100, event.clientY - bounds.top - top - height * item.y / 100) <= Math.min(width, height) * item.size / 100 * 1.5) break
      index--
    }
    if (index < 0) return
    selectedSticker = index
    if (!dragEnabled) return
    const item = edit.stickers[index]
    drag = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, x: item.x, y: item.y, index, moving: false }
    preview.setPointerCapture(event.pointerId)
  }
  async function inspect(index: number, trigger: HTMLButtonElement) {
    const request = ++inspectionRequest
    inspectReturn = trigger
    error = ''
    try {
      const blob = await new Promise<Blob>((resolve, reject) => sources[index].toBlob(value => value ? resolve(value) : reject(new Error('JPEG encoding failed')), 'image/jpeg', .92))
      const url = URL.createObjectURL(blob)
      try {
        const image = new Image(); image.src = url; await image.decode()
        if (request !== inspectionRequest) { URL.revokeObjectURL(url); return }
        inspectUrl = url; inspected = index
        await tick()
        if (request !== inspectionRequest || !inspectDialog) {
          if (inspectUrl === url) { URL.revokeObjectURL(url); inspectUrl = ''; inspected = undefined }
          return
        }
        inspectDialog.showModal()
      } catch (cause) { URL.revokeObjectURL(url); inspectUrl = ''; inspected = undefined; throw cause }
    } catch {
      if (request === inspectionRequest) error = 'Chưa mở được ảnh. Hãy thử lại.'
    }
  }
  function closeInspect() {
    inspectionRequest++
    if (inspectUrl) URL.revokeObjectURL(inspectUrl)
    inspectUrl = ''; inspected = undefined
    inspectReturn?.focus()
  }
  async function editAgain() { result = undefined; fullSize = false; await tick(); editorHeading?.focus() }
  async function confirm() {
    if (busy) return
    busy = true; error = ''; inspectionRequest++
    try {
      if (frameId && (!frame || frame.slots.length !== slots)) throw new Error('Frame unavailable')
      const blob = frame ? await composeFrame(order, frame, render) : await composeStrip(order, sources[0], render)
      const url = URL.createObjectURL(blob)
      try { const image = new Image(); image.src = url; await image.decode() } finally { URL.revokeObjectURL(url) }
      result = blob
      await tick(); resultHeading?.focus()
    } catch {
      error = 'Chưa tạo được ảnh ghép. Chỉnh sửa vẫn còn, hãy thử lại.'
    } finally { busy = false }
  }
</script>

{#if result}
  <main class="panel narrow center">
    <h1 tabindex="-1" bind:this={resultHeading}>Xem trước thành phẩm</h1>
    {#if resultUrl}
      <div class={['result-preview', { 'full-size': fullSize }]}><img class="photo" src={resultUrl} alt="Dải ảnh đã ghép" /></div>
      <button type="button" aria-pressed={fullSize} onclick={() => fullSize = !fullSize}>{fullSize ? 'Xem cả dải' : 'Xem ảnh kích thước đầy đủ'}</button>
    {/if}
    {#if onExit}<button type="button" disabled={busy} onclick={onExit}>Kết thúc lượt</button>{/if}
    <button disabled={busy} onclick={editAgain}>Chỉnh tiếp</button>
    <button class="primary" disabled={busy} onclick={async () => { if (!result || busy) return; busy = true; try { await onConfirm(result) } finally { busy = false } }}>Xác nhận thành phẩm</button>
  </main>
{:else}
<section class="arrange" aria-label="Ghép và chỉnh ảnh">
  <div class="workspace">
    <div class="preview-area">
      <h2 tabindex="-1" bind:this={editorHeading}>Vị trí {selected + 1}</h2>
      <p class="muted">Chọn vị trí, xem ảnh rồi đặt ảnh vào vị trí đó.</p>
      <canvas bind:this={preview} class={['preview', { dragging: dragEnabled }]} aria-label="Ảnh đang chỉnh sửa" onpointerdown={startDrag} onpointermove={moveSticker} onlostpointercapture={() => { drag = undefined }}></canvas>
      <div class="slot-list" aria-label="Chọn vị trí">
        {#each order as index, i}
          <button type="button" class={{ active: selected === i }} aria-label={'Vị trí ' + (i + 1) + (edits[index].zoom !== 1 || edits[index].x !== 0 || edits[index].y !== 0 || edits[index].stickers.length ? ', đã chỉnh' : '')} aria-pressed={selected === i} disabled={busy} onclick={() => { selected = i; selectedSticker = -1 }}>
            <img src={thumbnails[index]} alt="" /><span>{i + 1}</span>{#if edits[index].zoom !== 1 || edits[index].x !== 0 || edits[index].y !== 0 || edits[index].stickers.length}<small>Đã chỉnh</small>{/if}
          </button>
        {/each}
      </div>
    </div>
    <div class="tools">
      {#if onExit}<button type="button" disabled={busy} onclick={onExit}>Kết thúc lượt</button>{/if}
      <button class="primary confirm" type="button" disabled={busy} onclick={confirm}>{busy ? 'Đang ghép…' : 'Xem trước thành phẩm'}</button>
      <h3>Chọn ảnh</h3>
      <div class="source-list">
        {#each positions as position, i}
          <button type="button" class={{ active: current === i }} aria-current={current === i ? 'true' : undefined} aria-label={'Xem ảnh ' + (i + 1) + (position < 0 ? ', dự phòng' : ', vị trí ' + (position + 1))} disabled={busy} onclick={(event) => inspect(i, event.currentTarget)}>
            <img src={thumbnails[i]} alt="" /><span>Ảnh {i + 1}<small>{position < 0 ? 'Dự phòng' : 'Vị trí ' + (position + 1)}</small></span>
          </button>
        {/each}
      </div>
      <button type="button" disabled={!previousOrder || busy} onclick={() => { if (previousOrder) { order = previousOrder; previousOrder = undefined; selectedSticker = -1 } }}>Hoàn tác đổi ảnh</button>
      <details>
      <summary>Chỉnh ảnh và thêm nhãn (không bắt buộc)</summary>
      <fieldset disabled={busy}>
        <legend>Cắt và căn ảnh</legend>
        <label>Phóng to <input type="range" min="1" max="3" step="0.01" bind:value={edit.zoom} /></label>
        <label>Di chuyển ngang <input type="range" min={-maxX} max={maxX} step="any" bind:value={edit.x} disabled={maxX === 0} /></label>
        <label>Di chuyển dọc <input type="range" min={-maxY} max={maxY} step="any" bind:value={edit.y} disabled={maxY === 0} /></label>
        <button type="button" onclick={reset}>Đặt lại căn ảnh</button>
      </fieldset>
      <fieldset disabled={busy}>
        <legend>Nhãn che ảnh</legend>
        <div class="actions"><button type="button" onclick={() => addSticker('star')}>Thêm sao</button><button type="button" onclick={() => addSticker('heart')}>Thêm tim</button></div>
        {#if edit.stickers.length}
          <label>Chọn nhãn
            <select bind:value={selectedSticker}>
              {#each edit.stickers as item, i}<option value={i}>{item.shape === 'star' ? 'Sao' : 'Tim'} {i + 1}</option>{/each}
            </select>
          </label>
          {#if sticker}
            <label><input type="checkbox" bind:checked={dragEnabled} /> Kéo nhãn đã chọn trên ảnh</label>
            <label>Vị trí ngang <input type="range" min="0" max="100" step="1" bind:value={sticker.x} /></label>
            <label>Vị trí dọc <input type="range" min="0" max="100" step="1" bind:value={sticker.y} /></label>
            <label>Kích thước <input type="range" min="3" max="50" step="1" bind:value={sticker.size} /></label>
            <button type="button" onclick={() => { edit.stickers.splice(selectedSticker, 1); selectedSticker = edit.stickers.length - 1 }}>Xóa nhãn</button>
          {/if}
        {/if}
      </fieldset>
      </details>
      {#if error}<p role="alert">{error}</p>{/if}
    </div>
  </div>
</section>
{#if inspected !== undefined}
  <dialog class="inspection" bind:this={inspectDialog} aria-labelledby="inspect-title" onclose={closeInspect}>
    <div class="inspection-content">
      <h1 id="inspect-title">Ảnh {inspected + 1}</h1>
      <img src={inspectUrl} alt={'Ảnh ' + (inspected + 1) + ' kích thước lớn'} />
      <div class="actions"><button type="button" onclick={() => inspectDialog?.close()}>Đóng</button><button type="button" class="primary" onclick={() => { if (inspected !== undefined) assign(inspected); inspectDialog?.close() }}>{positions[inspected] >= 0 && positions[inspected] !== selected ? 'Đổi ảnh vào vị trí này' : 'Đặt vào vị trí này'}</button></div>
    </div>
  </dialog>
{/if}
{/if}

<style>
  .arrange { container: editor / inline-size; width:min(100% - 2rem,70rem); margin:1rem auto 2rem; }
  .workspace { display: grid; gap: 1.25rem; min-width: 0; }
  .preview-area, .tools { min-width: 0; }
  h2, h3 { margin: .5rem 0; }
  .preview { display: block; max-width: 100%; max-height: 48vh; width: auto; height: auto; margin: 0 auto; background: #171924; }
  .preview.dragging { touch-action: none; }
  .inspection { background: var(--panel); padding: 1rem; max-width: min(60rem, 100% - 2rem); max-height: calc(100% - 2rem); overflow: auto; }
  .result-preview.full-size { max-height:58dvh; overflow:auto; overscroll-behavior:contain; }
  .result-preview.full-size img { max-width:none; max-height:none; margin:0; }
  .inspection:modal { overscroll-behavior: contain; }
  .inspection::backdrop { background: #000c; overflow: hidden; overscroll-behavior: contain; }
  .inspection-content { min-width: 0; }
  .inspection img { display: block; max-width: 100%; max-height: 70dvh; object-fit: contain; margin: auto; }
  :is(button, input, select, summary):focus-visible { outline: 3px solid #ffbb3a; outline-offset: 4px; }
  .slot-list, .source-list { display: flex; flex-wrap: wrap; gap: .5rem; }
  .slot-list { margin-top: .75rem; }
  .slot-list button, .source-list button { position: relative; padding: .25rem; gap: .4rem; }
  .slot-list img, .source-list img { display: block; width: 4rem; height: 3rem; object-fit: contain; background: #171924; }
  .slot-list span { min-width: 1.25rem; }
  .source-list small { display: block; color: var(--muted); }
  button.active { box-shadow: inset 0 0 0 3px var(--link); }
  fieldset { margin: 1rem 0; padding: .75rem; border: 1px solid var(--border); border-radius: .5rem; min-width: 0; }
  legend { font-weight: 700; }
  label { margin: .5rem 0; }
  .confirm { width: 100%; }
  @container editor (max-width: 45.99rem) {
    .preview-area { display: contents; }
    .preview-area h2, .preview-area p { margin: 0; }
    .preview { position: sticky; top: 0; z-index: 1; max-height: 30dvh; box-shadow: 0 0 0 4px var(--panel); }
    .slot-list { margin-top: 0; }
    .slot-list button { gap: 0; }
    .slot-list img { width: 2.75rem; height: 2.25rem; }
    .workspace { gap: .75rem; }
    .tools :is(button,input,select) { scroll-margin-top: 32dvh; }
  }
  @container editor (min-width: 46rem) {
    .workspace { grid-template-columns: minmax(0, 1fr) minmax(17rem, .85fr); align-items: start; }
    .preview-area { position: sticky; top: 1rem; }
  }
</style>
