# Booth Capture Reliability Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** Complete the five approved capture improvements without changing the existing photo delivery and print journey.

**Architecture:** Keep one server draft per booth run. The server owns accepted sources, write ownership, the shot count and invite rotation; the booth owns the countdown and candidate images. Extend the existing locked recovery flow rather than creating an image manager.

**Tech Stack:** Svelte, TypeScript, Go, SQLite, existing browser camera and Canvas APIs.

**Spec:** `docs/superpowers/specs/2026-12-29-booth-capture-reliability-design.md`.

## Global constraints

- Keep 5 seconds per shot, full camera preview, seven-day finished link, and no automatic photo deletion.
- Keep frame selection and the active draft's frame ID intact; preserve phone editing and print behavior.
- Keep customer images and invite codes out of logs. Staff setting is private; booth reads the effective count from the newly created draft.
- No commits without user authorization. Follow repo verification rules and run targeted cases after last edit.

## Review focus

- Resume with a middle hole and an old request arriving late: task 2, exactly the new writer can fill the hole.
- Retake response lost then retry: task 2, no second revision or QR rotation.
- Phone has fetched photos but not claimed: task 2, test both claim/replace orderings and stale invite rejection.
- Preview still has data after signal loss: task 3, do not accept stale frame or let a callback from a previous countdown write.
- Setting flips while a framed session runs: tasks 1 and 4, old session retains both frame and shot count across refresh.

## 1. Pin the shot count in the draft

**Files:** `backend/internal/session/{schema.sql,draft.go,draft_test.go}`, `backend/internal/httpapp/{draft.go,routes.go,draft_test.go}`, `web/src/app/{Staff.svelte,Booth.svelte,Handoff.svelte,Receive.svelte}`, `web/src/app/Arrange.svelte` if its existing spare-selection UI requires two spares.

- [ ] Add persistent private capture settings, defaulting to two spares. Follow existing staff authentication and validate explicit boolean writes. Keep settings separate from printing.
- [ ] Store count in a draft-keyed companion row created in the same transaction as the draft and its frame. Read the setting within that transaction. Derive `total = slots + 2` only for legacy rows and legacy creation, not for a new short draft. For managed creation, return `{id, total, writeEpoch}`; task 2 owns initialization of `writeEpoch`. Return `total` in draft info to both authorized operator and invite holder, including after refresh. Use it for source bounds and completeness checks.
- [ ] Add the two staff options and show confirmed setting after save. Use `total` for phone receive length and progress; keep `slots` for composition. The booth's managed creation in task 4 pins this total before countdown.
- [ ] Add focused Go HTTP/store cases for unauthorized setting writes, reload persistence, default/short framed drafts, toggling with an active draft, and unchanged legacy rows. Keep the original phone test and add a short-mode counterpart in task 4.

## 2. Fence writes and publish retakes atomically

**Files:** `backend/internal/session/{schema.sql,draft.go,draft_test.go}`, `backend/internal/httpapp/{routes.go,draft.go,draft_test.go}`.

- [ ] Extend managed draft state with a positive write epoch initialized to 1; expose it only to the operator. Require the matching epoch on managed source mutations. Add a staff-authenticated recovery mutation on the existing draft that increments the epoch before taking the saved-index snapshot. Keep recovery checks for claimed, closed and finished drafts. Return `savedIndices: number[]` as ordered actual indices, not a prefix count. Test empty, sparse and complete snapshots and rejection of stale writes.
- [ ] Keep ordinary managed PUT immutable and idempotent for identical bytes. Add explicit replacement with an operation ID, epoch and existing source index. Validate JPEG and reject a different payload for a reused operation ID. Under the same transaction and draft lock as other competing operations, archive the previous JPEG, replace the active source, rotate the invite and record the operation result. Never alter the final link. Reject replacements on claimed, finished, or closed drafts. Operator info stays usable after an invite rotation.
- [ ] Add focused cases for same-operation retry, stale epoch, replacement of absent index, both claim/replace orderings, stale invite refusing source and claim, and retained previous JPEG. Use two distinguishable valid JPEG fixtures. Assert visibility and ownership through the existing HTTP handlers as well as stored content. Keep old PUT behavior for pre-existing drafts.

## 3. Capture one fresh frame and stage a retake

**Files:** `web/src/app/Booth.svelte`, `web/src/app/photos.ts` if needed, `web/src/capture/{types.ts,CaptureScreen.svelte}` if new state needs presentation, `web/test/foundation.spec.ts`.

- [ ] Maintain one cancellable capture attempt tied to the current camera generation, draft and index. Use camera frame notifications rather than polling video time to accept a shot; test supported booth browsers and fail visibly when freshness cannot be established. Start accepting only at the monotonic deadline within the bounded window. Cancel on mute, end, hidden tab, lock or reset; no auto-resume. Keep existing video sizing and independent theme presentation.
- [ ] On retake, keep old source and show a candidate with explicit keep/use actions. Cancel or camera loss before confirmation leaves old source untouched. Keep the existing QR/claim ownership intact until confirmation; do not call the current cancel-old-draft flow on entry to retake. After an ambiguous replace response retain the candidate and retry with the same operation ID or reconcile with the server; never silently show the new image as accepted.
- [ ] Add targeted browser cases for held/invalid frames, late callbacks, camera interruption, explicit confirmation and leaving a candidate unconfirmed. Reuse existing camera fixtures; drive timing without long real countdowns where possible, keeping a real countdown path in the existing journey.

## 4. Wire autosave, recovery and handoff

**Files:** `web/src/app/{Booth.svelte,Handoff.svelte,Receive.svelte}`, booth draft persistence helpers imported by `Booth.svelte`, `web/test/foundation.spec.ts`, `README.md`.

- [ ] At start, create one managed server draft and persist its reference before enabling countdown. Carry the server's `total` and `writeEpoch` with that draft. Queue encoding/write per captured slot outside the shot callback with at most one active write; cache pending bytes for retry. Keep per-slot saved/unsaved status. Do not announce save until server confirms. On reset, cancel local work, never associate late results with another draft.
- [ ] After staff unlock, call fenced recovery, restore only `savedIndices` and pinned frame/total, then choose the first missing index. Subsequent shots skip saved indices rather than assuming a dense prefix. Require a user action before restarting countdown. Complete drafts go to existing review/edit/delivery; phone-owned drafts stay on phone. Handoff requests QR only after all sources are confirmed, and refetches it after a successful retake.
- [ ] Extend foundation coverage for reload after partial save, a middle hole, an unconfirmed candidate, failed or delayed uploads, and switching mode during a run. Assert no QR with missing inputs and retain existing PC and phone handoff assertions. Document staff default and the difference between captured and saved.
- [ ] Final checks: `go -C backend test ./internal/session ./internal/httpapp -run 'Draft|Capture'`, `npm run build`, then `npm exec -- playwright test --config web/playwright.e2e.config.ts foundation.spec.ts --grep 'capture|retake|recover|short|phone'` using test titles matching the cases added. Verify staff settings and retake surface in Chromium. Record separately any physical-camera, USB or on-site rehearsal that cannot run here.
