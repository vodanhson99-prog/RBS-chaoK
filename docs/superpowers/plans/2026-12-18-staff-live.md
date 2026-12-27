# Staff Live Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cho staff xem camera, số đếm ngược, thumbnail và điều khiển lượt chụp từ điện thoại hoặc máy tính mà không làm mất ảnh.

**Architecture:** Fastify xác thực PIN và ghép cặp, chuyển trạng thái/lệnh/signaling ngắn hạn; booth là nguồn sự thật. WebRTC dùng track camera đang mở và data channel gửi thumbnail; React `/staff` hiển thị phần trực tiếp mà không sửa luồng nhận ảnh hoặc in.

**Tech Stack:** Node.js 26, Fastify, React/Vite, MediaDevices/WebRTC, `node:test`, Playwright đã có trong root `package.json`.

**Spec:** [`docs/superpowers/specs/2026-12-18-staff-live-frame-editor-design.md`](../specs/2026-12-18-staff-live-frame-editor-design.md) — phần Staff Live; Frame Editor có kế hoạch riêng, không phải điều kiện để làm plan này.

## Global Constraints

- Giữ React/Vite/Fastify, Node.js 26 và `PRINT_STAFF_PIN`; giữ app Python, `/remote`, `/p/:token`, in, nhịp mặc định 5/15 giây và luồng chụp 2/4/6 ô.
- Một thiết bị staff/booth; mã ghép dùng một lần, hai phút; phiên PIN 15 phút; quyền nhận lại ghép tối đa tám giờ, bộ nhớ tab, không tự cấp quyền. Đóng/tải lại tab staff cần ghép mới.
- Một track camera booth, WebRTC một chiều, khoảng 480p/15 fps; không xin camera/mic phía staff, không audio/ghi hình/chia sẻ màn hình. Thumbnail chỉ bộ nhớ, không gửi qua Fastify; không lưu SDP/ICE hay lệnh vào đĩa hoặc log.
- HTTPS cùng mạng là cổng phát hành; không mở `/staff` hay `/api/staff/*` trên hostname public. 4G chỉ được công bố nếu thử TURN thật thành công.
- Trước triển khai, ghi lại trạng thái `git`, Node, `npm test`, `npm run build`; workspace đang có sửa đổi. Giữ nguyên công việc hiện có. Nếu baseline đã đỏ, ghi rõ nguyên nhân, không xóa test để làm xanh. Commit theo đường dẫn của task, không cuốn file staged của người dùng; không tự đặt tác giả Git.

## Review Focus

- Resume hoặc sync bằng PIN đã khóa/hết hạn: media và lệnh dừng, phiên PIN mới không hồi sinh ghép đã thu hồi (task 1, 3).
- Mất mạng đúng lúc đã gửi lệnh, đổi lượt trước khi lệnh tới: không chụp trễ hoặc chụp hai lần (task 1, 2, 4).
- Rút USB hoặc xin camera mới thất bại giữa countdown: giữ crop/ảnh cũ; luồng cũ trả muộn không được thay luồng mới (task 2).
- Không có frame video nhưng control còn khỏe: báo đúng lỗi, không giả đang live; còn nút hủy và đổi camera (task 3, 4).
- Data channel nhận thumbnail cũ sau khi kết thúc lượt, hoặc Safari chặn autoplay: không hiện ảnh cũ; cho bấm phát nếu cần (task 3, 4).

---

## Bản đồ file

| File | Trách nhiệm |
|---|---|
| `api/staff.mjs`, `api/staff-live.mjs`, `api/server.mjs` | Tái dùng quyền PIN và đăng ký API ghép/lệnh/signaling; dữ liệu live trong bộ nhớ. |
| `web/src/lib/staffLiveApi.ts`, `web/src/lib/useBoothStaffBridge.ts` | Kiểu payload và vòng đồng bộ; booth key chỉ ở bộ nhớ trang qua điều hướng trong SPA. |
| `web/src/pages/Booth.tsx`, `web/src/lib/boothTiming.ts`, `web/src/lib/capture.ts` | Điều khiển lượt, đổi camera, xuất snapshot, cấp track đang mở; giữ đường chụp khách. |
| `web/src/lib/staffLiveMedia.ts`, `web/src/components/StaffLive.tsx`, `web/src/pages/Staff.tsx`, `web/src/pages/staff.css` | WebRTC, panel điện thoại/desktop, tích hợp PIN và khóa phiên. |
| `api/test/staff-live.test.mjs`, `web/test/staff-live.test.mjs`, `web/test/booth-timing.test.mjs`, `web/e2e/staff-live.spec.mjs`, `playwright.staff-live.config.mjs`, `README.md` | Kiểm thử API, timing/media, hai trình duyệt và hướng dẫn triển khai riêng tư. |

### Task 1: API ghép, quyền và lệnh ngắn hạn

**Files:** `api/staff.mjs`, `api/staff-live.mjs`, `api/server.mjs`, `api/test/staff-live.test.mjs`; cập nhật `api/test/staff.test.mjs` nếu cần assertions tương thích.

**Interfaces:** `registerStaff(app, options)` vẫn trả hàm `interval`; thêm `options.registerLive?.({ sessionExpiry })`, gọi với `sessionExpiry(token): number | null` (mốc epoch ms hoặc null). `registerStaffLive(app, { sessionExpiry, now = Date.now, iceServers })` đăng ký `/api/staff/live/*`. Scope Bearer: staff dùng token PIN, booth dùng `boothKey` riêng; không chấp nhận token `/api/remote/*`.

| `POST /api/staff/live/...` | Bearer và payload | Kết quả |
|---|---|---|
| `open` | PIN, `{}` | `{ boothKey, invite, inviteExpiresAt }` tạo booth; nếu đã có booth, dùng `invite` bên dưới thay vì tạo mới. |
| `invite`, `revoke` | PIN, `{ boothKey }` | `{ invite, inviteExpiresAt }` hoặc `{ ok: true }`; `invite` mới thu hồi ghép cũ. |
| `claim`, `resume` | PIN, `{ invite }` hoặc `{ resumeKey }` | `{ resumeKey, pairedUntil }`; rotate resumeKey khi nhận lại. |
| `leave` | PIN, `{ resumeKey }` | `{ ok: true }` và thu hồi ghép. |
| `booth-sync` | booth key, `{ snapshot, ack?, signals? }` | `{ leaseMs, peerId, command?, signals, iceServers }`; `leaseMs: 0` khi không được truyền. |
| `staff-sync` | PIN, `{ resumeKey, signals?, restartMedia?: true }` | `{ snapshot, leaseMs, peerId, ack?, signals, iceServers }`. `restartMedia` cấp peerId mới, giữ ghép và quyền điều khiển. |
| `command` | PIN, `{ resumeKey, command }` | `202 { id }` nếu đã nhận; `409` khi lệch lượt/trạng thái/bận, không phải xác nhận đã chụp. |

`peerId: string | null` đổi khi claim/resume, restart media hoặc nối lại sau khi hết lease. `Signal = { peerId:string, type:'offer'|'answer', value:{ type:'offer'|'answer', sdp:string } } | { peerId:string, type:'candidate', value:RTCIceCandidateInit }`; kiểm tra payload theo loại. `LiveSnapshot = { runId:string|null, phase:'idle'|'starting'|'ready'|'countdown'|'review'|'switching'|'uploading'|'error', saved:number, slots:number, slot:number|null, countdown:number|null, cameraId:string|null, cameras:{ deviceId:string, label:string }[], gestureEnabled:boolean }`. `LiveCommand = { id:string, runId:string, action:'start'|'cancel'|'retake'|'camera'|'gesture', slot?:number, deviceId?:string, enabled?:boolean }` với dữ liệu riêng từng action. `ack = { id:string, result:'applied'|'rejected' }`. `booth-sync` trả `command?: LiveCommand & { ttlMs:number }`; booth vẫn kiểm tra lại trước khi chạy. `camera` ack xác nhận bắt đầu đổi nguồn, không khẳng định camera đã sẵn sàng.

- [ ] Viết test `pairing_requires_pin_and_is_single_use`, `expiry_resume_revocation`, `stale_duplicate_commands` qua `Fastify.inject` và đồng hồ giả. Assertions chính: không Bearer/sai vai trò `401`; claim lần đầu `200`, dùng lại hoặc quá 120 giây `404`; snapshot run A không nhận lệnh của run B (`409`); lệnh hợp lệ `202`, sync chỉ phát một lần, quá 2 giây không phát; sau khóa/900 giây `assert.equal(sync.leaseMs, 0)` phía booth và staff `401`; PIN mới resume được trong tám giờ, sau revoke không resume được. Thử cùng invite hai request, chỉ một `200`. Thêm test tick ghép không tự khôi phục lệnh sau mất lease và bỏ signal mang `peerId` cũ.
- [ ] Chạy `node --test api/test/staff-live.test.mjs api/test/staff.test.mjs`. Expected: test mới fail vì không có route; test staff giữ baseline.
- [ ] Đăng ký module với callback kiểm phiên hiện tại; dùng token ngẫu nhiên từ `node:crypto`, TTL và giới hạn bộ nhớ (tối đa 32 booth, một lệnh chờ/booth, giới hạn payload 64 KiB và tối đa 32 signal chờ/peer). Sync vẫn nhận heartbeat khi chưa có lease; chỉ cấp lease khi cả hai đầu còn tươi trong ba giây, không vượt hạn PIN/ghép. Khi hết lease, xóa lệnh/signals liên quan. Khi `runId` đổi, xóa lệnh/ảnh cũ, đổi `peerId` và bỏ signals của lượt cũ. Thu dọn invite, ghép và booth hết hạn trước khi áp giới hạn bộ nhớ. Đóng một phiên không phụ thuộc event frontend. Không trộn PIN và booth key, không thêm ghi đĩa. Dùng `Cache-Control: no-store` sẵn có; không log payload hoặc code. Cho cấu hình `STAFF_STUN_URL`, `STAFF_TURN_URL`, `STAFF_TURN_SECRET`; nếu có TURN, cấp credential TURN REST chuẩn có hạn và chỉ trả cho peer đã ghép, không trả secret. Kiểm tra response không có secret và cấu hình TURN thiếu secret không phát credential.
- [ ] Chạy lại lệnh test. Expected: tất cả assertion mới pass; PIN, throttle, print retry vẫn pass.
- [ ] Commit riêng: `feat: add scoped staff live pairing and commands`.

### Task 2: Tích hợp trạng thái và thao tác ở booth

**Files:** `web/src/lib/staffLiveApi.ts`, `web/src/lib/useBoothStaffBridge.ts`, `web/src/pages/Booth.tsx`, `web/src/lib/capture.ts`, `web/src/lib/boothTiming.ts`, `web/test/staff-live.test.mjs`, `web/test/booth-timing.test.mjs`, `web/test/capture.test.mjs`.

**Interfaces:** Export `LiveSnapshot`, `LiveCommand`, `Signal` theo task 1; `livePost<T>(route: string, token: string, body: object, signal?: AbortSignal): Promise<T>` và `canApplyStaffCommand(snapshot: LiveSnapshot, command: LiveCommand): boolean` kiểm tra run, phase và tham số action. `useBoothStaffBridge({ snapshot: () => LiveSnapshot, apply: (command: LiveCommand) => boolean, stream: () => MediaStream|null, thumbnails: () => (string|null)[] })` đăng ký lượt hiện hành và trả `{ openPairing(pin: string): Promise<string>, revoke(pin: string): Promise<void> }`. Dùng `registerStaff` login, key booth chỉ ở bộ nhớ SPA, khi không có handler lượt publish `idle`. `BoothTiming.cancel(now: number, resumeSeries = true): void`; `false` xóa deadline và retake, không nối chuỗi. Nếu đã có thay đổi camera trong QA, mở rộng signature hiện hành; đích `startCamera(video: HTMLVideoElement, signal: AbortSignal, deviceId?: string): Promise<MediaStream>`.

- [ ] Thêm test timing `staff_cancel_does_not_resume_interrupted_retake`: lưu một ô, mở retake lúc series đang chạy, `cancel(now, false)`; `assert.equal(clock.dueAt, null)`, `assert.equal(clock.saved, 1)`, `assert.equal(clock.slot, 1)`. Giữ test cancel mặc định cũ. Thêm test camera bằng fake `getUserMedia`/track: abort rồi mới resolve phải reject `AbortError` và dừng đúng track cũ; `NotAllowedError` không retry; mở nguồn explicit với `deviceId: { exact: 'usb' }` mà nguồn mất phải báo lỗi, không giả kết nối sang nguồn khác. Test hàm check lệnh trước khi apply: run khác, lệnh trễ, hoặc `retake` lúc `phase === 'countdown'` không đổi ảnh/deadline; `cancel` sau đổi camera không xóa ảnh.
- [ ] Chạy `node --test web/test/booth-timing.test.mjs web/test/staff-live.test.mjs web/test/capture.test.mjs`. Expected: test mới đỏ ở case cancel, late stream hoặc thiếu module. Ghi lại test capture baseline cũ nếu có.
- [ ] Gắn handler đồng bộ vào booth (một request đang chạy, tick khoảng 550 ms khi đã tạo ghép). Dùng ID mới theo lượt; handler và effect đọc props/state mới nhất. Chỉ áp lệnh khi lease, ID lượt và trạng thái hợp lệ; `start` dùng đường sẵn có, `cancel` dùng `false`, `retake` chỉ khi chưa có countdown, `gesture` reset về bật đầu lượt. Camera đổi/rớt (`ended` và `devicechange`) hủy countdown toàn phần, giữ crop/ảnh/slot/khung; kiểm exact source, abort tác vụ cũ, release stream lỗi. Chỉ bật chụp sau frame đầu hợp lệ. Thất bại cho chọn nguồn khác hoặc nguồn cũ còn tồn tại. Nếu `web/test/capture.test.mjs` còn giả định camera/`CaptureSeries` từ trước, chuyển test bị tác động sang giao diện thật mà giữ bao phủ timing/crop tương đương.
- [ ] Thêm mục tại booth mở modal PIN để tạo/đổi mã hoặc thu hồi; không lộ PIN, booth key, QR nếu chưa xác thực. Cho copy link chứa invite trong fragment đến origin staff đã cấu hình; cùng thiết bị có thể nhập mã hoặc mở tab riêng. Không điều hướng tab đang chụp.
- [ ] Chạy lại test tập trung và `npm run build`. Expected: timing/camera pass, build exit 0; ảnh cũ không reset do đổi `selectedCameraId`.
- [ ] Commit riêng: `feat: apply staff controls without restarting booth capture`.

### Task 3: WebRTC và panel `/staff`

**Files:** `web/src/lib/staffLiveMedia.ts`, `web/src/lib/useBoothStaffBridge.ts`, `web/src/components/StaffLive.tsx`, `web/src/pages/Staff.tsx`, `web/src/pages/staff.css`, `web/test/staff-live.test.mjs`.

**Interfaces:** `openStaffMedia({ role, peerId, iceServers, sendSignal, onVideo, onThumbnails, onState }): { applySignal(signal: Signal): Promise<void>, setTrack(track: MediaStreamTrack|null): Promise<void>, setThumbnails(runId: string|null, images: (string|null)[]): void, close(): void }`; `setTrack`/`setThumbnails` là phía booth, `onVideo`/`onThumbnails` là phía staff. `StaffLive({ token, active, requestUnlock })` giữ resumeKey trong bộ nhớ của component còn mounted sau khi PIN khóa; `token: string|null`, `active:boolean`, `requestUnlock: () => void`.

- [ ] Thêm test media với fake `RTCPeerConnection`: sender được `replaceTrack` khi camera đổi, `close` không gọi `track.stop()` của booth, peer cũ bị đóng khi lease hết, thumbnail run A bị bỏ nếu màn đang ở run B. Test UI cùng fixtures browser ở task 4: nhánh autoplay fail có nút **Phát video** và trạng thái video lỗi không khóa **Hủy đếm ngược** nếu control còn khỏe.
- [ ] Chạy `node --test web/test/staff-live.test.mjs`. Expected: test media fail vì export chưa có.
- [ ] Booth tạo offer cho một peer mỗi lần có lease và lượt đang mở; dùng transceiver video `sendonly` từ track hiện tại, đặt `scaleResolutionDownBy` và `maxFramerate: 15` nếu trình duyệt hỗ trợ. Đổi camera dùng `replaceTrack`; nếu cần renegotiate thì giữ ghép và tạo offer mới. Không track audio, staff không gọi `getUserMedia`. Dùng data channel reliable: JPEG cạnh dài tối đa 160 px, tối đa 16 KiB mỗi ảnh và sáu ảnh/lượt; gửi từng ảnh với `runId`/index, kiểm `bufferedAmount`, bỏ đợt cũ khi đổi lượt, resync khi peer mở. Queue ICE trước khi remote description sẵn. Đóng peer/dọn UI khi lease hết, peer đổi, staff rời Live hoặc lượt kết thúc; không dừng stream khách. Tạo peer lại khi có lượt mới/lease hợp lệ. Nút **Kết nối lại video** gửi `restartMedia: true`; không replay lệnh chụp.
- [ ] Tích hợp **Booth trực tiếp** và **Hàng đợi in** vào `Staff.tsx`. Video `muted`, `playsInline`, nút phát nếu `play()` bị từ chối; layout giữ phong cách staff hiện tại. Điều khiển có phân biệt offline/loading, vị trí chụp và đang chờ xác nhận, báo lỗi bằng text; camera list từ booth. Dọn fragment invite trước khi lưu hoặc gửi analytics. Khi khóa/expired, đóng media, xóa thumbnails và giữ riêng resumeKey; khi nhận PIN mới sync trước khi bật điều khiển. **Ngắt ghép** gọi `leave` và xóa resumeKey. Không báo “đã chụp” chỉ từ `202`.
- [ ] Chạy `node --test web/test/staff-live.test.mjs` và `npm run build`. Expected: media pass, build exit 0.
- [ ] Commit riêng: `feat: stream the booth camera to paired staff`.

### Task 4: Nghiệm thu hai trình duyệt và triển khai HTTPS riêng

**Files:** `playwright.staff-live.config.mjs`, `web/e2e/staff-live.spec.mjs`, `README.md`.

**Interfaces:** `npx playwright test --config playwright.staff-live.config.mjs`; Chromium booth camera giả, context staff riêng có viewport điện thoại, Fastify chạy localhost và thư mục dữ liệu tạm. Khi browser cho phép, kiểm `video.currentTime` tăng thay vì chỉ có thẻ `<video>`.

- [ ] Thêm test e2e lúc Task 3 còn thiếu UI, hoặc xác nhận đỏ bằng cách chạy app baseline chưa tích hợp: ghép sai PIN không tạo mã, ghép đúng thì `expect(video).toBeVisible()` và có frame; staff bấm START, thấy ảnh 1/2, bấm hủy, screenshot thumbnail giữ nguyên; chọn camera giả thứ hai nếu thiết bị giả có đủ nguồn. Ở nhánh chỉ có một nguồn, kiểm chuyển/rớt bằng fake trong task 2, không đánh dấu hardware pass. Dùng context staff mất mạng rồi nối lại, xác nhận không tự chụp lại; khóa PIN thì video biến mất và nút bị khóa. Ép `play()` reject một lần ở context staff để kiểm nút **Phát video**; mô phỏng mất video riêng, vẫn hủy được. Hoàn thành lượt qua QR khách, không thấy dữ liệu staff từ khách.
- [ ] Chạy `npm run build` rồi `npx playwright test --config playwright.staff-live.config.mjs`. Test chỉ pass nếu chạy thực, không ghi artifact hoặc dùng dữ liệu thật. Chạy `npm test`; giữ báo cáo baseline khác biệt nếu có.
- [ ] Ghi README cách dùng HTTPS riêng trỏ cùng Fastify trong khi hostname QR giữ allowlist cũ, cách nhập URL staff và bật TURN có credential ngắn hạn. Checklist Safari iOS, Chrome Android, desktop, rút USB giữa countdown, camera mới, tải JPEG, Canon, cắt mạng, kiểm đường public trả `403/404`; thêm test 4G/TURN khi triển khai có hỗ trợ. Không tự mở tunnel, không công bố 4G hoặc báo nghiệm thu phần cứng đã pass nếu chưa thử.
- [ ] Commit riêng: `test: verify staff live booth workflow`.
