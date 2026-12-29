<script lang="ts">
  import { onDestroy, onMount, tick } from 'svelte'
  import CaptureScreen from '../capture/CaptureScreen.svelte'
  import type { CaptureState, CaptureAction, CaptureTheme } from '../capture/types'
  import { HttpError, json, request, stateLabel, type Delivery, type PrintRequest } from './http'
  import { clearEditDraft } from './editDraft'
  import { captureShot, encode } from './photos'
  import Handoff from './Handoff.svelte'
  import Finish from './Finish.svelte'
  import PixelLobby from './PixelLobby.svelte'
  import { frameById } from './frames'

  type View = 'setup' | 'capture' | 'compare' | 'handoff' | 'thanks' | 'edit' | 'delivery'
  type DraftStatus = { claimed: 'phone' | 'pc' | null; uploaded: number; slots: number; total: number; writeEpoch: number; frameId?: string; hasFinal: boolean; recoveryPending: boolean; delivery?: Delivery }
  type Readiness = { phoneLocal: boolean; printAccepting: boolean; shortCapture: boolean }
  const activeKey = 'rbs-booth-active'
  const rehearsalKey = 'rbs-booth-phone-verified'
  const themeKey = 'rbs-booth-pixel-theme'
  function pixelTheme(saved: unknown) { return saved === 'lab' || saved === 'arcade' ? 'lab' : 'tet' }
  function changeTheme(value: 'tet' | 'lab') {
    theme = value
    try { localStorage.setItem(themeKey, value) } catch { /* persistence is optional */ }
  }
  let currentView = $state<View>('setup')
  let locked = $state(false)
  let restoring = $state(false)
  let settings = $state<Readiness>()
  let verifiedPhone = $state(false)
  let busy = $state(false)
  let unlockPassword = $state('')
  let cameraId: string | undefined
  let idle: ReturnType<typeof setTimeout> | undefined
  let heading = $state<HTMLElement>()
  let gateHeading = $state<HTMLElement>()
  let privateContent = $state<HTMLElement>()
  let openCameraButton = $state<HTMLButtonElement>()
  const boothRequest = (path: string, method = 'GET') => request(path, { method, signal: AbortSignal.timeout(15000) })
  function remember(path = endpoint) {
    try { sessionStorage.setItem(activeKey, JSON.stringify({ path, slots, theme, frameId })) }
    catch { return false }
    return true
  }
  onMount(() => {
    try { theme = pixelTheme(localStorage.getItem(themeKey)) } catch { /* theme persistence is optional */ }
    try {
      const raw = sessionStorage.getItem(activeKey)
      verifiedPhone = sessionStorage.getItem(rehearsalKey) === 'yes'
      if (raw) {
        const saved = JSON.parse(raw)
        if ([2, 3, 4, 6].includes(saved.slots) && typeof saved.path === 'string' && (saved.path === '' || /^\/api\/booth\/drafts\/[A-Za-z0-9]+$/.test(saved.path))) {
          slots = saved.slots; theme = pixelTheme(saved.theme); frameId = frameById(saved.frameId)?.id; endpoint = saved.path; restoring = true; locked = true
        }
      }
    } catch { message = 'Không đọc được thông tin khôi phục trên máy này.' }
    void refreshReadiness()
  })
  async function refreshReadiness(showError = false) {
    try {
      settings = await (await boothRequest('/api/booth/ready')).json()
      return true
    } catch {
      settings = undefined
      if (showError) message = 'Chưa sẵn sàng. Kiểm tra dịch vụ booth hoặc đăng nhập lại rồi thử lại.'
      return false
    }
  }
  function markRehearsal(event: Event) {
    verifiedPhone = (event.currentTarget as HTMLInputElement).checked
    try { sessionStorage.setItem(rehearsalKey, verifiedPhone ? 'yes' : 'no') } catch { /* current tab state remains valid */ }
  }
  let slots = $state(4)
  let pinnedTotal = $state(0)
  const total = $derived(pinnedTotal || slots + 2)
  let writeEpoch = $state(0)
  let queue = Promise.resolve()
  const encoded = new WeakMap<HTMLCanvasElement, Promise<Blob>>()
  const persisted = new WeakSet<HTMLCanvasElement>()
  let candidate = $state<HTMLCanvasElement>()
  let candidateOperation = ''
  let candidateIndex = $state(0)
  let replacing = $state(false)
  let replacementUncertain = $state(false)
  function saveFrame(index: number, frame: HTMLCanvasElement, operation?: string) {
    const path = endpoint, epoch = writeEpoch
    if (!operation && persisted.has(frame)) return Promise.resolve()
    const job = queue.then(async () => {
      if (endpoint !== path || writeEpoch !== epoch) throw new Error('Capture ended')
      if (!operation && persisted.has(frame)) return
      let bytes = encoded.get(frame)
      if (!bytes) {
        bytes = encode(frame).catch(error => { encoded.delete(frame); throw error })
        encoded.set(frame, bytes)
      }
      const body = await bytes
      if (endpoint !== path || writeEpoch !== epoch) throw new Error('Capture ended')
      await request(`${path}/sources/${index}`, { method: 'PUT', body, signal: AbortSignal.timeout(15000), headers: {
        'Content-Type': 'image/jpeg', 'X-Capture-Epoch': String(epoch), ...(operation ? { 'X-Capture-Replacement': operation } : {}),
      } })
      persisted.add(frame)
    })
    queue = job.catch(() => {})
    return job
  }
  function discardCandidate() { candidate = undefined; retaking = false; review() }
  async function acceptCandidate() {
    if (!candidate || replacing || locked) return
    const frame = candidate, index = candidateIndex, path = endpoint
    replacing = true; message = ''
    try {
      await saveFrame(index, frame, candidateOperation)
      if (endpoint !== path) return
      frames[index] = frame
      candidate = undefined; replacementUncertain = false; retaking = false; review()
    } catch (error) {
      if (endpoint !== path) return
      replacementUncertain = !(error instanceof HttpError && error.status === 409)
      if (!replacementUncertain) {
        const status: DraftStatus | undefined = await boothRequest(endpoint).then(r => r.json()).catch(() => undefined)
        if (status?.claimed === 'phone' || status?.recoveryPending) { received(); return }
      }
      message = 'Chưa xác nhận được ảnh thay thế. Thử lại hoặc nhờ nhân viên.'
    } finally { replacing = false }
  }
  let theme = $state<Extract<CaptureTheme, 'tet' | 'lab'>>('tet')
  let frameId = $state<string>()
  let screen = $state<CaptureState>({ phase: 'opening' })
  let initialSent = $state(0)
  let handoffRevision = $state(0)
  let aspect = $state(16 / 9)
  let delivery = $state<Delivery>()
  let message = $state('')
  let printing = $state(false)
  let receipt = $state<PrintRequest>()
  let shot = $state(1)
  let retaking = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let frameCallback: number | undefined
  let captureAttempt = 0
  function cancelCapture() {
    captureAttempt++
    clearTimeout(timer)
    if (frameCallback !== undefined) video.cancelVideoFrameCallback(frameCallback)
    frameCallback = undefined
  }
  function nextMissing() {
    for (let index = 0; index < total; index++) if (!frames[index]) return index + 1
    return 0
  }
  let generation = 0
  let frames = $state<HTMLCanvasElement[]>([])
  let endpoint = $state('')
  let stream: MediaStream | undefined
  let linkField = $state<HTMLInputElement>()
  const video = document.createElement('video')
  video.muted = true; video.playsInline = true; video.autoplay = true
  video.setAttribute('aria-label', 'Camera trực tiếp')
  function showVideo(node: HTMLElement) { node.append(video); return () => { if (video.parentNode === node) video.remove() } }
  function stop() {
    generation++; cancelCapture()
    stream?.getTracks().forEach(track => track.stop()); stream = undefined; video.srcObject = null
  }
  onDestroy(() => { stop(); clearTimeout(idle) })
  $effect(() => {
    const target = locked ? gateHeading : heading
    target?.focus()
  })
  $effect(() => {
    const view = currentView
    const phase = view === 'capture' ? screen.phase : undefined
    if (!locked && (view === 'handoff' || view === 'compare' || view === 'edit' || view === 'delivery' || (view === 'capture' && phase !== 'countdown' && phase !== 'captured'))) {
      renewIdle()
      return () => clearTimeout(idle)
    }
  })
  function renewIdle() {
    if (locked || currentView === 'setup' || currentView === 'thanks') return
    clearTimeout(idle)
    idle = setTimeout(() => {
      if (currentView === 'capture' && (screen.phase === 'countdown' || screen.phase === 'captured')) return
      lock()
    }, 90000)
  }
  function lock() {
    clearTimeout(idle)
    for (const dialog of privateContent?.querySelectorAll<HTMLDialogElement>('dialog[open]') ?? []) dialog.close()
    if (currentView === 'capture' && !candidate) {
      const captured = screen.phase === 'captured'
      stop()
      if (nextMissing() === 0) {
        const preserve = retaking && !captured
        retaking = false
        review(preserve ? 'Chưa chụp lại được. Đã giữ bộ ảnh trước.' : '')
      } else {
        shot = nextMissing()
        screen = { phase: 'interrupted', cameraReady: false, saved: frames.filter(frame => persisted.has(frame)).length }
      }
    }
    locked = true
  }
  function review(problem = '') {
    stop(); message = problem; currentView = 'handoff'
  }
  async function begin() {
    if (busy) return
    busy = true; message = ''
    try {
      if (!await refreshReadiness(true)) return
      const draft = await (await request('/api/booth/drafts', { ...json({ slots, frameId, capture: true }), signal: AbortSignal.timeout(15000) })).json()
      const path = `/api/booth/drafts/${draft.id}`
      if (!remember(path)) {
        await boothRequest(path + '/close', 'POST')
        message = 'Trình duyệt không lưu được thông tin khôi phục. Chưa mở camera.'; return
      }
      pinnedTotal = draft.total; writeEpoch = draft.writeEpoch; endpoint = path
      void open()
    } catch { message = 'Chưa tạo được lượt chụp. Thử lại.' }
    finally { busy = false }
  }
  function ready() { screen = { phase: 'ready', total, shot, resuming: frames.length > 0 } }
  function interrupt(reconnect = false) {
    cancelCapture()
    const captured = screen.phase === 'captured'
    if (nextMissing() === 0) {
      const preserve = retaking && !captured
      retaking = false
      review(preserve ? 'Chưa chụp lại được. Đã giữ bộ ảnh trước.' : '')
    } else {
      if (reconnect) stop()
      shot = nextMissing()
      screen = { phase: 'interrupted', cameraReady: Boolean(stream?.active && !stream.getVideoTracks()[0].muted), saved: frames.filter(frame => persisted.has(frame)).length }
    }
  }
  function returning(event: PageTransitionEvent) {
    if (event.persisted && currentView !== 'setup' && currentView !== 'thanks') lock()
  }
  function checkVisibility() {
    if (currentView === 'capture' && document.hidden && ['countdown', 'captured'].includes(screen.phase)) interrupt()
    if (!document.hidden && currentView === 'delivery' && !locked) void refreshPrint()
  }
  function updateAspect() {
    if (video.videoWidth && video.videoHeight) aspect = video.videoWidth / video.videoHeight
  }
  video.addEventListener('resize', updateAspect)
  async function open() {
    stop(); const attempt = generation
    currentView = 'capture'; screen = { phase: 'opening' }
    try {
      const camera = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 1280 }, height: { ideal: 720 } } })
      if (generation !== attempt) { camera.getTracks().forEach(track => track.stop()); return }
      stream = camera; video.srcObject = camera
      const track = camera.getVideoTracks()[0]
      track.addEventListener('ended', () => {
        if (generation !== attempt) return
        stop()
        interrupt()
      }, { once: true })
      track.addEventListener('mute', () => {
        if (generation === attempt && ['countdown', 'captured'].includes(screen.phase)) interrupt()
      })
      track.addEventListener('unmute', () => {
        if (generation === attempt && screen.phase === 'interrupted') screen = { ...screen, cameraReady: true }
      })
      await video.play()
      if (generation !== attempt) return
      updateAspect()
      const nextCamera = track.getSettings().deviceId
      const changed = cameraId !== undefined && cameraId !== nextCamera
      cameraId = nextCamera
      if (retaking && !changed) count()
      else {
        if (changed) message = 'Nguồn camera đã đổi. Kiểm tra mọi người đều trong khung rồi tiếp tục.'
        ready()
      }
    } catch {
      if (generation !== attempt) return
      stop()
      if (retaking) { retaking = false; review('Không mở được camera. Đã giữ bộ ảnh trước.') }
      else screen = { phase: 'camera-error', message: 'Không mở được camera. Kiểm tra quyền và kết nối rồi thử lại.', retryable: true }
    }
  }
  function count() {
    if (!stream?.active || stream.getVideoTracks()[0].muted || document.hidden) { interrupt(); return }
    const until = performance.now() + 5000, expires = until + 100
    const source = stream, attempt = ++captureAttempt, index = shot - 1
    const valid = () => attempt === captureAttempt && source === stream && source.active && !source.getVideoTracks()[0].muted && !document.hidden
    const step = () => {
      const left = until - performance.now()
      if (attempt !== captureAttempt) return
      if (!valid()) { interrupt(); return }
      if (left > 0) {
        const seconds = Math.ceil(left / 1000)
        if (screen.phase !== 'countdown' || screen.seconds !== seconds) screen = { phase: 'countdown', seconds, shot, total }
        timer = setTimeout(step, Math.min(100, left)); return
      }
      if (typeof video.requestVideoFrameCallback !== 'function' || performance.now() >= expires) { interrupt(true); return }
      timer = setTimeout(() => { if (attempt === captureAttempt) interrupt(true) }, expires - performance.now())
      const receiveFrame: VideoFrameRequestCallback = (now, info) => {
        if (attempt !== captureAttempt) return
        frameCallback = undefined
        if (!valid() || now > expires) return
        if (info.presentationTime < until) { frameCallback = video.requestVideoFrameCallback(receiveFrame); return }
        cancelCapture()
        let frame: HTMLCanvasElement
        try { frame = captureShot(video) } catch { interrupt(true); return }
        if (retaking && writeEpoch) {
          stop(); candidateOperation = crypto.randomUUID(); candidateIndex = index; candidate = frame; replacementUncertain = false; currentView = 'compare'; return
        }
        frames[index] = frame
        if (writeEpoch) void saveFrame(index, frame).catch(() => {})
        screen = { phase: 'captured', shot, total }
        timer = setTimeout(() => {
          shot = nextMissing()
          if (!shot) review()
          else count()
        }, 450)
      }
      frameCallback = video.requestVideoFrameCallback(receiveFrame)
    }
    step()
  }
  function reset() {
    stop(); clearTimeout(idle)
    if (endpoint) clearEditDraft(endpoint)
    try { sessionStorage.removeItem(activeKey) } catch { /* no persisted state available */ }
    frames = []; shot = 1; retaking = false; cameraId = undefined; endpoint = ''; initialSent = 0
    delivery = undefined; receipt = undefined; message = ''; currentView = 'setup'; locked = false; restoring = false
    slots = 4; frameId = undefined; pinnedTotal = 0; writeEpoch = 0; candidate = undefined; replacementUncertain = false; queue = Promise.resolve()
  }
  function received() {
    reset(); currentView = 'thanks'
    timer = setTimeout(reset, 3000)
  }
  function trackDraft(path: string) { endpoint = path; initialSent = 0; remember(path) }
  function showDelivery(result: Delivery, path: string) {
    if (path !== endpoint || (!restoring && currentView !== 'edit')) return
    delivery = result; frames = []; currentView = 'delivery'; message = ''
    void refreshPrint()
  }
  async function restore(event: SubmitEvent) {
    event.preventDefault()
    if (busy) return
    busy = true; message = ''
    try {
      await request('/api/login', { ...json({ password: unlockPassword }), signal: AbortSignal.timeout(15000) })
      unlockPassword = ''
      if ((event.submitter as HTMLButtonElement | null)?.value === 'end') { busy = false; await endPrivate(); return }
      if (!await refreshReadiness(true)) return
      if (!restoring) { locked = false; return }
      if (!endpoint) { message = 'Các tấm chưa gửi chỉ ở bộ nhớ của trang cũ. Hãy kết thúc lượt này trước khi mời nhóm mới.'; return }
      const status: DraftStatus = await (await boothRequest(endpoint)).json()
      if (status.claimed === 'phone' || status.recoveryPending) { received(); return }
      if (status.delivery) { showDelivery(status.delivery, endpoint); locked = restoring = false; return }
      let indices = Array.from({ length: status.uploaded }, (_, index) => index)
      if (!status.claimed) {
        const recovered = await (await boothRequest(endpoint + '/resume-capture', 'POST')).json()
        writeEpoch = recovered.writeEpoch; indices = recovered.savedIndices
      }
      slots = status.slots; pinnedTotal = status.total; initialSent = indices.length; frameId = status.frameId
      const restored: HTMLCanvasElement[] = []
      for (const i of indices) {
        const response = await boothRequest(endpoint + '/sources/' + i)
        const image = await createImageBitmap(await response.blob())
        try {
          const canvas = document.createElement('canvas')
          canvas.width = image.width; canvas.height = image.height
          canvas.getContext('2d')!.drawImage(image, 0, 0)
          restored[i] = canvas
          persisted.add(canvas)
        } finally { image.close() }
      }
      frames = restored; locked = restoring = false
      shot = nextMissing()
      if (shot) void open()
      else currentView = status.claimed === 'pc' ? 'edit' : 'handoff'
    } catch (error) {
      message = error instanceof HttpError && error.status === 401 ? 'Mật khẩu vận hành không đúng.' : error instanceof HttpError && error.status === 404 ? 'Phiên cũ không còn mở được. Kết thúc lượt để đón nhóm mới.' : 'Chưa khôi phục được lượt. Kiểm tra kết nối hoặc nhờ nhân viên.'
    } finally { busy = false }
  }
  async function endPrivate(confirmed = false) {
    if (busy || printing || (!confirmed && !window.confirm('Kết thúc lượt này? Ảnh đã lưu vẫn được giữ; lượt đang dở sẽ không tự phát link.'))) return
    busy = true
    try {
      if (endpoint && !delivery) {
        try { await boothRequest(endpoint + '/close', 'POST') }
        catch (error) {
          if (!(error instanceof HttpError)) throw error
          if (error.status !== 404) {
            if (error.status !== 409) throw error
            const status: DraftStatus = await (await boothRequest(endpoint)).json()
            if (status.claimed === 'phone' || status.recoveryPending) { received(); return }
            if (!status.delivery && !status.hasFinal) throw error
          }
        }
      }
      reset()
    } catch { message = 'Chưa xác nhận được việc kết thúc. Màn đã khóa; thử lại hoặc nhờ nhân viên.'; lock() }
    finally { busy = false }
  }
  async function refreshPrint() {
    const path = endpoint
    if (!path || printing) return
    await refreshReadiness()
    try {
      const result = await boothRequest(path + '/print-requests')
      const next = result.status === 204 ? undefined : await result.json() as PrintRequest
      if (path === endpoint && !printing) receipt = next
    } catch { /* download remains usable without the print queue */ }
  }
  async function print() {
    if (printing || receipt) return
    printing = true; message = ''
    try { receipt = await (await boothRequest(endpoint + '/print-requests', 'POST')).json() }
    catch (error) {
      if (error instanceof HttpError && error.status === 409) await refreshReadiness()
      message = settings?.printAccepting === false ? 'Quầy đã tạm dừng nhận yêu cầu in. Bạn vẫn có thể tải ảnh.' : 'Chưa xác nhận được yêu cầu. Kiểm tra trạng thái trước khi gửi lại.'
    } finally { printing = false }
  }
  function act(action: CaptureAction) {
    switch (action.type) {
      case 'start':
        if (screen.phase === 'ready' || (screen.phase === 'interrupted' && screen.cameraReady)) { message = ''; count() }
        break
      case 'retry-camera': void open(); break
      case 'cancel-countdown':
        cancelCapture()
        if (retaking) { retaking = false; review() } else ready()
        break
      case 'back':
        if (retaking) { retaking = false; review('Đã hủy chụp lại. Bộ ảnh trước vẫn còn.'); return }
        if (frames.length > 0 && !window.confirm('Kết thúc lượt này và quay lại màn mở booth?')) return
        void endPrivate(true); break
    }
  }
  async function selectLink() {
    message = 'Chỉ sao chép link nếu đây là máy riêng. Ở booth, hãy quét mã.'
    await tick(); linkField?.focus(); linkField?.select()
  }
</script>

<svelte:document onvisibilitychange={checkVisibility} />
<svelte:window onpageshow={returning} />

{#if locked}
  <main class="panel narrow pixel-skin" data-theme={theme}>
    <h1 tabindex="-1" bind:this={gateHeading}>Lượt đang khóa</h1>
    <p>Ảnh và mã nhận đã được che. Nhờ nhân viên xác minh đúng nhóm trước khi mở lại.</p>
    <form onsubmit={restore}>
      <label>Mật khẩu nhân viên vận hành <input type="password" autocomplete="current-password" required bind:value={unlockPassword} /></label>
      <div class="actions"><button class="primary" disabled={busy}>{busy ? 'Đang kiểm tra…' : 'Mở lại lượt'}</button>
      <button value="end" disabled={busy || printing}>Kết thúc lượt đã khóa</button></div>
    </form>
    {#if message}<p role="status">{message}</p>{/if}
  </main>
{/if}
<div class="pixel-skin booth-skin" data-theme={theme} data-view={currentView} hidden={locked} inert={locked} bind:this={privateContent} onpointerdown={renewIdle} onkeydown={renewIdle} role="presentation">
{#if currentView === 'setup'}
  <PixelLobby {theme} {slots} {frameId} shortCapture={settings?.shortCapture} onTheme={changeTheme} onSlots={value => { slots = value; frameId = undefined }} onFrame={frame => { slots = frame.slots.length; frameId = frame.id }}>
    {#snippet start()}
      <p class="setup-note">Chỉ mở camera khi mọi người trong khung đồng ý và sẵn sàng.</p>
      {#if !locked && message}<p role="alert">{message}</p>{/if}
      <div class="setup-actions">
        <button class="primary" bind:this={openCameraButton} disabled={busy} onclick={begin}>{busy ? 'Đang kiểm tra…' : 'Mở camera'}</button>
        {#if frameId}<button type="button" onclick={async () => { frameId = undefined; await tick(); openCameraButton?.focus() }}>Dùng dải ảnh cơ bản</button>{/if}
      </div>
      <details><summary>Cách nhận ảnh và quyền từ chối</summary><p>Link thành phẩm dùng được 7 ngày nếu dịch vụ nhận ảnh còn mở. Hết hạn link không xóa ảnh gốc. Đừng chia sẻ QR riêng của nhóm. Nếu không muốn chụp hoặc cần hỗ trợ, báo nhân viên trước khi mở camera.</p></details>
      {#if settings?.phoneLocal}<p class="muted setup-note">Chế độ thử tại máy. Điện thoại không mở được QR.</p>
      {:else if settings}<details><summary>Kiểm tra QR tại sự kiện</summary><label><input type="checkbox" checked={verifiedPhone} onchange={markRehearsal} /> Nhân viên đã thử nhận và tải ảnh bằng điện thoại trên mạng sự kiện</label></details>{/if}
    {/snippet}
  </PixelLobby>
{:else if currentView === 'handoff'}
  {#key handoffRevision}
  <Handoff {frames} {slots} {frameId} {message} {initialSent} {verifiedPhone} persistFrame={writeEpoch ? saveFrame : undefined} initialEndpoint={endpoint} onDraft={trackDraft} onClose={reset} onPhone={received}
    onPC={path => { endpoint = path; message = ''; currentView = 'edit' }}
    onRetake={index => {
      if (currentView !== 'handoff') return
      if (locked) { handoffRevision++; message = 'Lượt đã khóa. Bộ ảnh cũ vẫn còn; chỉ chụp lại sau khi nhân viên mở lượt.'; return }
      shot = index + 1; retaking = true; void open()
    }} />
  {/key}
  <div class="privacy-actions"><button onclick={lock}>Khóa lượt</button></div>
{:else if currentView === 'thanks'}
  <main class="thanks" data-theme={theme} role="status">
    <div><strong>RBS / PHOTOBOOTH</strong><h1>Cảm ơn bạn đã ghé RBS!</h1>
      <p>Bạn có thể tiếp tục chỉnh ảnh trên điện thoại.</p></div>
  </main>
{:else if currentView === 'edit'}
  <Finish sources={frames} {slots} {frameId} {endpoint} onExit={() => endPrivate()} done={showDelivery} />
  <div class="privacy-actions"><button onclick={lock}>Khóa lượt</button></div>
{:else if currentView === 'delivery' && delivery}
  <main class="panel narrow"><h1 tabindex="-1" bind:this={heading}>Quét QR nhận ảnh</h1>
    <img class="qr" width="256" height="256" alt="QR nhận ảnh" src={'data:image/png;base64,' + delivery.qr}>
    <label>Link riêng <input readonly bind:this={linkField} value={delivery.url}></label>
    <p>Hạn tải: <time datetime={delivery.expiresAt}>{new Date(delivery.expiresAt).toLocaleString('vi-VN')}</time>.</p>
    <div class="actions">
      <a class="button" href={endpoint + '/download'} download>Tải ảnh</a>
      {#if settings?.printAccepting && !receipt}<button onclick={print} disabled={printing}>Yêu cầu in</button>{/if}
      <button onclick={selectLink}>Chọn link</button><button onclick={lock}>Khóa lượt</button><button class="primary" disabled={printing} onclick={reset}>Kết thúc lượt</button>
    </div>
    <p role="status">{receipt ? stateLabel[receipt.status] : settings?.printAccepting === false ? 'Quầy tạm dừng nhận in.' : ''}</p>
    {#if receipt || settings?.printAccepting}<button onclick={refreshPrint} disabled={printing}>Cập nhật trạng thái in</button>{/if}
    <p role="status">{message}</p>
  </main>
{:else if candidate}
  <main class="panel retake-panel">
    <h1>Chọn ảnh cho tấm {candidateIndex + 1}</h1>
    <div class="retake-comparison">
      <figure><figcaption>Ảnh cũ</figcaption>
        <img class="photo" src={frames[candidateIndex].toDataURL('image/jpeg')} alt="Ảnh cũ" />
        <button disabled={replacing || replacementUncertain} onclick={discardCandidate}>Giữ ảnh cũ</button>
      </figure>
      <figure><figcaption>Ảnh mới</figcaption>
        <img class="photo" src={candidate.toDataURL('image/jpeg')} alt="Ảnh mới" />
        <button class="primary" disabled={replacing} onclick={acceptCandidate}>{replacementUncertain ? 'Thử xác nhận lại' : 'Dùng ảnh mới'}</button>
      </figure>
    </div>
    <div class="actions"><button disabled={replacing} onclick={lock}>Khóa lượt</button></div>
    {#if message}<p role="alert">{message}</p>{/if}
  </main>
{:else}
  <CaptureScreen state={screen} {theme} previewAspect={aspect} onAction={act}>
    {#snippet preview()}<div class="video" {@attach showVideo}></div>{/snippet}
  </CaptureScreen>
  <div class="recovery">
    {#if message}<p role="status">{message}</p>{/if}
    {#if screen.phase === 'interrupted' && !screen.cameraReady}<button onclick={open}>Kết nối lại camera</button>{/if}
    {#if screen.phase !== 'countdown' && screen.phase !== 'captured'}<button onclick={lock}>Khóa lượt</button>{/if}
  </div>
{/if}
</div>

<style>
  .booth-skin:not([hidden]) { min-height:100dvh; display:flow-root; background:var(--pixel-bg); color:var(--fg); }
  .booth-skin[data-view='edit']:not([hidden]) { background:var(--surface); }
  .panel.pixel-skin { color:var(--fg); }
  summary { cursor:pointer; min-height:44px; padding-block:.65rem }
  .setup-note { margin:.55rem 0; font-size:.875rem; }
  .setup-actions { display:flex; gap:.5rem; flex-wrap:wrap; margin:.75rem 0 .35rem; }
  .setup-actions .primary { flex:1 1 100%; }
  .retake-panel { max-width:58rem; }
  .retake-comparison { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:clamp(.45rem,2vw,1rem); }
  .retake-comparison figure { margin:0; padding:clamp(.4rem,1.5vw,.85rem); border:1px solid var(--border); background:var(--input); display:grid; grid-template-rows:auto 1fr auto; align-items:center; }
  .retake-comparison figcaption { font-weight:700; }
  .retake-comparison :is(.photo,button) { width:100%; }
  .retake-comparison .photo { max-height:46dvh; }
  .privacy-actions { display:flex; justify-content:center; padding:0 1rem 1rem }
  .video { width: 100%; height: 100%; }
  .thanks { display:grid; place-items:center; text-align:center; min-height:100dvh; padding:2rem; background:var(--surface); color:var(--fg); font-family:var(--brand-font) }
  .thanks strong { color:var(--action); letter-spacing:.12em }
  .thanks h1 { font-size:clamp(2.5rem,6vw,5rem) }
  .video :global(video) { display: block; width: 100%; height: 100%; object-fit: contain; }
  .recovery { position:fixed; z-index:3; inset-block-start:max(3.3rem,env(safe-area-inset-top)); inset-inline-end:max(.75rem,env(safe-area-inset-right)); display:flex; flex-wrap:wrap; gap:.5rem; max-width:min(26rem,calc(100% - 1.5rem)); justify-content:end }
  .recovery p { margin:0; padding:.5rem; background:var(--panel); border-radius:.5rem }
  .recovery button { min-height:48px }
</style>
