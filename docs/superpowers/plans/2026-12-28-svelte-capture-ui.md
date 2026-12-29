# Svelte 5 Capture UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hoàn thành một màn chụp tràn màn, dễ tự thao tác và có ba theme dùng chung luồng.

**Architecture:** Dựng đường chụp có thể thao tác từ đầu đến cuối trên bản tĩnh trước, kiểm tra với người mới nhìn giao diện, rồi áp theme. Component nhận trạng thái và nội dung preview từ lõi tương lai; chỉ gửi ý định thao tác, không sở hữu camera hoặc đồng hồ. Trang thử riêng dùng ảnh minh họa và trạng thái mô phỏng; không đi vào build thư viện.

**Tech Stack:** Svelte 5, Vite, TypeScript, CSS Variables và scoped CSS; dùng Playwright hiện có ở root.

**Spec:** [Màn chụp tràn màn](../../brand-new-day/03-trai-nghiem/thiet-ke-man-chup-svelte.md) · [Performance contract](../../brand-new-day/04-hieu-nang/performance-contract.md) · [Design system](../../brand-new-day/05-theme/02-design-system/he-thong-thiet-ke.md).

## Global Constraints

- Kế hoạch lịch sử dành cho bản thử màn chụp; đường dẫn đã cập nhật sau khi Brand New Day thay bản React/Fastify. Không làm frame, đổi ảnh xuất, thay logic chụp, mở quyền camera, phát QR hay gửi in. Màn mời, trang nhận ảnh và staff không thuộc kế hoạch này.
- Preview mục tiêu **90–100% vùng hiển thị khi tỷ lệ phù hợp**; khi lệch tỷ lệ, ưu tiên thấy đúng và đủ vùng ảnh sẽ chụp. Nút chính sát phải dưới, lùi/hủy sát trái dưới; đích bấm tối thiểu **48 CSS px**. Không dùng chế độ fullscreen của hệ điều hành hay trình duyệt như điều kiện để chụp.
- Một câu tiếng Việt đúng lúc. Không có màn tutorial bắt buộc; dành vùng giữa cho người trong ảnh. Dùng dải trống khi có đủ chỗ, nếu không dùng một nhãn gọn sát đáy. Số đếm và xác nhận thay nội dung tại cùng vị trí, không nhảy bố cục. Mọi bước dùng được bằng bàn phím và khi tắt motion.
- Giữ một cây hiển thị dùng chung; CSS không thêm lớp lọc blur, canvas, ticker, runtime hiệu ứng hoặc font gọi mạng. Component không đổi `srcObject` hay vẽ lại theo frame. Khác biệt theme chỉ nằm ở màu, chữ tiêu đề, viền và hình khối trang trí nhỏ.
- Không bật lại visual companion cũ, không mở dịch vụ nền chờ vô thời hạn. Trang thử chạy trong vòng đời Playwright hoặc khởi chạy có thời hạn để xem xét rồi dừng. Chưa commit/push nếu chưa được yêu cầu.

## Review Focus

- **Ảnh tỷ lệ lệch:** hai mép ảnh vẫn thấy được; không đổi crop để đạt mục tiêu diện tích (Task 1).
- **Ô đếm và nhấp lặp:** không bắt đầu thêm lượt trong lúc đếm; focus vẫn ở điều khiển đang hợp lệ (Tasks 1–2).
- **Nguồn bị ngắt:** số đếm cũ biến mất; chỉ tiếp tục khi có preview hợp lệ và khách chủ động thao tác (Task 2).
- **Thay một tấm lỗi:** ảnh cũ vẫn thấy, ô đang chọn và thông báo lỗi đúng; không báo thành công giả (Task 2).
- **Đã lưu tại booth nhưng chưa thể tải:** đổi theme không làm xuất hiện nút nhận ảnh hay QR (Tasks 2–3).

## File Map và lệnh kiểm

| Đường dẫn dự kiến | Trách nhiệm |
|---|---|
| `web/package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts` | Install, kiểm kiểu và build độc lập bằng Svelte 5. |
| `web/src/capture/types.ts`, `CaptureScreen.svelte`; `web/src/index.ts` | Hợp đồng UI–lõi, bố cục, trạng thái, export công khai. |
| `web/src/capture/themes.css` | Token scoped cho Seoul, Magazine và Arcade; nhập bởi component. |
| `web/preview/index.html`, `main.ts`, `CapturePreview.svelte` | Bản xem độc lập; mô phỏng bấm, đếm, ảnh xem lại và lỗi; không mở camera. |
| `web/playwright.preview.config.ts`, `web/test/capture.spec.ts` | Kiểm trực tiếp qua Chromium; không gọi build hoặc bộ test của React. |

Dùng `npm ci --prefix web` sau khi có lockfile. `npm run build --prefix web` chạy `svelte-check` rồi Vite build thư viện từ `src/index.ts`, loại fixture và để Svelte runtime ở external. `npm exec -- playwright test --config web/playwright.preview.config.ts` dùng Playwright ở root. Cấu hình server `cwd` là `web/`, lệnh `npm run dev -- --host 127.0.0.1 --port 4179 --strictPort`, đợi URL `http://127.0.0.1:4179/preview/` và `reuseExistingServer: false` để không đọc nhầm bản cũ. Chỉ chạy ca tương ứng bằng `-g` trong từng mốc, gom suite màn chụp một lần ở mốc cuối.

## Giao diện chung

Export `CaptureScreen`, `CaptureScreenProps`, `CaptureState`, `CaptureAction`, `CaptureTheme` từ `src/index.ts`. `CaptureTheme = 'seoul' | 'magazine' | 'arcade'`. Props: `state: CaptureState`, `theme: CaptureTheme`, `preview?: Snippet`, `previewAspect?: number`, `onAction: (action: CaptureAction) => void`. `previewAspect` do lõi cung cấp cho vùng ảnh được hiển thị; không phải constraint camera. Component thay vị trí lớp điều khiển, không biến đổi pixel preview.

`CaptureState` là union theo `phase`. Các trường dưới đây đứng cùng `phase`; số ô bắt đầu từ 1:

| Phase | Trường bổ sung |
|---|---|
| `opening`, `saving`, `saved-local`, `deliverable` | Không có |
| `camera-error` | `message: string`, `retryable: boolean` |
| `ready` | `shot: number`, `total: number`, `resuming: boolean` |
| `countdown` | `shot: number`, `total: number`, `seconds: number` |
| `captured` | `shot: number`, `total: number` |
| `review` | `total: number`, `selectedShot: number`, `message?: string` |
| `interrupted` | `saved: number`, `cameraReady: boolean` |

`CaptureAction` là `{ type: 'back' | 'retry-camera' | 'start' | 'cancel-countdown' | 'confirm' | 'open-delivery' }` hoặc `{ type: 'select-shot' | 'retake'; shot: number }`. Lõi chốt hành động hợp lệ và chống lặp ở ranh giới trước khi phase mới về. Fixture ghi nhận action và phản hồi như dữ liệu thử; không gọi API thật.

---

### Task 1: Đường chụp tĩnh có thể thao tác

**Files:** Khởi tạo package mới, `src/index.ts`, `src/capture/{types.ts,CaptureScreen.svelte}`, `preview/`, cấu hình và file test trong file map.

**Consumes:** `CaptureState` và preview do caller truyền. **Produces:** màn cơ sở `ready`, `countdown`, `captured`, `review`, `saving`, `deliverable` và lối quay lại, trực tiếp qua trang thử.

- [ ] Viết Playwright test `preview keeps the full source and controls stay at edges`. Ở viewport `1440×900`, preview `16/10` chiếm ít nhất `0.90 * 1440 * 900` diện tích, stage không cuộn. Ở `1366×768` với nguồn `4/3`, preview giữ tỷ lệ với sai số chiều rộng ≤1 CSS px, thấy mốc ảnh trên cả hai mép và stage không cuộn. Ở `640×480`, cả hai nút cao ≥48 CSS px và không phủ hết dải chỉ dẫn; khi viewport dư dải ngang đủ chỗ, nhãn hướng dẫn không cắt vào vùng ảnh. Gắn `data-testid="stage"`, `preview-content` và `capture-cue` để đo.
- [ ] Viết `first-time guest can complete the capture UI`: bắt đầu từ «Đứng gọn trong vùng xem trước», bấm «Bắt đầu chụp», thấy số đếm và «Hủy đếm», thấy «Đã chụp tấm 1 / 4» mà chưa thấy «Đã lưu». Trong fixture nhiều tấm, chuyển qua các tấm sau bằng trạng thái lõi mô phỏng, không bắt bấm xác nhận giữa từng tấm. Tại review, bấm «Dùng ảnh này» phát `confirm`; nhìn thấy «Đang lưu», rồi khi fixture cung cấp `deliverable`, nút «Nhận ảnh» phát `open-delivery`. Không xuất QR.
- [ ] Chạy `npm exec -- playwright test --config web/playwright.preview.config.ts -g 'preview keeps|first-time guest'` với entry test đã tải và component chưa triển khai; hai test đỏ vì thiếu hành vi tương ứng, không vì server thiếu.
- [ ] Xây đường trên bằng một vùng preview và lớp điều khiển cố định. Không dùng `cover`, không dồn media để chừa chỗ cho chữ. Với dải dư theo chiều cao, đặt cue vào đó nếu chứa vừa; nếu nguồn dư hai mép bên nhưng không dư dưới, ưu tiên cue gọn sát đáy và kiểm không tràn. Chuyển trạng thái bằng props, không chờ hiệu ứng. Fixture cấp một cảnh minh họa có nhân vật ở mép và công bố rõ đây là bản thử.
- [ ] Chạy lại hai test và `npm run build --prefix web`; cả hai lệnh đạt. Xem bản tĩnh trên laptop và màn hẹp: nhãn đọc một lượt, nút không đè vùng mặt trong cảnh thử. Chưa gọi đây là kiểm tra với khách thật.

### Task 2: Hủy, mất nguồn, chụp lại và bàn phím

**Files:** `CaptureScreen.svelte`, `CapturePreview.svelte`, `capture.spec.ts`. **Consumes:** cùng hợp đồng và lớp hiển thị Task 1. **Produces:** hồi phục khi gián đoạn và trạng thái bàn giao không báo thành công sớm.

- [ ] Viết `countdown interruption requires explicit recovery`: `opening` chỉ hiện «Đang mở camera» và không có nút bắt đầu; `camera-error` chỉ hiện «Thử lại» khi `retryable`. Khi đếm, nhấn Enter lặp không phát thêm `start`; Hủy phát `cancel-countdown`. Chuyển sang `interrupted` với hai tấm đã có: số đếm không còn, hiện «Chưa chụp tấm này» và số tấm còn; chưa có nút tiếp tục lúc `cameraReady: false`. Khi chuyển sang `true`, không có action tự phát; bấm «Tiếp tục» mới phát `start`.
- [ ] Viết `retake failure preserves original and local save is not delivery`: chọn ô 2, «Chụp lại tấm 2» phát `{ type: 'retake', shot: 2 }`; khi fixture trả `review` với lỗi, kiểm ô 2 vẫn được chọn và nội dung ảnh cũ vẫn hiện. `saving` và `saved-local` không có nút «Nhận ảnh» và không hiện «Có thể nhận ảnh»; `deliverable` mới mở đường bàn giao.
- [ ] Viết `keyboard focus follows actions without jumping during countdown`: Tab tới nút bắt đầu, Enter phát đúng một `start`; khi nút đó bị thay bởi màn đếm, focus vào «Hủy đếm». Thay riêng `seconds` giữ nguyên focus; Hủy đưa focus trở về thao tác hợp lệ khi `ready`. Đổi focus chỉ khi điều khiển đang giữ focus thực sự biến mất; không cướp focus từ khu vực khác.
- [ ] Chạy `npm exec -- playwright test --config web/playwright.preview.config.ts -g 'countdown interruption|retake failure|keyboard focus'`, kiểm đỏ đúng chỗ còn thiếu. Bổ sung nhãn/lỗi và action theo union; giữ lớp preview ổn định khi chỉ đổi trạng thái. Dùng thông báo trạng thái cho lỗi, đã chụp và đã lưu; không đọc lặp từng số đếm qua live region.
- [ ] Chạy lại ba ca và `npm run build --prefix web`; cả hai đạt. Mở trang thử, bấm bằng chuột và bàn phím từ xin quyền mô phỏng đến bàn giao. Kiểm mỗi bước chỉ dẫn cho biết hành động hiện tại, lỗi còn gì và làm tiếp thế nào.

### Task 3: Ba theme, cùng layout, chốt phạm vi hiệu năng

**Files:** `src/capture/themes.css`, `CaptureScreen.svelte`, `CapturePreview.svelte`, `capture.spec.ts`. **Consumes:** giao diện tĩnh đã qua Tasks 1–2. **Produces:** ba diện mạo có thể so trong trang thử; không thêm bước vào đường chụp.

- [ ] Viết `themes preserve controls and delivery state`: đổi `seoul → magazine → arcade` tại `ready`, so giá trị token màu thay đổi nhưng nhãn, thứ tự Tab và hình chữ nhật nút không đổi. Đổi tiếp tại `saved-local`, không thấy «Nhận ảnh» ở theme nào. Với `reducedMotion: 'reduce'`, đi hết luồng chính bằng bàn phím không bị chặn. Chạy `npm exec -- playwright test --config web/playwright.preview.config.ts -g 'themes preserve'`; kỳ vọng đỏ ở token chưa khác nhau.
- [ ] Áp palette và chữ hiển thị theo [catalog](../../brand-new-day/05-theme/10-theme-evaluation/ma-tran.md), scoped qua `data-theme`. Seoul: sáng, kem–hồng. Magazine: nền ngà, đỏ editorial, tiêu đề serif. Arcade: navy–mint, nét viền pixel tiết chế. Không làm ba biến thể component; không dùng ba SVG frame cũ làm UI; giữ chữ thao tác tiếng Việt và chiều nút. Đổi theme chỉ ở trang thử nếu lõi chưa có chọn theme.
- [ ] Chạy `npm run build --prefix web` và `npm exec -- playwright test --config web/playwright.preview.config.ts`; cả hai đạt. Xem ba theme ở desktop và viewport nhỏ, kiểm dấu Việt, độ tương phản lớp chữ với cảnh sáng/tối, vùng mặt và cả hai nút. Kiểm build không kéo fixture, GSAP/PixiJS/Rive/AI vào production entry. Dừng server thử do phiên này mở.

## Nghiệm thu tại quầy sau khi nối lõi

Chưa có camera thật trong bản thử; không công bố số hiệu năng từ fixture. Sau khi nối lõi, thử người đứng/ngồi và người ở mép tại khoảng chụp thật; ghi thời gian tới thao tác đúng, số lần khách hỏi và số lần che mặt theo vị trí chỉ dẫn. Giữ vị trí sát đáy nếu không xấu hơn phương án dùng dải dư; nếu che người, dời vào vùng trống có sẵn, không thêm dò mặt. Dùng cùng nguồn camera so với video-only: mục tiêu **p95 phản hồi ≤100 ms**, **dropped frame preview không tăng quá 2 điểm %**. Không đạt thì giảm lớp trình bày trước, không giảm chất lượng ảnh chụp.
