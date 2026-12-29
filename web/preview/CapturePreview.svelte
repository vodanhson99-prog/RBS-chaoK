<script lang="ts">
  import { onDestroy } from 'svelte'
  import { CaptureScreen, type CaptureAction, type CaptureState, type CaptureTheme } from '../src'
  let theme = $state<CaptureTheme>('seoul')
  let screen = $state<CaptureState>({ phase:'ready', shot:1, total:4, resuming:false })
  let last = $state('')
  let starts = $state(0)
  let retaking = false
  let timer: ReturnType<typeof setTimeout> | undefined
  const query = new URLSearchParams(location.search)
  const aspect = Number(query.get('aspect')) || 1.6
  function set(value: CaptureState) { clearTimeout(timer); screen = value }
  onDestroy(() => clearTimeout(timer))

  function count(shot: number, seconds = 3) {
    set({phase:'countdown', shot,total:4,seconds})
    timer = setTimeout(() => {
      if (seconds > 1) { count(shot, seconds - 1); return }
      set({phase:'captured', shot,total:4})
      timer = setTimeout(() => {
        if (retaking || shot === 4) { retaking = false; set({phase:'review',total:4,selectedShot:shot}); return }
        count(shot + 1)
      }, 500)
    }, query.has('fast') ? 125 : 1000)
  }
  function act(action: CaptureAction) {
    last = JSON.stringify(action)
    switch (action.type) {
      case 'start': if (screen.phase === 'ready' || (screen.phase === 'interrupted' && screen.cameraReady)) { starts++; count(screen.phase === 'ready' ? screen.shot : screen.saved + 1) }; break
      case 'back': retaking = false; set({phase:'ready',shot:1,total:4,resuming:false}); break
      case 'cancel-countdown': if (screen.phase === 'countdown') { const shot = screen.shot; if (retaking) { retaking = false; set({phase:'review',total:4,selectedShot:shot}) } else set({phase:'ready',shot,total:4,resuming:shot > 1}) }; break
      case 'retry-camera': set({phase:'ready',shot:1,total:4,resuming:false}); break
      case 'select-shot': if (screen.phase === 'review') screen = {...screen,selectedShot:action.shot}; break
      case 'retake': if (query.has('fail-retake')) set({phase:'review',total:4,selectedShot:action.shot,message:'Chưa chụp lại được. Đã giữ ảnh trước.'}); else { retaking = true; count(action.shot) }; break
      case 'confirm': set({phase:'saving'}); timer = setTimeout(() => set({phase:'saved-local'}),500); break
      case 'open-delivery': break
    }
  }
  function fixture(name: string) {
    retaking = false
    switch (name) {
      case 'opening': set({phase:'opening'}); break
      case 'error': case 'retry': set({phase:'camera-error',message:'Không mở được camera',retryable:name==='retry'}); break
      case 'lost': case 'recovered': set({phase:'interrupted',saved:2,cameraReady:name==='recovered'}); break
      case 'review': set({phase:'review',total:4,selectedShot:1}); break
      case 'saved-local': case 'deliverable': set({phase:name}); break
      default: set({phase:'ready',shot:1,total:4,resuming:false})
    }
  }
</script>

<form aria-label="Điều khiển mô phỏng" class="fixture" onsubmit={(event) => event.preventDefault()}>
  <span>Bản thử · không mở camera</span>
  <label>Theme <select bind:value={theme}><option value="seoul">Seoul Four Cut</option><option value="magazine">Magazine Cover</option><option value="arcade">RBS Arcade</option></select></label>
  <label>Tình huống <select onchange={(e) => fixture(e.currentTarget.value)}>
    <option value="ready">Sẵn sàng</option><option value="opening">Đang mở camera</option><option value="error">Lỗi không thử lại</option><option value="retry">Lỗi có thể thử lại</option><option value="lost">Mất camera</option><option value="recovered">Camera đã trở lại</option><option value="review">Xem ảnh</option><option value="saved-local">Đã lưu</option><option value="deliverable">Có thể nhận</option>
  </select></label>
  <output data-testid="last-action" hidden>{last}</output><output data-testid="starts" hidden>{starts}</output>
</form>

<CaptureScreen state={screen} {theme} previewAspect={aspect} onAction={act}>
  {#snippet preview()}
    <svg viewBox="0 0 800 500" preserveAspectRatio="none" role="img" aria-label="Cảnh chụp minh họa" data-testid="sample-image">
      <path fill="#34524b" d="M0 0h800v500H0z"/><path fill="#4f7167" d="M110 0h250v500H110z"/><circle cx="683" cy="99" r="67" fill="#e4c58c"/>
      <path fill="#a4473f" d="M99 500q9-154 155-158 146 4 155 158z"/><path fill="#283650" d="M389 500q9-154 155-158 146 4 155 158z"/>
      <path fill="#2b2228" d="M163 353v-98a92 92 0 0 1 184 0v98z"/><ellipse cx="255" cy="273" rx="71" ry="76" fill="#d69373"/><ellipse cx="544" cy="267" rx="72" ry="79" fill="#bd7b61"/>
      <path fill="#362925" d="M469 242q-1-68 75-69 83 0 80 66-44-7-61-34-35 23-94 37z"/><path fill="#2b2228" d="M180 245q6-75 76-74 69 0 76 68-41 0-72-35-32 37-80 41z"/>
      <path d="M217 267q8-9 17 0m47 0q9-9 17 0m-64 37q20 18 41 0m226-37h32v18h-32zm49 0h33v18h-33zm-17 6h17m-24 28q15 17 33 0" fill="none" stroke="#412d2a" stroke-width="4" stroke-linecap="round"/>
      <path d="M0 205h6v90H0zm794 0h6v90h-6z" fill="#ffdf94"/>
    </svg>
  {/snippet}
</CaptureScreen>

<style>
  .fixture{position:absolute;z-index:1;top:46px;right:12px;display:flex;flex-wrap:wrap;justify-content:end;gap:8px;background:#111d;color:#fff;padding:6px 9px;border-radius:5px;font:12px system-ui;max-width:calc(100% - 24px)}
  .fixture select{font:inherit}
</style>
