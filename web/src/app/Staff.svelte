<script lang="ts">
  import { onMount } from 'svelte'
  import { HttpError, json, request as httpRequest, type Delivery, type PrintRequest } from './http'
  const request = (url: string, options: RequestInit = {}) => httpRequest(url, { ...options, signal: AbortSignal.timeout(15000) })
  import PrintGroup from './PrintGroup.svelte'
  type Session = { id: string; status: 'active' | 'revoked' | 'unissued'; expiresAt: string }
  let requests = $state<PrintRequest[]>([])
  let sessions = $state<Session[]>([])
  let busy = $state(false)
  let problem = $state('')
  let notice = $state('')
  let updatedLink = $state<Delivery>()
  let updatedSession = $state('')
  let refreshVersion = 0
  let accepting = $state(false)
  let shortCapture = $state<boolean>()
  async function captureSetting(short?: boolean) {
    try {
      const result = await request('/api/staff/capture-settings', short === undefined ? {} : { ...json({ short }), method: 'PUT' })
      shortCapture = (await result.json()).short
    } catch { problem = 'Chưa tải hoặc lưu được chế độ chụp.' }
  }
  let search = $state('')
  let filter = $state<'all' | 'waiting' | 'approved' | 'discarded'>('all')
  let lastUpdated = $state('')
  let recoveryReference = $state('')
  let recovery = $state<{ url: string; qr: string; reference: string }>()
  let recoveryPanel = $state<HTMLDetailsElement>()
  let recoveryVersion = 0
  function clearRecovery() { recoveryVersion++; recovery = undefined; recoveryNotice = '' }
  let recoveryNotice = $state('')
  const reissues = new Map<string, string>()
  const groups = $derived.by(() => {
    const result = new Map<string, PrintRequest[]>()
    for (const item of requests) {
      const group = result.get(item.sessionId)
      if (group) group.push(item)
      else result.set(item.sessionId, [item])
    }
    for (const [id, items] of result) {
      const matches = items.some(item => (filter === 'all' || item.status === filter) && (item.sessionId.toLowerCase().includes(search.toLowerCase().trim()) || item.id.toLowerCase().includes(search.toLowerCase().trim())))
      let pending = false
      try { pending = Boolean(sessionStorage.getItem(`rbs-print-payment:${id}`) || sessionStorage.getItem(`rbs-print-selection:${id}`) && JSON.parse(sessionStorage.getItem(`rbs-print-selection:${id}`)!).selected.length) } catch { /* Storage unavailable. */ }
      if (!matches && !pending) result.delete(id)
    }
    return result
  })
  async function refresh() {
    const stamp = ++refreshVersion
    try {
      const [r, s, settings] = await Promise.all([request('/api/staff/print-requests'), request('/api/staff/sessions'), request('/api/staff/print-settings')])
      const [nextRequests, nextSessions, nextSettings] = await Promise.all([r.json(), s.json(), settings.json()])
      if (stamp !== refreshVersion) return
      requests = nextRequests; sessions = nextSessions; accepting = nextSettings.accepting; problem = ''; lastUpdated = new Date().toLocaleTimeString('vi-VN')
    } catch { if (stamp === refreshVersion) problem = 'Chưa cập nhật được danh sách. Kiểm tra phiên đăng nhập và thử lại.' }
  }
  onMount(() => {
    void captureSetting()
    void refresh()
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void refresh() }, 15000)
    const focused = () => { void refresh() }
    window.addEventListener('focus', focused)
    return () => { refreshVersion++; clearInterval(timer); window.removeEventListener('focus', focused) }
  })
  async function toggleAccepting() {
    if (busy || !window.confirm(accepting ? 'Tạm ngưng nhận yêu cầu in mới? Khách vẫn tải ảnh và xem lịch sử được.' : 'Đã kiểm tra máy in, vật tư và quy trình thanh toán, giao ảnh trước khi nhận yêu cầu?')) return
    busy = true
    try { await request('/api/staff/print-settings', { ...json({ accepting: !accepting }), method: 'PUT' }); await refresh() }
    catch { problem = 'Chưa đổi được trạng thái nhận yêu cầu in.' }
    finally { busy = false }
  }
  async function recover() {
    clearRecovery()
    const reference = recoveryReference.trim().toLowerCase()
    const stamp = recoveryVersion
    if (busy || !window.confirm(`Đã xác minh đúng nhóm và đối chiếu mã ${reference}?`)) return
    busy = true
    try {
      const result = await (await request('/api/staff/drafts/recover', json({ reference }))).json()
      if (stamp === recoveryVersion && recoveryPanel?.open) recovery = { ...result, reference }
    } catch { if (stamp === recoveryVersion) recoveryNotice = 'Không khôi phục được link. Kiểm tra mã và quyền truy cập.' }
    finally { busy = false }
  }
  function approve(ids: string[]) {
    refreshVersion++
    const approved = new Set(ids)
    requests = requests.map(item => approved.has(item.id) ? { ...item, status: 'approved' } : item)
  }
  async function logout(destination: string) {
    try { await request('/api/staff/logout', { method: 'POST' }); location.assign(destination) }
    catch { problem = 'Chưa đăng xuất được.' }
  }
  async function change(item: Session, action: 'revoke' | 'reissue') {
    const note = action === 'revoke' ? `Thu hồi link của lượt ${item.id}?` : `Bạn đã xác minh đúng nhóm cho lượt ${item.id} theo quy trình của trường chưa? Link cũ sẽ không dùng được.`
    const prior = action === 'reissue' ? reissues.get(item.id) : undefined
    if (busy || (!prior && !window.confirm(note))) return
    busy = true; notice = ''; updatedLink = undefined; updatedSession = item.id
    try {
      const operation = prior ?? crypto.randomUUID()
      if (action === 'reissue') reissues.set(item.id, operation)
      const response = await request(`/api/staff/sessions/${item.id}/${action}`, action === 'reissue' ? json({ operation }) : { method: 'POST' })
      if (action === 'reissue') { updatedLink = await response.json(); reissues.delete(item.id) }
      if (action === 'revoke') reissues.delete(item.id)
      notice = action === 'revoke' ? `Đã thu hồi link lượt ${item.id}.` : `Đã cấp link lượt ${item.id}, không gia hạn lượt đã phát trước đó.`
      await refresh()
    } catch (error) {
      if (error instanceof HttpError && [400, 404, 409].includes(error.status)) reissues.delete(item.id)
      notice = `Lượt ${item.id}: chưa hoàn tất. Nếu mất phản hồi khi cấp link, thử lại cùng thao tác.`
    }
    finally { busy = false }
  }
</script>

<main class="panel">
  <div class="level"><h1>Màn hình staff</h1><button type="button" onclick={() => logout('/booth')}>Đăng xuất và về màn chụp</button></div>
  <div class="actions"><button type="button" onclick={refresh}>Cập nhật danh sách</button><button type="button" onclick={() => logout('/staff')}>Đăng xuất</button></div>
  <p role="status">{problem}</p>
  <h2>Chế độ chụp</h2>
  <p>Chỉ áp dụng cho lượt mới.</p>
  <button type="button" disabled={busy} onclick={async () => {
    busy = true
    try { await captureSetting(shortCapture === undefined ? undefined : !shortCapture) } finally { busy = false }
  }}>{shortCapture === undefined ? 'Tải chế độ chụp' : shortCapture ? 'Chỉ chụp đủ số ô · Bật 2 tấm dự phòng' : 'Có 2 tấm dự phòng · Chuyển sang chụp đủ số ô'}</button>
  <h2>Yêu cầu in</h2>
  <p>Nhận yêu cầu mới: <strong>{accepting ? 'Đang bật' : 'Đang tạm ngưng'}</strong> · cập nhật {lastUpdated || 'chưa có'}</p>
  <button type="button" disabled={busy} onclick={toggleAccepting}>{accepting ? 'Tạm ngưng nhận in' : 'Bật nhận yêu cầu in'}</button>
  <div class="actions"><label>Tìm mã lượt hoặc bản <input type="search" bind:value={search}></label><label>Trạng thái <select bind:value={filter}><option value="all">Tất cả</option><option value="waiting">Chờ</option><option value="approved">Đã xác nhận</option><option value="discarded">Đã bỏ</option></select></label></div>
  <p class="muted">Danh sách theo thứ tự yêu cầu cũ trước; tự cập nhật khi màn hình đang mở.</p>
  {#if !requests.length && !problem}<p>Chưa có yêu cầu in.</p>{/if}
  {#each groups as [id, items] (id)}
    <PrintGroup {id} {items} {refresh} {approve} />
  {/each}
  <details bind:this={recoveryPanel} ontoggle={event => { if (!event.currentTarget.open) clearRecovery() }}>
    <summary>Khôi phục link theo mã khách cung cấp</summary>
    <p>Chỉ dùng sau khi xác minh đúng nhóm. Không chia sẻ link với người khác.</p>
    <form onsubmit={(event) => { event.preventDefault(); void recover() }}><label>Mã khôi phục <input required pattern="[0-9a-fA-F]{8}" maxlength="8" bind:value={recoveryReference} oninput={clearRecovery}></label><button disabled={busy}>Khôi phục link</button></form>
    {#if recovery}<label>Link khôi phục · mã {recovery.reference} <input readonly value={recovery.url} onclick={event => event.currentTarget.select()}></label><img class="qr" src={'data:image/png;base64,' + recovery.qr} alt={'QR khôi phục cho mã ' + recovery.reference}>{/if}
    <p role="status">{recoveryNotice}</p>
  </details>
  <details>
    <summary>Quản lý link nhận ảnh</summary>
    {#each sessions as item (item.id)}
      <div class="level"><span><strong class="reference">{item.id.slice(0, 8)}</strong> · {item.status === 'active' ? 'Đang hoạt động' : item.status === 'revoked' ? 'Đã thu hồi' : 'Đã lưu, chưa phát link'}</span>
        <div class="actions">{#if item.status === 'active'}<button type="button" disabled={busy} onclick={() => change(item, 'revoke')}>Thu hồi · lượt {item.id}</button>{/if}<button type="button" disabled={busy} onclick={() => change(item, 'reissue')}>{item.status === 'unissued' ? 'Phát link' : 'Cấp lại'} · lượt {item.id}</button></div>
      </div>
    {/each}
    <p role="status">{notice}</p>
    {#if updatedLink}<label>Link cấp lại · lượt {updatedSession} <input readonly value={updatedLink.url} onclick={event => event.currentTarget.select()}></label>{/if}
  </details>
</main>
