<script lang="ts">
  import { onMount } from 'svelte'
  import { HttpError, request } from './http'
  import Finish from './Finish.svelte'
  import { clearEditDraft } from './editDraft'

  const endpoint = '/api' + location.pathname
  const controller = new AbortController()
  let key = $state('')
  let sources = $state<HTMLCanvasElement[]>([])
  let slots = $state(0)
  let total = $state(0)
  let frameId = $state<string>()
  let loaded = $state(0)
  let error = $state('')
  let busy = $state(false)
  let reference = $state('')
  let fetchingSource = false
  let retryable = $state(true)
  const photos: HTMLCanvasElement[] = []
  function delivered(url: string) {
    clearEditDraft(endpoint)
    try { localStorage.removeItem('rbs-edit-owner:' + endpoint); sessionStorage.removeItem(endpoint) } catch { /* Storage may be unavailable. */ }
    location.replace(url)
  }
  function get(path: string, method = 'GET') {
    return request(endpoint + path, { method, headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]) })
  }
  async function receive() {
    if (busy) return
    busy = true; error = ''; retryable = true
    try {
      try {
        const storageKey = 'rbs-edit-owner:' + endpoint
        let previous = ''
        try { previous = sessionStorage.getItem(endpoint) || '' } catch { /* Legacy storage may be unavailable. */ }
        key = localStorage.getItem(storageKey) || previous || Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2, '0')).join('')
        localStorage.setItem(storageKey, key)
        if (localStorage.getItem(storageKey) !== key) throw new Error('storage unavailable')
      } catch {
        error = 'Không thể lưu quyền nhận ảnh trên điện thoại này. Bật bộ nhớ trình duyệt rồi thử lại; nếu không, nhờ nhân viên hỗ trợ.'
        return
      }
      const data = await (await get('')).json()
      reference = data.reference || reference
      if (data.url) { delivered(data.url); return }
      if (data.hasFinal) {
        const delivery = await (await get('/resume-final', 'POST')).json()
        delivered(delivery.url); return
      }
      slots = data.slots
      total = data.total
      frameId = data.frameId
      fetchingSource = true
      for (let i = photos.length; i < total; i++) {
        const image = new Image()
        image.src = URL.createObjectURL(await (await get(`/sources/${i}`)).blob())
        try {
          await image.decode()
          const canvas = document.createElement('canvas')
          canvas.width = image.naturalWidth; canvas.height = image.naturalHeight
          canvas.getContext('2d')!.drawImage(image, 0, 0)
          photos.push(canvas); loaded++
        } finally { URL.revokeObjectURL(image.src) }
      }
      fetchingSource = false
      if (!data.claimed) await get('/claim', 'POST')
      sources = photos
    } catch (cause) {
      if (cause instanceof HttpError && cause.status === 403 && cause.response) {
        try { reference = (await cause.response.json()).reference || reference } catch { /* Response may not contain a support code. */ }
      }
      retryable = !(cause instanceof HttpError && ([403, 409].includes(cause.status) || (cause.status === 404 && !fetchingSource)))
      error = cause instanceof HttpError && cause.status === 404
        ? fetchingSource ? 'Chưa lấy được ảnh gốc tiếp theo. Thử lại hoặc nhờ nhân viên hỗ trợ; các ảnh đã nhận vẫn được giữ trên trang này.' : 'Link không còn hiệu lực hoặc đã hết hạn. Nhờ nhân viên hỗ trợ.'
        : cause instanceof HttpError && [403, 409].includes(cause.status)
          ? 'Phiên đã được nhận trên thiết bị khác hoặc không còn quyền truy cập. Nhờ nhân viên hỗ trợ.'
          : 'Chưa nhận đủ ảnh. Kiểm tra kết nối rồi thử lại trên điện thoại này.'
    } finally { busy = false; fetchingSource = false }
  }
  onMount(() => { void receive(); return () => controller.abort() })
</script>

{#if sources.length}
  <Finish {sources} {slots} {frameId} {endpoint} {key} done={delivery => delivered(delivery.url)} />
{:else}
  <main class="panel narrow"><h1>Nhận ảnh từ RBS</h1>
    {#if reference}<p>Mã hỗ trợ: <strong class="reference">{reference}</strong></p>{/if}
    <p>Giữ trang này và trang trên máy ảnh mở cho đến khi nhận đủ ảnh. Sau đó chọn ảnh và chỉnh sửa trên điện thoại này.</p>
    {#if error}<p role="alert">{error}</p>{#if retryable}<button class="primary" disabled={busy} onclick={receive}>Thử lại</button>{/if}
    {:else}
      <p role="status">{slots ? `Đang nhận ${loaded} / ${total} ảnh` : 'Đang mở phiên ảnh…'}</p>
      <progress aria-label="Nhận ảnh" value={slots ? loaded : undefined} max={total}></progress>
    {/if}
  </main>
{/if}
