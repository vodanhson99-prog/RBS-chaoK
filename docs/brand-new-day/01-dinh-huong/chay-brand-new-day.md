# Chạy Brand New Day trên máy thử

Brand New Day dùng `web/` (Svelte) và `backend/` (Go + SQLite). Dùng ảnh mẫu trước khi có phê duyệt vận hành. Lệnh dưới chạy từ gốc repo. Trên Windows, đặt biến môi trường bằng PowerShell (`$env:RBS_OPERATOR_PASSWORD`, `$env:RBS_STAFF_PASSWORD`) và dùng thư mục ảnh do trường duyệt, ngoài repo.

```sh
npm ci
npm ci --prefix web
npm run build
npm start -- -data /duong-dan-rieng/rbs-data
```

Đặt hai biến môi trường **`RBS_OPERATOR_PASSWORD`** và **`RBS_STAFF_PASSWORD`** trước khi chạy. Dùng hai mật khẩu khác nhau, mạnh, tối thiểu 12 byte; không đưa vào Git hoặc biến frontend. Mở `http://127.0.0.1:8120/booth` trên máy chụp và `http://127.0.0.1:8120/staff` trong hồ sơ trình duyệt staff riêng với kiosk. Nếu phải dùng chung hồ sơ, đăng xuất staff trước khi giao máy cho khách. Chỉ có mật khẩu booth thì không đọc được hàng đợi hoặc xác nhận tiền.

Cấu hình mặc định chỉ dùng thử trên cùng máy: QR trỏ tới `http://127.0.0.1:8121`, không dùng được từ điện thoại thật. Để mở cho thiết bị khách, sau khi được duyệt, đặt `-public-origin` là origin HTTPS cố định, không có path hoặc cổng HTTPS mặc định ghi tường minh; trỏ Tunnel **chỉ** vào `http://127.0.0.1:8121`. Không đưa cổng `8120` ra ngoài. Kiểm tải từ điện thoại thật; việc booth tạo được QR không chứng minh Internet hoặc Tunnel đang hoạt động.

Sau giờ gian, dừng tiến trình rồi chạy lại với **cùng** `-data`, `-guest` và `-public-origin`, thêm `-receive-only`. Chế độ này chỉ mở đường nhận ảnh; không mở booth/staff hoặc nhận yêu cầu in mới. Giữ đường nhận đến 7 ngày sau link phát cuối. Mỗi link tự hết quyền truy cập sau 7 ngày từ lần phát đầu; cấp lại không gia hạn. Ảnh không tự bị xóa khi link hết hạn. Trước khi dùng ảnh thật, nhà trường cần duyệt cách xử lý tệp, bản sticker, bản sao và ảnh đã lưu nhưng chưa phát link.

Trước khi mở ca, thử nhận và chốt ảnh bằng iPhone/Android trên mạng công bố. Mã loopback chỉ dùng thử cùng máy. Khi điện thoại nhận đủ ảnh, booth cảm ơn 3 giây rồi trở về màn chờ. Nếu khách bỏ dở, dùng **Khóa lượt**, xác minh đúng nhóm trước khi mở lại hoặc kết thúc. Ảnh đã lưu không bị xóa khi kết thúc; các tấm chưa gửi chỉ nằm trong bộ nhớ của trang chụp.

Tuyến in mặc định tạm ngưng. Chỉ bật **Bật nhận yêu cầu in** trên màn staff sau khi chốt giá, thử giấy A4 và diễn tập đối soát. Staff chốt danh sách và tổng; chỉ chuyển **Chờ thanh toán** sang **Được phép in** sau khi thực nhận tiền. Nếu mất phản hồi, kiểm tra đợt thanh toán đã ghi, hoặc **Thử lại xác nhận**; không thu lại. Sau khi xác nhận, tải đúng bản để in thủ công và chỉ đánh dấu đã giao khi đã kiểm giấy và trao đúng nhóm. Dùng **Tạm ngưng nhận in** khi không thể phục vụ; chụp và tải ảnh vẫn mở. Hệ thống không gọi máy in.

## Kiểm thử cục bộ

Từ gốc repo, các câu lệnh kiểm tra backend, giao diện sản phẩm và màn chụp preview độc lập:

```sh
npm test
npm run test:e2e
```

Cài Chromium cho Playwright theo README gốc nếu chưa có. Các bài thử dùng camera giả lập và dữ liệu tạm. Nghiệm thu camera thật, ngắt điện trên Windows, Internet/Tunnel và vận hành tại trường vẫn là các bước riêng.
