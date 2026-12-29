# RBS Phone Print Selection Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Khách gửi bản nguyên hoặc bản sticker qua QR; staff xác nhận thu tiền một lần cho các bản khách chọn.

**Architecture:** Triển khai trên bản viết lại Brand New Day, không sửa API in cũ. Đường khách tạo yêu cầu bất biến cho đúng lượt; đường staff đọc trước, bỏ yêu cầu và xác nhận một nhóm yêu cầu trong cùng giao dịch dữ liệu. Xác nhận chỉ cấp quyền in, không gọi máy in.

**Tech Stack:** Svelte 5, TypeScript, Go, SQLite, tệp ảnh cục bộ theo kiến trúc đã chọn.

**Spec:** [Thiết kế đã duyệt](../specs/2026-12-29-phone-print-selection-design.md).

## Global Constraints

- Bắt đầu khi nền Go/SQLite, trang nhận ảnh riêng và màn staff của bản viết lại đã có hợp đồng tích hợp. Nếu chưa có, dừng ở kế hoạch này; không dựng app thứ hai, không ghép luồng mới vào bản legacy. Màn staff hiện có là bề mặt cần giữ, không thêm dashboard thứ hai.
- Một QR/link riêng, hạn 7 ngày tính từ lần phát hành đầu. Không chỉnh ảnh ở booth, không nhận diện người ngoài; sticker tùy chọn; không ghi đè bản tải xuống.
- Không dàn trang A4, chọn số bản cho mỗi ảnh, thanh toán tích hợp, thông báo đẩy, công tắc staff hoặc gửi lệnh máy in. Không commit/push nếu chưa được yêu cầu.
- `web/src/components/PickupSelection.tsx`, `PickupStickers.tsx`, `web/src/pages/Staff.tsx` và `api/staff.mjs` chỉ là tham chiếu. Không sao chép giới hạn một yêu cầu mỗi lượt, bắt nhập tên hoặc đường `approve` có thể gọi `dispatch`.
- Tên file bên dưới là đơn vị feature đề xuất bên trong module Go và app Svelte đã được duyệt, không phải đường dẫn hiện có. Gắn handler vào router/xác thực của nền; không tạo listener hoặc hệ quyền mới cho feature.

## Review Focus

- Retry khi server đã lưu nhưng điện thoại chưa thấy phản hồi: đúng một yêu cầu, kể cả sau tải lại (T1/T3).
- Link thu hồi/hết hạn và lượt khác: không đọc hoặc gửi nhầm ảnh (T1).
- Hai staff xác nhận chồng tập yêu cầu, hoặc bỏ yêu cầu trong lúc xác nhận: không cấp quyền hay ghi tiền một phần (T2).
- Yêu cầu phát sinh hoặc payload thay đổi sau xác nhận: không kế thừa khoản đã trả (T2/T4).
- Bản sticker xuất lỗi, hoặc chưa xem đúng bản sẽ gửi: không báo gửi thành công hay thay bản tải (T3).

### T1 · Yêu cầu bất biến theo lượt

**Files:** module Go `internal/printrequests/requests.go`, `requests_test.go`; migration kế tiếp trong thư mục migration của nền.

**Interface:** `POST /api/sessions/{token}/print-requests` nhận `application/json` `{kind:"original"}` hoặc `image/jpeg` cho bản sticker; trả `201` mới hoặc `200` khi lặp, cùng `{id,status}`. `GET /api/sessions/{token}/print-requests` chỉ trả `{id,kind,status}` cho lượt của token; không trả dữ liệu thanh toán. Trạng thái: `waiting`, `approved`, `discarded`. Ảnh nguyên lấy từ thành phẩm tin cậy trên server; JPEG chỉnh qua bộ giải mã/giới hạn kích thước của nền. Dùng khóa duy nhất theo lượt, loại bản và định danh phiên bản nội dung; cùng bytes sticker gửi lại là cùng phiên bản, kể cả sau phản hồi mất. Lưu bản gửi bất biến, không ghi đè tệp tải. Nếu lưu JPEG ngoài DB, không trả thành công trước khi tệp đã lưu và bản ghi trỏ tới tệp hợp lệ; xử lý tệp mồ côi theo quy trình của nền.

- [ ] Viết `TestCreateRequestVersionsAndRetry`: bản nguyên và JPEG khác tạo hai ID; gửi lặp đồng thời và sau restart trả ID cũ; danh sách chỉ có hai mục; bản bị bỏ không tự sống lại qua retry.
- [ ] Viết `TestGuestRequestScope`: token hết hạn/thu hồi không đọc/ghi; token B không thấy A; JPEG lỗi hoặc quá giới hạn không tạo mục; lỗi lưu không báo thành công; thành phẩm gốc không đổi.
- [ ] Chạy `go test ./internal/printrequests -run 'Test(CreateRequestVersionsAndRetry|GuestRequestScope)$'` từ module Go; xác nhận đỏ, triển khai route và lưu trữ rồi chạy lại đến xanh.

### T2 · Chọn bản và xác nhận tiền thủ công

**Files:** `internal/printrequests/staff.go`, `staff_test.go`; dùng migration T1.

**Interface:** chỉ trên đường staff đã xác thực: `GET /api/staff/print-requests` trả `id`, `sessionId`, `kind`, `status`; `GET /api/staff/print-requests/{id}/preview` trả đúng bản xem trước riêng tư; `POST /api/staff/print-requests/{id}/discard` chỉ tác động yêu cầu `waiting`. `POST /api/staff/print-payments` nhận `{confirmationId,sessionId,requestIds,method,amountVnd}` với `method` là `cash` hoặc `transfer`; trả `{confirmationId,approvedIds}`. Tổng tiền do staff nhập sau khi đối soát; số nguyên dương VND, không tự tính giá chưa chốt. Chỉ chấp nhận tập ID không rỗng, không trùng, toàn bộ đang `waiting` của cùng lượt. Cùng `confirmationId` và cùng nội dung trả lại kết quả cũ; khác nội dung báo xung đột. Ghi khoản và đổi trạng thái toàn tập trong một giao dịch; không gọi adapter in.

- [ ] Viết `TestConfirmSelectedOnly`: chọn cả hai xác nhận một khoản; chọn một không mở bản còn lại; bản gửi sau không được duyệt; gọi lại không ghi thêm khoản; thử cả hai phương thức.
- [ ] Viết `TestConfirmConflicts`: từ chối thiếu trường, tổng không hợp lệ, ID khác lượt, lặp ID, ID đã bỏ/đã duyệt và cùng khóa khác payload; hai staff tranh một bản chỉ một xác nhận thành công; không có thanh toán hoặc chuyển trạng thái một phần. Kiểm xác thực route, bản xem riêng và bỏ yêu cầu không động vào ảnh tải.
- [ ] Chạy `go test ./internal/printrequests -run 'TestConfirm(SelectedOnly|Conflicts)$'`; xác nhận đỏ, triển khai rồi chạy lại đến xanh.

### T3 · Trang QR: gửi bản nguyên hoặc sticker

**Files:** app Svelte `src/lib/print-requests/GuestPrint.svelte`, `guest.ts`; ca trình duyệt `guest-print.browser` theo harness của nền. Tích hợp vào trang nhận ảnh hiện có, không vào màn chụp.

- [ ] Viết ca `guest submits original then sticker`: tải ảnh không qua trình chỉnh; gửi bản nguyên; thêm sticker, xem bản xuất, gửi bản chỉnh; giả mất phản hồi sau lưu rồi gửi lại và tải lại trang; chỉ hai mục, dùng đúng bản xem. Ca `failed sticker export leaves download intact`: giữ ảnh gốc và không báo đã gửi khi xuất lỗi.
- [ ] Chạy ca theo lệnh kiểm thử đã định nghĩa của app, lọc hai tên trên; xác nhận đỏ. Dùng T1 để gửi và đọc lại trạng thái; giữ JPEG đã xem trong lần retry, không xuất lại ngầm; vẫn hiển thị tải bản đã chốt; không thêm nút tải sticker riêng. Chạy lại ca lọc và kiểm từ trình duyệt điện thoại.

### T4 · Màn staff: chọn, bỏ, xác nhận một lần

**Files:** app Svelte `src/lib/print-requests/StaffPrint.svelte`, `staff.ts`; ca trình duyệt `staff-print.browser` theo harness của nền. Tích hợp vào màn staff như một nhóm yêu cầu, không tạo trang mới.

- [ ] Viết ca `staff confirms the selection once`: xem hai ảnh đúng lượt, bỏ bản không dùng ở một lượt, chọn cả hai ở lượt khác; đối soát một tổng, từng phương thức; chỉ bản đã chọn đổi trạng thái. Thử hai staff chọn chồng, response mất, thêm bản sau khi đã trả; giữ `confirmationId` cho lần thử lại và hiển thị xung đột nếu lựa chọn đã cũ. Không báo **Đã in**.
- [ ] Chạy ca lọc theo harness để xác nhận đỏ, triển khai bằng T2, chạy lại đến xanh. Không hiển thị hoặc thực hiện đường gửi máy. Kiểm trên trình duyệt tại màn staff và từ QR, dùng ảnh mẫu và tiền giả lập; thực hiện G03/I02 trong [checklist](../../brand-new-day/06-van-hanh/10-event-playbook/nghiem-thu.md). Không mở thu thật trước khi chốt giá, đối soát/hoàn tiền và đủ điều kiện phục vụ in A4.
