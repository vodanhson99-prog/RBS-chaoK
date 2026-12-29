# Tự đặt ô từ PNG trong Frame Editor

**Trạng thái:** đã chọn tự dò khi tải PNG; bản thiết kế này chờ duyệt. Không thay theme và không thêm editor thứ hai.

## Mục tiêu

Nhân viên thêm khung tại `/staff` → **Khung ảnh**. Chọn PNG, thấy ngay ảnh mẫu qua các lỗ đã dò được, kéo hoặc chỉnh kích thước nếu lệch, kiểm thứ tự chụp rồi lưu nháp và xuất bản. Không nhận diện mặt, không tự xóa nền, không chỉnh artwork, không thêm bước cho khách.

## Phương án đã cân nhắc

- **A — Tự dò lúc tải (đã chọn):** đặt sẵn ô khi kết quả rõ ràng, giảm một thao tác mỗi lần thêm khung. Cần giữ chỉnh sửa cũ khi thay artwork.
- **B — Nút “Tự tìm ô”:** dễ kiểm soát khi thay ảnh nhiều lần nhưng bắt nhân viên chủ động dò cả với PNG được chuẩn bị đúng. Không chọn làm luồng chính.

## Hành vi

1. PNG là lớp trên. Ảnh mẫu nằm bên dưới và lấp đầy từng ô bằng cùng cách crop/ghép như booth. PNG giữ nguyên viền bo, hình cắt và phần bán trong suốt; ô chữ nhật chỉ xác định phạm vi đặt ảnh. Preview dùng ảnh mẫu tích hợp, không cần camera, ảnh của khách hoặc tải ảnh từ mạng.
2. Dò kênh alpha trên PNG gốc, không dò theo màu. Ứng viên là vùng trong suốt đủ lớn, tách biệt và không thông ra mép. Bỏ chi tiết trang trí nhỏ, lấy hình chữ nhật bao rồi chuyển sang tọa độ chuẩn hóa hiện có. Chỉ áp dụng tự động khi kết quả có đúng 2, 4 hoặc 6 ô và các ô không chồng nhau; xếp thứ tự theo hàng trên xuống, trong hàng trái sang phải. Hàng lệch hoặc bố cục đặc biệt vẫn đổi thứ tự được bằng nút hiện có.
3. Khung mới: kết quả rõ thì đặt ô tự động và hiện preview. Không thấy lỗ phù hợp, lỗ thông ra mép làm số ô không rõ, hoặc số ô ngoài mức hỗ trợ: báo lý do ngắn, giữ các ô hiện có và cho chọn số ô/kéo tay. Không đoán cho đủ số ô, không chặn đường chỉnh tay chỉ vì dò thất bại. PNG không đọc được hoặc không đạt giới hạn tải tiếp tục bị từ chối theo quy tắc hiện có.
4. Thay PNG trên bản nháp đã chỉnh hoặc đã lưu: vẫn tự dò, nhưng giữ ô cũ cho tới khi nhân viên chọn **Dùng ô đã dò**. Không tự áp kết quả cũ khi tải PNG khác hoặc rời bản nháp. Dò một lần cho mỗi lần tải, không dò lại khi kéo ô.
5. Giữ kéo/đổi kích thước, ô số X/Y/Rộng/Cao, đổi thứ tự và các bước lưu nháp/xuất bản hiện có. Không cần thêm slider nếu các điều khiển cũ đủ. Không tự lưu hay xuất bản. Không đổi định dạng frame, luồng camera, backend, menu theme hoặc phiên đang chụp.

## Skill thêm khung

Skill cục bộ trong repo hướng dẫn chuẩn bị PNG có các lỗ alpha khép kín, không dùng nền trắng thay trong suốt; tải vào Frame Editor; kiểm viền, crop và thứ tự bằng ảnh mẫu; chỉnh tay khi cần; lưu nháp và chỉ xuất bản sau khi duyệt. Skill dùng quy trình thật của editor, không tự xuất bản hoặc thay theme.

## Kiểm chứng trước khi giao

- PNG có 2, 4 và 6 lỗ; có viền bo/chi tiết trong suốt nhỏ: đúng ô, đúng thứ tự, preview không có mép hở và artwork không bị sửa.
- PNG không có lỗ kín, có lỗ nối mép hoặc số ô không hỗ trợ: không tự đặt sai và vẫn chỉnh tay được.
- Thay PNG của nháp đã chỉnh, đổi PNG nhanh liên tiếp: không mất các ô cũ khi chưa chấp nhận và không áp kết quả đến muộn.
- Kéo/đổi kích thước, kiểm preview rồi lưu và xuất bản qua luồng hiện có. Kiểm theo tình huống rằng skill hướng dẫn đúng quy trình, kể cả khi dò không thành công.

Ngưỡng alpha, ngưỡng bỏ chi tiết nhỏ và cách nhóm hàng là quyết định triển khai; xác định bằng khung hiện có và ảnh thử, không cam kết nhận diện đúng mọi bố cục PNG.
