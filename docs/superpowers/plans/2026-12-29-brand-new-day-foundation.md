# Brand New Day Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan directly. Steps use checkbox syntax for tracking.

**Goal:** Chụp và lưu ảnh tại booth, nhận ảnh qua link riêng, cung cấp nền xác thực để tích hợp yêu cầu in.

**Architecture:** Một process Go phục vụ hai listener loopback với router tách riêng, chung kho SQLite và JPEG ngoài static root. Dùng app `web/` cho các bề mặt mới; Tunnel chỉ nối listener khách.

**Tech Stack:** Go, SQLite, filesystem local, Svelte và Vite hiện có.

**Spec:** [Đặc tả nền](../specs/2026-12-29-brand-new-day-foundation-design.md). Tiếp nối [kế hoạch in](2026-12-29-phone-print-selection.md).

## Global Constraints

- Không sửa React/Fastify cũ, tạo dashboard thứ hai, cấu hình Tunnel thật, commit hoặc push.
- Link đúng 7 ngày từ lần phát đầu. Ghi ảnh, phát link và tải ảnh là các mốc riêng; đóng booth không cắt quyền tải của link còn hạn.
- Staff mặc định chỉ dùng tại máy booth. Listener khách không đăng ký route booth/staff. Không log token, không cache chia sẻ, không gọi máy in.
- Không chạy dữ liệu ảnh thật trước khi trường duyệt. Dùng fixture JPEG và máy thử để nghiệm thu.

## F1 · Lưu thành phẩm và khôi phục

**Files:** tạo `backend/go.mod`, `backend/internal/session/store.go`, `store_test.go`, `schema.sql`.

- [ ] Chốt phiên bản Go và driver SQLite hỗ trợ Windows sau khi đối chiếu tài liệu, ghim phiên bản trong module. Dùng ID lượt do server cấp và không đưa ID chưa kiểm vào đường dẫn.
- [ ] RED `TestSaveAndRecover`: cùng lượt/cùng JPEG trả cùng bản; khác JPEG bị từ chối; sau restart chỉ khôi phục đúng bản staging hợp lệ; thiếu hoặc hỏng tệp không được đọc. Thử ngắt tại điểm tệp đã hoàn tất nhưng DB chưa đánh dấu sẵn sàng.
- [ ] Implement `Store.Save(ctx, sessionID, jpeg) (Asset, error)` và `Store.Recover(ctx) error`. Kiểm kích thước byte và pixel trước giải mã đầy đủ; lưu fingerprint trong bản ghi staging, sync tệp và hoàn tất tên tệp trước khi đánh dấu ready. Phục hồi chỉ đối chiếu tệp với metadata đã ghi; không ghi đè thành phẩm đã chốt. Xác minh riêng bảo đảm filesystem Windows trước khi tuyên bố chịu mất điện.
- [ ] GREEN: `cd backend && go test ./internal/session -run TestSaveAndRecover`.

## F2 · Link riêng và ranh giới truy cập

**Files:** tạo `backend/internal/session/delivery.go` và `delivery_test.go`, `backend/internal/httpapp/routes.go` và `routes_test.go`, `backend/cmd/booth/main.go`.

- [ ] RED `TestDeliveryWindow` với clock giả: mở trước hạn 1 ns; chặn tại và sau hạn trên trang, ảnh và tải; retry sau restart trả cùng link; thu hồi chặn link cũ, cấp lại không đổi hạn. `TestListenerIsolation`: khách không gọi được route staff/ghi ảnh; staff chưa xác thực không đọc được dữ liệu; chế độ chỉ nhận vẫn tải đúng ảnh.
- [ ] Implement `Store.Issue(ctx, sessionID) (Delivery, error)`, `Store.Resolve(ctx, token) (Asset, error)`; cấp lại là thao tác nội bộ riêng, thu hồi mã cũ atomically. Dùng token random từ thư viện chuẩn, lưu quyền truy cập ngoài log; hạn tính từ `firstIssuedAt` lưu bền. URL QR và sao chép lấy từ một giá trị trong response.
- [ ] Tạo router nội bộ cho booth save/issue và staff; router khách cho `GET /p/{token}` và `GET /p/{token}/image` (download có attachment). Áp xác thực staff và chống CSRF với thao tác ghi; không nhận secret mặc định. Không dùng fallback SPA để vô tình mở route hoặc tài nguyên nội bộ trên router khách. Dùng `Cache-Control: no-store` và `Referrer-Policy: no-referrer` trên đường nhận.
- [ ] GREEN: `cd backend && go test ./internal/session ./internal/httpapp -run 'TestDeliveryWindow|TestListenerIsolation'`.

## F3 · Nối booth, trang khách và staff

**Files:** sửa `web/src/capture/CaptureScreen.svelte` tại điểm tích hợp thực cần thiết; thêm entry sản phẩm trong `web/src/app/` cho booth, pickup và staff; giữ preview riêng.

- [ ] RED ca trình duyệt `foundation-journey`: camera thử, chụp đủ ô, chốt và lưu qua backend thật; lỗi lưu không hiện QR; khi thử lại thành công QR và sao chép cùng link. Context browser khách mới mở và tải đúng JPEG; context chưa xác thực không xem được staff. Không mock quyền, kho lưu hoặc endpoint tải.
- [ ] Nối camera/ghép JPEG vào bề mặt chụp, giữ thay từng ô và không sửa ảnh ở booth. Chỉ hiện QR khi backend đã phát link; không gọi preview fixture như đường sản phẩm. Thêm trang nhận chỉ xem/tải và màn staff có xác thực để kế hoạch in mở rộng. Tách tài nguyên public khỏi entry nội bộ ở cấu hình build/serve.
- [ ] GREEN: build `npm --prefix web run build`, chạy đúng ca `foundation-journey` bằng Playwright và mở bề mặt thật bằng browser. Thử offline WAN với loopback còn hoạt động; thử chế độ chỉ nhận sau restart bằng URL đã phát. Không tuyên bố đã thử Tunnel hoặc Windows nếu chưa chạy trên các đích đó.

## F4 · Tích hợp in

- [ ] Sau F1–F3, cập nhật các đường dẫn trong [kế hoạch in](2026-12-29-phone-print-selection.md) theo module/router thực rồi chạy T1–T4 trực tiếp. Quyền link do `Store.Resolve` quyết định; đường ghi in của staff đi qua cùng xác thực, không tạo listener mới.
- [ ] Nghiệm thu xuyên suốt: yêu cầu bản nguyên và bản sticker, retry không trùng, chọn một hoặc cả hai, một xác nhận thủ công đúng nhóm, bỏ yêu cầu không xóa ảnh tải, không tự gửi máy. Thiết bị thật và phát hành sau khi trường phê duyệt vẫn là các cổng riêng.
