# RBS Photobooth — thiết kế đã duyệt

Mục tiêu: khách lần đầu tự chọn khung, chụp, chọn ảnh và nhận ảnh mà không cần nhân viên hướng dẫn. Giữ chữ S ngược làm cách chụp đặc trưng của CLB. Phạm vi: web photobooth và server đang host; không đổi ứng dụng Python desktop.

## Vai trò thiết bị

- Laptop: dùng webcam, hiển thị toàn bộ luồng khách. Có nút Chụp dự phòng.
- Điện thoại CLB: ghép với booth một lần đầu buổi qua server. Khách hoặc thành viên CLB đều dùng cùng một nút Chụp, không chọn vai trò. Không cần chung Wi-Fi. Mất kết nối không chặn chụp tại laptop.
- Điện thoại riêng của khách: quét QR nhận ảnh, không có quyền điều khiển booth. Mỗi lượt khách có đường dẫn ảnh riêng; ghép điều khiển và nhận ảnh là hai việc tách biệt.

## Luồng khách

1. **Chọn khung.** Hiện mẫu và số ảnh bằng tiếng Việt. Ví dụ: “Khung 4 ô · Chụp 8, chọn 4”. Chọn khung là vào camera. Khung 2/4/6 ô lần lượt chụp 4/8/12 tấm.
2. **Chụp.** Camera phủ màn hình laptop, không cuộn, giữ đúng tỉ lệ và vùng căn ảnh. Nếu trình duyệt không cho ẩn thanh trình duyệt, phủ toàn bộ vùng hiển thị. Minh họa đúng dấu S ngược và nút Chụp ở mép dưới; số đếm ngược và tiến độ ở mép trên. Không có bảng sticker, chọn thiết bị hay hướng dẫn dài trong vùng tạo dáng. Các nút không in vào ảnh. Giơ dấu S, bấm trên laptop hoặc bấm trên điện thoại CLB đều bắt đầu một loạt. Khách được hạ tay khi đếm ngược bắt đầu. Không nhận lệnh chụp mới khi loạt đang chạy; điện thoại báo “Nhìn camera laptop”.
3. **Chọn ảnh.** Hiện tất cả ảnh vừa chụp, ví dụ “Chọn 4 trong 8 ảnh”. Bấm để chọn hoặc bỏ; có dấu chọn, bộ đếm và xem trước khung. Các tấm được ghép theo thứ tự chụp, không cần kéo thả. Chỉ bật Ghép ảnh khi chọn đúng số ô. Chỉ ảnh đã chọn xuất hiện trong bản ghép.
4. **Nhận ảnh.** Khi bản ghép đã lưu thành công và tải được, laptop hiện ảnh ghép và QR “Quét để nhận ảnh”. Không cần qua trình chỉnh sửa. Khách có thể quét rồi rời booth, hoặc chọn Chỉnh ảnh để cắt, căn ảnh, thêm sticker. Đề xuất dùng cùng QR suốt lượt: sau khi lưu chỉnh sửa, mở lại đường dẫn sẽ thấy bản mới; tệp đã tải không tự thay đổi. In giữ là tùy chọn, không bắt buộc thanh toán để tải ảnh. Kết thúc lượt trả về chọn khung, không lộ ảnh lượt trước cho nhóm sau.

## Hướng chọn

Một màn hình chụp chung thay vì bắt chọn chế độ cử chỉ/thủ công; hai cách kích hoạt phục vụ cùng một việc. Chọn từng tấm trong số ảnh chụp dư thay vì ghép sẵn vì khách muốn tự chọn. Xuất bản ghép trước khi chỉnh thay vì mở trình sửa bắt buộc để khách lấy ảnh sớm.

## Các mốc kiểm tra sau duyệt

1. Màn chọn khung, camera toàn màn hình và loạt chụp: kiểm đủ ba cỡ khung, vùng căn ảnh, chữ S và nút laptop. Từ chối quyền camera phải có chỉ dẫn và cách thử lại.
2. Điện thoại CLB: kiểm ghép nối, mất/kết nối lại và bấm đồng thời với dấu S không tạo hai loạt. QR của khách không điều khiển được camera.
3. Màn chọn ảnh: kiểm từng cỡ khung, chọn/bỏ, không ghép thiếu hoặc dư, thứ tự ảnh đúng với xem trước.
4. QR sớm và chỉnh tùy chọn: quét trước và sau khi chỉnh bằng điện thoại; lưu lỗi cho thử lại mà không mất ảnh đã chụp, không báo có bản mới khi chưa lưu được. Kiểm tra tải, in và tách hai lượt liên tiếp.

Đã duyệt để triển khai bằng subagent ngày 24/12/2026.