<script lang="ts">
  import { onDestroy, onMount, untrack } from 'svelte'
  import Arrange from './Arrange.svelte'
  import { HttpError, request, type Delivery } from './http'
  import { clearEditDraft } from './editDraft'

  let { sources, slots, frameId, endpoint, key, done, onExit }: {
    sources: HTMLCanvasElement[]; slots: number; frameId?: string; endpoint: string; key?: string; done: (delivery: Delivery, endpoint: string) => void; onExit?: () => void
  } = $props()
  let pending = $state<Blob>()
  let sending = $state(false)
  let error = $state('')
  let recoverable = $state(false)
  let permanent = $state(false)
  let checking = $state(untrack(() => !key))
  const controller = new AbortController()
  onDestroy(() => controller.abort())
  const deadline = (ms: number) => AbortSignal.any([controller.signal, AbortSignal.timeout(ms)])
  function complete(delivery: Delivery, path: string) {
    if (controller.signal.aborted) return
    clearEditDraft(path); done(delivery, path)
  }
  const headers = (): Record<string, string> => key ? { Authorization: `Bearer ${key}` } : {}
  onMount(() => {
    if (!key) void request(endpoint, { headers: headers(), signal: deadline(10000) }).then(async response => {
      const status = await response.json()
      if (status.hasFinal) recoverable = true
    }).catch(() => {}).finally(() => { checking = false })
  })
  function fail(cause: unknown) {
    const status = cause instanceof HttpError ? cause.status : 0
    permanent = [400, 403, 404, 409, 413].includes(status)
    error = status === 413 ? 'Thành phẩm quá lớn. Quay lại chỉnh sửa hoặc nhờ nhân viên hỗ trợ.' : status === 400 ? 'Thành phẩm không hợp lệ. Quay lại chỉnh sửa hoặc nhờ nhân viên hỗ trợ.' : [403, 404, 409].includes(status) ? 'Phiên không còn quyền truy cập hoặc đã thay đổi. Nhờ nhân viên hỗ trợ.' : 'Chưa xác nhận được thành phẩm. Thử lại để kiểm tra bản đã lưu; không cần chụp lại.'
  }
  async function resume() {
    if (sending) return
    sending = true; error = ''
    const path = endpoint
    try {
      const delivery = await (await request(path + '/resume-final', { method: 'POST', headers: headers(), signal: deadline(10000) })).json()
      complete(delivery, path)
    } catch (cause) { fail(cause) } finally { sending = false }
  }

  async function submit(jpeg: Blob) {
    if (sending) return
    const replay = pending === jpeg
    const path = endpoint
    pending = jpeg; sending = true; error = ''
    try {
      let delivery: Delivery
      const status = await (await request(path, { headers: headers(), signal: deadline(10000) })).json()
      if (status.hasFinal) {
        if (!replay) { pending = undefined; recoverable = true; return }
        delivery = await (await request(path + '/resume-final', { method: 'POST', headers: headers(), signal: deadline(10000) })).json()
        complete(delivery, path); return
      }
      const response = await request(path + '/final', {
        method: 'PUT', body: jpeg, signal: deadline(60000),
        headers: { 'Content-Type': 'image/jpeg', ...headers() },
      })
      delivery = await response.json()
      complete(delivery, path)
    } catch (cause) { fail(cause) }
    finally { sending = false }
  }
</script>

{#if checking}
  <main class="panel narrow"><p role="status">Đang kiểm tra thành phẩm đã lưu…</p></main>
{:else if pending}
  <main class="panel narrow">
    {#if error}
      <p role="alert">{error}</p>
      {#if !permanent}<button class="primary" disabled={sending} onclick={() => pending && submit(pending)}>Gửi lại thành phẩm</button>{/if}
      <button disabled={sending} onclick={() => { pending = undefined; error = '' }}>Quay lại chỉnh sửa</button>
      {#if onExit}<button disabled={sending} onclick={onExit}>Thoát</button>{/if}
    {:else}<p role="status">Đang lưu thành phẩm…</p>{/if}
  </main>
{:else if recoverable}
  <main class="panel narrow">
    <p>Đã có thành phẩm chưa hoàn tất. Tiếp tục nhận bản đã lưu?</p>
    {#if error}<p role="alert">{error}</p>{/if}
    {#if !permanent}<button class="primary" disabled={sending} onclick={resume}>Tiếp tục nhận thành phẩm</button>{/if}
    <button disabled={sending} onclick={() => { recoverable = false; error = '' }}>Quay lại chỉnh sửa</button>
    {#if onExit}<button disabled={sending} onclick={onExit}>Thoát</button>{/if}
  </main>
{:else}
  <Arrange {sources} {slots} {frameId} {onExit} draftKey={endpoint} onConfirm={submit} />
{/if}
