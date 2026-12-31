# Blood Native Backend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thay toàn bộ backend bằng Blood, xóa mọi nguồn, test, manifest và phụ thuộc công cụ Go khỏi bản hiện hành, không mất ảnh hoặc giao dịch.

**Architecture:** Một `booth.exe` phục vụ hai listener riêng, dùng chung một kết nối SQLite tuần tự. Blood xử lý nghiệp vụ; chỉ gọi C qua adapter SQLite, AWS-LC và QR. Svelte không đổi giao thức.

**Tech Stack:** Windows x64, Blood, LLVM/LLD, Windows SDK, SQLite C, AWS-LC, libqrencode (ứng viên cần kiểm tra giấy phép), Node.js 24+, Playwright.

**Spec:** [Thiết kế đã duyệt](../specs/2026-12-31-blood-backend-migration-design.md)

## Global Constraints

- Mốc hành vi `37e5336`. Chỉ dùng dữ liệu giả, hai thư mục độc lập. Không chạy hai writer trên một bộ ảnh. Không đưa bản đối chiếu vào repo.
- Giữ nguyên method, path, status, JSON, cookie, header, giới hạn, CLI và asset. Không thêm health endpoint. Bản mới tự đọc `.env` gốc, không ghi Windows User.
- Không đổi schema, journal mode hay thư mục ảnh. Một kết nối, `foreign_keys=ON`, `busy_timeout=5000`, `synchronous=FULL`.
- Mỗi mục: thêm ca thất bại trước khi port, xác nhận lỗi đúng nguyên nhân, chạy lại sau sửa, commit riêng khi xanh. Dừng nếu không chứng minh được an toàn dữ liệu. Không bỏ test để vượt cổng.

---

### 1. Chứng minh khả năng chạy native trước khi port

**Tệp:** `backend/package.blood`, `backend/native/{sqlite,crypto,qr}.blood`, `backend/tests/native_tests.blood`. Thử nghiệm compiler trong thư mục tạm ngoài repo. Đầu ra: phiên bản compiler và thư viện đã ghim, cách build tái lập được.

- [ ] Từ bản mốc chạy `npm test` (20 hàm Test), `npm run build`. Lưu executable đối chiếu ngoài repo bằng `go -C backend build -o "$env:TEMP/rbs-reference.exe" ./cmd/booth` trong PowerShell. Lưu trace đã bỏ mật khẩu, cookie và token của từng luồng trên dữ liệu giả.
- [ ] Kiểm tra `Get-Command blood,clang,lld-link`; theo [hướng dẫn Windows](https://github.com/anomalyco/blood/blob/16f1cc488414ec077c08470971da6c26c0e060da/docs/windows-bootstrap.md) nếu thiếu. Xác nhận `blood build --help` và `blood test --help` trên bản cài trước khi ghi script. Ghim bản chạy được, kiểm tra kiến trúc thư viện, giấy phép phân phối và phụ thuộc DLL trên máy sạch.
- [ ] Viết test native mở đồng thời hai socket loopback, sinh hai token ngẫu nhiên độc lập, từ chối JPEG hỏng, mã hóa QR mức M 256 px rồi giải mã bằng trình đọc độc lập và so đúng URL. Đóng socket thứ hai trước khi chạy lại để kiểm tra không rò cổng. Dùng phiên bản Blood đã ghim chạy `blood test` từ `backend`.
- [ ] Kiểm chứng SQLite bằng chuỗi sau trên file tạm, đóng rồi mở lại và xác nhận kết quả lần lượt là 0 và `ok`:

```sql
CREATE TABLE probe(id INTEGER PRIMARY KEY, data BLOB NOT NULL);
BEGIN IMMEDIATE;
INSERT INTO probe VALUES(1, x'00FF');
ROLLBACK;
SELECT count(*) FROM probe;
PRAGMA integrity_check;
```

- [ ] Chốt adapter quản lý cấp phát/giải phóng bằng đúng thư viện, sao chép dữ liệu SQLite trước khi reset statement, không trả con trỏ đã hết hạn. Nếu QR hoặc AWS-LC không link được, báo chính xác adapter bị chặn, không tự thay bằng mã tự viết. Commit `build: pin Windows Blood toolchain`.

### 2. Khởi động, HTTP và xác thực

**Tệp:** `backend/main.blood`, `backend/config/startup.blood`, `backend/http/routes.blood`, `backend/auth/login.blood`, `backend/tests/http_tests.blood`. Nguồn đối chiếu: `backend/cmd/booth/main.go`, `backend/internal/httpapp/routes.go`, `routes_test.go` cùng thư mục.

- [ ] Port `TestListenerIsolation`. Tạo `.env` giả trong root tạm: thử thiếu biến, trùng, 11 byte, 12 byte khác nhau, giá trị Windows kế thừa khác file. Ba ca đầu phải thoát khác 0 ở chế độ bình thường; file hợp lệ quyết định đăng nhập. Không in secret. `-receive-only` không mở operator.
- [ ] Port `-data`, `-assets`, `-operator`, `-guest`, `-public-origin`, `-receive-only`. Resolve đường dẫn thực trước khi từ chối data trong assets; kiểm tra HTML cần thiết, từ chối địa chỉ không loopback, origin sai và port bận. Khi listener thứ hai lỗi đóng listener thứ nhất. Giữ timeout header/read/write/idle 5/45/60/60 giây và shutdown 5 giây.
- [ ] Tách router 8120 và 8121. Port login/logout/operator cho `/api` và `/api/staff`, cookie theo vai trò, hết hạn, kiểm tra Host và Origin, CSP và `no-store`. Thử bằng Node khi chạy bản dev mặc định:

```js
import assert from 'node:assert/strict';
const op = 'http://127.0.0.1:8120';
const guest = 'http://127.0.0.1:8121';
assert.equal((await fetch(guest + '/staff')).status, 404);
assert.equal((await fetch(op + '/api/login', {method:'POST', headers:{Origin:guest}})).status, 403);
assert.equal((await fetch(op + '/booth')).headers.get('cache-control'), 'no-store');
```

- [ ] Chạy `blood test` và kiểm tra Ctrl+C giải phóng cả hai cổng. Commit `feat: serve isolated booth and guest routes`.

### 3. Lưu ảnh và khôi phục

**Tệp:** `backend/storage/store.blood`, `backend/capture/jpeg.blood`, `backend/tests/store_tests.blood`. Giữ `backend/internal/session/schema.sql` và `backend/internal/printrequests/schema.sql` làm nguồn SQL duy nhất. Đối chiếu `backend/internal/session/store.go` và `store_test.go`.

- [ ] Port `TestSaveAndRecover`, `TestRecoverSyncedPart`. Dùng bản sao `booth.sqlite` cũ, file rỗng, JPEG bị cắt, JPEG trên 12 triệu pixel và hai phía giới hạn `MaxJPEGBytes`. Đọc kích thước trước khi giải mã đầy đủ. Không tạo token cho dữ liệu lỗi.
- [ ] Port mở DB, SQL tham số hóa, SHA-256 của byte gốc và chuyển trạng thái `empty`, `staging`, `ready` theo trình tự ghi, flush, rename và commit của `Save`/`Recover`. Mô phỏng mất điện ở từng ranh giới; chạy recovery hai lần không đổi kết quả.
- [ ] Sau restart chạy `PRAGMA integrity_check; PRAGMA foreign_key_check; SELECT state, count(*) FROM sessions GROUP BY state;`. Yêu cầu `ok`, không dòng vi phạm, trạng thái giống mốc và nội dung ảnh tải lại khớp digest. Chạy `blood test`. Commit `feat: preserve SQLite photo recovery`.

### 4. Chụp, thay ảnh và tiếp tục phiên

**Tệp:** `backend/session/draft.blood`, `backend/capture/slots.blood`, `backend/http/draft.blood`, `backend/tests/draft_tests.blood`. Đối chiếu `backend/internal/session/{capture,draft}.go`, `backend/internal/httpapp/draft.go` và test tương ứng.

- [ ] Port `TestCaptureRecoveryAndReplacement`, `TestCaptureCountPinned`, `TestFramedDraftValidationAndLegacyDatabase`, `TestDraftRecoveryCloseAndResume`, `TestDraftCountsRaceRetryExpiry`, `TestDraftRecoveryHandlers`, `TestDraftFrameMetadata`.
- [ ] Giữ số ô 2/3/4/6, chế độ chụp dự phòng đã chốt, frame của DB cũ, epoch, operation ID và ảnh trước khi thay. Route tạo draft, lưu/đọc nguồn, resume-capture, recover, hủy, đóng và capture-settings dùng cùng transaction với cập nhật trạng thái liên quan.
- [ ] Gửi hai lần cùng operation, gửi epoch cũ sau resume, đổi cài đặt giữa lượt rồi khởi động lại. So ordinal, digest và dữ liệu trả về với mốc. `SELECT draft_id,idx,count(*) FROM draft_sources GROUP BY draft_id,idx HAVING count(*)>1;` không có dòng. Chạy `blood test`. Commit `feat: port draft capture and replacement`.

### 5. Bàn giao, QR và nhận ảnh

**Tệp:** `backend/delivery/links.blood`, `backend/http/delivery.blood`, `backend/tests/delivery_tests.blood`. Đối chiếu `backend/internal/session/delivery.go`, `backend/internal/httpapp/{routes,draft}.go`.

- [ ] Port `TestDraftPhoneFinal` và `TestDeliveryWindow`. Dùng đồng hồ kiểm thử ở hai phía thời điểm hết hạn. Cho PC và điện thoại claim cùng invite đồng thời; chỉ một bên sở hữu, retry đúng thiết bị không tạo phiên thứ hai.
- [ ] Port invite, claim, edit, sources, final, resume-final, booth ready, tải tại PC, tạo/lưu session, issue, revoke, reissue, danh sách staff và pickup. Phân biệt QR chỉnh ảnh với QR nhận ảnh. Kiểm tra URL sau giải mã, không so byte PNG giữa hai encoder.
- [ ] So GET `/p/{token}`, `/image` và `/download` dưới URL đó, `/api/pickup/{token}` trước/sau revoke và sau restart. Kiểm tra token cũ không mở được ảnh và retry reissue không cấp trùng. Chạy `blood test`. Commit `feat: port handoff and guest delivery`.

### 6. Hàng đợi in và thanh toán

**Tệp:** `backend/printrequests/queue.blood`, `backend/http/print.blood`, `backend/tests/print_tests.blood`. Nguồn: `backend/internal/printrequests/{requests,staff}.go`, `backend/internal/httpapp/print.go`.

- [ ] Port `TestFreshQueueStartsPaused`, `TestCreateRequestVersionsAndRetry`, `TestGuestRequestScope`, `TestConfirmSelectedOnly`, `TestConfirmMissingOriginal`, `TestConfirmConflicts`, `TestPrintGateReceiptsAndDelivery`, `TestDraftPCDownloadAndPrint`.
- [ ] Port print-settings, tạo/đọc theo draft hoặc token, danh sách staff, preview/download, discard, payments và deliver. Một transaction xác nhận đúng tập được chọn, số tiền VND và phương thức cash/transfer. Rollback toàn bộ nếu ảnh gốc thiếu hoặc trạng thái xung đột. Không thêm lệnh in vật lý.
- [ ] Gửi trùng thanh toán song song, restart, đối chiếu đúng một khoản cho cùng lựa chọn. `SELECT id FROM print_requests WHERE (status='approved')<>(payment_id IS NOT NULL);` không có dòng. Chạy `blood test`. Commit `feat: port print payments and delivery`.

### 7. Đối chiếu, chuyển lệnh chạy và xóa sạch Go

**Tệp:** `package.json`, `web/playwright.e2e.config.ts`, `web/test/{capture,foundation,handoff-recovery,pixel-theme}.spec.ts` (giữ assertions), `README.md`, `docs/brand-new-day/01-dinh-huong/chay-brand-new-day.md`. Xóa `backend/cmd/booth/main.go`, mọi `*.go` dưới `backend/internal/`, `backend/go.mod`, `backend/go.sum`. Không xóa SQL.

- [ ] So từng route bằng cùng request trên hai bản chạy với data giả tách biệt. Chuẩn hóa ID và thời gian, không bỏ qua quyền, hạn dùng, headers, digest hay quan hệ DB. Đo cùng máy, cùng bộ JPEG, 5 lượt làm nóng và 30 lượt đo chụp/tải/in mỗi bản; ghi p50/p95, lượt/giây, peak working set, số lỗi. Báo chênh lệch trước khi chuyển.
- [ ] Chuyển `npm start` chạy `booth.exe` với cwd `backend`, truyền nguyên argv; `npm test` chạy suite Blood. Build cả executable và frontend trước E2E. Thay shell POSIX trong launcher bằng Node `mkdtemp` trong `os.tmpdir()`, truyền cổng từ Playwright, dùng credentials fixture riêng và chỉ dọn thư mục do test tạo sau khi server dừng. Không nạp `.env` thật cho test.
- [ ] Chạy `npm run build`, `npm test`, `npm run test:e2e` và thử `npm start -- -data` với đường dẫn tạm có khoảng trắng trên Windows không có Go trong PATH. Kiểm tra cả hai chế độ, link cũ, tắt đột ngột và phục hồi. Không chuyển nếu thiếu bất kỳ hành vi nào trong 20 test gốc.
- [ ] Dừng writer, sao lưu toàn thư mục riêng gồm DB, sidecar và ảnh. Kiểm tra phục hồi trên bản sao. Nếu lỗi sau chuyển, dừng Blood, giữ nguyên dữ liệu mới, kiểm tra bản sao bằng executable đối chiếu ngoài repo trước khi quay lại. Không chép đè giao dịch mới.
- [ ] Xóa nguồn, test, manifest Go đã liệt kê, cập nhật mọi hướng dẫn vận hành và CI còn gọi Go. Không sửa lịch sử Git hay gỡ công cụ toàn máy. Trên cây ứng viên đã ghi nhận thay đổi, hai lệnh sau phải không trả dòng nào:

```sh
git ls-files '*.go' 'go.mod' 'go.sum' 'go.work' '*/go.mod' '*/go.sum' '*/go.work'
git grep -nE 'go (build|run|test|mod|install|-C)|setup-go|golang:' -- ':!docs/superpowers/**'
```

- [ ] Trên checkout sạch không có Go chạy `npm ci`, `npm ci --prefix web`, `npm run build`, `npm test`, `npm run test:e2e`. Xác nhận `booth.exe` chạy trên máy đích không cần compiler. Commit `refactor: remove Go backend and toolchain` chỉ khi mọi kiểm tra đạt.
