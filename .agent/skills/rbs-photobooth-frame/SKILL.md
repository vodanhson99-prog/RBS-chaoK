---
name: rbs-photobooth-frame
description: Use when staff needs to add or replace a PNG photo frame in RBS Photobooth, automatic slot detection misses openings, or a draft needs manual crop and shot-order review.
---

# Thêm khung PNG cho RBS Photobooth

PNG là lớp trang trí nằm **trên** ảnh chụp. Vùng đặt ảnh phải thật sự trong suốt; nền trắng, xám hoặc caro đã dán vào ảnh đều không phải alpha. Giữ theme và khung mặc định nguyên trạng. Làm việc trong editor, không thêm frame bằng cách sửa source.

## Làm một khung bốn ảnh

1. Xuất PNG không xen kẽ, có 4 lỗ alpha khép kín, tách nhau. Giữ viền bo nếu muốn, nhưng không để bất kỳ lỗ ảnh nào thông ra mép. Giới hạn: 8 MiB, 4096 px mỗi cạnh, 8 triệu điểm ảnh.
2. Mở `/staff` → **Khung ảnh** và chọn **PNG khung**. Nếu đang sửa khung khác, mở **Quản lý khung** → **Thêm khung** trước. Editor tự dò 2, 3, 4 hoặc 6 ô và hiện ảnh mẫu, không dùng ảnh khách hay camera.
3. Kiểm số ô, thứ tự, crop và mép bo. Nếu lệch, mở **Chỉnh ô ảnh** để kéo hoặc đổi kích thước. Mở **Chỉnh chi tiết** để nhập tọa độ, đổi số ô hoặc dùng **Chụp sớm hơn** / **Chụp muộn hơn**. Chọn **Xong chỉnh ô** để duyệt lại preview sạch, rồi nhập tên khung.
4. **Lưu nháp** để giữ công việc mà chưa đổi menu khách. Chỉ chọn **Xuất bản** sau khi người có quyền duyệt đúng bản xem thử. Agent không tự xuất bản khi chỉ được nhờ chuẩn bị hoặc xem thử.

## Khi thay PNG hoặc dò không ra

| Thấy gì | Làm gì |
|---|---|
| **Dùng ô đã dò** khi thay PNG của nháp đã lưu hoặc đã chỉnh | Vị trí cũ vẫn giữ. Chỉ bấm nếu muốn thay toàn bộ vị trí bằng kết quả mới; duyệt lại preview và thứ tự. |
| Lỗ thông mép, chồng nhau hoặc số ô không hợp lệ | Nếu ảnh có alpha thật, chọn **Số ô ảnh** rồi đặt tay; nếu chỉnh tay vẫn không loại được mép hở, sửa PNG nguồn để tách lỗ và tải lại. |
| Vùng ảnh màu trắng/đục hoặc PNG bị từ chối | Sửa PNG nguồn để vùng đó có alpha; kéo ô không làm xuyên qua nền đục. Kiểm lại giới hạn và tải lại; editor giữ ảnh/ô trước đó. |
| Khung đang được dùng | Sửa và lưu nháp trước; sau khi duyệt, xuất bản tạo phiên bản mới cho các lượt mới. Phiên đang chụp giữ bản cũ. Không cần ẩn hoặc thay theme để cập nhật. |
