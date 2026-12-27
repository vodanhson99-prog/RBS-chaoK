# Frame Editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thêm, chỉnh tay, xem thử, xuất bản và ẩn khung 2/4/6 ô trong `/staff` mà không cần sửa code hoặc ảnh hưởng lượt đang chụp.

**Architecture:** Fastify lưu PNG và metadata có phiên bản trong `PHOTOBOOTH_DATA_DIR`; API khách chỉ liệt kê khung đang xuất bản. Booth giữ snapshot của `Template` theo lượt; editor dùng cùng hàm ghép với booth, nhưng chỉnh nháp không đụng cache hoặc phiên bản đã xuất bản.

**Tech Stack:** Node.js 26, React/Vite, Canvas, Fastify, `node:test`, Playwright hiện có; một dependency PNG phía API để giải mã/kiểm dữ liệu tải lên.

**Spec:** [`docs/superpowers/specs/2026-12-18-staff-live-frame-editor-design.md`](../specs/2026-12-18-staff-live-frame-editor-design.md) — phần Frame Editor; không chờ Staff Live. Nếu Staff Live đã nhập vào `/staff`, đặt editor sau mục **Khung ảnh** cùng các mục có sẵn.

## Global Constraints

- Khung tùy chỉnh là PNG có vùng trong suốt, 2/4/6 ô, thứ tự ô là thứ tự chụp. Không xóa nền tự động, không dùng ảnh khách làm hình mẫu, không xóa vĩnh viễn ở UI.
- Dùng cùng phiên PIN hiện có; nháp không tải được từ API khách. Khung trong repo vẫn chạy khi API không tới được; có thể nhân bản, không sửa file built-in. Giữ QR cũ, remote cũ, hàng đợi in và app Python.
- Lưu ở `PHOTOBOOTH_DATA_DIR` tương tự in, không DB/cloud storage. Hiện hành/nháp tách riêng; asset đã xuất bản không bị ghi đè; lưu nháp cũ bị từ chối.
- Trước triển khai, ghi lại `git` status, Node, `npm test`, `npm run build`; giữ nguyên worktree có sửa của người dùng, giữ test baseline. Commit từng task theo đường dẫn; không cuốn spec staged hoặc đổi cấu hình tác giả Git.

## Review Focus

- PNG giả, hỏng CRC, thiếu dữ liệu hoặc khai kích thước quá lớn: từ chối trước khi giải mã phần ảnh lớn (task 1).
- Nháp có hai người cùng sửa hoặc publish lỗi sau khi ghi hình: không ghi đè bản mới, không lộ bản nửa chừng (task 1).
- Chỉnh/publish/ẩn trong lúc booth đang chụp: preview, crop và ảnh ghép vẫn dùng bản đã ghim (task 1, 2).
- Gõ URL khung ẩn/mất, asset hỏng hoặc API lỗi: không thay khung âm thầm; built-in vẫn dùng được (task 2).
- Sửa sau khi chọn một ảnh PNG khác, dùng màn hình nhỏ hoặc bàn phím: không gắn file cũ, còn chỉnh đúng tọa độ và xử lý xung đột (task 3).

---

## Bản đồ file

| File | Trách nhiệm |
|---|---|
| `api/frames.mjs`, `api/staff.mjs`, `api/server.mjs` | Kiểm định PNG, lưu nháp và bản xuất bản, quyền staff. |
| `api/package.json`, `api/package-lock.json`, `api/test/frames.test.mjs` | Decoder PNG trực tiếp và fixture PNG, test quyền/publish/restart. |
| `web/src/lib/templates.ts`, `web/src/lib/frameCatalog.ts`, `web/src/lib/compose.ts` | Kiểu khung, lấy danh sách, phép ghép với alpha PNG và cache asset theo phiên bản. |
| `web/src/pages/Home.tsx`, `web/src/pages/Booth.tsx` | Menu mới và ghim bản khung vào lượt chụp. |
| `web/src/components/FrameEditor.tsx`, `web/src/pages/Staff.tsx`, `web/src/pages/staff.css` | Editor kéo/nhập số, nháp, preview, publish/ẩn, trạng thái chờ/lỗi. |
| `web/test/templates.test.mjs`, `web/e2e/frame-editor.spec.mjs`, `README.md` | Hồi quy built-in, test trình duyệt và hướng dẫn. |

### Task 1: Kho khung và API có phân quyền

**Files:** `api/frames.mjs`, `api/staff.mjs`, `api/server.mjs`, `api/package.json`, `api/package-lock.json`, `api/test/frames.test.mjs`.

**Interfaces:** `registerFrames(app, { root, atomicWrite, sessionExpiry }): Promise<void>` dùng hook `options.registerFrames?.({ sessionExpiry })` của `registerStaff`; giữ return `interval` và tái dùng `sessionExpiry(token): number|null` nếu Staff Live đã thêm. `Slot = { x:number, y:number, w:number, h:number }` chuẩn hóa 0..1; custom ID `custom-` và 12 ký tự URL-safe, `revision` là số tự tăng kiểm khi ghi. Bản public là `Template` có `{ id, version:number, name, src, kind:'strip', photoSlots:Slot[], photoSlotMode:'alpha' }`. Bản staff `{ id, revision, name, slots, hasPng, publishedVersion:number|null, visible:boolean }`.

| Route | Payload và kết quả |
|---|---|
| `GET /api/frames`, `GET /api/frames/:id` | `Template[]` hoặc `Template`; khung ẩn/lỗi không có trong catalog, fetch theo ID trả `404`. Không cache catalog. |
| `GET /api/frames/:id/art/:version.png` | PNG của phiên bản đã xuất bản, URL immutable. Bản từng xuất bản vẫn đọc được để hoàn thành lượt sau khi ẩn; không phục vụ PNG nháp qua route này. |
| `GET /api/staff/frames`, `GET /api/staff/frames/:id/art` | Danh sách bản staff hoặc PNG nháp; Bearer PIN. |
| `POST /api/staff/frames` | JSON `{ name, slots, pngBase64 }`, lưu nháp cùng PNG, `201`. |
| `PUT /api/staff/frames/:id` | JSON `{ revision, name, slots, pngBase64? }`, đổi metadata và PNG trong một lần ghi nháp. Bỏ `pngBase64` khi giữ PNG cũ. |
| `POST /api/staff/frames/:id/publish`, `POST /api/staff/frames/:id/hide` | JSON `{ revision }`, trả bản staff mới. Publish yêu cầu nháp có PNG hợp lệ. |

Mọi ghi trên frame có sẵn trả `409` khi revision không khớp; kiểu/biên lỗi `400`, PNG vượt `8 MiB` trả `413`, PNG không giải mã được hoặc thiếu trong suốt trả `400`. Mỗi lần ghi trả revision mới. Tên sau trim dài 1–80 ký tự, đúng 2/4/6 slot, hữu hạn, cả hai chiều dương, nằm trong biên. Base64 chuẩn, không prefix data URL; bodyLimit 12 MiB, kiểm độ dài trước `Buffer.from` và số byte PNG sau decode base64. PNG cạnh tối đa 4096 px, tối đa 8.000.000 pixel, kiểm kích thước IHDR trước giải mã ảnh; không chỉ kiểm magic bytes.

- [ ] Viết test `private_draft_public_snapshot`, `invalid_png_and_slots`, `conflict_and_atomic_publish` qua Fastify inject, root tạm, fixture `PNG.sync.write`. Assertions: public trước publish `[]` và `GET .../art/1.png` `404`; staff chưa PIN `401`; publish A thì art A có bytes kỳ vọng; draft B không đổi A; publish B URL khác; hide `GET /api/frames/:id` `404` nhưng art A vẫn `200`; restart register cùng root giữ metadata. Sửa revision cũ `409`; stub `atomicWrite` ném lỗi ở commit metadata khi publish sau khi ghi art, catalog vẫn A và art chưa publish trả `404`. Test CRC hỏng, PNG truncate và IHDR quá giới hạn `400`, body `8 MiB + 1` `413`, 3 slot hoặc slot vượt biên `400`.
- [ ] Chạy `node --test api/test/frames.test.mjs`. Expected: đỏ vì routes/decoder chưa tồn tại. Nếu thiếu dependency lúc chạy fixture, cài `pngjs@7.0.0` trực tiếp vào `api` rồi chạy lại để thấy thiếu route; không copy dependency transitive từ workspace web.
- [ ] Kiểm JSON và kích thước trước Base64/PNG; dùng `PNG.sync.read(bytes, {checkCRC:true})`, yêu cầu có pixel alpha < 255, không nhận đường dẫn do người dùng nhập. Tuần tự hóa cập nhật cùng frame và so revision trong lượt cập nhật. Ghi asset tên do server sinh rồi cập nhật metadata nguyên tử làm điểm commit; metadata cũ vẫn trỏ art cũ nếu ghi lỗi. Chỉ metadata committed cấp quyền đọc art. Giữ bản xuất bản cũ, không phục vụ nháp qua route public. Đăng ký route ở `api/server.mjs`, giữ `staff.status`, `login`, `settings` và in.
- [ ] Chạy `node --test api/test/frames.test.mjs api/test/staff.test.mjs`. Expected: pass test quyền PNG/restart/cạnh tranh và staff hiện có.
- [ ] Commit riêng: `feat: store and publish versioned photo frames`.

### Task 2: Catalog khách và ghim phiên bản khi chụp

**Files:** `web/src/lib/templates.ts`, `web/src/lib/frameCatalog.ts`, `web/src/lib/compose.ts`, `web/src/pages/Home.tsx`, `web/src/pages/Booth.tsx`, `web/test/templates.test.mjs`, `web/e2e/frame-editor.spec.mjs`.

**Interfaces:** `Template` thêm `version?:number` và `photoSlotMode?:'dark'|'cutout'|'alpha'`; `listFrames(signal?:AbortSignal): Promise<Template[]>` gộp built-in và custom, giữ built-in nếu catalog lỗi; `resolveFrame(id:string, signal?:AbortSignal): Promise<Template|null>` tìm built-in trước và fetch đúng ID custom, unknown/null không fallback âm thầm; phân biệt `404` và lỗi mạng ở UI. `loadTemplateAssets(template:Template, options?:{cache?:boolean})` giữ return `{ art, overlay, slots }`; cache theo `id` và `version`, editor preview dùng `cache:false`.

- [ ] Thêm test `catalog_preserves_builtins_and_rejects_missing_id` với fetch stub: `assert.deepEqual(await listFrames(), TEMPLATES)` khi fetch lỗi; custom `404` trả `null`; template custom trả đúng `version`; URL không khớp ID không được dùng. Thêm case e2e publish version 1, mở booth, publish version 2 và ẩn frame từ context khác, kiểm image ghép của lượt cũ còn pixel đánh dấu version 1, quay Home không còn link; vào trực tiếp URL sau khi ẩn báo **Khung này không còn dùng được**. UI khung có thể dùng API fixture trước khi editor xong.
- [ ] Chạy `node --test web/test/templates.test.mjs`. Expected: test mới thiếu catalog; built-in hiện có giữ pass/baseline.
- [ ] Tạo catalog ở `frameCatalog.ts`; Home dùng asset tải độc lập từng khung để một PNG lỗi không chặn khung sau, gộp danh sách khi mở lại. Booth resolve ID và kiểm tải art trước khi mount camera; wrapper có loading, báo **Khung này không còn dùng được** khi 404 và **Không tải được khung** khi fetch/asset lỗi, có lối về Home. Không render fallback trong khi chờ. Ghim object khung/phiên bản vào lượt, không fetch lại lúc countdown/review/upload. Khi dùng phím `m`, lấy danh sách đang công bố, không đổi object khung giữa lượt, chặn chuyển trong countdown/upload trừ luồng chọn khung hiện có. `alpha` dùng trực tiếp rasterize PNG và slot đã nhập; không chạy thuật toán xóa vùng xám của khung built-in. Cache asset phân biệt version; không lưu object URL của editor.
- [ ] Chạy `node --test web/test/templates.test.mjs` và `npm run build`. Expected: pass, built-in preview/route không đổi, custom version ghim. Chạy phần fixture của `npx playwright test web/e2e/frame-editor.spec.mjs --workers=1` với production Fastify + root tạm. Expected: version và hide đúng; ảnh thành phẩm không lấy phiên bản mới.
- [ ] Commit riêng: `feat: pick and pin published frames in the booth`.

### Task 3: Editor trong `/staff` và kiểm thử từ tạo tới chụp

**Files:** `web/src/components/FrameEditor.tsx`, `web/src/pages/Staff.tsx`, `web/src/pages/staff.css`, `web/e2e/frame-editor.spec.mjs`, `README.md`.

**Interfaces:** `FrameEditor({ token, requestUnlock }: { token: string; requestUnlock: () => void })`. Dùng API task 1; dựng một `Template` nháp `photoSlotMode:'alpha'` để gọi `loadTemplateAssets(..., {cache:false})`, `composeStrip` với ảnh mẫu tổng hợp. Nút chính **Lưu nháp**, **Xuất bản**, **Ẩn khỏi menu khách**; bản nháp lỗi không tự lưu đè. `POST` hoặc `PUT` nháp kèm PNG base64 nếu mới hoặc đã đổi; chỉ báo lưu và cho publish sau khi API trả bản nháp đã commit.

- [ ] Viết test trình duyệt `editor_creates_manual_layout` và `editor_handles_stale_draft_and_mobile_inputs`: dùng context staff desktop tạo bằng PNG fixture, 2 ô, kéo ô và sửa `X/Y/Rộng/Cao` bằng nhập số có label (theo %, scale về 0..1). Xác nhận preview có ảnh mẫu và viền PNG, giữ nguyên thứ tự ô; Home chưa có frame trước publish, sau publish có, ảnh ghép đủ hai ô. Context staff thứ hai ghi trước thì context cũ thấy `409` + **Tải lại bản nháp**, dữ liệu không bị ghi đè. Ở viewport điện thoại, chọn PNG thứ hai trước khi tải ảnh thứ nhất xong, preview và upload lấy đúng file mới. Kiểm thử thêm `4` và `6` qua API/UI, chỉnh bằng bàn phím không cần drag.
- [ ] Chạy `npx playwright test web/e2e/frame-editor.spec.mjs --workers=1` với app đã build. Expected: test editor fail vì chưa có menu/editor; test catalog task 2 vẫn pass. Test dùng root tạm và fake camera Chromium; không chạm `api/data` thật.
- [ ] Tạo editor trong `/staff`: liệt kê custom, tạo mới và nhân bản từ built-in hoặc custom. Khi nhân bản built-in, xuất chính overlay đã xử lý qua `loadTemplateAssets` thành PNG alpha và mang thứ tự slot chuẩn hóa; không upload thẳng art có nền xám. PNG từ API staff đọc qua Bearer thành Blob URL; dọn URL khi chọn ảnh khác hoặc rời editor. Chỉ kết quả load mới nhất đẩy được preview. Pointer drag/resize và field số dùng cùng clamp, nhập số được trên mobile; cho đổi thứ tự bằng nút lên/xuống. Cảnh báo khi PNG che ô trong preview; giữ lock, loading, lỗi có text, không tự ghi khi `409`. Cho xác nhận ẩn; không thêm nút xóa.
- [ ] Chạy `npm run build`, `npm test`, `npx playwright test web/e2e/frame-editor.spec.mjs --workers=1`. Expected: frame suite pass, QR và test staff/remote cũ không thoái lui; ghi riêng lỗi baseline nếu chưa sửa. Kiểm responsive phone/desktop và mở frame thật trước khi giao.
- [ ] Ghi README: chuẩn PNG trong suốt, nháp khác publish, lưu SSD/backup, ẩn không xóa bản cũ, chụp thử đủ 2/4/6 ô. Commit riêng: `feat: add a staff frame editor with preview`.
