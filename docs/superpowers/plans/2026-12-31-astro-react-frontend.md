# Astro + React Frontend Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace Svelte with Astro + React without losing any photo booth flow, and run Astro on `3000` and Blood on `8888`.

**Architecture:** Astro's Node server owns pages, assets and the same-origin API/media proxy. React islands own interactive state. Blood retains its API and SQLite/file storage but exposes one loopback listener.

**Tech Stack:** Astro, `@astrojs/node`, `@astrojs/react`, React, TypeScript, Blood 0.0.28, SQLite, Playwright Chromium, Node.js 24+ on Windows.

**Spec:** [Astro + React migration design](../specs/2026-12-31-astro-react-frontend-design.md)

## Global Constraints

- No Svelte component, runtime, plugin, checker, lockfile package or old Vite entrypoint in the cutover.
- Preserve the current UI, focus/accessibility behavior, API paths and bodies, SQLite data, images, QR functionality and independent booth/staff permissions.
- Frontend defaults to `127.0.0.1:3000`; backend defaults to `127.0.0.1:8888`. No third application listener. Test ports can differ to isolate E2E.
- Guest origin defaults to frontend origin. A separate HTTPS guest host may access only guest pages, guest APIs, and intended frontend assets; preserve browser `Origin` and never trust client-supplied forwarded headers for role separation.
- Existing uncommitted Blood changes are the working baseline. Do not build a new worktree from the docs-only HEAD and assume Blood is there. Preserve uncommitted code, assets and `.env`. Capture contract fixtures with isolated credentials/data outside the active application data directory. Do not commit generated secrets, SQLite data or native executables. Use the scoped commit API for task checkpoints.
- Use the actual JSX/browser behavior in the existing tests as the specification for each component. Updating server launchers or URL fixtures is allowed; removing behavioral assertions or weakening selectors to pass is not.

---

## Task 1: Establish Astro runtime and capture the baseline

**Files:** Add `web/astro.config.mjs`, `web/src/layouts/BaseLayout.astro`, `web/src/pages/index.astro`; modify `web/package.json`, `web/package-lock.json`, `web/tsconfig.json`. Keep existing Svelte dev/build as the default until cutover. Temporary Astro commands: `dev:astro`, `build:astro`, `start:astro`.

- [ ] Record status of existing native config/auth tests and the 11 foundation/recovery/theme + 8 preview Playwright tests before cutover. Save response status, body shape, relevant headers and binary digests for working login/unauthorized, capture, handoff, pickup, download and staff/print flows with fixture data. Normalize generated IDs, timestamps and the old/new guest origins rather than comparing credentials or tokens. Retain the pre-change `booth.exe` outside the repo as the differential reference.
- [ ] Add Astro/React dependencies in `web`; lock compatible versions together. Use strict Astro TS config and `react-jsx` without applying that change to framework-independent `.ts` domain code. Add this base serving contract:

```js
import { defineConfig } from 'astro/config'
import node from '@astrojs/node'
import react from '@astrojs/react'

export default defineConfig({
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  integrations: [react()],
  server: { host: '127.0.0.1', port: 3000 },
  outDir: './dist-astro',
})
```

- [ ] Add shared layout with `lang="vi"`, title and viewport metadata; index redirects to `/booth` once Task 3 owns that page. Build using `npm --prefix web run build:astro`; confirm built Node entry exists and both dev and built shell render on `3000` without loading a Svelte bundle. Gate later slices on the exact dependency versions and app paths from this task.

## Task 2: Blood single listener and Astro streaming boundary

**Files:** `backend/config.blood`, `backend/config_tests.blood`, `backend/main.blood`, `backend/http/{app,static,support}.blood`, `backend/auth.blood` only if tests expose a cookie/origin mismatch; create `web/src/middleware.ts` and `web/test/proxy.spec.ts`. `backend/http/static.blood` should be removed if no caller remains.

**Interfaces:** Blood flags `-listen 127.0.0.1:8888`, `-operator-origin http://127.0.0.1:3000`, `-public-origin`, `-data` and `-receive-only`. Astro server runtime defaults: `RBS_BACKEND_ORIGIN`, `RBS_OPERATOR_ORIGIN`, `RBS_PUBLIC_ORIGIN`; launcher sets these consistently with the flags and provides receive-only state to Astro. Proxy callable from middleware and SSR checks: `forward(request: Request, path: string): Promise<Response>`; `path` is always an admitted local path plus query, never an external absolute URL.

- [ ] Replace obsolete config assertions with tests of the single listener, frontend origin defaults, rejection of non-loopback bind, public HTTPS, local `.env` password policy and receive-only. Add a post-cutover Playwright request test using the test launcher's `guestOrigin` fixture; it must fail before route segregation exists:

```ts
for (const path of ['/booth', '/staff', '/api/operator', '/api/staff/operator']) {
  const response = await request.get(guestOrigin + path, { maxRedirects: 0 })
  expect(response.status()).toBe(404)
}
```

- [ ] Run native `blood test config_tests.blood --engine native --offline`; confirm failures reflect missing `-listen`/origin behavior. Also test guest-host rejection with a valid staff cookie sent explicitly; keep the wrong-origin POST and no-cookie `401` assertions independent.
- [ ] In Blood, register both existing API route groups on one listener; derive guest/ops dispatch from the route, never from a browser-provided role. Maintain existing `Auth.guard`, operator `Origin` validation and guest write checks. Drop HTML serving and `-assets` after callers move to Astro. Keep guest edit, pickup, and two media paths; preserve the existing receive-only behavior for photos and printing. Derive QR links from `-public-origin`, not the bind address.
- [ ] In Astro middleware, allow only configured frontend hosts. Match public guest paths and methods explicitly against `backend/http/app.blood`: guest editor/info, sources GET, claim POST, final PUT, resume-final POST, pickup info GET, media GET and guest print requests GET/POST. Allow guest HTML via SSR, not through Blood. Deny operator paths at the guest host even with a valid cookie. Forward request stream with Node `duplex: 'half'` when a body exists; do not follow upstream redirects. Preserve `Origin`, cookies, status, `Set-Cookie`, content type and download disposition; remove hop-by-hop headers and do not copy a stale encoding/length after fetch decoding. Proxy errors return a clear non-sensitive gateway error. Do not publish `8888` externally.
- [ ] Run targeted native config/auth tests and direct requests to the updated Blood executable. Expected: authentication/CSRF/receive-only contract unchanged, application HTML owned only by Astro, binary JPEG digest equal to baseline, wrong-origin writes rejected. Exercise the full middleware assertions once Task 6 wires both processes.

## Task 3: Port capture, booth and shared interaction

**Files:** Add `.tsx` siblings of `web/src/capture/CaptureScreen.svelte`, `web/preview/CapturePreview.svelte`, and `web/src/app/{BoothEntry,Booth,OperatorGate,PixelLobby,PixelScene,PixelFrame,Handoff,Finish,Arrange}.svelte`. Create `web/src/pages/booth.astro`, `web/src/pages/preview.astro`; update `web/src/index.ts` at cutover. Keep `web/src/capture/types.ts`, state types, frame assets, `photos.ts`, `editDraft.ts` and `http.ts` as the shared contracts.

**Interfaces:** Preserve `CaptureScreenProps` from `web/src/capture/types.ts`, `onAction(CaptureAction)`, and the same `request`, `json` and generation handling from `web/src/app/http.ts`. The shared `OperatorGate.tsx` takes `{ staff?: boolean; children: React.ReactNode }`. `Arrange.tsx` retains the existing props and externally visible callbacks from its `$props` declaration.

- [ ] Run `npx playwright test --config web/playwright.preview.config.ts -g 'keyboard focus|countdown|retake failure'` against Astro; keep existing assertions and record missing-route/interaction failures before porting.
- [ ] Mount a client-only React capture island in Astro (no server access to camera, window, canvas or storage). Render markup/labels unchanged. Svelte derived values become render-time computations; DOM update and focus sequencing use React refs and layout effects, not artificial timeouts. Use functional state writes for timer callbacks, clean up timer/media subscriptions, and stop tracks on failure/unmount. Preserve `web/public/hand-runtime` URLs and canvas/photo output.
- [ ] Port booth and arrangement component siblings the same way; maintain durable writes, retry, cancellation/retake semantics, local draft recovery, and original/sticker flow. Preserve scoped style behavior by importing styles under component selectors instead of making generic selectors global.
- [ ] Run the full eight `capture.spec.ts` cases and `pixel-theme.spec.ts` through Astro, then the foundation capture/retake, camera stalls and six-source handoff cases with Blood. Do not remove Svelte originals while callers still use them.

## Task 4: Port staff and print management

**Files:** Add `.tsx` siblings of `web/src/app/{StaffEntry,Staff,PrintGroup}.svelte`; create `web/src/pages/staff.astro`. Reuse `OperatorGate.tsx` from Task 3; preserve shared `http.ts` types and helper signatures.

- [ ] Point the staff Playwright cases `staff confirms the selection once` and `staff refresh cannot shrink` at the Astro page and confirm they fail before it is mounted. No changes to order/total assertions.
- [ ] Translate existing staff/print markup and state. Keep selected order IDs and prices stable during polling; keep request generation and cleanup on logout, stale result rejection, discard, payment and delivery updates. Mount with `<StaffEntry client:only="react" />`. The booth role must not satisfy the staff gate.
- [ ] Run `npx playwright test --config web/playwright.e2e.config.ts -g 'staff confirms|staff refresh|staff short capture'`. Verify actual queue, payment and delivered state, including refresh and lost/late response cases already covered by the tests.

## Task 5: Port guest editor, pickup and QR flow

**Files:** Add `.tsx` siblings of `web/src/app/{Receive,Pickup}.svelte`; create `web/src/pages/{edit/[invite],p/[token]}.astro`. Reuse `Arrange.tsx`, `photos.ts`, `editDraft.ts` and API helpers. Add invalid-link and restart regression cases in `web/test/proxy.spec.ts`.

- [ ] Point `handoff-recovery.spec.ts` and guest pickup cases at the Astro routes before the port, confirming the expected failures. Preserve browser contexts separate from the booth context.
- [ ] SSR gets just the token status from Blood's existing info endpoint, preserving unavailable status for invalid/revoked links; set the existing privacy headers on page responses. Pass only the route token into the mounted React component. Preserve source-fetch retry, durable recovery, claim and final upload semantics, and set request abort/cleanup on route exit. Keep relative image/download URLs exactly `/p/${token}/image` and `/p/${token}/download`.
- [ ] Confirm QR and invite URLs have the frontend origin, guest downloads return the same JPEG, and successful pickup and denied/revoked pickup keep their status after restart using the same temporary data folder. Run recovery and foundation cases (`phone`, `guest submits`, `sticker export`, `download`) with the proxied Blood server.

## Task 6: Cut over scripts, verify both ports and delete Svelte

**Files:** Root `package.json`, `README.md`, `.gitignore`, `docs/brand-new-day/01-dinh-huong/chay-brand-new-day.md`; `web/package.json`, `web/package-lock.json`, `web/playwright.{e2e,preview}.config.ts`, `web/scripts/serve-e2e.mjs`; create `web/scripts/run.mjs`. Remove the 16 `.svelte` files listed in Tasks 3–5, `web/src/app/{booth,staff,pickup}.ts`, `web/preview/main.ts`, all legacy Svelte HTML entrypoints, `web/vite.config.ts` and `web/vite.app.config.ts`. Remove obsolete generated Svelte build directories from this checkout only.

- [ ] Make root `dev` launch the Astro dev CLI and Blood; root `start` launch the built Node adapter entrypoint and Blood. Use absolute executable paths and child argument arrays, not string interpolation through `cmd`; preserve passthrough flags including Windows data paths with spaces. `build` checks and builds Astro plus `npm run build:backend`. Keep one launcher for dev/start/E2E; E2E supplies isolated data and fixture credentials without reading the real `.env`. Print frontend URLs and backend address only after readiness; fail on occupied fixed ports rather than silently using another port. Stop both children on signal or sibling failure. Dev uses a backend input fingerprint (Blood sources, manifest/lock, build script and native inputs) to skip unchanged builds.
- [ ] Run default-port smoke with disposable data: start via `npm run dev`, verify `/booth` via `3000`, direct workload via `8888`, then terminate and verify both sockets close. Repeat with built `npm start`. Run isolated-host `proxy.spec.ts` for unauthorized/protected paths, forged forwarded-host headers, cross-origin writes, JPEG streaming, redirect and cookie behavior; compare recorded business contract with the baseline.
- [ ] Once migrated flows pass, remove legacy Svelte files, packages from manifest/lock and obsolete output; require this check to pass:

```js
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
const files = readdirSync('web/src', { recursive: true })
assert(!files.some(file => String(file).endsWith('.svelte')))
const { packages } = JSON.parse(readFileSync('web/package-lock.json', 'utf8'))
assert(!Object.keys(packages).some(key => /(?:^|\/)node_modules\/(?:svelte(?:-check)?|@sveltejs\/[^/]+)$/.test(key)))
```

- [ ] In docs replace old operator/guest port flags and terminal addresses with `3000`/`8888`; document guest HTTPS ingress restricted to the guest hostname and secure launch. With the final lockfile, verify install/build, `npm test`, E2E and preview in Windows. Run the regression checks after the last edit. Record which checks preserve baseline behavior, and disclose camera hardware/public tunnel checks if not performed. Save scoped checkpoint, not unrelated work.
