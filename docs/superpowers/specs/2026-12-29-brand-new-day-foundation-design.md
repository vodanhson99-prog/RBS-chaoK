# Brand New Day · Nền lưu ảnh, nhận QR và staff

**Trạng thái:** đã chốt phương án một máy, hai đường truy cập; đặc tả chờ duyệt. Không sửa bản React/Fastify cũ.

## Mục tiêu

Nối màn chụp Svelte với backend Go trên laptop booth để lưu thành phẩm bền, giao ảnh bằng QR riêng và cung cấp màn staff có xác thực. Đây là nền cho [luồng yêu cầu in](2026-12-29-phone-print-selection-design.md), không phải một app thứ hai.

## Phương án

- **Chọn một máy, hai đường truy cập:** chung Go, SQLite và thư mục ảnh; hai listener với tập tuyến riêng. Giữ laptop phục vụ ảnh sau sự kiện, tránh chuyển tệp và trạng thái link.
- **Không chọn chuyển sang máy thứ hai:** hữu ích nếu laptop không thể chạy tiếp, nhưng phải bàn giao đồng bộ ảnh, hạn link và trạng thái thu hồi. Chưa có nhu cầu đó.
- **Không chọn một listener public chung:** ít cấu hình hơn nhưng tăng nguy cơ mở nhầm tuyến staff/booth qua Tunnel.

## Hành vi và ranh giới

1. **Nội bộ:** listener mặc định chỉ nghe loopback; phục vụ booth và một màn staff có xác thực. Quyền staff không đến từ link khách. Chưa mở truy cập staff từ thiết bị khác. Màn chụp chỉ báo đã lưu sau khi backend xác nhận thành phẩm bền; lưu lặp cùng phiên bản trả cùng kết quả, nội dung khác không ghi đè.
2. **Dữ liệu:** SQLite quản lý lượt và trạng thái; JPEG nằm ngoài static root, trong thư mục ứng dụng. Ghi tệp staging, kiểm ảnh, hoàn tất tệp rồi mới đánh dấu sẵn sàng. Khi restart, đối soát bản đang ghi; thiếu hoặc sai tệp thì không phát/giao ảnh. Thu hồi và hết hạn không bị đảo ngược khi khôi phục.
3. **Khách:** listener riêng chỉ phục vụ trang nhận, tài nguyên cần thiết, xem/tải và sau khi tích hợp thì nhận yêu cầu in đúng lượt. Tunnel chỉ trỏ vào listener này. Link khó đoán, QR và sao chép dùng cùng URL. Kiểm quyền trên từng yêu cầu; không log URL mang token, không dùng cache chung. Mốc hết hạn đúng 7 ngày từ lần phát đầu; retry không đổi link hoặc mốc. Thu hồi/cấp lại không gia hạn.
4. **Đóng booth:** giữ cùng URL xem/tải hoạt động đến khi link cuối hết hạn, không cần mở lại camera hay staff. Xử lý tệp theo chính sách đã duyệt; không suy rằng hết quyền truy cập đồng nghĩa mọi bản sao đã xóa. Trước khi mở công khai, trường xác nhận người giữ máy, tuyến nhận và quy trình lưu/xóa.
5. **In:** sau khi nền qua nghiệm thu, nối [kế hoạch in](../plans/2026-12-29-phone-print-selection.md) vào cùng app. Khách gửi bản nguyên hoặc bản sticker; staff chọn các bản và xác nhận tiền một lần, không gọi máy in. Không dàn A4, không tích hợp thanh toán.

## Nghiệm thu nền

- Chụp/lưu với WAN tắt; restart vẫn mở đúng ảnh. Dừng giữa ghi tệp và ghi DB, thử lưu lại, thử nội dung khác cùng lượt: không mất bản đã xác nhận, không phát nhầm ảnh, không sinh bản trùng.
- Từ thiết bị khách: link đúng xem và tải được; link sai, thu hồi hoặc đúng mốc hết hạn bị chặn. Thử hai lượt, thử đường staff/ghi ảnh trên listener khách: không truy cập được. Khi đóng booth, link còn hạn vẫn tải được.
- Staff chưa xác thực không xem được danh sách hoặc ảnh riêng. Khi tích hợp in, nghiệm thu thêm bản nguyên/sticker, gửi lặp, xác nhận nhóm và hai staff cùng xác nhận theo kế hoạch in.

Người lập kế hoạch chọn driver SQLite, schema, đường dẫn và cơ chế xác thực theo nền hiện có; không thêm dịch vụ hoặc thư viện khi không cần. Chưa cấu hình Tunnel thật, chưa triển khai lên máy sự kiện, không commit/push khi chưa được yêu cầu.
