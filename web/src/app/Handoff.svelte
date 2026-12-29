<script lang="ts">
  import { onMount, untrack } from 'svelte'
  import { HttpError, json, request } from './http'
  import { encode } from './photos'

  let { frames, slots, frameId, message, onPC, onPhone, onRetake, onDraft, onClose, initialEndpoint = '', initialSent = 0, verifiedPhone = false, persistFrame }: {
    frames: HTMLCanvasElement[]; slots: number; frameId?: string; message: string
    onPC: (endpoint: string) => void; onPhone: () => void; onRetake: (index: number) => void
    onDraft: (path: string) => void; onClose: () => void
    initialEndpoint?: string; initialSent?: number; verifiedPhone?: boolean
    persistFrame?: (index: number, frame: HTMLCanvasElement) => Promise<void>
  } = $props()
  let sent = $state(untrack(() => initialSent))
  let invite = $state<{ url: string; qr: string; reference?: string }>()
  let busy = $state(false)
  let error = $state('')
  let offline = $state(false)
  let phoneReceiving = $state(false)
  let endpoint = untrack(() => initialEndpoint)
  let retake = $state<number>()
  let inspected = $state<number>()
  let closing = $state(false)
  let retry = $state<'save' | 'pc' | 'retake' | 'close' | ''>('')
  let heading = $state<HTMLHeadingElement>()
  let transferStatus = $derived(invite && !closing && retake === undefined ? 'Mã nhận ảnh đã sẵn sàng.' : '')
  $effect(() => { heading?.focus() })
  let actionVersion = 0
  let timer: ReturnType<typeof setTimeout>
  let localOnly = $derived.by(() => {
    if (!invite) return false
    try { return ['localhost', '127.0.0.1', '[::1]', '::1'].includes(new URL(invite.url).hostname) }
    catch { return false }
  })
  const controller = new AbortController()
  function send(path: string, options: RequestInit = {}) {
    return request(endpoint + path, { ...options, signal: AbortSignal.any([controller.signal, AbortSignal.timeout(options.method === 'PUT' ? 60000 : 10000)]) })
  }
  function thumb(frame: HTMLCanvasElement) {
    return (canvas: HTMLCanvasElement) => {
      canvas.width = 300; canvas.height = Math.round(300 * frame.height / frame.width)
      canvas.getContext('2d')!.drawImage(frame, 0, 0, canvas.width, canvas.height)
    }
  }
  async function save() {
    if (busy) return
    busy = true; error = ''; retry = ''
    try {
      if (!endpoint) {
        const { id } = await (await send('/api/booth/drafts', json({ slots, frameId }))).json()
        endpoint = `/api/booth/drafts/${id}`
        onDraft(endpoint)
      } else {
        const status = await (await send('')).json()
        if (status.claimed === 'phone' || status.recoveryPending) { onPhone(); return }
        if (status.claimed === 'pc' || status.hasFinal) { onPC(endpoint); return }
        sent = status.uploaded
      }
      while (sent < frames.length) {
        if (persistFrame) await persistFrame(sent, frames[sent])
        else await send(`/sources/${sent}`, { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body: await encode(frames[sent]) })
        sent++
      }
      invite = await (await send('/invite', { method: 'POST' })).json()
    } catch (cause) {
      const status = cause instanceof HttpError ? cause.status : 0
      retry = [400, 403, 404, 413].includes(status) ? '' : 'save'
      error = status === 413 ? 'Ảnh gốc quá lớn để lưu. Ảnh vẫn trên máy; nhờ nhân viên hỗ trợ hoặc đóng phiên an toàn.' : status === 400 ? 'Máy chủ không chấp nhận ảnh hoặc phiên. Ảnh vẫn trên máy; nhờ nhân viên hỗ trợ hoặc đóng phiên an toàn.' : sent < frames.length ? `Chưa lưu đủ ảnh${status ? ` (${status})` : ''}. Ảnh vẫn còn trên máy, không cần chụp lại.` : `Đã lưu ảnh nhưng chưa tạo được QR${status ? ` (${status})` : ''}.`
    } finally {
      busy = false
      if (invite && !controller.signal.aborted) { clearTimeout(timer); void poll() }
    }
  }
  async function poll() {
    if (controller.signal.aborted || busy || retry === 'retake' || closing) return
    const version = actionVersion
    try {
      const { claimed, recoveryPending, phoneReceiving: receiving } = await (await send('')).json()
      if (controller.signal.aborted || version !== actionVersion || busy || closing) return
      if (claimed === 'phone' || recoveryPending) { onPhone(); return }
      if (claimed === 'pc') { onPC(endpoint); return }
      phoneReceiving = Boolean(receiving)
      offline = false
    } catch { if (version === actionVersion) offline = true }
    if (!controller.signal.aborted && version === actionVersion && !busy && !closing) timer = setTimeout(poll, 1000)
  }
  async function choose(index?: number) {
    if (busy || closing || (retake !== undefined && index !== retake)) return
    actionVersion++; clearTimeout(timer)
    if (index !== undefined) retake = index
    busy = true; error = ''; retry = ''
    try {
      if (index === undefined) {
        await send('/claim', { method: 'POST' }); if (!controller.signal.aborted) onPC(endpoint)
      } else {
        if (!persistFrame) { await send('/cancel', { method: 'POST' }); if (!controller.signal.aborted) onDraft('') }
        if (!controller.signal.aborted) onRetake(index)
      }
    } catch (cause) {
      if (cause instanceof HttpError && cause.status === 409) {
        invite = undefined
        try {
          const status = await (await send('')).json()
          if (!controller.signal.aborted && (status.claimed === 'phone' || status.recoveryPending)) { onPhone(); return }
        } catch { /* Keep QR hidden until ownership is known. */ }
      }
      retry = index === undefined ? 'pc' : 'retake'
      error = index === undefined ? 'Chưa xác nhận được nhận phiên. Kiểm tra kết nối và thử lại.' : 'Chưa xác nhận được hủy phiên. QR đã ẩn; hãy thử hủy lại cùng tấm ảnh.'
    } finally {
      busy = false
      if (index === undefined && error && invite && !controller.signal.aborted) void poll()
    }
  }
  async function closeDraft() {
    if (busy || retake !== undefined || (!closing && !window.confirm('Kết thúc lượt và thu hồi mã chưa nhận? Ảnh đã lưu vẫn được giữ.'))) return
    actionVersion++; clearTimeout(timer); closing = true; busy = true; error = ''; retry = ''
    try {
      if (endpoint) await send('/close', { method: 'POST' })
      onDraft(''); onClose()
    } catch (cause) {
      if (cause instanceof HttpError && cause.status === 409) {
        invite = undefined
        try {
          const status = await (await send('')).json()
          if (!controller.signal.aborted && (status.claimed === 'phone' || status.recoveryPending)) { onPhone(); return }
        } catch { /* Keep QR hidden until ownership is known. */ }
      }
      retry = 'close'; error = 'Chưa xác nhận được đóng phiên. QR đã ẩn; hãy thử đóng lại.'
    }
    finally { busy = false }
  }
  onMount(() => {
    void save()
    return () => { controller.abort(); clearTimeout(timer) }
  })
</script>

<main class="panel transfer">
  <header>
    <h1 tabindex="-1" bind:this={heading}>Bàn giao {frames.length} ảnh</h1>
    <p>Chọn {slots} ảnh để ghép sau khi mở trình chỉnh sửa.</p>
    {#if message}<p role="alert">{message}</p>{/if}
  </header>
  <section class="transfer-path" aria-labelledby="transfer-title">
    <h2 id="transfer-title">{localOnly ? 'Chỉnh ảnh tại booth' : invite ? 'Chỉnh ảnh trên điện thoại' : 'Mở trình chỉnh ảnh'}</h2>
    <p class="sr-only" role="status">{transferStatus}</p>
    {#if invite && retake === undefined && !closing}
      {#if !localOnly}<img class="qr" src={'data:image/png;base64,' + invite.qr} alt="QR chỉnh ảnh" width="280" height="280">{/if}
      {#if invite.reference}<p>Mã hỗ trợ: <strong class="reference">{invite.reference}</strong></p>{/if}
      {#if localOnly}<p>Mã thử chỉ mở được trên máy booth. Điện thoại không truy cập được.</p>
      {:else if !verifiedPhone}<p>Chưa kiểm tra QR bằng điện thoại tại sự kiện này.</p>{/if}
      {#if !localOnly}<p>Quét mã và giữ trang booth mở đến khi điện thoại nhận đủ ảnh.</p>{/if}
      {#if phoneReceiving}<p role="status">Điện thoại đang nhận ảnh.</p>{/if}
      {#if offline}<p role="status">Đang kết nối lại…</p>{/if}
    {:else if !error && retake === undefined && !closing}
      <p role="status">{sent === frames.length ? 'Đang tạo QR…' : `Đang lưu ${sent} / ${frames.length} ảnh`}</p>
      <progress aria-label="Lưu ảnh gốc" value={sent} max={frames.length}></progress>
    {/if}
    {#if error}<p role="alert">{error}</p>
      {#if retry === 'save'}<button disabled={busy} onclick={save}>Thử lại</button>
      {:else if retry === 'pc'}<button disabled={busy} onclick={() => choose()}>Thử nhận phiên lại</button>
      {:else if retry === 'retake'}<button disabled={busy} onclick={() => choose(retake)}>Thử chụp lại</button>
      {:else if retry === 'close'}<p>Chọn “Thử đóng lại” để đóng phiên an toàn.</p>{/if}
    {/if}
    <div class="transfer-actions">
      <button class={localOnly ? 'primary' : undefined} disabled={busy || closing || retake !== undefined || sent < frames.length} onclick={() => choose()}>Chỉnh trên máy này</button>
      <button disabled={busy || retake !== undefined} onclick={closeDraft}>{closing ? 'Thử đóng lại' : 'Đóng phiên'}</button>
    </div>
    {#if invite && retake === undefined && !closing}
      <details>
        <summary>{localOnly ? 'Mở mã thử và link chỉnh ảnh trên máy này' : 'Link chỉnh ảnh'}</summary>
        {#if localOnly}<img class="qr" src={'data:image/png;base64,' + invite.qr} alt="QR chỉnh ảnh" width="280" height="280">{/if}
        <input readonly aria-label="Link chỉnh ảnh" value={invite.url}>
      </details>
    {/if}
  </section>
  <section aria-labelledby="review-title">
    <h2 id="review-title">Xem lại ảnh chụp</h2>
    <div class="shots">
      {#each frames as frame, i}
        <button disabled={busy || closing || retake !== undefined} aria-label={'Xem tấm ' + (i + 1)} aria-pressed={inspected === i} onclick={() => inspected = i}>
          <canvas {@attach thumb(frame)}></canvas><span>{i + 1}</span>
        </button>
      {/each}
    </div>
    {#if inspected !== undefined}
      <p role="status">Đang xem tấm {inspected + 1}. Xem ảnh không thay đổi phiên.</p>
      <canvas class="inspect" aria-label={'Ảnh xem trước tấm ' + (inspected + 1)} {@attach thumb(frames[inspected])}></canvas>
      {#if retake === undefined}<button disabled={busy || closing || sent < frames.length} onclick={() => retake = inspected}>Chụp lại tấm {inspected + 1}</button>
      {:else if retry !== 'retake'}<p role="alert">Xác nhận chụp lại tấm {retake + 1}? QR cũ hết hiệu lực khi ảnh mới được lưu.</p><div class="actions"><button class="primary" disabled={busy} onclick={() => choose(retake)}>Xác nhận chụp lại</button><button disabled={busy} onclick={() => { retake = undefined }}>Giữ ảnh</button></div>{/if}
    {:else}<p class="muted">Chạm vào ảnh để xem trước khi chọn chụp lại.</p>{/if}
  </section>
</main>

<style>
  .transfer { display:grid; grid-template-columns:minmax(16rem,36%) minmax(0,1fr); align-items:start; gap:clamp(1rem,3vw,2rem); max-width:66rem; width:min(100% - 2rem,66rem) }
  header { grid-column:1 / -1; border-bottom:1px solid var(--border); padding-bottom:.65rem; }
  header h1 { margin:0; }
  header p { margin:.35rem 0; }
  h2 { margin:0 0 .65rem; font-size:1.6rem; }
  .transfer-path { padding:1rem; border:1px solid var(--border); background:var(--input); }
  .transfer-path p { margin:.6rem 0; }
  .transfer-path progress { width:100%; accent-color:var(--action); }
  .transfer-actions { display:flex; flex-wrap:wrap; gap:.5rem; margin-top:.85rem; }
  .shots { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:.5rem }
  .shots:has(:nth-child(5)) { grid-template-columns:repeat(3,minmax(0,1fr)) }
  .shots button { padding:0; position:relative; overflow:hidden; background:#171924 }
  .shots button[aria-pressed=true] { outline:2px solid var(--action); }
  .shots button:focus-visible { outline:3px solid var(--pixel-focus); }
  canvas { display:block; width:100%; max-height:19vh; object-fit:contain }
  canvas.inspect { max-height:45vh; margin:.5rem auto }
  span { position:absolute; bottom:0; left:0; padding:.2em .6em; color:white; background:#171924 }
  .qr { height:auto; margin:0 auto }
  .sr-only { position:absolute; width:1px; height:1px; clip-path:inset(50%); overflow:hidden; white-space:nowrap }
  summary { cursor:pointer; min-height:44px; padding-block:.6rem; }
  @media(max-width:700px) { .transfer { grid-template-columns:minmax(0,1fr); } .qr { width:min(58vw,14rem) } }
</style>
