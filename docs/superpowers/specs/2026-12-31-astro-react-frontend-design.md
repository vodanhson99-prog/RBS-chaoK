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
- Astro development and preview proxy `/api`, `/p`, `/edit`, `/guest`, and media requests to Blood `8888`; browser code uses same-origin relative URLs.
- QR and guest links use the frontend origin (`http://127.0.0.1:3000` locally, configured public Astro origin in deployment). Blood must not generate links containing the old guest listener port.
- Blood no longer owns separate operator and guest listeners. Authorization remains in API handlers and route groups; collapsing listeners must not expose operator pages or staff APIs to unauthenticated users.

## Route model

| Browser path | Astro page | API/media owner |
|---|---|---|
| `/booth` | `src/pages/booth.astro` + `BoothApp` | Blood `/api/booth/*` |
| `/staff` | `src/pages/staff.astro` + `StaffApp` | Blood `/api/staff/*` |
| `/guest/` | `src/pages/guest/index.astro` + guest app | Blood guest APIs/assets |
| `/edit/[invite]` | `src/pages/edit/[invite].astro` + edit app | Blood `/api/edit/*` |
| `/p/[token]` | `src/pages/p/[token].astro` + pickup app | Blood `/api/pickup/*`, images, downloads |
| `/ops/[...path]` | Astro static ops page/assets | Blood only for APIs |

Blood keeps API route contracts. HTML page responses move to Astro. Blood must return API/media responses for the paths Astro proxies and must not serve compiled Svelte HTML.

## Frontend structure

```text
web/
├── astro.config.mjs
├── package.json
├── tsconfig.json
├── src/
│   ├── layouts/BaseLayout.astro
│   ├── pages/{booth,staff,guest,index}.astro
│   ├── pages/edit/[invite].astro
│   ├── pages/p/[token].astro
│   ├── pages/ops/[...path].astro
│   ├── components/react/
│   │   ├── BoothApp.tsx
│   │   ├── StaffApp.tsx
│   │   ├── GuestApp.tsx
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
- `npm start` starts the production frontend/backend pair using the built Astro output and `backend/booth.exe`.
- `RBS_BACKEND_ORIGIN` defaults to `http://127.0.0.1:8888` for Astro proxy configuration.
- Blood accepts one `-listen 127.0.0.1:8888` (or equivalent) option. Old `-operator` and `-guest` listener options are removed after all callers and tests migrate.
- E2E uses frontend `3000` and backend `8888`, with isolated data and credentials. No test starts ports `8120`, `8121`, `4181`, or `4182` for application services.

## Security and data flow

1. Browser requests Astro at `3000`.
2. Astro proxies API/media requests to Blood at `8888` without exposing a second browser-facing API origin.
3. Blood authenticates operator/staff cookies, enforces CSRF origin against the configured frontend origin, and applies guest route restrictions.
4. QR links point to Astro's public origin; the frontend proxies the guest request to Blood.
5. Cookies remain `HttpOnly`, `SameSite=Strict`, and `Secure` when the configured public origin is HTTPS.

A public deployment must place Astro and Blood behind a trusted reverse proxy or expose Astro only. Blood must bind loopback by default.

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
- Unauthenticated requests cannot access booth/staff APIs or pages through the single listener.
- QR links and guest URLs use frontend origin and remain usable after a booth restart with the same data directory.
- No Go or Svelte dependency remains in the repository.

## Risks and controls

- **React porting scope:** migrate one user journey at a time; retain existing E2E coverage.
- **Camera/WASM regressions:** keep browser runtime assets unchanged and run Chromium tests with fake media.
- **Single-listener authorization drift:** add explicit unauthorized and wrong-origin tests for operator/staff/guest groups.
- **Astro proxy mismatch:** test JSON, multipart JPEG upload, binary image download, cookies, and redirects through port `3000`.
- **Public-link origin drift:** derive QR/public links from one configured frontend origin and test them through the proxy.
