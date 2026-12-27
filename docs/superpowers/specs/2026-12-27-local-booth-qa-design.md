# Kiểm thử booth Windows lưu local

**Mục tiêu:** sửa hồi quy camera, kiểm thử giao ảnh từ màn chụp tới khách tải, và có các bước nghiệm thu 4G/Canon trước khi mở tunnel. Đây là đợt làm ổn định, không đổi giao diện hoặc số lần chụp.

**Phương án:** giữ React/Vite/Fastify, `node:test` và Node 26; dùng một bài Playwright trên Chromium cho những gì cần DOM và camera. Chỉ dùng unit test thì không phát hiện lỗi route, model hoặc download. Khôi phục `CaptureSeries` cũ sẽ đưa quy trình chụp gấp đôi trở lại, trái với giao diện Booth/README hiện tại. Giữ hành vi đang chạy: 2/4/6 ảnh theo số ô, đếm ngược đầu 5 giây, khoảng cách 5 hoặc 15 giây, cho chụp thay từng ảnh.

**Hành vi:** camera được chọn có ưu tiên; khi thiết bị đó biến mất, thử camera mặc định. Không bỏ qua từ chối quyền. Rời trang, đổi camera hoặc không phát được video thì phải giải phóng stream; lời đáp cũ không được ghi đè stream mới. Guide dùng tỉ lệ ô hiện tại.

**Kiểm chứng:** Chromium dùng camera giả nhưng chạy ứng dụng production, MediaPipe/Canvas thật, API thật và thư mục dữ liệu tạm. Chụp đủ khung hai ô, xác nhận, mở link từ trang QR bằng context khách riêng, tải JPEG. Đoạn này không thay thế chạy trên Canon/Nikon, quét QR bằng điện thoại qua 4G, hoặc thử rút mạng. Chỉ mở tunnel sau khi kiểm tra allowlist; ảnh và hàng đợi in vẫn lưu trên SSD Windows, không có DB hoặc cloud storage.
