# Theme Engine · hợp đồng thiết kế, chưa triển khai

Lõi sở hữu máy trạng thái, camera, thời điểm chụp, định tuyến, focus, quyền truy cập ảnh, phát hành QR và lệnh in. Theme nhận thông báo chỉ đọc đã lọc (trạng thái, chỉ số ô, chế độ giảm tải); không nhận stream, buffer ảnh, URL nhận ảnh, khóa hay đối tượng backend. Lớp hiển thị ảnh thực thuộc lõi. Theme không thể điều khiển timer, tự chụp, gửi, in, truy cập trực tiếp storage hay chặn thao tác.

| Hợp đồng | Dữ liệu thiết kế |
|---|---|
| Danh tính | ID ổn định, phiên bản bất biến, phiên bản schema, tương thích lõi, cấp, tác giả/quyền |
| Trình bày | token có kiểu, bố cục từ preset, ảnh mẫu, font và chuỗi nội dung Việt có giới hạn |
| Tài nguyên | đường dẫn tương đối nội gói, MIME allowlist, kích thước giải mã, tổng dung lượng trên mạng, giấy phép từng tệp; không URL ngoài |
| Khung | ID/phiên bản riêng, số ô, tọa độ chuẩn hóa, hướng ảnh, layer order, profile xuất, bleed/safe area, preview mẫu |
| Motion | ánh xạ sự kiện sang preset giới hạn đích, thuộc tính, easing, duration; bản Reduced, Lite, tĩnh |
| Sound | cue ID, âm lượng bị giới hạn, tùy chọn tắt; không phát tùy ý |
| Custom | ID renderer đã đăng ký trong bản build tin cậy, giới hạn vùng vẽ và tài nguyên, cơ chế hủy |

Basic: dữ liệu màu, font, hình nền, sticker và gợi ý khung. Nhân viên chỉ sửa nội dung/nội quy trong trường được cấp. Advanced: preset chuyển động khai báo, không cho script, HTML, CSS tự do hay SVG có nội dung chủ động; kiểm tra tài nguyên trước phát hành. Custom: developer thêm renderer đã review qua release, không chạy JS tải lên; không gọi renderer cùng quyền ảnh chỉ vì là theme. Kiểm tra kích thước hình đã giải mã, đường dẫn thoát thư mục và số lớp trước publish; giới hạn asset theo profile và chặn tham chiếu ngoài gói.

**Vòng đời:** kiểm tra gói trước kích hoạt; chỉ tải theme đang thấy và thumbnail nhỏ. Chọn theme xem trước không chạm ảnh hoặc cấu hình thiết bị. Khi bắt đầu chụp, ghim phiên bản theme và khung của phiên; đổi giao diện không liên quan không đổi khung. Đổi khung ảnh sau khi đã chụp phải có xác nhận và preview mới, không sửa bản đã chốt. Giữ bản cũ tới khi hoàn tất các phiên/công việc xuất tham chiếu nó. Quay lại/gói đổi/ẩn tab: hủy hiệu ứng, ngắt listener và giải phóng texture. Lỗi hiệu ứng: bỏ lớp đó, dùng giao diện lõi tĩnh; lỗi khung khi chuẩn bị: ẩn khỏi danh mục; lỗi tài nguyên khung đã ghim: giữ ảnh, báo lỗi và cho xử lý rõ ràng, không tự đổi khung. Gói lỗi không ảnh hưởng phiên khác.

**Bài chấp nhận:** publish phiên bản mới giữa hai lượt; ngắt renderer lúc đếm; thiếu font và mất mạng; đổi theme liên tiếp; dữ liệu gói sai tọa độ hoặc khai báo dung lượng không khớp; so bản xuất bật/tắt hiệu ứng; kiểm tra QR và ảnh không lộ qua lượt kế.
