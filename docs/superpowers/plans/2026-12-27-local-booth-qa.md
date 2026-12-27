# Local Booth QA Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sửa sáu test capture và kiểm chứng luồng từ chụp đến nhận JPEG qua QR.

**Architecture:** Giữ bộ đếm hiện tại, khôi phục quản lý vòng đời camera ở `startCamera`, dùng một test browser với Fastify phục vụ bản build. Nghiệm thu phần cứng theo checklist tại booth.

**Tech Stack:** Node.js 26, Vite, React, Fastify, `node:test`, Playwright Chromium (chỉ dev).

**Spec:** `docs/superpowers/specs/2026-12-27-local-booth-qa-design.md`

## Global Constraints

- Node 26. Ảnh và hàng đợi in lưu trên SSD Windows; không DB hoặc cloud storage.
- 2/4/6 ảnh theo số ô. Đếm ngược đầu 5 giây; khoảng cách 5 hoặc 15 giây; cho chụp thay từng ảnh.
- Không đổi giao diện. Không mở tunnel public trong bài tự động.

## Review Focus

- Quyền camera cấp muộn khi effect đã cleanup: stream dừng và không gắn vào video (Task 1).
- `play()` lỗi hoặc camera cũ bị rút: không giữ stream lỗi, camera thay thế vẫn chạy (Task 1).
- Quyền bị từ chối: báo lỗi gốc và không lặp xin quyền (Task 1).
- Khách chưa có credential booth: vẫn mở URL nhận ảnh và tải được JPEG (Task 2).
- Cúp Internet hoặc Canon không nhận job: phân biệt khả năng chụp local với tải QR public, kiểm máy in thật (Task 3).

### Task 1: Vòng đời camera và test capture

**Files:** `web/src/lib/capture.ts`, `web/src/pages/Booth.tsx`, `web/test/capture.test.mjs`, `web/test/booth-timing.test.mjs`.

**Interface:** `startCamera(video: HTMLVideoElement, signal: AbortSignal, deviceId?: string): Promise<MediaStream>`. Caller sở hữu stream sau khi hàm trả về.

- [x] Giữ test cấp quyền muộn: `assert.rejects(starting, { name: 'AbortError' })`, track dừng đúng một lần, `video.srcObject === null`. Kiểm tra constraint `{ ideal: 'usb-camera' }` và `play()` thất bại phải dừng track, gỡ chính stream đó, trả lỗi gốc. Với `NotAllowedError`, đếm đúng một lần gọi `getUserMedia`.
- [x] Chạy `node --test web/test/capture.test.mjs`, ghi lại test fail vì signature và vòng đời hiện tại. `git diff 035eee4 6e0c57f --stat -- web/src/lib/capture.ts web/test/capture.test.mjs` xác định lớp capture đổi mà test cũ không đổi.
- [x] Dùng `signal.throwIfAborted()` trước/sau xin quyền, dọn đúng stream trên abort hoặc phát lỗi; `Booth` tạo controller theo effect và abort khi cleanup. Không gỡ stream mới khi tác vụ cũ trả chậm. Dùng constraint `ideal` cho thiết bị chọn, không retry `NotAllowedError`.
- [x] Chuyển 3 test `CaptureSeries` sang `BoothTiming`: với `slots` là 2/4/6, lần `start(100)` thứ hai trả `false`, deadline lần đầu là `105`, tăng theo nhịp 5/15, `saved` dừng ở `slots` và `dueAt === null`. Thay test `safeFraming` không còn dùng bằng test `cropRectForAspect`: 1200×800 với aspect 2 cho `{ x: 0, y: 100, w: 1200, h: 600 }`; 1920×1080 với aspect 2/3 cho `{ x: 600, y: 0, w: 720, h: 1080 }`.
- [x] Chạy `npm test` và `npm run build`; không giữ test fail hoặc giảm bao phủ hành vi đang dùng. Commit riêng nếu được yêu cầu.

### Task 2: Playwright qua bản production

**Files:** `package.json`, `package-lock.json`, `playwright.config.mjs`, `web/e2e/local-booth.spec.mjs`, `.gitignore`, `README.md`.

**Interface:** `npm run test:e2e`; chạy bản build production qua Fastify, camera giả Chromium, thư mục dữ liệu do test tạo và dọn, không dùng `api/data` thật.

- [x] Thêm `@playwright/test` dạng dev dependency. Dùng một worker, một dự án Chromium, fake device/UI, có trace khi fail; không ghi report hoặc test artifacts vào Git.
- [x] Viết một test chạy `/booth/robotics-two-gray`, chọn nhịp 5 giây, `START`, đợi `2 / 2`, bấm `DONE — COMPOSE`; kỳ vọng `/result/:token` và ảnh QR hiện. Kiểm URL in bên dưới QR có cùng token và hostname test đã cấu hình qua `PUBLIC_BASE_URL`; mở pathname từ URL đó trong context khách mới cùng Fastify local, bấm `Tải dải ảnh`, kiểm download không lỗi và JPEG bắt đầu bằng `ff d8 ff`. Chỉ giả lập camera; không mock API lưu hoặc tải ảnh.
- [x] Xác nhận test bắt được lỗi khi URL pickup hoặc route bị sai bằng một thay đổi tạm, rồi hoàn nguyên thay đổi tạm. Chạy `npx playwright install chromium`, `npm run test:e2e`, `npm test`, `npm run lint --prefix web`.
- [x] Ghi lệnh chạy test và giới hạn camera giả trong README. Commit riêng nếu được yêu cầu.

### Task 3: Nghiệm thu booth thật

**Files:** `README.md`.

- [x] Kiểm tra có Canon và `cloudflared` bằng `Get-Printer` và `Get-Command cloudflared`; không tự cài driver, bật tunnel hoặc ngắt mạng máy người dùng.
- [x] Thêm checklist: chụp/in bản thử từ laptop, quét QR và ghép điện thoại qua 4G, xác nhận URL quản trị không public, ngắt Internet rồi chụp/in local, kết nối lại và tải cùng mã QR. Không báo pass mục nào chưa thử trên phần cứng thật.
