<script lang="ts">
  import { onMount, tick, type Snippet } from 'svelte'
  import { authenticated, HttpError, json, request } from './http'
  let { children, staff = false }: { children: Snippet; staff?: boolean } = $props()
  const path = $derived(staff ? '/api/staff' : '/api')
  let mounted = $state(false)
  let ready = $state(false)
  let signedIn = $state(false)
  let password = $state('')
  let problem = $state('')
  let busy = $state(false)
  let input = $state<HTMLInputElement>()
  let previous: HTMLElement | null = null
  async function focusLogin() { await tick(); input?.focus() }
  onMount(() => {
    window.addEventListener('rbs-auth-needed', reauthenticate)
    void request(path + '/operator', { signal: AbortSignal.timeout(10000) }).then(() => { mounted = signedIn = true }, cause => {
      if (!(cause instanceof HttpError && cause.status === 401)) problem = 'Không kết nối được máy chủ. Kiểm tra kết nối rồi thử đăng nhập.'
    }).finally(() => { ready = true; if (!signedIn) void focusLogin() })
    return () => window.removeEventListener('rbs-auth-needed', reauthenticate)
  })
  function reauthenticate(event: Event) {
    if ((event as CustomEvent<string>).detail === path && signedIn) {
      previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
      signedIn = false
      void focusLogin()
    }
  }
  async function login(event: SubmitEvent) {
    event.preventDefault()
    if (busy) return
    busy = true; problem = ''
    try {
      await request(path + '/login', { ...json({ password }), signal: AbortSignal.timeout(10000) })
      authenticated(path); password = ''; mounted = signedIn = true
      await tick(); previous?.focus(); previous = null
    }
    catch (cause) { problem = cause instanceof HttpError && (cause.status === 401 || cause.status === 403) ? 'Mật khẩu không đúng. Hãy thử lại.' : 'Không kết nối được máy chủ. Kiểm tra kết nối rồi thử lại.' }
    finally { busy = false }
  }
</script>

{#if mounted}<div hidden={!signedIn}>{@render children()}</div>{/if}
{#if !ready}<p class="panel" role="status">Đang kiểm tra phiên…</p>
{:else if !signedIn}
  <main class="panel narrow">
    <h1>{staff ? 'Đăng nhập staff' : 'Vận hành booth'}</h1>
    {#if mounted}<p>Phiên đã hết. Đăng nhập lại rồi thử lại thao tác đang dở.</p>{/if}
    <form onsubmit={login}>
      <label>Mật khẩu vận hành <input bind:this={input} type="password" autocomplete="current-password" bind:value={password} required aria-invalid={Boolean(problem)} aria-describedby={problem ? 'login-error' : undefined} oninput={() => problem = ''}></label>
      <button class="primary" disabled={busy}>Đăng nhập</button>
    </form>
    <p id="login-error" role="status">{problem}</p>
  </main>
{/if}
