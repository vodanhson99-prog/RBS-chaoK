import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import CaptureScreen from '../capture/CaptureScreen'
import type { CaptureState, CaptureAction, CaptureTheme } from '../capture/types'
import { HttpError, json, request, stateLabel, type Delivery, type PrintRequest } from './http'
import { clearEditDraft } from './editDraft'
import { captureShot, composeFrame, composeStrip, encode } from './photos'
import Finish from './Finish'
import PixelLobby from './PixelLobby'
import { frameById } from './frames'
import './Booth.css'
import { useSGesture } from './useSGesture'
import DitherTransition, { browserNavigate } from './DitherTransition'

type View = 'setup' | 'capture' | 'compare' | 'handoff' | 'thanks' | 'edit' | 'delivery'
type DraftStatus = { claimed: 'phone' | 'pc' | null; uploaded: number; slots: number; total: number; writeEpoch: number; frameId?: string; hasFinal: boolean; recoveryPending: boolean; delivery?: Delivery }
type Readiness = { phoneLocal: boolean; printAccepting: boolean; welcomeEnabled?: boolean; captureInterval?: number; captureTrigger?: number }

function createBooth(render: () => void) {
  const initial = { currentView: 'setup' as View,
    locked: false,
    restoring: false,
    settings: undefined as Readiness | undefined,
    verifiedPhone: false,
    busy: false,
    unlockPassword: '',
    heading: undefined as HTMLElement | undefined,
    gateHeading: undefined as HTMLElement | undefined,
    privateContent: undefined as HTMLElement | undefined,
    openCameraButton: undefined as HTMLButtonElement | undefined,
    slots: 4,
    pinnedTotal: 0,
    writeEpoch: 0,
    candidate: undefined as HTMLCanvasElement | undefined,
    candidateIndex: 0,
    replacing: false,
    replacementUncertain: false,
    theme: 'tet' as Extract<CaptureTheme, 'tet' | 'lab'>,
    frameId: undefined as string | undefined,
    screen: { phase: 'opening' } as CaptureState,
    initialSent: 0,
    handoffRevision: 0,
    aspect: 16 / 9,
    delivery: undefined as Delivery | undefined,
    message: '',
    printing: false,
    finalizing: false,
    resultUrl: '',
    resultDeadline: 0,
    resultWarning: false,
    interval: 5,
    remoteBaseline: undefined as number | undefined,
    receipt: undefined as PrintRequest | undefined,
    shot: 1,
    frames: [] as HTMLCanvasElement[],
    endpoint: '',
    linkField: undefined as HTMLInputElement | undefined }
  const refs: Record<string, true> = { heading: true, gateHeading: true, privateContent: true, openCameraButton: true, linkField: true }
  const s = new Proxy(initial, { set(target, key, value) { const changed = Reflect.get(target, key) !== value; Reflect.set(target, key, value); if (changed && !refs[String(key)]) render(); return true } }) as typeof initial & { readonly total: number }
  Object.defineProperty(s, 'total', { get: () => s.pinnedTotal || s.slots })















  const activeKey = 'rbs-booth-active'
  const rehearsalKey = 'rbs-booth-phone-verified'
  const themeKey = 'rbs-booth-pixel-theme'
  function pixelTheme(saved: unknown) { return saved === 'lab' || saved === 'arcade' ? 'lab' : 'tet' }
  function changeTheme(value: 'tet' | 'lab') {
    s.theme = value
    try { localStorage.setItem(themeKey, value) } catch { /* persistence is optional */ }
  }







  let cameraId: string | undefined
  let idle: ReturnType<typeof setTimeout> | undefined




  const boothRequest = (path: string, method = 'GET') => request(path, { method, signal: AbortSignal.timeout(15000) })
  function remember(path = s.endpoint) {
    try { sessionStorage.setItem(activeKey, JSON.stringify({ path, slots: s.slots, theme: s.theme, frameId: s.frameId })) }
    catch { return false }
    return true
  }
  function mount() {
    video.addEventListener('resize', updateAspect)
    try { s.theme = pixelTheme(localStorage.getItem(themeKey)) } catch { /* theme persistence is optional */ }
    try {
      const raw = sessionStorage.getItem(activeKey)
      s.verifiedPhone = sessionStorage.getItem(rehearsalKey) === 'yes'
      if (raw) {
        const saved = JSON.parse(raw)
        if ([2, 3, 4, 6].includes(saved.slots) && typeof saved.path === 'string' && (saved.path === '' || /^\/api\/booth\/drafts\/[A-Za-z0-9]+$/.test(saved.path))) {
          s.slots = saved.slots; s.theme = pixelTheme(saved.theme); s.frameId = frameById(saved.frameId)?.id; s.endpoint = saved.path; s.restoring = true; s.locked = true
        }
      }
    } catch { s.message = 'Không đọc được thông tin khôi phục trên máy này.' }
    void refreshReadiness()
  }
  async function refreshReadiness(showError = false) {
    try {
      s.settings = await (await boothRequest('/api/booth/ready')).json()
      return true
    } catch {
      s.settings = undefined
      if (showError) s.message = 'Chưa sẵn sàng. Kiểm tra dịch vụ booth hoặc đăng nhập lại rồi thử lại.'
      return false
    }
  }
  function markRehearsal(event: React.ChangeEvent<HTMLInputElement>) {
    s.verifiedPhone = (event.currentTarget as HTMLInputElement).checked
    try { sessionStorage.setItem(rehearsalKey, s.verifiedPhone ? 'yes' : 'no') } catch { /* current tab state remains valid */ }
  }




  let queue = Promise.resolve()
  const encoded = new WeakMap<HTMLCanvasElement, Promise<Blob>>()
  const persisted = new WeakSet<HTMLCanvasElement>()

  let candidateOperation = ''



  function saveFrame(index: number, frame: HTMLCanvasElement, operation?: string) {
    const path = s.endpoint, epoch = s.writeEpoch
    if (!operation && persisted.has(frame)) return Promise.resolve()
    const job = queue.then(async () => {
      if (s.endpoint !== path || s.writeEpoch !== epoch) throw new Error('Capture ended')
      if (!operation && persisted.has(frame)) return
      let bytes = encoded.get(frame)
      if (!bytes) {
        bytes = encode(frame).catch(error => { encoded.delete(frame); throw error })
        encoded.set(frame, bytes)
      }
      const body = await bytes
      if (s.endpoint !== path || s.writeEpoch !== epoch) throw new Error('Capture ended')
      await request(`${path}/sources/${index}`, { method: 'PUT', body, signal: AbortSignal.timeout(15000), headers: {
        'Content-Type': 'image/jpeg', 'X-Capture-Epoch': String(epoch), ...(operation ? { 'X-Capture-Replacement': operation } : {}),
      } })
      persisted.add(frame)
    })
    queue = job.catch(() => {})
    return job
  }
  function discardCandidate() { s.candidate = undefined; retaking = false; review() }
  async function acceptCandidate() {
    if (!s.candidate || s.replacing || s.locked) return
    const frame = s.candidate, index = s.candidateIndex, path = s.endpoint
    s.replacing = true; s.message = ''
    try {
      await saveFrame(index, frame, candidateOperation)
      if (s.endpoint !== path) return
      s.frames[index] = frame
      s.candidate = undefined; s.replacementUncertain = false; retaking = false; review()
    } catch (error) {
      if (s.endpoint !== path) return
      s.replacementUncertain = !(error instanceof HttpError && error.status === 409)
      if (!s.replacementUncertain) {
        const status: DraftStatus | undefined = await boothRequest(s.endpoint).then(r => r.json()).catch(() => undefined)
        if (status?.claimed === 'phone' || status?.recoveryPending) { received(); return }
      }
      s.message = 'Chưa xác nhận được ảnh thay thế. Thử lại hoặc nhờ nhân viên.'
    } finally { s.replacing = false }
  }











  let retaking = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let frameCallback: number | undefined
  let captureAttempt = 0
  let unsaved: { index: number; frame: HTMLCanvasElement } | undefined
  function cancelCapture() {
    captureAttempt++
    clearTimeout(timer)
    if (frameCallback !== undefined) video.cancelVideoFrameCallback(frameCallback)
    frameCallback = undefined
  }
  function nextMissing() {
    for (let index = 0; index < s.total; index++) if (!s.frames[index]) return index + 1
    return 0
  }
  let generation = 0


  let stream: MediaStream | undefined

  const video = document.createElement('video')
  video.muted = true; video.playsInline = true; video.autoplay = true
  video.setAttribute('aria-label', 'Camera trực tiếp')
  function showVideo(node: HTMLDivElement | null) { if (node) node.append(video); else video.remove() }
  function stop() {
    generation++; cancelCapture()
    stream?.getTracks().forEach(track => track.stop()); stream = undefined; video.srcObject = null
  }


  function renewIdle() {
    if (s.locked || s.currentView === 'setup' || s.currentView === 'thanks') return
    clearTimeout(idle)
    idle = setTimeout(() => {
      if (s.currentView === 'capture' && (s.screen.phase === 'countdown' || s.screen.phase === 'captured')) return
      lock()
    }, 90000)
  }
  function lock() {
    clearTimeout(idle)
    for (const dialog of s.privateContent?.querySelectorAll<HTMLDialogElement>('dialog[open]') ?? []) dialog.close()
    s.locked = true
    if (s.currentView === 'capture' && !s.candidate) {
      const captured = s.screen.phase === 'captured'
      stop()
      if (nextMissing() === 0) {
        const preserve = retaking && !captured
        retaking = false
        review(preserve ? 'Chưa chụp lại được. Đã giữ bộ ảnh trước.' : '')
      } else {
        s.shot = nextMissing()
        s.screen = { phase: 'interrupted', cameraReady: false, saved: s.frames.filter(frame => persisted.has(frame)).length }
      }
    }
  }
  function review(problem = '') {
    stop(); s.message = problem; s.currentView = 'handoff'
    void finalize()
  }
  async function begin(frame: NonNullable<ReturnType<typeof frameById>>) {
    if (s.busy) return
    s.busy = true; s.message = ''; s.frameId = frame.id; s.slots = frame.slots.length
    if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.().catch(() => {})
    try {
      if (!await refreshReadiness(true)) return
      s.interval = s.settings?.captureInterval === 15 ? 15 : 5
      const draft = await (await request('/api/booth/drafts', { ...json({ slots: s.slots, frameId: s.frameId, capture: true, exact: true }), signal: AbortSignal.timeout(15000) })).json()
      const path = `/api/booth/drafts/${draft.id}`
      if (!remember(path)) {
        await boothRequest(path + '/close', 'POST')
        s.message = 'Trình duyệt không lưu được thông tin khôi phục. Chưa mở camera.'; return
      }
      s.pinnedTotal = draft.total; s.writeEpoch = draft.writeEpoch; s.endpoint = path
      void open()
    } catch { s.message = 'Chưa tạo được lượt chụp. Thử lại.' }
    finally {
      s.busy = false
      if (s.currentView === 'setup' && document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    }
  }
  function ready() { s.screen = { phase: 'ready', total: s.total, shot: s.shot, resuming: s.frames.length > 0 } }
  function interrupt(reconnect = false) {
    cancelCapture()
    const captured = s.screen.phase === 'captured'
    if (nextMissing() === 0) {
      const preserve = retaking && !captured
      retaking = false
      review(preserve ? 'Chưa chụp lại được. Đã giữ bộ ảnh trước.' : '')
    } else {
      if (reconnect) stop()
      s.shot = nextMissing()
      s.screen = { phase: 'interrupted', cameraReady: Boolean(stream?.active && !stream.getVideoTracks()[0].muted), saved: s.frames.filter(frame => persisted.has(frame)).length }
    }
  }
  function returning(event: PageTransitionEvent) {
    if (event.persisted && s.currentView !== 'setup' && s.currentView !== 'thanks') lock()
  }
  function checkVisibility() {
    if (s.currentView === 'capture' && document.hidden && ['countdown', 'captured'].includes(s.screen.phase)) interrupt()
    if (!document.hidden && s.currentView === 'delivery' && !s.locked) void refreshPrint()
  }
  function updateAspect() {
    if (video.videoWidth && video.videoHeight) s.aspect = video.videoWidth / video.videoHeight
  }
  async function open() {
    stop(); const attempt = generation
    s.currentView = 'capture'; s.screen = { phase: 'opening' }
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
        if (generation === attempt && ['countdown', 'captured'].includes(s.screen.phase)) interrupt()
      })
      track.addEventListener('unmute', () => {
        if (generation === attempt && s.screen.phase === 'interrupted') s.screen = { ...s.screen, cameraReady: true }
      })
      await video.play()
      if (generation !== attempt) return
      updateAspect()
      const settings: Readiness | undefined = await request('/api/booth/ready', { signal: AbortSignal.timeout(1500) }).then(response => response.json()).catch(() => undefined)
      if (generation !== attempt) return
      s.remoteBaseline = settings?.captureTrigger
      const nextCamera = track.getSettings().deviceId
      const changed = cameraId !== undefined && cameraId !== nextCamera
      cameraId = nextCamera
      if (retaking && !changed) count()
      else {
        if (changed) s.message = 'Nguồn camera đã đổi. Kiểm tra mọi người đều trong khung rồi tiếp tục.'
        ready()
      }
    } catch {
      if (generation !== attempt) return
      stop()
      if (retaking) { retaking = false; review('Không mở được camera. Đã giữ bộ ảnh trước.') }
      else s.screen = { phase: 'camera-error', message: 'Không mở được camera. Kiểm tra quyền và kết nối rồi thử lại.', retryable: true }
    }
  }
  function count() {
    if (!stream?.active || stream.getVideoTracks()[0].muted || document.hidden) { interrupt(); return }
    const until = performance.now() + (s.shot === 1 || retaking ? 5 : s.interval) * 1000, expires = until + 100
    const source = stream, attempt = ++captureAttempt, index = s.shot - 1
    const valid = () => attempt === captureAttempt && source === stream && source.active && !source.getVideoTracks()[0].muted && !document.hidden
    const step = () => {
      const left = until - performance.now()
      if (attempt !== captureAttempt) return
      if (!valid()) { interrupt(); return }
      if (left > 0) {
        const seconds = Math.ceil(left / 1000)
        if (s.screen.phase !== 'countdown' || s.screen.seconds !== seconds) s.screen = { phase: 'countdown', seconds, shot: s.shot, total: s.total }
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
        if (retaking && s.writeEpoch) {
          stop(); candidateOperation = crypto.randomUUID(); s.candidateIndex = index; s.candidate = frame; s.replacementUncertain = false; s.currentView = 'compare'; return
        }
        void storeShot(index, frame)
      }
      frameCallback = video.requestVideoFrameCallback(receiveFrame)
    }
    step()
  }
  async function storeShot(index: number, frame: HTMLCanvasElement) {
    const attempt = captureAttempt, path = s.endpoint
    unsaved = { index, frame }; s.screen = { phase: 'captured', shot: s.shot, total: s.total }
    try { await saveFrame(index, frame) }
    catch {
      if (attempt === captureAttempt && path === s.endpoint) {
        interrupt(); s.message = 'Chưa lưu được tấm này. Thử lại để gửi ảnh đã chụp.'
      }
      return
    }
    if (path !== s.endpoint) return
    s.frames[index] = frame; unsaved = undefined
    if (attempt !== captureAttempt) {
      if (s.currentView === 'capture') interrupt()
      return
    }
    timer = setTimeout(() => {
      s.shot = nextMissing()
      if (!s.shot) review()
      else count()
    }, 450)
  }
  function reset() {
    stop(); clearTimeout(idle)
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    if (s.endpoint) clearEditDraft(s.endpoint)
    if (s.resultUrl) URL.revokeObjectURL(s.resultUrl)
    s.resultUrl = ''; finalBlob = undefined; s.resultDeadline = 0; s.resultWarning = false
    try { sessionStorage.removeItem(activeKey) } catch { /* no persisted state available */ }
    unsaved = undefined; s.frames = []; s.shot = 1; retaking = false; cameraId = undefined; s.endpoint = ''; s.initialSent = 0
    s.delivery = undefined; s.receipt = undefined; s.message = ''; s.currentView = 'setup'; s.locked = false; s.restoring = false
    s.slots = 4; s.frameId = undefined; s.pinnedTotal = 0; s.writeEpoch = 0; s.candidate = undefined; s.replacementUncertain = false; queue = Promise.resolve()
  }
  function received() {
    reset(); s.currentView = 'thanks'
    timer = setTimeout(reset, 3000)
  }
  function trackDraft(path: string) { s.endpoint = path; s.initialSent = 0; remember(path) }
  function showDelivery(result: Delivery, path: string) {
    if (path !== s.endpoint) return
    s.delivery = result; s.frames = []; s.currentView = 'delivery'; s.message = ''
    s.resultDeadline = Date.now() + 60000; s.resultWarning = false
    void refreshPrint()
  }
  let finalBlob: Blob | undefined
  async function finalize() {
    if (s.finalizing || s.locked) return
    s.finalizing = true; s.message = ''
    const path = s.endpoint
    try {
      const status: DraftStatus = await (await boothRequest(path)).json()
      if (status.claimed === 'phone' || status.recoveryPending) { received(); return }
      if (status.delivery) { showDelivery(status.delivery, path); return }
      await Promise.all(s.frames.map((frame, index) => saveFrame(index, frame)))
      if (!finalBlob) {
        const order = Array.from({ length: s.slots }, (_, index) => index)
        const render = (index: number, width: number, height: number) => {
          const source = s.frames[index], canvas = document.createElement('canvas')
          canvas.width = width; canvas.height = height
          const scale = Math.min(width / source.width, height / source.height)
          const w = source.width * scale, h = source.height * scale
          const ctx = canvas.getContext('2d')!
          ctx.fillStyle = '#171924'; ctx.fillRect(0, 0, width, height)
          ctx.drawImage(source, (width - w) / 2, (height - h) / 2, w, h)
          return canvas
        }
        const frame = frameById(s.frameId)
        finalBlob = frame ? await composeFrame(order, frame, render) : await composeStrip(order, s.frames[0], render)
        s.resultUrl = URL.createObjectURL(finalBlob)
      }
      if (!status.claimed) await boothRequest(path + '/claim', 'POST')
      const response = status.hasFinal ? await boothRequest(path + '/resume-final', 'POST') : await request(path + '/final', {
        method: 'PUT', body: finalBlob, signal: AbortSignal.timeout(60000), headers: { 'Content-Type': 'image/jpeg' },
      })
      showDelivery(await response.json(), path)
    } catch {
      s.message = s.resultUrl ? 'Chưa tạo được mã QR. Ảnh đã ghép vẫn còn; hãy thử lại.' : 'Chưa ghép được ảnh. Các tấm đã chụp vẫn còn; hãy thử lại.'
    } finally { s.finalizing = false }
  }
  async function restore(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (s.busy) return
    s.busy = true; s.message = ''
    try {
      await request('/api/login', { ...json({ password: s.unlockPassword }), signal: AbortSignal.timeout(15000) })
      s.unlockPassword = ''
      if (((event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value === 'end') { s.busy = false; await endPrivate(); return }
      if (!await refreshReadiness(true)) return
      if (!s.restoring) { s.locked = false; if (s.currentView === 'handoff') void finalize(); return }
      if (!s.endpoint) { s.message = 'Các tấm chưa gửi chỉ ở bộ nhớ của trang cũ. Hãy kết thúc lượt này trước khi mời nhóm mới.'; return }
      const status: DraftStatus = await (await boothRequest(s.endpoint)).json()
      if (status.claimed === 'phone' || status.recoveryPending) { received(); return }
      if (status.delivery) { showDelivery(status.delivery, s.endpoint); s.locked = s.restoring = false; return }
      let indices = Array.from({ length: status.uploaded }, (_, index) => index)
      if (!status.claimed) {
        const recovered = await (await boothRequest(s.endpoint + '/resume-capture', 'POST')).json()
        s.writeEpoch = recovered.writeEpoch; indices = recovered.savedIndices
      }
      s.slots = status.slots; s.pinnedTotal = status.total; s.initialSent = indices.length; s.frameId = status.frameId
      const restored: HTMLCanvasElement[] = []
      for (const i of indices) {
        const response = await boothRequest(s.endpoint + '/sources/' + i)
        const image = await createImageBitmap(await response.blob())
        try {
          const canvas = document.createElement('canvas')
          canvas.width = image.width; canvas.height = image.height
          canvas.getContext('2d')!.drawImage(image, 0, 0)
          restored[i] = canvas
          persisted.add(canvas)
        } finally { image.close() }
      }
      s.frames = restored; s.locked = s.restoring = false
      s.shot = nextMissing()
      if (s.shot) void open()
      else review()
    } catch (error) {
      s.message = error instanceof HttpError && error.status === 401 ? 'Mật khẩu vận hành không đúng.' : error instanceof HttpError && error.status === 404 ? 'Phiên cũ không còn mở được. Kết thúc lượt để đón nhóm mới.' : 'Chưa khôi phục được lượt. Kiểm tra kết nối hoặc nhờ nhân viên.'
    } finally { s.busy = false }
  }
  async function endPrivate(confirmed = false) {
    if (s.busy || s.printing || s.finalizing || (!confirmed && !window.confirm('Kết thúc lượt này? Ảnh đã lưu vẫn được giữ; lượt đang dở sẽ không tự phát link.'))) return
    s.busy = true
    try {
      if (s.endpoint && !s.delivery) {
        try { await boothRequest(s.endpoint + '/close', 'POST') }
        catch (error) {
          if (!(error instanceof HttpError)) throw error
          if (error.status !== 404) {
            if (error.status !== 409) throw error
            const status: DraftStatus = await (await boothRequest(s.endpoint)).json()
            if (status.claimed === 'phone' || status.recoveryPending) { received(); return }
            if (!status.delivery && !status.hasFinal) throw error
          }
        }
      }
      reset()
    } catch { s.message = 'Chưa xác nhận được việc kết thúc. Màn đã khóa; thử lại hoặc nhờ nhân viên.'; lock() }
    finally { s.busy = false }
  }
  async function refreshPrint() {
    const path = s.endpoint
    if (!path || s.printing) return
    await refreshReadiness()
    try {
      const result = await boothRequest(path + '/print-requests')
      const next = result.status === 204 ? undefined : await result.json() as PrintRequest
      if (path === s.endpoint && !s.printing) s.receipt = next
    } catch { /* download remains usable without the print queue */ }
  }
  async function print() {
    if (s.printing || s.receipt) return
    s.printing = true; s.message = ''
    try { s.receipt = await (await boothRequest(s.endpoint + '/print-requests', 'POST')).json() }
    catch (error) {
      if (error instanceof HttpError && error.status === 409) await refreshReadiness()
      s.message = s.settings?.printAccepting === false ? 'Quầy đã tạm dừng nhận yêu cầu in. Bạn vẫn có thể tải ảnh.' : 'Chưa xác nhận được yêu cầu. Kiểm tra trạng thái trước khi gửi lại.'
    } finally { s.printing = false }
  }
  function act(action: CaptureAction) {
    switch (action.type) {
      case 'start':
        if (!s.locked && (s.screen.phase === 'ready' || (s.screen.phase === 'interrupted' && s.screen.cameraReady))) { s.message = ''; if (unsaved) void storeShot(unsaved.index, unsaved.frame); else count() }
        break
      case 'retry-camera': void open(); break
      case 'cancel-countdown':
        cancelCapture()
        if (retaking) { retaking = false; review() } else ready()
        break
      case 'back':
        if (retaking) { retaking = false; review('Đã hủy chụp lại. Bộ ảnh trước vẫn còn.'); return }
        if (s.frames.length > 0 && !window.confirm('Kết thúc lượt này và quay lại màn mở booth?')) return
        void endPrivate(true); break
    }
  }
  async function selectLink() {
    s.message = 'Chỉ sao chép link nếu đây là máy riêng. Ở booth, hãy quét mã.'
    await Promise.resolve(); s.linkField?.focus(); s.linkField?.select()
  }

  function dispose() { stop(); clearTimeout(idle); video.removeEventListener('resize', updateAspect) }
  return { s, video, finalize, mount, dispose, clearIdle: () => clearTimeout(idle), changeTheme, markRehearsal, begin, lock, reset, restore, endPrivate, returning, checkVisibility, renewIdle, trackDraft, received, showDelivery, saveFrame, open, act, selectLink, refreshPrint, print, discardCandidate, acceptCandidate, showVideo, retake(index: number) { if (s.currentView !== 'handoff') return; if (s.locked) { s.handoffRevision++; s.message = 'Lượt đã khóa. Bộ ảnh cũ vẫn còn; chỉ chụp lại sau khi nhân viên mở lượt.'; return }; s.shot = index + 1; retaking = true; void open() } }
}


export default function Booth() {
  const [mounted, setMounted] = useState(false)
  useEffect(() => { setMounted(true) }, [])
  return mounted ? <BoothClient /> : null
}

function BoothClient() {
  const [, update] = useState(0)
  const controller = useRef<ReturnType<typeof createBooth>>(null)
  if (!controller.current) controller.current = createBooth(() => update(n => n + 1))
  const c = controller.current, s = c.s
  useEffect(() => {
    c.mount()
    document.addEventListener('visibilitychange', c.checkVisibility)
    window.addEventListener('pageshow', c.returning)
    return () => { document.removeEventListener('visibilitychange', c.checkVisibility); window.removeEventListener('pageshow', c.returning); c.dispose() }
  }, [c])
  useLayoutEffect(() => { (s.locked ? s.gateHeading : s.heading)?.focus() }, [s.locked, s.currentView])
  useEffect(() => {
    if (!s.locked && (['handoff', 'compare', 'edit', 'delivery'].includes(s.currentView) || (s.currentView === 'capture' && s.screen.phase !== 'countdown' && s.screen.phase !== 'captured'))) c.renewIdle()
    return c.clearIdle
  }, [c, s.locked, s.currentView, s.screen.phase])
  useEffect(() => {
    if (s.locked || (s.currentView !== 'setup' && s.currentView !== 'capture')) return
    const controller = new AbortController()
    let running = false
    const canStart = () => s.currentView === 'capture' && (s.screen.phase === 'ready' || (s.screen.phase === 'interrupted' && s.screen.cameraReady))
    async function poll() {
      if (running || s.busy) return
      running = true
      const wasReady = canStart()
      const baseline = s.remoteBaseline
      try {
        const settings: Readiness = await (await request('/api/booth/ready', { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(3000)]) })).json()
        if (controller.signal.aborted || s.busy) return
        const isReady = wasReady && canStart()
        s.remoteBaseline = settings.captureTrigger
        if (isReady && baseline !== undefined && settings.captureTrigger !== undefined && settings.captureTrigger > baseline) c.act({ type: 'start' })
        if (s.currentView === 'setup') s.settings = settings
      } catch { s.remoteBaseline = undefined } finally { running = false }
    }
    void poll()
    const timer = setInterval(poll, s.currentView === 'setup' ? 2500 : 600)
    return () => { controller.abort(); clearInterval(timer) }
  }, [c, s.currentView, s.locked])
  const gestureReady = useSGesture(c.video, { enabled: s.currentView === 'capture' && !s.locked && (s.screen.phase === 'ready' || (s.screen.phase === 'interrupted' && s.screen.cameraReady)), onTrigger: () => c.act({ type: 'start' }) })
  useEffect(() => {
    if (s.currentView !== 'delivery'  || s.locked || !s.resultDeadline) return
    const end = s.resultDeadline
    const warning = setTimeout(() => { s.resultWarning = true }, Math.max(0, end - Date.now() - 10000))
    const timeout = setTimeout(() => { if (!s.printing) c.received() }, Math.max(0, end - Date.now()))
    return () => { clearTimeout(warning); clearTimeout(timeout) }
  }, [c, s.currentView, s.locked, s.resultDeadline, s.printing])
  useEffect(() => {
    if (s.currentView !== 'capture' || s.locked) return
    const key = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || event.repeat || event.defaultPrevented || (event.target instanceof HTMLElement && event.target.closest('button, input, textarea, select, a, [contenteditable]'))) return
      if (s.screen.phase !== 'ready' && !(s.screen.phase === 'interrupted' && s.screen.cameraReady)) return
      event.preventDefault(); c.act({ type: 'start' })
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [c, s.currentView, s.locked])
  return <>
    {s.locked && <main className="panel narrow pixel-skin" data-theme={s.theme}><h1 tabIndex={-1} ref={node => { s.gateHeading = node ?? undefined }}>Lượt đang khóa</h1><p>Ảnh và mã nhận đã được che. Nhờ nhân viên xác minh đúng nhóm trước khi mở lại.</p><form onSubmit={c.restore}><label>Mật khẩu nhân viên vận hành <input type="password" autoComplete="current-password" required value={s.unlockPassword} onChange={e => { s.unlockPassword = e.currentTarget.value }} /></label><div className="actions"><button className="primary" disabled={s.busy}>{s.busy ? 'Đang kiểm tra…' : 'Mở lại lượt'}</button><button value="end" disabled={s.busy || s.printing}>Kết thúc lượt đã khóa</button></div></form>{s.message && <p role="status">{s.message}</p>}</main>}
    <div className="pixel-skin booth-skin" data-theme={s.theme} data-view={s.currentView} hidden={s.locked} inert={s.locked} ref={node => { s.privateContent = node ?? undefined }} onPointerDown={c.renewIdle} onKeyDown={c.renewIdle} role="presentation">
      {s.currentView === 'setup' ? <PixelLobby theme={s.theme} frameId={s.frameId} welcomeEnabled={s.settings?.welcomeEnabled} onTheme={c.changeTheme} onFrame={c.begin} busy={s.busy} message={s.message} />
      : s.currentView === 'handoff' || s.currentView === 'delivery' ? <main key={s.delivery ? 'delivery' : 'handoff'} className="booth-result m-rise"><div className="print-slot">{(s.resultUrl || s.delivery) && <img src={s.resultUrl || s.endpoint + '/download'} alt="Ảnh nhóm đã ghép" />}</div><section><h1 tabIndex={-1} ref={node => { s.heading = node ?? undefined }}>{s.delivery ? 'Ảnh của bạn đây!' : 'Đang nhả ảnh…'}</h1>{s.delivery ? <><img className="qr" width="256" height="256" alt="QR nhận ảnh" src={'data:image/png;base64,' + s.delivery.qr} /><p>Quét mã để tải ảnh hoặc thêm sticker.</p>{s.settings?.phoneLocal && <p>Chế độ thử: điện thoại không mở được mã này.</p>}{s.resultWarning && <p role="status">Booth sắp trở về màn đầu.</p>}</> : s.finalizing && <p role="status">Đang chuẩn bị mã nhận ảnh…</p>}{s.message && <p role="alert">{s.message}</p>}<div className="actions">{s.delivery ? <>{s.settings?.printAccepting && !s.receipt && <button onClick={c.print} disabled={s.printing}>Yêu cầu in</button>}<button className="primary" disabled={s.printing} onClick={c.received}>Xong</button></> : !s.finalizing && <><button className="primary" onClick={c.finalize}>Thử lại</button><button onClick={c.received}>Xong</button></>}</div>{s.receipt && <p role="status">{stateLabel[s.receipt.status]}</p>}</section></main>
      : s.currentView === 'thanks' ? <main className="thanks m-rise" data-theme={s.theme} role="status"><div><strong>RBS / PHOTOBOOTH</strong><h1>Cảm ơn bạn đã ghé RBS!</h1><p>Bạn có thể tiếp tục chỉnh ảnh trên điện thoại.</p></div></main>
      : s.currentView === 'edit' ? <><div className="m-rise"><Finish sources={s.frames} slots={s.slots} frameId={s.frameId} endpoint={s.endpoint} onExit={() => c.endPrivate()} done={c.showDelivery} /></div><div className="privacy-actions"><button onClick={c.lock}>Khóa lượt</button></div></>
      : s.candidate ? <main className="panel retake-panel"><h1>Chọn ảnh cho tấm {s.candidateIndex + 1}</h1><div className="retake-comparison"><figure><figcaption>Ảnh cũ</figcaption><img className="photo" src={s.frames[s.candidateIndex].toDataURL('image/jpeg')} alt="Ảnh cũ" /><button disabled={s.replacing || s.replacementUncertain} onClick={c.discardCandidate}>Giữ ảnh cũ</button></figure><figure><figcaption>Ảnh mới</figcaption><img className="photo" src={s.candidate.toDataURL('image/jpeg')} alt="Ảnh mới" /><button className="primary" disabled={s.replacing} onClick={c.acceptCandidate}>{s.replacementUncertain ? 'Thử xác nhận lại' : 'Dùng ảnh mới'}</button></figure></div><div className="actions"><button disabled={s.replacing} onClick={c.lock}>Khóa lượt</button></div>{s.message && <p role="alert">{s.message}</p>}</main>
      : <><CaptureScreen state={s.screen} theme={s.theme} previewAspect={s.aspect} onAction={c.act} preview={<div className="video" ref={c.showVideo} />} kiosk gestureReady={gestureReady} frameArt={frameById(s.frameId)?.src} firstSeconds={s.shot === 1 ? 5 : s.interval} /><div className="recovery">{s.message && <p role="status">{s.message}</p>}{s.screen.phase === 'interrupted' && !s.screen.cameraReady && <button onClick={c.open}>Kết nối lại camera</button>}{s.screen.phase !== 'countdown' && s.screen.phase !== 'captured' && <button onClick={c.lock}>Khóa lượt</button>}</div></>}
    </div>
    <DitherTransition onNavigate={browserNavigate} />
  </>
}
