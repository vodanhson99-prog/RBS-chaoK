<script lang="ts">
  import { untrack } from 'svelte'
  import { HttpError, json, kindLabel, request as httpRequest, stateLabel, type PrintRequest } from './http'
  const request = (url: string, options: RequestInit = {}) => httpRequest(url, { ...options, signal: AbortSignal.timeout(15000) })
  type StaffRequest = PrintRequest & { payment?: { confirmationId: string; method: string; amountVnd: number }; deliveredAt?: string }
  let { id, items, refresh, approve }: { id: string; items: StaffRequest[]; refresh: () => Promise<void>; approve: (ids: string[]) => void } = $props()
  type Payment = { confirmationId: string; sessionId: string; requestIds: string[]; amountVnd: number; method: 'cash' | 'transfer' }
  let selected = $state<string[]>([])
  let amount = $state<number | undefined>()
  let method = $state<Payment['method'] | ''>('')
  let failedPreviews = $state<string[]>([])
  let loadedPreviews = $state<string[]>([])
  let previewVersion = $state<Record<string, number>>({})
  let pending = $state<Payment>()
  let disputed = $state(false)
  let delivered = $state<string[]>([])
  const groupId = untrack(() => id)
  const storageKey = `rbs-print-payment:${groupId}`
  const selectionKey = `rbs-print-selection:${groupId}`
  try {
    const saved = sessionStorage.getItem(storageKey)
    if (saved) pending = JSON.parse(saved) as Payment
    disputed = sessionStorage.getItem(storageKey + ':disputed') === 'yes'
    const prepared = sessionStorage.getItem(selectionKey)
    if (prepared) {
      const draft = JSON.parse(prepared) as { selected: string[]; amount?: number; method: Payment['method'] | '' }
      selected = draft.selected; amount = draft.amount; method = draft.method
    }
  } catch { /* Confirmation remains disabled if storage is unavailable. */ }
  $effect(() => {
    try { sessionStorage.setItem(selectionKey, JSON.stringify({ selected, amount, method })) } catch { /* Confirmation checks storage before submission. */ }
  })
  let busy = $state(false)
  let message = $state('')
  const waiting = $derived(items.filter(item => item.status === 'waiting'))
  async function confirm() {
    if (busy || disputed) return
    if (!pending) {
      if (selected.some(key => !waiting.some(item => item.id === key))) {
        selected = []; amount = undefined; method = ''
        message = 'Các bản đã chọn thay đổi. Chọn lại và đối soát lại tổng tiền.'
        return
      }
      if (selected.some(key => !loadedPreviews.includes(key))) { message = 'Cần tải và kiểm tra ảnh xem trước của từng bản đã chọn.'; return }
      if (!amount || !Number.isSafeInteger(amount) || !selected.length || !method) return
      if (!window.confirm(`Xác nhận đã nhận ${amount.toLocaleString('vi-VN')} ₫ (${method === 'cash' ? 'tiền mặt' : 'chuyển khoản'}) cho bản ${selected.map(key => key.slice(0, 8)).join(', ')}?`)) return
      pending = { confirmationId: crypto.randomUUID(), sessionId: id, requestIds: [...selected], method, amountVnd: amount }
      try { sessionStorage.setItem(storageKey, JSON.stringify(pending)) } catch { message = 'Không lưu được xác nhận để khôi phục. Kiểm tra bộ nhớ trình duyệt trước khi tiếp tục.'; pending = undefined; return }
    }
    busy = true; message = ''
    try {
      const receipt: { approvedIds: string[] } = await (await request('/api/staff/print-payments', json(pending))).json()
      approve(receipt.approvedIds)
      sessionStorage.removeItem(storageKey)
      pending = undefined; selected = []; amount = undefined; method = ''
      message = 'Đã xác nhận tiền cho các bản đã chọn.'
      await refresh()
    } catch (e) {
      if (e instanceof HttpError && [400, 404, 409].includes(e.status)) {
        disputed = true
        try { sessionStorage.setItem(storageKey + ':disputed', 'yes') } catch { /* The stored payment remains for reconciliation. */ }
        message = 'Chưa ghi được xác nhận. Giữ nguyên số tiền và bản đã chọn để đối soát; không thu thêm.'
        await refresh()
      } else message = 'Chưa rõ kết quả. Không thu lại; hãy thử lại cùng xác nhận.'
    } finally { busy = false }
  }
  async function discard(item: PrintRequest) {
    if (busy || pending || !window.confirm('Bỏ yêu cầu bản ' + item.id.slice(0, 8) + '? Khách cần liên hệ nhân viên nếu muốn gửi lại bản này.')) return
    busy = true; message = ''
    try {
      await request(`/api/staff/print-requests/${item.id}/discard`, { method: 'POST' })
      if (selected.includes(item.id)) amount = undefined
      selected = selected.filter(key => key !== item.id); message = 'Đã bỏ yêu cầu. Ảnh tải qua QR không đổi.'
    } catch { message = 'Chưa bỏ được yêu cầu. Kiểm tra lại trạng thái.' }
    finally { await refresh(); busy = false }
  }
  async function deliver(item: StaffRequest) {
    if (busy || !window.confirm('Đã kiểm tra ảnh in và giao đúng bản ' + item.id.slice(0, 8) + ' cho khách?')) return
    busy = true; message = ''
    try {
      await request(`/api/staff/print-requests/${item.id}/deliver`, { method: 'POST' })
      delivered = [...delivered, item.id]
      message = 'Đã ghi nhận kiểm tra và giao ảnh.'
      await refresh()
    } catch { message = 'Chưa ghi nhận được giao ảnh. Kiểm tra lại và thử lại.' }
    finally { busy = false }
  }
</script>

<section class="group" aria-label={'Lượt ' + id.slice(0, 8)}>
  <h3>Lượt <span class="reference">{id.slice(0, 8)}</span></h3>
  <div class="cards">
    {#each items as item (item.id)}
      <article class="card">
        {#if item.status !== 'discarded'}
          {#if failedPreviews.includes(item.id)}<p role="alert">Không tải được ảnh xem trước. Không in khi chưa kiểm tra đúng ảnh.</p><button type="button" onclick={() => { failedPreviews = failedPreviews.filter(key => key !== item.id); previewVersion[item.id] = (previewVersion[item.id] || 0) + 1 }}>Thử tải lại bản {item.id.slice(0, 8)}</button>{:else}<img loading="lazy" src={`/api/staff/print-requests/${item.id}/preview?v=${previewVersion[item.id] || 0}`} alt={`${kindLabel[item.kind]} · bản ${item.id.slice(0, 8)}`} onload={() => loadedPreviews = [...new Set([...loadedPreviews, item.id])]} onerror={() => { loadedPreviews = loadedPreviews.filter(key => key !== item.id); failedPreviews = [...failedPreviews, item.id] }}>{/if}
        {/if}
        <p><strong>{kindLabel[item.kind]} · bản {item.id.slice(0, 8)}</strong><br><span>{stateLabel[item.status]}</span></p>
        {#if item.payment}<p>Đã nhận {item.payment.amountVnd.toLocaleString('vi-VN')} ₫ · {item.payment.method === 'cash' ? 'Tiền mặt' : 'Chuyển khoản'} · đợt {item.payment.confirmationId.slice(0, 8)} (tổng cả đợt)</p>{/if}
        {#if item.status === 'approved'}<a href={`/api/staff/print-requests/${item.id}/download`} download>Tải ảnh để in thủ công · bản {item.id.slice(0, 8)}</a>{/if}
        {#if item.deliveredAt || delivered.includes(item.id)}<p>Đã kiểm tra và giao{item.deliveredAt ? ' · ' + new Date(item.deliveredAt).toLocaleString('vi-VN') : ''}</p>{:else if item.status === 'approved'}<p>Đã xác nhận tiền, chưa ghi nhận giao ảnh.</p><button type="button" disabled={busy} onclick={() => deliver(item)}>Xác nhận đã kiểm tra và giao · bản {item.id.slice(0, 8)}</button>{/if}
        {#if item.status === 'waiting'}
          <label><input type="checkbox" bind:group={selected} value={item.id} onchange={() => { amount = undefined }} disabled={busy || Boolean(pending) || !loadedPreviews.includes(item.id)}>Chọn {kindLabel[item.kind]} · bản {item.id.slice(0, 8)}</label>
          <button type="button" disabled={busy || Boolean(pending)} onclick={() => discard(item)}>Bỏ yêu cầu · bản {item.id.slice(0, 8)}</button>
        {/if}
      </article>
    {/each}
  </div>
  {#if waiting.length || pending}
    <form onsubmit={(event) => { event.preventDefault(); void confirm() }}>
      <p class="muted">Hỏi khách muốn in bản nào. Chỉ xác nhận khi đã nhận đủ tiền cho các bản được chọn.</p>
      <label>Tổng đã nhận (₫) <input type="number" min="1" step="1" inputmode="numeric" required bind:value={amount} disabled={busy || Boolean(pending)}></label>
      <label>Phương thức <select bind:value={method} required disabled={busy || Boolean(pending)}><option value="" disabled>Chọn phương thức đã nhận</option><option value="cash">Tiền mặt</option><option value="transfer">Chuyển khoản</option></select></label>
      {#if pending}<p>Đang đối soát xác nhận {pending.confirmationId.slice(0, 8)} cho bản {pending.requestIds.map(key => key.slice(0, 8)).join(', ')} · {pending.amountVnd.toLocaleString('vi-VN')} ₫. Không thu tiền lại.</p>{/if}
      {#if disputed && pending}
        <p role="alert">Cần đối soát khoản đã nhận trước khi xử lý yêu cầu khác.</p>
        <button type="button" onclick={() => {
          if (!window.confirm('Đã đối chiếu hoặc xử lý khoản tiền này theo quy trình của quầy?')) return
          sessionStorage.removeItem(storageKey); sessionStorage.removeItem(storageKey + ':disputed')
          pending = undefined; disputed = false; selected = []; amount = undefined; method = ''; message = 'Đã đóng việc đối soát trên máy này.'
        }}>Đã đối soát khoản này</button>
      {:else}<button class="primary" disabled={busy || (!pending && (!selected.length || selected.some(key => waiting.some(item => item.id === key) && !loadedPreviews.includes(key))))}>{pending ? 'Thử lại xác nhận' : 'Xác nhận tiền và cho phép in'}</button>{/if}
    </form>
  {/if}
  <p role="status">{message}</p>
</section>
