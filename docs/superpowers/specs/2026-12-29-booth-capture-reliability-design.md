# RBS Photobooth — Chụp, lưu và khôi phục lượt

## Mục tiêu

Chỉ chụp khi camera cung cấp khung hình mới, không thay ảnh nếu khách chưa đồng ý, và không mất các tấm đã lưu khi trang tải lại. Staff có thể chọn chế độ chụp đúng số ô cho ca đông. Giữ nhịp 5 giây mỗi tấm, preview không cắt người, không thêm AI, không đổi luồng chỉnh ảnh trên điện thoại, yêu cầu in hoặc thời hạn link thành phẩm 7 ngày. Không thêm cơ chế tự xóa ảnh.

## Phương án đã chọn

- **Mở rộng bản nháp hiện có (đã chốt):** tạo nháp từ đầu lượt và dùng cùng bản nháp để lưu từng tấm, phục hồi, xem lại và bàn giao. Tận dụng khóa lượt, xác thực và các tuyến bàn giao hiện tại.
- **Không chọn: tách nháp chụp và phiên bàn giao.** Cách này tách rõ ranh giới dữ liệu, nhưng thêm một vòng đời và một bước chuyển giao phải phục hồi khi lỗi.

## Hành vi cần có

### 1. Chụp đúng thời điểm

Mốc chụp dùng đồng hồ đơn điệu. Sau mốc, chỉ nhận một khung hình mới từ đúng nguồn camera đang dùng, trong cửa sổ hữu hạn; mục tiêu độ lệch theo performance contract hiện tại. Nếu không xác minh được khung hình mới, cửa sổ đã hết, tab bị ẩn hoặc camera mất tín hiệu thì hủy lần chụp đó. Không lấy hình đứng, không chụp bù tự động. Ràng buộc mỗi lần chụp với lượt, ô và nguồn camera; callback cũ không được ghi ảnh hay tăng bộ đếm. Khi có hình lại, khách chủ động tiếp tục.

Khung hình mới được xác định theo tín hiệu khung hình từ camera, không theo thay đổi pixel. Không phát hiện lỗi firmware phát lại cùng nội dung với tín hiệu khung hình mới; khách đứng yên vẫn chụp được.

### 2. Chụp lại không ghi đè ngay

Chụp lại tạo ảnh ứng viên cho đúng một ô. Khách có thể giữ ảnh cũ hoặc xác nhận dùng ảnh mới. Hủy, mất tín hiệu trước khi xác nhận hoặc tải lại trang không làm ứng viên tự thay ảnh cũ. Ảnh thay chỉ trở thành ảnh hiện hành khi server xác nhận, hoặc khi đọc lại server và xác định thao tác đã được lưu nếu phản hồi bị mất. Giữ lại ảnh cũ đã lưu, không xóa tự động.

Nếu QR chỉnh ảnh đã xuất, thao tác lưu ảnh thay và vô hiệu mã mời cũ phải cùng thành công hoặc cùng thất bại. Chỉ phát lại QR cho bộ ảnh hiện hành. Nếu điện thoại hoặc trình chỉnh trên máy đã nhận phiên trước, từ chối thay; nếu việc thay thắng trước, mã cũ không được nhận phiên, kể cả khi điện thoại đã bắt đầu tải ảnh. Không đổi link thành phẩm đã phát.

### 3. Lưu nháp từng tấm

Tạo nháp và ghi nhận mã lượt riêng trên máy booth trước khi cho bắt đầu đếm. Mỗi tấm nhận được chuyển sang lưu trên server local ngoài đường chụp, với số việc đồng thời hữu hạn; không chặn đồng hồ đếm để chờ mạng hay mã hóa. Phân biệt ảnh đã chụp trong trang với ảnh đã lưu trên server. Nếu gửi lỗi, cho gửi lại đúng phiên bản và ô chưa được xác nhận; gửi lại do mất phản hồi không sinh ảnh trùng. Chỉ cho phát QR hoặc nhận quyền chỉnh khi đủ bộ ảnh hiện hành đã lưu.

### 4. Khôi phục lượt dở

Sau reload, dùng màn khóa hiện có. Staff xác thực rồi mở đúng lượt đang giữ trên máy booth. Đọc từ server danh sách ô đã lưu và cấu hình đã chốt; không suy ra vị trí ô chỉ từ số lượng tấm. Giữ nguyên các ô đã lưu, tiếp tục từ ô còn thiếu đầu tiên sau thao tác chủ động. Tấm chỉ nằm trong RAM trước reload có thể phải chụp lại; không báo những tấm đó đã lưu. Lượt đã đủ ảnh quay về bước xem lại hoặc theo trạng thái bàn giao hiện có. Nếu điện thoại đã nhận phiên, không kéo phiên về booth. Không tự hiện ảnh nhóm trước trên màn chờ, kể cả khi phiên không còn mở được.

Khi staff tiếp tục lượt đang chụp dở, server phải ngăn các yêu cầu ghi còn treo từ trang cũ trước khi trả danh sách ô đã lưu. Giữ thao tác đã ghi thành công trước mốc đó; từ chối thao tác đến sau từ trang cũ để không tranh ghi với lần chụp mới.

### 5. Staff chọn chế độ theo ca

Màn staff hiện có cho chọn **Có 2 tấm dự phòng** (mặc định) hoặc **Chỉ chụp đủ số ô**. Lưu thiết lập trên server, áp dụng cho lượt mới cho đến khi staff đổi lại; chốt tổng số tấm trong bản nháp khi tạo. Booth và điện thoại đọc tổng từ phiên; số ô thành phẩm vẫn là 2, 3, 4 hoặc 6. Bản nháp cũ và đường tạo nháp cũ không có số tấm riêng tiếp tục dùng `số ô + 2`. Không thêm lựa chọn hay thao tác cho khách.

## Nghiệm thu

- Hết đếm với hình đứng, camera ngắt, tab ẩn hoặc callback từ lượt cũ: không lấy ảnh, không nhảy ô, không tự chụp khi trở lại.
- Chụp lại thành công rồi hủy, ngắt camera hoặc reload trước xác nhận: giữ ảnh cũ. Xác nhận và mất phản hồi: đọc lại hoặc gửi lại không thay hai lần. Nếu có QR cũ, kiểm cả hai thứ tự tranh chấp giữa xác nhận thay ảnh và nhận phiên trên điện thoại.
- Chụp nhiều tấm khi server lưu chậm hoặc từ chối một tấm: bộ đếm giữ nhịp, ảnh đã lưu không bị mất, chưa đủ ảnh không có QR. Reload khi đã lưu một phần, kể cả khi có ô trống giữa bộ: xác thực và chụp lại đúng ô thiếu.
- Chạy luồng bàn giao trên máy và điện thoại với hai chế độ; đổi cấu hình khi lượt đang chạy không làm đổi tổng số tấm, kể cả sau reload. Bản nháp cũ vẫn mở được; cấu hình chỉ sửa được bằng quyền staff.
- Sau kiểm thử tự động, diễn tập trên camera thật để kiểm mốc chụp, phục hồi USB và nhịp chụp; so thời gian lượt và tỷ lệ chụp lại giữa hai chế độ trước khi cân nhắc đổi mặc định.

## Để người triển khai quyết định

Chọn cơ chế nhận tín hiệu khung hình phù hợp trình duyệt booth, cửa sổ chụp theo performance contract, cấu trúc lưu phiên bản ảnh và cách giới hạn hàng đợi. Giữ nguyên các yêu cầu nghiệm thu; ưu tiên mở rộng tuyến và quyền hiện có thay vì thêm subsystem.
