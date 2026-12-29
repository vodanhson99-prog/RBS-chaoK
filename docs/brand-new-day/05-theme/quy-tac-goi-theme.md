# Quy tắc đề xuất cho một gói theme

**Mục tiêu:** thay chủ đề sự kiện mà không nhân bản luồng chụp. Tách giao diện quầy, bố cục in và nội dung tải về. Chọn một theme có thể gợi ý khung tương ứng nhưng không được âm thầm thay ảnh khách đã duyệt.

| Thành phần | Theme được thay đổi |
|---|---|
| Color | Bảng màu, độ tương phản |
| Typography | Font, kích thước, phong cách chữ |
| Background | Hình nền, video, gradient, pattern |
| Motion | Nhịp, easing, chuyển động |
| Transition | Cách chuyển giữa các trạng thái |
| Countdown | Kiểu đếm ngược |
| Shutter | Hiệu ứng chụp |
| Mascot | Nhân vật đại diện |
| Sticker | Bộ sticker riêng |
| Frame | Bộ khung ảnh tương ứng |
| Sound | Hiệu ứng âm thanh tùy chọn |
| Result | Cách trình bày thành phẩm |
| Share | Artwork dành cho story và chia sẻ |

## Ba mức tùy biến

| Cấp độ | Khả năng | Người thực hiện |
|---|---|---|
| Basic | Đổi màu, font, background, sticker, khung | Nhân viên CLB |
| Advanced | Tùy chỉnh motion, transition, countdown, artwork | Designer |
| Custom | Thêm mascot, shader, particle, tương tác riêng | Developer |

Đây là phân vai đề xuất, không phải cam kết xây trình biên tập. Ở hai mức đầu, chỉ nhận dữ liệu và tài nguyên theo danh sách cho phép. Không chạy mã do người dùng tải lên. Mức Custom đi qua quy trình phát hành ứng dụng, không phải quyền tải script của nhân viên.

## Phiếu bàn giao từng theme

1. **Danh tính:** tên, phiên bản, tác giả/quyền sử dụng, sự kiện được phép dùng, ngôn ngữ và ngày gỡ. Lưu bản đã phát hành để lượt đang chụp tiếp tục dùng đúng phiên bản.
2. **Lời hứa:** một câu ngắn nói rõ khách nhận gì, ảnh thu nhỏ có mẫu thành phẩm, số ô và khoảng thời gian chụp ước tính từ cấu hình thật. Không dùng khung trống làm ảnh đại diện duy nhất.
3. **Tệp đầu ra:** tỉ lệ, số ô, tọa độ vùng ảnh, vùng an toàn cho mặt/chữ, mép cắt theo giấy in thử, hướng ảnh gương và bản story. Không in các nút, đồng hồ, trang trí chỉ dành cho màn hình.
4. **Chuyển động:** sự kiện kích hoạt, thời điểm dừng, lớp nào có thể bỏ, phương án tĩnh, hành vi khi khách bấm liên tiếp. Không cho theme tự chụp, phát hành ảnh hay gửi in.
5. **Dự phòng:** xem trước được khi thiếu font hoặc mất mạng; lỗi hình trang trí dùng bản tĩnh. Nếu thiếu khung ảnh thật hoặc tọa độ không hợp lệ thì ẩn lựa chọn mới và báo nhân viên, không ghép sai.
6. **Bằng chứng chấp nhận:** thử ít người/đông người, ngồi/đứng, áo sáng/tối, chữ Việt có dấu, máy không có cảm ứng, giảm chuyển động, tắt mạng, in và tải ảnh. Kiểm tra hai lượt liên tiếp không lộ thông tin.

## Bài thử trước khi nhân rộng

Dùng cùng một bộ ảnh thử được phép cho hai gói khác biệt. Bật và tắt từng hiệu ứng, kiểm tra ảnh xuất giống nhau ngoài những lớp nghệ thuật đã chọn. Đổi theme nhiều lần và đo tải máy sau khi trở về chờ. Nếu phải thay logic camera, nhân viên hoặc quyền nhận ảnh chỉ để đổi hình thức thì ranh giới gói đang quá rộng.
