# Astro + React Frontend Migration Design

**Date:** 2026-12-31  
**Branch:** `minhmice-brand-new-day-snapshot`

## Goal

Replace the Svelte frontend with Astro + React, preserve the booth, staff, guest editing, pickup, camera, WASM, canvas, and print flows, and run one Blood API listener on port `8888` with Astro on port `3000`.

## Decisions

- Astro owns page routing, document shells, static assets, and the development/preview server.
- React islands own all interactive UI. React is required because Astro alone does not provide the stateful client runtime used by camera capture, countdowns, retakes, editing, handoff, pickup polling, and print actions.
- Svelte is removed completely: no `.svelte` files, Svelte runtime, Svelte Vite plugin, Svelte checker, or Svelte-specific build config remain.
- Existing TypeScript domain logic, API paths, image assets, WASM assets, CSS visual language, and user-visible behavior are preserved unless a route must change for the single-listener topology.
- Blood serves API and durable media only on `127.0.0.1:8888` by default.
- Astro serves frontend pages on `127.0.0.1:3000`.
- Astro proxies `/api/*` and only the two existing media subpaths `/p/:token/image` and `/p/:token/download` to Blood `8888`, in development and in the built Node server. Do not proxy the HTML paths `/p/:token`, `/edit/:invite` or `/guest/`. Browser code uses same-origin relative URLs.
- QR and guest links use the frontend origin (`http://127.0.0.1:3000` locally, configured public Astro origin in deployment). Blood must not generate links containing the old guest listener port.
- Blood no longer owns separate operator and guest listeners. Authorization remains in API handlers and route groups; collapsing listeners must not expose protected API data to unauthenticated users or operator pages to a public guest host.

## Route model

| Browser path | Astro page | API/media owner |
|---|---|---|
| `/booth` | `src/pages/booth.astro` + `BoothApp` | Blood `/api/booth/*` |
| `/staff` | `src/pages/staff.astro` + `StaffApp` | Blood `/api/staff/*` |
| `/edit/:invite` | `src/pages/edit/[invite].astro` + guest editor | Blood `/api/edit/*` |
| `/p/:token` | `src/pages/p/[token].astro` + pickup app | Blood `/api/pickup/*`, images, downloads |

Blood keeps API route contracts. Astro renders HTML and serves all frontend assets. The existing `/ops/` and `/guest/` asset namespaces, if used by deployed links, belong to Astro rather than the API proxy. Guest SSR checks token availability through the existing Blood API and preserves the unavailable response for invalid, expired or revoked links. Astro keeps the existing privacy headers on guest HTML.

## Frontend structure

```text
web/
├── astro.config.mjs
├── package.json
├── tsconfig.json
├── src/
│   ├── layouts/BaseLayout.astro
│   ├── pages/{booth,staff,index}.astro
│   ├── pages/edit/[invite].astro
│   ├── pages/p/[token].astro
│   ├── middleware.ts       # Route boundary and streaming API/media proxy
│   ├── components/react/
│   │   ├── BoothApp.tsx
│   │   ├── StaffApp.tsx
│   │   ├── EditApp.tsx
│   │   ├── PickupApp.tsx
│   │   ├── CaptureScreen.tsx
│   │   └── shared interactive components
│   ├── lib/                 # API, capture, photos, frames, drafts, types
│   ├── assets/
│   └── styles/
└── public/hand-runtime/     # existing WASM/runtime assets
```

Use React state/effects and small hooks for existing Svelte reactive behavior. Do not introduce a new state library; existing flows are local to each app and API polling can remain hook-based.

## Port and process model

- `npm run dev` starts Astro on `3000` and Blood on `8888`.
- `npm run build` builds Astro and Blood.
- Astro uses the Node adapter for SSR and the API/media proxy. `npm start` runs the built Node entrypoint and `backend/booth.exe`. Both launchers print the bound addresses after startup, stop the sibling if either fails, and stop both on Ctrl+C. `npm run dev` builds Blood only if its executable is missing or backend build inputs changed; Astro handles UI reloads without rebuilding Blood.
- `RBS_BACKEND_ORIGIN` defaults to `http://127.0.0.1:8888` for Astro proxy configuration.
- Blood accepts one `-listen 127.0.0.1:8888` (or equivalent) option. Old `-operator` and `-guest` listener options are removed after all callers and tests migrate.
- The default-port smoke test uses frontend `3000` and backend `8888`; Playwright may use an isolated frontend/backend port pair to coexist with local development. Each test server uses isolated data and credentials. Old listeners are not started.

## Security and data flow

1. Browser requests Astro at `3000`.
2. Astro proxies API/media requests to Blood at `8888` without exposing a second browser-facing API origin.
3. Astro separates local operator traffic from public guest traffic using configured frontend hosts. With a separate public host, use an explicit guest path/method allowlist; deny `/booth`, `/staff`, and operator/staff APIs on that host. Unknown hosts are rejected. Never grant operator access based on untrusted `X-Forwarded-*` headers. Blood binds loopback and independently checks role and expected origin on protected API routes. Do not rewrite a browser `Origin` into a trusted value before validation.
4. QR links use the configured **guest frontend origin**, which defaults to the local frontend origin on port `3000`. For phone access, use a guest-only HTTPS host pointed at Astro, never at Blood. `-receive-only` disables booth/staff access and printing without invalidating existing pickup links.
5. Operator/staff cookies keep `HttpOnly` and `SameSite=Strict`; `Secure` follows the **operator** frontend origin. Preserve separate roles and `.env` behavior. With `RBS_LOCAL_MODE=true` and loopback frontend origins, passwords may match and must each be at least 8 bytes. Otherwise require distinct values of at least 12 bytes each. Never read these passwords into Astro's client bundle.

Stream JPEG bodies and downloads across the proxy; preserve status, content type, download disposition and `Set-Cookie`. The launcher must not publish the loopback API port externally. A public ingress must accept only the configured guest hostname and pass that hostname to Astro; it must never forward client-supplied host overrides or rewrite public requests onto the operator hostname.

## Migration sequence

1. Add Astro, React, TypeScript, and proxy configuration beside the existing Svelte build; add one minimal Astro page and prove ports.
2. Port shared API/types/photo/frame/capture primitives.
3. Port camera capture and booth flow, including countdown, retake, draft save/recovery, handoff, and final arrangement.
4. Port staff login, session recovery, print settings, print queue, payment, and delivery.
5. Port guest edit and pickup flows, QR links, image downloads, and polling.
6. Point Playwright to Astro `3000` and Blood `8888`; preserve behavior assertions and add route/auth boundary assertions.
7. Remove every Svelte file, package, config, script, generated Svelte output, and old Vite entrypoint. Remove Blood's two-listener code and update docs/scripts.

## Acceptance criteria

- No tracked or untracked project source contains `.svelte` or imports from `svelte`.
- `npm run build` produces Astro output and `backend/booth.exe`.
- `npm run dev` starts exactly Astro `3000` and Blood `8888` for application traffic.
- Booth, staff, guest edit, pickup, camera capture, retake, phone handoff, downloads, print queue, payment, and recovery E2E tests pass.
- API contract differential tests pass against the current Blood behavior baseline.
- Unauthenticated requests cannot access protected booth/staff API data. The sign-in views remain accessible on the configured operator host. Public guest hosts cannot access operator/staff pages or APIs even with an otherwise valid operator cookie. Wrong-origin writes are rejected.
- QR links and guest URLs use frontend origin and remain usable after a booth restart with the same data directory.
- No Go or Svelte dependency remains in the repository.

## Risks and controls

- **React porting scope:** migrate one user journey at a time; retain existing E2E coverage.
- **Camera/WASM regressions:** keep browser runtime assets unchanged and run Chromium tests with fake media.
- **Single-listener authorization drift:** add explicit unauthorized and wrong-origin tests for operator/staff/guest groups.
- **Astro proxy mismatch:** test JSON, raw JPEG uploads, binary image downloads, cookies, and redirects through the frontend.
- **Public-link origin drift:** derive QR/public links from one configured frontend origin and test them through the proxy.
