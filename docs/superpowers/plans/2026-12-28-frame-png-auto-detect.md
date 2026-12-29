# PNG Frame Auto-Detection Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a PNG in `/staff` → **Khung ảnh**, detect its photo slots on upload, preview with local sample images, then adjust by hand and publish through the existing workflow. Document the workflow in a project-local skill.

**Architecture:** Keep alpha detection as a pure function over original-size RGBA pixels. The existing Frame Editor owns upload, candidate slots, edit protection and preview. Photo output still uses the existing slot contract and `composeStrip`; no API changes.

**Tech Stack:** Existing React, TypeScript, Canvas, Node 26 `node:test`, Playwright and existing `pngjs` test fixtures.

**Spec:** [Tự đặt ô từ PNG trong Frame Editor](../specs/2026-12-28-frame-png-auto-detect-design.md). Option A and the design approved in chat; implementation not started.

## Global Constraints

- **Keep all theme code, assets, selection behavior and research unchanged.** No second editor, new backend route, frame format, dependency or scaffold.
- Keep current capture, QR, publish/version pinning and hide behavior. No auto-save or auto-publish. No face detection, background removal or artwork rewriting.
- Preserve 2/4/6 rectangular slots `{ x, y, w, h }` normalized to the artwork, and existing drag/resize, numeric inputs and order controls. PNG alpha supplies the actual visible shape. No new sliders.
- Match `api/frames.mjs`: 8 MiB, non-interlaced PNG, maximum 4096 px per side and 8,000,000 pixels. The server remains authoritative for complete PNG validation. No customer photos, camera or network needed for editor samples.
- Do not commit or push without explicit authorization. If authorized later, use the session's selective commit tool, not `git add`/`git commit`.

## Review Focus

1. Pale opaque decorations must not count as holes; rounded antialiased edges must show sample content right up to the artwork (Task 1 + Task 2).
2. Two valid-looking holes plus a third large edge-connected opening must not quietly select two (Task 1).
3. Two separate irregular holes whose bounding rectangles overlap must not be applied as an ordered layout (Task 1).
4. A bad replacement must not destroy an existing draft; quick consecutive uploads or starting a different draft must invalidate late results (Task 2).
5. A manual move while detection is pending must win until the staff explicitly accepts the suggestion (Task 2).

### Task 1: Detect bounded photo slots from original PNG alpha

**Files:** create `web/src/lib/frameSlotDetection.ts` and `web/test/frame-slot-detection.test.mjs`. Reuse `TemplateSlot` from `web/src/lib/templates.ts` by type-only import.

**Produces:** `type FrameSlot = Pick<TemplateSlot, 'x' | 'y' | 'w' | 'h'>`; `type FrameSlotDetection = { ok: true; slots: FrameSlot[] } | { ok: false; reason: 'no-slots' | 'open-edge' | 'unsupported-count' | 'overlap' }`; `detectFrameSlots(rgba: Uint8ClampedArray, width: number, height: number): FrameSlotDetection`. Caller passes a valid, bounded original-size RGBA raster.

- [ ] **Write detector tests.** Build RGBA fixtures in memory (no checked-in binaries). For 2, 4 and 6 closed openings, assert `assert.deepEqual(result, { ok: true, slots: expected })`, with `expected` in row order and computed from fixture pixel bounds, including a row with staggered top edges. Include one vertically stacked four-cut fixture. In the rounded-corner fixture put a semitransparent rim around each clear opening; assert the slot encloses the visible rim, not just the fully clear core. Add tiny transparent decals and opaque white marks; neither changes the expected slots. Assert the reason for no openings (`no-slots`), two closed openings plus a large third opening connected to the edge by a one-pixel channel (`open-edge`), 1/3/5/7 closed openings (`unsupported-count`), and separate components whose bounding rectangles intersect (`overlap`).
- [ ] **Run RED:** `node --test web/test/frame-slot-detection.test.mjs`. Expect failure before the detector exists.
- [ ] **Implement detector.** Scan alpha only; use four-connected components of pixels with alpha below 255 so a connected antialiased rim is included. Require a clear core (alpha ≤ 32) before treating a component as an opening. Initial noise gate: core pixel count ≥ 0.5% of raster area and core bounds ≥ 5% of width and height; calibrate against available frame artwork and fixture sizes. Apply the same gate to boundary-connected components; if any qualify, suggest manual setup rather than guessing. These thresholds are design defaults, not a promise for every artwork. Derive bounding rectangles from the qualifying components, reject positive-area intersections, and group into rows by vertical overlap of at least half the smaller height against the first slot in the row; order rows from top to bottom and members left to right. Normalize once using original bounds; no mutation, resize or RGB conversion. Bound traversal memory by pixel count; no per-pixel objects or recursion.
- [ ] **Run GREEN:** `node --test web/test/frame-slot-detection.test.mjs`. Expect all detector fixtures to pass.

### Task 2: Integrate upload, draft protection and sample preview

**Files:** modify `web/src/components/FrameEditor.tsx` and `web/e2e/frame-editor.spec.mjs`. Reuse `web/src/lib/compose.ts` unchanged. Keep PNG fixtures in the existing browser test file with its `pngjs` loader.

**Consumes:** Task 1 `detectFrameSlots` and `FrameSlot`. Existing composer `loadTemplateAssets(template, { cache: false })` and `composeStrip(shots, overlay, slots)`.

**Produces:** Existing staff route with automatic detection, manual fallback and a conditional **Dùng ô đã dò** action. Local upload handling `inspectFramePng(file: File): Promise<FrameSlotDetection>`: file/header/decode errors reject; a successfully read PNG with no reliable layout returns a detector failure, not a rejected upload.

- [ ] **Write browser tests before integration.** Extend the existing fixture for a genuine opaque overlay with off-default holes. For a new draft assert `Số ô ảnh` and per-slot bounds match auto-detection without clicking a detection button; check a colored sample inside each opening, an unchanged artwork pixel, and no dark seam at a rounded edge. Include a partially transparent valid PNG with no usable layout; assert status explains fallback and numeric controls can still change its slot. Test invalid bytes and an over-limit IHDR before raster allocation; assert error and prior artwork/positions remain. For a saved draft with modified positions, replace PNG; wait for **Dùng ô đã dò**, assert old coordinates before click and new coordinates after. Change a coordinate while inspection is pending in a new draft and make the same assertions. Hold a decode promise with Playwright init code for its selected fixture, load another PNG or open another draft, then resolve the held decode; assert only the current PNG and its positions remain. Keep the existing published-art pinning and draft-conflict assertions; synchronize on settled upload/preview state before recording a save.
- [ ] **Run RED:** `npm run build && npx --no-install playwright test web/e2e/frame-editor.spec.mjs --workers=1`. Expect missing automatic bounds or suggestion, not an unrelated setup failure.
- [ ] **Implement bounded upload once per file.** `inspectFramePng` checks size, signature, IHDR dimensions and interlace byte before decoding. Decode original size, read alpha from an original-size canvas, and release decoded resources when done. Keep last valid draft artwork until inspection succeeds; reject fully opaque PNGs as the existing API does. Preserve PNG bytes as supplied; the existing API still verifies them on save. Use the existing editor's load/error messaging conventions. No retry on pointer movement.
- [ ] **Wire application safely.** Invalidate the current upload and candidate on every new file selection, before validating it, and on new draft, draft switch, duplicate or unmount. Canceling the file picker is not a selection. Only the current upload may update preview or slots. Capture whether the draft had saved or edited slots when upload began, and check for subsequent positional changes before applying; when either applies, store the detected layout separately and expose **Dùng ô đã dò**. Changing just the title of a new draft does not count as a slot edit. Choosing the suggestion resets the active slot to the first, marks the draft changed and does not persist it. On a detector failure, keep current positions and offer manual controls; on an invalid file, keep both current artwork and positions. Do not save the obsolete artwork while a replacement is still pending.
- [ ] **Render local sample imagery.** Replace plain numbered swatches with high-contrast, locally drawn compositions containing a subject and off-center landmarks so crop is obvious. Keep visible shot order, use the real compositor with the existing alpha overlay, and keep preview resize out of detection. No external asset, camera permission or analyzer.
- [ ] **Run GREEN:** `npm run build && npx --no-install playwright test web/e2e/frame-editor.spec.mjs --workers=1`. Expect all frame browser cases, including existing publish/version behavior, to pass. Open `/staff` → **Khung ảnh** in a browser and inspect an actual valid fixture and a manual fallback at desktop/mobile widths; verify positions and controls are visible, status is understandable and artwork stays above the sample.

### Task 3: Project-local skill for adding frames

**Files:** create `.agent/skills/rbs-photobooth-frame/SKILL.md`. No runtime code or global configuration changes.

**Consumes:** Task 2 behavior and labels, existing versioned draft/publish flow, PNG acceptance limits in `api/frames.mjs`.

**Produces:** `rbs-photobooth-frame`, a discoverable skill for importing or updating PNG frames, including manual alignment when detection is ambiguous.

- [ ] **Baseline before writing.** Read `writing-skills` and project-local skill guidance. Run fresh-context scenarios without the new skill: a proper 4-hole PNG under time pressure; a PNG with a white placeholder or edge-connected hole; replacing a published frame while a session uses it. Record omissions against: alpha requirements, automatic preview, manual correction and shot order, separate save/publish, no theme changes. Capture failing behavior before authoring.
- [ ] **Write the skill.** Give it `name`/`description` frontmatter and triggers for frame PNG, auto-detect and staff editing. Include PNG setup and limits; `/staff` → **Khung ảnh**; check sample crop, corners and shot order; confirm **Dùng ô đã dò** only if intended; correct by existing drag/numeric/order controls; save draft and publish only after approval. Under failure, distinguish invalid PNG from ambiguous slots, preserve current work, and avoid editing built-in templates or theme files. Include one concrete four-hole walkthrough and link to the design/editor as references, not new tooling.
- [ ] **Run the same scenarios with the skill.** Expect correct outcomes for each of the five baseline criteria; fix only detected guidance gaps. Verify discovery in the project's skill loader. No global install, commit or push.

### Final handoff

- [ ] On the final tree, run `node --test web/test/frame-slot-detection.test.mjs web/test/templates.test.mjs api/test/frames.test.mjs`. Expect detector cases plus unchanged frame catalog, API validation and versioning to pass.
- [ ] If any app code changed since the last browser run, rerun `npm run build && npx --no-install playwright test web/e2e/frame-editor.spec.mjs --workers=1` and visually verify the changed surface. Report actual checks, any limitations and how to invoke the local skill.
