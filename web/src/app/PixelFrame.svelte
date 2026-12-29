<script lang="ts">
  import type { PhotoFrame } from './frames'
  import portrait from '../assets/pixel/frames/sample-portrait.svg'
  import { renderFrame } from './photos'
  let { frame, mode = 'empty' }: { frame: PhotoFrame; mode?: 'sample' | 'empty' | 'order' } = $props()
  let layer = $state<HTMLDivElement>()
  let failed = $state(false)

  $effect(() => {
    const current = frame, target = layer
    if (mode !== 'sample' || !target) return
    failed = false
    const image = new Image()
    image.src = portrait
    let cancelled = false
    void image.decode().then(() => renderFrame(current, (g, _, x, y, w, h) => {
      const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight)
      g.imageSmoothingEnabled = false
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip()
      g.drawImage(image, x + (w - image.naturalWidth * scale) / 2, y + (h - image.naturalHeight * scale) / 2, image.naturalWidth * scale, image.naturalHeight * scale)
      g.restore()
    }, 600)).then(canvas => {
      if (!cancelled) target.replaceChildren(canvas)
    }).catch(() => { if (!cancelled) failed = true })
    return () => { cancelled = true; target.replaceChildren() }
  })
</script>

<div class="art" style:--ratio={frame.width / frame.height}>
  <img src={frame.src} alt={'Khung ' + frame.name} width={frame.width} height={frame.height} />
  {#if mode === 'sample'}
    <div class="sample" aria-hidden="true" bind:this={layer}></div>
  {:else if mode === 'order'}
    {#each frame.slots as slot, i}
      <span style:left={(slot.x + slot.w / 2) * 100 + '%'} style:top={(slot.y + slot.h / 2) * 100 + '%'}>{i + 1}</span>
    {/each}
  {/if}
</div>
{#if failed && mode === 'sample'}<p role="status">Chưa mở được ảnh mẫu. Bạn vẫn có thể xem khung trống.</p>{/if}

<style>
  .art { position:relative; width:min(100%,calc(48dvh * var(--ratio))); margin:auto; }
  img { width:100%; height:auto; display:block; }
  .sample { position:absolute; inset:0; }
  .sample :global(canvas) { display:block; width:100%; height:100%; }
  span { position:absolute; transform:translate(-50%,-50%); display:grid; place-items:center; min-width:1.6rem; min-height:1.6rem; padding:0 .15rem; border:1px solid var(--edge); background:var(--surface); color:var(--fg); font:clamp(1rem,3vw,1.4rem) var(--brand-font); }
</style>
