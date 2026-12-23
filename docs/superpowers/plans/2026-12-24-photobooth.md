# RBS Photobooth Implementation Plan

> For agentic workers: use subagent-driven-development. Preserve existing working-tree changes.

**Goal:** Implement approved capture/select/share flow. **Architecture:** React camera loop with a single start gate; same-origin Fastify phone control and authenticated JPEG replacement. **Tech Stack:** React, TS, Canvas, Fastify, node:test. **Spec:** ../specs/2026-12-24-photobooth-design.md

## Global Constraints
Vietnamese guest UI. Keep desktop Python untouched. Pair once per event; public photo link read-only. No new infrastructure.

## Review Focus
Concurrent triggers, stale phone commands, camera permission, failed save/retry, isolation between guests.

- [x] Capture: Booth.tsx, booth-redesign.css. Capture 2N then call `<ShotSelection template={template} shots={shotsRef.current} />`. One start gate for all inputs. Test 2/4/6 slots and double triggers. Camera failure has retry.
- [x] Selection and editor: components/ShotSelection.tsx, CropEditor.tsx. Sort selected indices, enable compose only for N. Keep selected sources in memory after navigation for optional edit. Tests for deselect/order/limit. Show preview of selected shots. Initial upload returns editKey; save update under same token, retry preserves draft.
- [x] Remote: api/remote.mjs + React phone and pairing UI. Add router at /remote; expose useBoothRemote(ready:boolean,onStart:()=>void) and RemotePairing for Home. Tests for stale/double commands, distinct credentials. Avoid concurrent edits to shared files by wiring explicitly.
- [x] Session revisions: api/server.mjs + web/src/lib/api.ts; return editKey only on creation, updateSession(token,editKey,blob), atomic replace and cache revalidation. Test public read and restricted update; retain print.
- [x] Home/Result/Download: simplify frame choice, QR visible on successful upload, optional edit and print. Reset draft at end. Verify build, tests, visual flow where supported.
