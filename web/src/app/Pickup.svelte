<script lang="ts">
  import { onDestroy, onMount } from 'svelte'
  import { HttpError, json, request as httpRequest, kindLabel, stateLabel, type PrintRequest } from './http'
  import { stickerPhoto, type Sticker } from './photos'
  const request = (url: string, options: RequestInit = {}) => httpRequest(url, { ...options, signal: AbortSignal.timeout(15000) })
  const path = location.pathname
  const token = path.split('/')[2]
  const printPath = `/api/sessions/${token}/print-requests`
  let image = $state<HTMLImageElement>()
  let imageFailed = $state(false)
  let info = $state<{ printAvailable: boolean; printAccepting: boolean; reference: string; expiresAt?: string }>()
  let unavailable = $state(false)
  let edit = $state(false)
  let shape = $state<Sticker>()
  let x = $state(100)
  let y = $state(100)
  let rendering = $state(false)
  let busy = $state(false)
  let initializing = $state(true)
  let message = $state('')
  let preview = $state('')
  let file = $state<Blob>()
  let version = 0
  let requests = $state<PrintRequest[]>([])
  let loadVersion = 0
  async function load() {
    const stamp = ++loadVersion
    try {
      const next = await (await request(`/api/pickup/${token}`)).json()
      if (stamp !== loadVersion) return
      info = next; unavailable = false
      if (next.printAvailable) {
        try {
          const history: PrintRequest[] = await (await request(printPath)).json()
          if (stamp === loadVersion) requests = history
        } catch { if (stamp === loadVersion) message = 'Chưa cập nhật được trạng thái; vẫn hiển thị lịch sử đã tải.' }
      }
    } catch (error) {
      if (stamp !== loadVersion) return
      if (error instanceof HttpError && error.status === 404) {
        version++; info = undefined; requests = []; file = undefined; edit = false
        if (preview) URL.revokeObjectURL(preview)
        preview = ''; unavailable = true
      } else if (!info) unavailable = true
      else message = 'Chưa cập nhật được trạng thái; vẫn hiển thị thông tin đã tải.'
    }
    finally { if (stamp === loadVersion) initializing = false }
  }
  onMount(() => {
    void load()
    const refresh = () => { if (document.visibilityState === 'visible') void load() }
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => { window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh) }
  })
  onDestroy(() => { version++; loadVersion++; if (preview) URL.revokeObjectURL(preview) })
  function invalidatePreview() {
    version++; file = undefined; rendering = true
    if (preview) URL.revokeObjectURL(preview)
    preview = ''
  }
  async function decorate(next: Sticker) {
    const stamp = ++version
    shape = next; rendering = true; file = undefined; message = ''
    if (preview) URL.revokeObjectURL(preview)
    preview = ''
    try {
      if (!image) throw new Error('Image unavailable')
      await image.decode()
      const made = await stickerPhoto(image, next, x, y)
      if (stamp === version) { preview = URL.createObjectURL(made); file = made }
    } catch { if (stamp === version) message = 'Chưa tạo được bản sticker. Bạn vẫn có thể tải ảnh hoặc in bản nguyên.' }
    finally { if (stamp === version) rendering = false }
  }
  async function send(sticker: boolean) {
    if (initializing || busy || (sticker && !file)) return
    busy = true; message = ''
    try {
      const receipt: PrintRequest = await (await request(printPath, sticker ? { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: file } : json({ kind: 'original' }))).json()
      loadVersion++
      requests = [...requests.filter(r => r.id !== receipt.id), receipt]
      message = receipt.status === 'discarded' ? 'Yêu cầu này đã được bỏ tại quầy. Hỏi nhân viên nếu muốn gửi lại bản này.' : receipt.status === 'approved' ? 'Bản này đã được xác nhận tiền. Không cần thanh toán lại.' : 'Đã gửi yêu cầu. Đến quầy để chọn bản và xác nhận thanh toán.'
    } catch (err) {
      message = err instanceof HttpError && err.status === 409 ? 'Quầy đang tạm ngưng nhận yêu cầu in. Bạn vẫn có thể tải ảnh.' : err instanceof HttpError && err.status === 404 ? 'Yêu cầu in không còn khả dụng. Nếu link còn hạn, bạn vẫn có thể tải ảnh.' : 'Chưa nhận được xác nhận. Thử lại cùng bản ảnh để không tạo yêu cầu trùng.'
    } finally { busy = false }
  }
</script>

<main class="panel narrow">
  <h1>Ảnh của bạn</h1>
  {#if unavailable}
    <p role="status">Không mở được thông tin ảnh. Kiểm tra mạng rồi tải lại trang; link có thể đã hết hạn.</p>
  {:else if info}
    <p class="muted">Mã lượt <strong class="reference">{info.reference}</strong> · Link nhận ảnh không nên đăng công khai.</p>
    {#if info.expiresAt}<p>Link hết hạn: {new Date(info.expiresAt).toLocaleString('vi-VN')}.</p>{/if}
    <p>Ảnh tải xuống thường nằm trong Downloads/Tệp tải về; trên điện thoại, mở Tệp hoặc ứng dụng Ảnh và lưu ảnh vào thư viện nếu cần.</p>
    {#if info.printAvailable}<p>Hỏi giá tại quầy trước khi thanh toán. Quầy nhận tiền mặt hoặc chuyển khoản; nhân viên phải kiểm tra đã nhận tiền trước khi cho phép in.</p>{/if}
    {#if imageFailed}<p role="alert">Không tải được ảnh xem trước. Kiểm tra mạng hoặc thử tải ảnh trực tiếp.</p>{:else}<img class="photo" bind:this={image} src={path + '/image'} alt="Bản ảnh đã chốt tại booth" onerror={() => imageFailed = true}>{/if}
    <div class="actions">
      <a class="button primary" href={path + '/download'} download>Tải ảnh</a>
      {#if info.printAvailable && info.printAccepting}
        <button type="button" disabled={initializing || busy || requests.some(r => r.kind === 'original')} onclick={() => send(false)}>Yêu cầu in bản nguyên</button>
        <button type="button" aria-expanded={edit} disabled={imageFailed} onclick={() => edit = !edit}>{edit ? 'Ẩn sticker' : 'Thêm sticker'}</button>
      {/if}
    </div>
    {#if info.printAvailable && !info.printAccepting}<p>Quầy đang tạm ngưng nhận yêu cầu in. Bạn vẫn có thể tải ảnh và xem yêu cầu đã gửi.</p>{/if}
    {#if info.printAvailable && info.printAccepting && edit}
      <section aria-label="Trang trí bản in">
        <h2>Sticker cho bản in</h2><p class="muted">Tùy chọn. Không thay ảnh tải xuống.</p>
        {#if shape}
          <label>Vị trí ngang <input type="range" min="0" max="100" bind:value={x} oninput={invalidatePreview} onchange={() => shape && decorate(shape)} disabled={busy}></label>
          <label>Vị trí dọc <input type="range" min="0" max="100" bind:value={y} oninput={invalidatePreview} onchange={() => shape && decorate(shape)} disabled={busy}></label>
        {/if}
        <div class="actions"><button type="button" aria-pressed={shape === 'star'} disabled={busy} onclick={() => decorate('star')}>Ngôi sao</button><button type="button" aria-pressed={shape === 'heart'} disabled={busy} onclick={() => decorate('heart')}>Trái tim</button></div>
        {#if preview}<img src={preview} class="photo" alt="Bản xem trước có sticker">{/if}
        <button type="button" class="primary" disabled={!file || busy || rendering || initializing} onclick={() => send(true)}>Yêu cầu in bản sticker</button>
      </section>
    {/if}
    {#if requests.length}
      <h2>Yêu cầu của bạn</h2>
      <ul>{#each requests as item (item.id)}<li>{kindLabel[item.kind]} · bản {item.id.slice(0, 8)}: {stateLabel[item.status]}{#if item.status === 'approved'} — Đã xác nhận thanh toán, không cần gửi hoặc trả tiền lại.{:else if item.status === 'waiting'} — Đã gửi, chờ nhân viên xác nhận tiền.{:else} — Bản này đã bỏ; hỏi nhân viên nếu muốn in.{/if}</li>{/each}</ul>
    {/if}
    {#if info.printAvailable}<button type="button" onclick={load}>Cập nhật trạng thái in</button>{/if}
    <p role="status">{message || (rendering ? 'Đang tạo bản xem trước…' : busy ? 'Đang gửi yêu cầu…' : '')}</p>
  {:else}<p role="status">Đang mở ảnh…</p>{/if}
</main>
