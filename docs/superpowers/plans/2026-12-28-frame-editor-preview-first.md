# Preview-first Frame Editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (recommended) or superpowers:subagent-driven-development to implement this plan. Steps use checkbox syntax for tracking.

**Goal:** On mobile, staff can upload a PNG, review a clean sample preview, and save a draft without opening editing tools.

**Architecture:** Keep the staff editor on one screen. Put slot controls and frame management behind separate disclosures; derive the primary action from draft state and the existing public snapshot, without changing the API.

**Tech Stack:** Existing React/TypeScript, CSS, Playwright.

**Spec:** [Approved preview-first design](../specs/2026-12-28-frame-editor-preview-first-design.md).

## Global Constraints

- Change only `/staff` → **Khung ảnh** and its usage instructions. Keep theme, guest crop editor, camera flow, API, and version pinning unchanged.
- Keep automatic PNG detection (2/4/6), sample composition, manual move/resize, shot order, stale handling, duplication, and hiding. Never auto-save or auto-publish.
- No dependencies or performance rewrite. Run browser checks on mobile and desktop. No commit or push without permission.

## Review Focus

1. Open or replace PNG with newer work in flight: late results must not restore obsolete slots, controls, or status (Task 1).
2. Detection failure or a slot covered by art: warning stays visible and offers manual correction (Task 1).
3. Keyboard-only editing: exact fields and shot ordering remain reachable through disclosure (Task 1).
4. Reopen a visible frame with draft changes only to PNG: do not mistake it for the published copy (Task 2).
5. Reopen an unchanged visible frame, or open a hidden frame: show published status for the former and an explicit republish action for the latter (Task 2).

### Task 1: Put upload and preview first

**Files:** Modify `web/src/components/FrameEditor.tsx`, the `.staff-frame-*` section of `web/src/pages/staff.css`, and `web/e2e/frame-editor.spec.mjs`.

**Interfaces:** Keep `FrameEditor({ token, requestUnlock })` and PNG/slot logic unchanged. Add local `editingSlots: boolean`, initially false; use native disclosure for precise controls and frame management. Task 2 places primary actions by the preview.

- [ ] Extend existing Chromium coverage: at 390 px, before upload assert `PNG khung` is visible and `Số ô ảnh` is not. After valid upload assert `Xem thử khung` is visible, `Di chuyển ô 1` and `X (%)` are hidden, and document width does not exceed viewport width. Assert open-edge warning appears without opening technical controls. Activate `Chỉnh ô ảnh` by keyboard, assert handle visible, open `Chỉnh chi tiết`, move a slot with `X (%)` and change shot order; close editing and reopen to confirm edits persist. Keep existing drag, stale upload, and replacement assertions; open disclosures explicitly where those tests need controls.
- [ ] Build and run `npx --no-install playwright test web/e2e/frame-editor.spec.mjs --workers=1 -g 'staff editor detects'`; expect failure against the existing always-visible controls.
- [ ] Move upload before technical controls; place preview and warnings before the inspector on mobile. Render handles only in edit mode; reset mode on successful selection, duplication, and new draft, not on every upload. Show `Chỉnh chi tiết` only in edit mode; put slot count, selector, exact fields, and order there. Surface detection/coverage warnings beside `Chỉnh ô ảnh`; leave `Dùng ô đã dò` next to upload result and preserve its current explicit-apply behavior. Put catalog and duplication behind **Quản lý khung**, after the work area on mobile. Keep existing token values and minimum 44 px controls.
- [ ] Rebuild and rerun the targeted test; expect pass. Inspect empty, clean preview, and active editing at 390 px and desktop in Chromium. Check tab order, visible focus, long frame names, and narrow widths without horizontal overflow.

### Task 2: Give save and publish distinct states

**Files:** Modify `web/src/components/FrameEditor.tsx`, `web/e2e/frame-editor.spec.mjs`, and `.agent/skills/rbs-photobooth-frame/SKILL.md`.

**Interfaces:** Staff `Frame` keeps `revision`, `publishedVersion`, and `visible`. Existing `GET /api/frames/:id` gives the visible version's `version`, `name`, `photoSlots`, and `src`; its immutable `src` serves the PNG. `revision` is not a publication marker: save, publish, and hide all increment it.

- [ ] Extend browser coverage: on a new upload with a name, `Lưu nháp` is enabled and `Xuất bản` is unavailable; after save, `Xuất bản` is the primary action. After publication, reopen and assert published status instead of another primary publish action. Save a replacement PNG with unchanged name and slots but different bytes, reopen, and assert `Xuất bản` is the primary action; publish, hide through management, then assert explicit republish is available. Retain checks that stale/inspecting states block writes and an active guest retains its original artwork.
- [ ] Rebuild and run `npx --no-install playwright test web/e2e/frame-editor.spec.mjs --workers=1`; expect new publication-state assertions to fail before implementation.
- [ ] Keep one primary action: new or edited frame → `Lưu nháp`; saved pending/hidden frame → `Xuất bản`; unchanged visible frame → status. Use local operation outcomes for immediate transitions after save, publish, and hide. When opening an existing visible frame, compare the saved draft against its public snapshot: require matching published version, compare name and ordered coordinates first, and compare actual PNG bytes only if those match. Show checking state without blocking preview. Ignore stale results after selection or write; on fetch error or version mismatch show an explicit retry/reload, not a false published status or blind publish. Keep existing optimistic revision checks and put hide/duplicate in management. Update the project skill to match the new labels and order.
- [ ] On the project's Node runtime, run `npm run build`, `node --test web/test/frame-slot-detection.test.mjs web/test/templates.test.mjs api/test/frames.test.mjs`, and `npx --no-install playwright test web/e2e/frame-editor.spec.mjs --workers=1`; expect all to pass. Visually verify the primary action transition on mobile and desktop. Check only editor CSS, editor code, scoped tests, and local usage instructions are changed by this work.
