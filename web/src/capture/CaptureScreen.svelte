<script lang="ts">
  import { tick } from 'svelte'
  import type { CaptureScreenProps, CaptureAction } from './types'
  import './themes.css'
  import blossom from '../assets/pixel/tet/blossom.svg'
  import rover from '../assets/pixel/lab/workshop-rover.svg'

  let { state: screen, theme, preview, previewAspect = 16 / 9, onAction, allowRetake = true }: CaptureScreenProps = $props()
  let stage: HTMLElement
  let width = $state(0)
  let height = $state(0)
  const aspect = $derived(Number.isFinite(previewAspect) && previewAspect > 0 ? previewAspect : 16 / 9)
  const lowerGap = $derived(Math.max(0, (height - width / aspect) / 2))
  const sideGap = $derived(Math.max(0, (width - height * aspect) / 2))
  const copy = $derived.by(() => {
    switch (screen.phase) {
      case 'opening': return 'Đang mở camera…'
      case 'camera-error': return screen.message
      case 'ready': return 'Đứng gọn trong vùng xem trước.'
      case 'countdown': return String(screen.seconds)
      case 'captured': return 'Đã chụp tấm ' + screen.shot + ' / ' + screen.total
      case 'review': return screen.message ?? 'Chọn tấm cần chụp lại hoặc dùng ảnh này.'
      case 'interrupted': return 'Chưa chụp tấm này.' + (screen.saved ? ' Đã giữ ' + screen.saved + ' tấm trước.' : '')
      case 'saving': return 'Đang lưu…'
      case 'saved-local': return 'Đã lưu tại booth'
      case 'deliverable': return 'Có thể nhận ảnh'
    }
  })
  const progress = $derived('shot' in screen ? 'Tấm ' + screen.shot + ' / ' + screen.total : screen.phase === 'review' ? 'Tấm ' + screen.selectedShot + ' / ' + screen.total : '')
  const duration = $derived(screen.phase === 'ready' ? Math.ceil((screen.total - screen.shot + 1) * 5.45) : 0)
  const announcement = $derived(screen.phase === 'countdown'
    ? (screen.seconds === 1 ? 'Chuẩn bị chụp. ' : '') + 'Tấm ' + screen.shot + ' trên ' + screen.total + ', còn ' + screen.seconds + ' giây.'
    : copy)
  const primary = $derived.by((): { label: string; action: CaptureAction } | undefined => {
    switch (screen.phase) {
      case 'ready': return { label: screen.resuming ? 'Tiếp tục' : 'Bắt đầu chụp', action: { type: 'start' } }
      case 'camera-error': return screen.retryable ? { label: 'Thử lại', action: { type: 'retry-camera' } } : undefined
      case 'interrupted': return screen.cameraReady ? { label: 'Tiếp tục', action: { type: 'start' } } : undefined
      case 'review': return { label: 'Dùng ảnh này', action: { type: 'confirm' } }
      case 'deliverable': return { label: 'Nhận ảnh', action: { type: 'open-delivery' } }
    }
  })
  function ignoreRepeatedActivation(event: KeyboardEvent) {
    if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault()
  }
  $effect.pre(() => {
    void screen.phase
    const active = document.activeElement
    if (active instanceof HTMLElement && stage?.contains(active)) {
      void tick().then(() => {
        if (!stage?.isConnected || active.isConnected || document.activeElement !== document.body) return
        const target = screen.phase === 'countdown' ? null : stage.querySelector<HTMLElement>('[data-primary]')
        ;(target ?? stage.querySelector<HTMLElement>('[data-back]'))?.focus()
      })
    }
  })
</script>

<main class="stage" data-testid="stage" data-theme={theme} data-phase={screen.phase}
  bind:this={stage} bind:clientWidth={width} bind:clientHeight={height} style:--aspect={aspect}>
  {#if theme === 'tet' || theme === 'lab'}<div class="viewfinder" aria-hidden="true"><i></i><i></i><i></i><i></i></div>{/if}
  <div class="media" data-testid="preview-content">
    {#if screen.phase !== 'opening' && screen.phase !== 'camera-error' && (screen.phase !== 'interrupted' || screen.cameraReady)}
      {@render preview?.()}
    {/if}
  </div>
  {#if (theme === 'tet' || theme === 'lab') && (lowerGap >= 145 || sideGap >= 96)}
    <img class={['capture-art', { 'side-art': lowerGap < 145 }]} src={theme === 'tet' ? blossom : rover} alt="" />
  {/if}
  <header><span class="badge brand">RBS / CHỤP ẢNH</span>{#if progress}<span class="badge"><svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M5 3H11V5H14V13H2V5H5ZM6 7V11H10V7Z" fill-rule="evenodd"/></svg>{progress}</span>{/if}</header>
  <div class={['guidance', { 'in-gap': lowerGap >= 66 }]}>
    {#if screen.phase === 'review'}
      <div class="review" aria-label="Chọn tấm ảnh">
        {#each Array(screen.total) as _, i}
          <button type="button" aria-label={'Tấm ' + (i + 1)} aria-pressed={screen.selectedShot === i + 1} onclick={() => onAction({ type: 'select-shot', shot: i + 1 })}>{i + 1}</button>
        {/each}
        {#if allowRetake}<button type="button" onclick={() => screen.phase === 'review' && onAction({ type: 'retake', shot: screen.selectedShot })}>Chụp lại tấm {screen.selectedShot}</button>{/if}
      </div>
    {/if}
    {#if screen.phase === 'ready'}<p class="detail">{screen.resuming ? 'Còn' : 'Cả lượt'} khoảng {duration} giây · 5 giây mỗi tấm</p>{/if}
    {#if screen.phase === 'countdown' && screen.seconds === 1}<p class="detail" aria-hidden="true">Chuẩn bị chụp!</p>{/if}
    <p class={['cue', { number: screen.phase === 'countdown' }]} data-testid="capture-cue" aria-hidden={screen.phase === 'countdown'}>{copy}</p>
  </div>
  <p class="sr" role="status" aria-atomic="true">{announcement}</p>
  <footer>
    {#key screen.phase === 'countdown'}
      <button type="button" data-back onkeydown={ignoreRepeatedActivation} onclick={() => onAction({ type: screen.phase === 'countdown' ? 'cancel-countdown' : 'back' })}>{screen.phase === 'countdown' ? 'Hủy đếm' : 'Quay lại'}</button>
    {/key}
    {#if primary}<button type="button" data-primary class="primary" onkeydown={ignoreRepeatedActivation} onclick={() => primary && onAction(primary.action)}>{primary.label}</button>{/if}
  </footer>
</main>

<style>
  .stage { box-sizing:border-box; position:relative; isolation:isolate; inline-size:100%; block-size:100dvh; overflow:hidden; container-type:size; background:#101817; color:var(--fg); font: 1rem/1.4 system-ui,sans-serif; }
  .media { position:absolute; inset:50% auto auto 50%; transform:translate(-50%,-50%); inline-size:min(100cqw,calc(100cqh * var(--aspect))); aspect-ratio:var(--aspect); display:grid; }
  .media :global(> *) { inline-size:100%; block-size:100%; min-inline-size:0; min-block-size:0; object-fit:contain; }
  .viewfinder { position:absolute; inset:0; pointer-events:none; z-index:1; }
  .viewfinder i { position:absolute; width:14px; height:14px; border:solid var(--edge); border-width:0; }
  .viewfinder i:nth-child(1) { top:0; left:0; border-width:3px 0 0 3px; }
  .viewfinder i:nth-child(2) { top:0; right:0; border-width:3px 3px 0 0; }
  .viewfinder i:nth-child(3) { bottom:0; left:0; border-width:0 0 3px 3px; }
  .viewfinder i:nth-child(4) { bottom:0; right:0; border-width:0 3px 3px 0; }
  .stage:is([data-theme='tet'],[data-theme='lab']) { background:var(--pixel-stage); }
  .capture-art { position:absolute; inset:4.75rem auto auto max(1rem,env(safe-area-inset-left)); width:58px; max-height:56px; object-fit:contain; image-rendering:pixelated; pointer-events:none; }
  .capture-art.side-art { inset-block-start:45%; }
  @media (prefers-reduced-motion:no-preference) {
    [data-phase='captured'] .capture-art { animation:pixel-confirm 360ms cubic-bezier(.18,.8,.25,1) both; }
  }
  @keyframes pixel-confirm { from { transform:translateY(6px); opacity:.5; } to { transform:translateY(0); opacity:1; } }
  .stage:is([data-theme='tet'],[data-theme='lab']) :is(.badge,button,.cue,.detail) { border-width:2px; font-family:var(--brand-font); font-size:1.2rem; font-weight:400; }
  .stage:is([data-theme='tet'],[data-theme='lab']) :is(.badge,button,.cue) { box-shadow:2px 2px 0 var(--edge); }
  .stage:is([data-theme='tet'],[data-theme='lab']) .number { font:clamp(2.25rem,8vmin,4.25rem)/1 var(--brand-font); min-width:3.3rem; }
  .stage:is([data-theme='tet'],[data-theme='lab']) .badge { display:inline-flex; align-items:center; gap:.4rem; }
  header,footer { position:absolute; z-index:2; inset-inline:max(12px,env(safe-area-inset-left)) max(12px,env(safe-area-inset-right)); display:flex; align-items:center; justify-content:space-between; gap:8px; }
  header { inset-block-start:max(12px,env(safe-area-inset-top)); }
  footer { inset-block-end:max(12px,env(safe-area-inset-bottom)); }
  button,.badge,.cue { box-sizing:border-box; background:var(--surface); color:var(--fg); border:1px solid var(--edge); border-radius:var(--radius); }
  button { min-block-size:48px; min-inline-size:48px; padding:8px 14px; font:inherit; font-weight:650; cursor:pointer; }
  button:focus-visible { outline:3px solid #fff; outline-offset:2px; box-shadow:0 0 0 2px #111; }
  .primary,button[aria-pressed=true] { background:var(--action); color:var(--on-action); }
  .badge { padding:6px 10px; font-size:.8rem; font-weight:750; }
  .brand { font-family:var(--brand-font); }
  .guidance { position:absolute; inset-inline:12px; inset-block-end:calc(max(12px,env(safe-area-inset-bottom)) + 60px); display:grid; justify-items:center; gap:8px; pointer-events:none; }
  .guidance.in-gap:not(:has(.review)) { inset-block-end:max(18px,env(safe-area-inset-bottom)); inset-inline:26%; }
  .cue,.detail { margin:0; padding:8px 12px; text-align:center; }
  .detail { box-sizing:border-box; background:var(--surface); color:var(--fg); border:1px solid var(--edge); border-radius:var(--radius); font-size:.875rem; }
  .number { font-size:clamp(2rem,6vmin,4rem); font-weight:800; padding:0 20px; }
  .review { display:flex; flex-wrap:wrap; justify-content:center; gap:6px; pointer-events:auto; }
  .sr { position:absolute; inline-size:1px; block-size:1px; clip-path:inset(50%); overflow:hidden; white-space:nowrap; }
  @media (max-width:700px) { .guidance.in-gap:not(:has(.review)) { inset-block-end:calc(max(12px,env(safe-area-inset-bottom)) + 60px); inset-inline:12px; } }
  @media (max-height:400px) {
    header { inset-block-start:4px; }
    footer { inset-block-end:max(4px,env(safe-area-inset-bottom)); }
    .guidance, .guidance.in-gap:not(:has(.review)) { inset-block-end:calc(max(4px,env(safe-area-inset-bottom)) + 52px); gap:2px; }
    .cue,.detail { padding:3px 8px; }
    .review { gap:2px; }
  }
</style>
