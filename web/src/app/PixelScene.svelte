<script lang="ts">
  import blossom from '../assets/pixel/tet/blossom.svg'
  import branch from '../assets/pixel/tet/mai.svg'
  import lantern from '../assets/pixel/tet/lantern.svg'
  import envelope from '../assets/pixel/tet/lixi.svg'
  import sparkle from '../assets/pixel/tet/sparkle.svg'
  import bench from '../assets/pixel/lab/pick-bench.svg'
  import rover from '../assets/pixel/lab/workshop-rover.svg'

  let { theme, paused = false }: { theme: 'tet' | 'lab'; paused?: boolean } = $props()
</script>

<div class="scene" data-scene={theme} data-paused={paused} aria-hidden="true">
  {#if theme === 'tet'}
    <img class="branch" src={branch} alt="" />
    <img class="lantern" src={lantern} alt="" />
    <img class="petal petal-one" src={blossom} alt="" />
    <img class="petal petal-two" src={blossom} alt="" />
    <img class="spark" src={sparkle} alt="" />
    <img class="envelope" src={envelope} alt="" />
  {:else}
    <div class="rail"></div>
    <img class="rover" src={rover} alt="" />
    <img class="bench" src={bench} alt="" />
    <i class="spark lab-spark"></i>
  {/if}
</div>

<style>
  .scene { position:relative; width:100%; height:100%; min-height:7.25rem; isolation:isolate; }
  img { position:absolute; display:block; height:auto; image-rendering:pixelated; }
  .branch { inset:3% 0 auto auto; width:84%; }
  .lantern { inset:7% auto auto 13%; width:12%; transform-origin:50% 4%; }
  .petal { width:7%; }
  .petal-one { inset:50% auto auto 32%; }
  .petal-two { inset:37% 17% auto auto; }
  .spark { inset:auto auto 14% 11%; width:8%; }
  .envelope { inset:auto 13% 6% auto; width:9%; }
  .rover { inset:auto auto 24% 12%; width:34%; }
  .bench { inset:auto 6% 24% auto; width:37%; }
  .rail { position:absolute; inset:auto 5% 23% 6%; height:3px; background:var(--edge); }
  .lab-spark { position:absolute; inset:32% 44% auto auto; aspect-ratio:1; width:5px; background:#c8faff; box-shadow:8px -8px #3cc5eb,-6px 12px #58a6fc; }
  @media (prefers-reduced-motion:no-preference) {
    .lantern { animation:sway 4.8s cubic-bezier(.45,0,.55,1) infinite alternate; }
    .petal { animation:drift 5.2s cubic-bezier(.29,.65,.44,1) infinite; }
    .petal-two { animation-delay:-2.2s; }
    .spark,.envelope { animation:float 3.8s ease-in-out infinite alternate; }
    .envelope { animation-delay:-1.8s; }
    .rover { animation:patrol 6s ease-in-out infinite alternate; }
    [data-paused=true] > :is(img,i) { animation-play-state:paused; }
  }
  @keyframes sway { from { transform:rotate(-4deg); } to { transform:rotate(5deg); } }
  @keyframes drift { 0% { transform:translate(-5px,-14px) rotate(-18deg); opacity:0; } 22%,70% { opacity:1; } 100% { transform:translate(18px,35px) rotate(28deg); opacity:0; } }
  @keyframes float { to { transform:translateY(-8px); } }
  @keyframes patrol { to { transform:translateX(16%); } }
</style>
