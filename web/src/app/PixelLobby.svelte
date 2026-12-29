<script lang="ts">
  import { tick, type Snippet } from 'svelte'
  import PixelScene from './PixelScene.svelte'
  import Palette from './PixelFrame.svelte'
  import { photoFrames, type PhotoFrame } from './frames'

  let { theme, frameId, slots, shortCapture, onTheme, onSlots, onFrame, start }: {
    theme: 'tet' | 'lab'; frameId?: string; slots: number; shortCapture?: boolean
    onTheme: (value: 'tet' | 'lab') => void; onSlots: (value: number) => void; onFrame: (frame: PhotoFrame) => void; start: Snippet
  } = $props()
  let index = $state(0)
  let filter = $state(0)
  let paused = $state(false)
  let mode = $state<'sample' | 'empty' | 'order'>('sample')
  let openPreview = $state(false)
  let dialog: HTMLDialogElement
  let library: HTMLElement
  let heading: HTMLElement
  let returnFocus: HTMLElement | undefined
  const choice = $derived(photoFrames[index])
  const visible = $derived(photoFrames.filter(frame => !filter || frame.slots.length === filter))
  let selected = $derived(photoFrames.find(frame => frame.id === frameId))
  function open(frame: PhotoFrame, event: MouseEvent) {
    index = photoFrames.indexOf(frame); mode = 'sample'; returnFocus = event.currentTarget as HTMLElement
    openPreview = true; dialog.showModal()
  }
  function move(delta: number) {
    const i = visible.indexOf(choice)
    index = photoFrames.indexOf(visible[(i + delta + visible.length) % visible.length])
  }
  function focusReady() {
    heading.focus({ preventScroll: true })
    heading.scrollIntoView({ block: 'start' })
  }
  async function choose() {
    onFrame(choice); returnFocus = undefined; dialog.close(); await tick(); focusReady()
  }
</script>

<main class="pixel-lobby" data-theme={theme} aria-labelledby="booth-title">
  <div class="pixel-edge" aria-hidden="true"></div>
  <div class="lobby-shell">
    <header class="pixel-window topbar">
      <div class="identity"><b>RBS</b> <span>Robotics Sóc Sơn</span></div>
      <div class="themes" role="group" aria-label="Giao diện photobooth">
        <button type="button" aria-pressed={theme === 'tet'} onclick={() => onTheme('tet')}><i class="red"></i>Tết</button>
        <button type="button" aria-pressed={theme === 'lab'} onclick={() => onTheme('lab')}><i class="blue"></i>RBS Lab</button>
      </div>
    </header>
    <section class="pixel-window hero">
      <div>
        <h1 id="booth-title">RBS Photobooth</h1>
        <p>Chọn khung, tạo dáng, rồi quét mã QR để nhận ảnh.</p>
        <div class="hero-actions">
          <button type="button" class="primary" onclick={() => library.focus()}>Chọn khung ngay</button>
          <button type="button" onclick={focusReady}>{selected ? 'Tiếp tục với khung này' : 'Dùng dải cơ bản'}</button>
        </div>
      </div>
      <div class="hero-scene">
        <PixelScene {theme} {paused} />
        <button type="button" class="motion-toggle" aria-label={paused ? 'Bật hiệu ứng' : 'Tạm dừng hiệu ứng'} onclick={() => paused = !paused}>
          <svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d={paused ? 'M5 3H7V5H9V7H11V9H9V11H7V13H5Z' : 'M4 3H7V13H4ZM9 3H12V13H9Z'}/></svg>
        </button>
      </div>
    </section>
    <div class="workbench">
    <section aria-labelledby="library-title">
      <div class="pixel-window library-bar">
        <h2 id="library-title" tabindex="-1" bind:this={library}>Chọn khung ảnh</h2>
        <div class="library-controls"><label>Lọc <select bind:value={filter}><option value={0}>Tất cả</option><option value={2}>2 ô</option><option value={4}>4 ô</option><option value={6}>6 ô</option></select></label><span>{visible.length} khung</span></div>
      </div>
      <div class="frame-grid">
        {#each visible as frame (frame.id)}
          <button type="button" class={['frame-tile', frame.id === frameId && 'chosen']} aria-label={'Xem khung ' + frame.name + (frame.id === frameId ? ', đang chọn' : '')} onclick={event => open(frame, event)}>
            <span class="tile-art">
              <img src={frame.src} alt="" width={frame.width} height={frame.height} loading="lazy" />
              {#if frame.id === frameId}<span class="selection-label">Đang chọn</span>{/if}
            </span>
            <span class="tile-caption"><span><strong>{frame.name}</strong><small>{frame.slots.length} ô ảnh</small></span><svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 2H10V4H12V6H14V10H12V12H10V14H8V10H2V6H8Z"/></svg></span>
          </button>
        {/each}
      </div>
    </section>
    <section class="pixel-window ready" aria-labelledby="ready-title">
      <h2 id="ready-title" tabindex="-1" bind:this={heading}>Bắt đầu lượt chụp</h2>
      <div class="selection">
        {#if selected}<img src={selected.src} width={selected.width} height={selected.height} alt="" />{/if}
        <div><strong>{selected ? selected.name : 'Dải ảnh cơ bản'}</strong>
          <p>Chụp {slots + (shortCapture ? 0 : 2)} tấm · chọn {slots} ảnh để ghép.</p></div>
      </div>
      <label class="slot-count">Số ô <select value={slots} disabled={Boolean(selected)} onchange={event => onSlots(Number(event.currentTarget.value))}><option value={2}>2 ô</option><option value={3}>3 ô</option><option value={4}>4 ô</option><option value={6}>6 ô</option></select></label>
      <p class="ready-note">Đếm ngược 5 giây mỗi tấm. Booth giữ cả ảnh gốc không được chọn.</p>
      {@render start()}
    </section>
    </div>
  </div>
  <dialog class="pixel-window frame-dialog" bind:this={dialog} aria-labelledby="frame-title" onclose={() => { openPreview = false; returnFocus?.focus() }}>
    <div class="dialog-head"><h2 id="frame-title">{choice.name}</h2><button type="button" onclick={() => dialog.close()}>Đóng</button></div>
    <div class="dialog-modes" role="group" aria-label="Chế độ xem khung">
      <button type="button" aria-pressed={mode === 'sample'} onclick={() => mode = 'sample'}>Ảnh mẫu</button>
      <button type="button" aria-pressed={mode === 'empty'} onclick={() => mode = 'empty'}>Khung trống</button>
      <button type="button" aria-pressed={mode === 'order'} onclick={() => mode = 'order'}>Thứ tự chụp</button>
    </div>
    <div class="preview-row">
      <button type="button" aria-label="Khung trước" disabled={visible.length < 2} onclick={() => move(-1)}>‹</button>
      {#if openPreview}<Palette frame={choice} {mode} />{:else}<div></div>{/if}
      <button type="button" aria-label="Khung sau" disabled={visible.length < 2} onclick={() => move(1)}>›</button>
    </div>
    <p class="frame-meta">{choice.slots.length} ô ảnh · Chụp {choice.slots.length + 2} tấm</p>
    <nav class="frame-reel" aria-label="Chuyển nhanh khung">
      {#each visible as frame (frame.id)}<button type="button" aria-label={frame.name} aria-pressed={choice === frame} onclick={() => index = photoFrames.indexOf(frame)}><img src={frame.src} alt="" width="32" height="42" loading="lazy" /></button>{/each}
    </nav>
    <button type="button" class="primary confirm-frame" onclick={choose}>Chọn khung này</button>
  </dialog>
</main>

<style>
  .pixel-lobby { position:relative; isolation:isolate; min-height:100dvh; padding:clamp(.75rem,4vw,2.25rem) max(.75rem,env(safe-area-inset-right)) 2.5rem max(.75rem,env(safe-area-inset-left)); background:var(--pixel-bg); }
  .pixel-edge { position:absolute; z-index:-1; inset:0 0 auto; height:min(19rem,40vh); pointer-events:none; background:conic-gradient(var(--pixel-dot) 25%,transparent 0 50%,var(--pixel-dot) 0 75%,transparent 0) 0 0/12px 12px; mask-image:linear-gradient(#000 0,transparent 5rem),linear-gradient(to bottom,#000,transparent),linear-gradient(to bottom,#000,transparent); mask-size:100% 5rem,5% 100%,5% 100%; mask-position:top,left,right; mask-repeat:no-repeat; }
  .lobby-shell { width:min(100%,72rem); margin-inline:auto; display:grid; gap:1rem; container:lobby / inline-size; }
  .topbar,.library-bar,.dialog-head,.library-controls { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:.5rem; }
  .topbar { padding:.45rem; }
  .identity { display:flex; align-items:center; gap:.55rem; font:1.25rem var(--brand-font); }
  .identity b { display:grid; place-items:center; min-width:2.25rem; min-height:2rem; background:var(--fg); color:var(--surface); font-weight:400; }
  .themes,.dialog-modes { display:flex; gap:0; }
  .themes button,.dialog-modes button { box-shadow:none; }
  .themes i { width:.75rem; height:.75rem; border:1px solid currentColor; margin-right:.4rem; }
  .red { background:#aa2731; transform:rotate(15deg); } .blue { background:#3f9cbc; }
  .hero { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,.85fr); gap:.75rem; align-items:center; padding:clamp(1rem,2.6vw,1.85rem); }
  .hero-actions { display:flex; flex-wrap:wrap; gap:.5rem; }
  .hero h1 { font-size:clamp(2.65rem,6.7vw,4.6rem); line-height:.9; margin:0; text-wrap:balance; }
  .hero p { max-width:37ch; margin:.8rem 0 1rem; }
  .hero-scene { position:relative; height:clamp(8rem,15vw,12rem); }
  .motion-toggle { position:absolute; inset:auto auto 0 0; min-width:44px; padding:.5rem; }
  .library-bar { padding:.4rem .75rem; margin-bottom:.75rem; }
  h2 { margin:.2rem 0; font-size:clamp(1.75rem,4vw,2.35rem); line-height:1; }
  .library-controls label { display:flex; align-items:center; gap:.4rem; margin:0; }
  .library-controls select { width:auto; }
  .library-controls span { border:1px solid var(--edge); padding:.1rem .35rem; font:1.15rem var(--brand-font); }
  .workbench { display:grid; grid-template-columns:minmax(0,1fr) minmax(17rem,23rem); align-items:start; gap:1rem; }
  .frame-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:.65rem; }
  .frame-tile { width:100%; display:grid; grid-template-rows:auto 1fr; padding:0; text-align:start; justify-content:stretch; place-items:stretch; }
  .frame-tile.chosen { box-shadow:inset 0 0 0 2px var(--action); }
  .tile-art { position:relative; display:grid; place-items:center; min-height:7rem; padding:.55rem; border-bottom:1px solid var(--edge); background:var(--input); }
  .tile-art img { display:block; width:auto; height:clamp(5.5rem,14vw,7.25rem); max-width:100%; object-fit:contain; }
  .selection-label { position:absolute; inset:auto .3rem .3rem auto; padding:.2rem .35rem; background:var(--action); color:var(--on-action); }
  .tile-caption { display:flex; justify-content:space-between; align-items:center; gap:.3rem; padding:.55rem; align-self:stretch; }
  .tile-caption strong { font-weight:400; }
  .tile-caption small { display:block; font:.82rem/1.3 system-ui,sans-serif; margin-top:.2rem; }
  .tile-caption svg { flex:none; }
  .ready { padding:1rem; }
  .ready h2 { scroll-margin-top:.9rem; }
  .selection { display:flex; align-items:center; gap:.75rem; margin:.85rem 0; padding:.75rem; background:var(--input); }
  .selection img { width:2.5rem; height:3.5rem; object-fit:contain; }
  .selection p { margin:.2rem 0 0; font-size:.875rem; }
  .slot-count { display:flex; align-items:center; gap:.6rem; }
  .slot-count select { width:auto; }
  .ready-note { margin:.65rem 0; color:var(--muted); }
  .frame-dialog { color:var(--fg); margin:auto; width:min(36rem,calc(100% - 1.5rem)); max-height:calc(100dvh - 1.5rem); padding:.75rem; overflow:auto; }
  .frame-dialog::backdrop { background:#091722c9; }
  .dialog-head { border-bottom:1px solid var(--edge); padding-bottom:.45rem; }
  .dialog-modes { margin:.6rem 0; flex-wrap:wrap; }
  .preview-row { display:grid; grid-template-columns:auto minmax(0,1fr) auto; align-items:center; gap:.5rem; }
  .preview-row button { min-width:44px; padding:.2rem; font-size:1.9rem; }
  .frame-meta { margin:.65rem 0; text-align:center; }
  .confirm-frame { width:100%; }
  .frame-reel { display:flex; gap:.3rem; justify-content:center; flex-wrap:wrap; margin:.5rem 0 .75rem; }
  .frame-reel button { min-width:44px; padding:.2rem; }
  .frame-reel img { object-fit:contain; }
  @container lobby (max-width:48rem) { .workbench { grid-template-columns:minmax(0,1fr); } }
  @container lobby (max-width:29rem) { .hero { grid-template-columns:minmax(0,1fr); gap:.4rem; } .hero-scene { height:7rem; } .frame-grid { grid-template-columns:repeat(2,minmax(0,1fr)); } }
  @media (prefers-reduced-motion:reduce) { .motion-toggle { display:none; } }
</style>
