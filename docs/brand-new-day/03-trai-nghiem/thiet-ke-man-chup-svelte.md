# Màn chụp tràn màn · Svelte 5

**Trạng thái:** phương án tràn màn đã được chọn qua mẫu trình duyệt; tài liệu này chờ duyệt trước khi lập kế hoạch triển khai.

## Mục tiêu và phạm vi

Tại booth trường, khách đứng trước camera nhìn rõ cả nhóm, biết thao tác kế tiếp mà không cần đọc một trang hướng dẫn riêng. Ưu tiên phản hồi tức thời và giữ nhịp hàng. Thiết kế cho bản viết lại Svelte 5; giữ nguyên booth React. Chỉ thiết kế giao diện và cách thể hiện trạng thái; không thiết kế frame, không đổi ảnh xuất, API, quyền, nhịp hoặc thiết bị chụp. Màn mời, trang nhận ảnh và staff không nằm trong đợt thiết kế màn chụp này.

## Phương án đã cân nhắc

| Phương án | Đánh đổi |
|---|---|
| Camera lớn, có hàng hướng dẫn riêng | Chữ dễ đọc nhưng mất chiều cao thường trực. Không chọn làm bố cục mặc định. |
| Camera cạnh cột hướng dẫn | Nhiều chỗ giải thích nhưng ngang máy nhỏ thì preview hẹp, khó căn cả nhóm. Không chọn. |
| **Preview tràn màn, điều khiển sát mép** | Đã chọn. Preview giữ toàn bộ không gian bố cục; cần kiểm tra vùng mặt, tương phản và khác tỷ lệ màn hình/nguồn. |

## Bố cục và hành vi

- Vùng preview phủ toàn màn chụp, mục tiêu **90–100% vùng hiển thị khi tỷ lệ phù hợp**. Đây là mục tiêu bố cục, không cắt thêm ảnh để ép tỷ lệ: khi nguồn lệch tỷ lệ nhiều, hiển thị đủ vùng ảnh sẽ chụp và tận dụng khoảng viền dư cho điều khiển. Preview phải nói thật về crop/chiều ảnh do lõi quy định; không sửa frame để khớp UI.
- Nút chính sát mép phải dưới; hành động lùi/hủy sát mép trái dưới. Chừa khoảng an toàn thiết bị và tối thiểu 48 CSS px cho đích bấm theo design system. Tiến độ nhỏ ở góc trên, không dùng màu làm tín hiệu duy nhất. Không dành cột hay dải trang trí riêng trên màn chụp.
- Chỉ dẫn mặc định một câu ở chính giữa dưới, phía trên nút; dùng nền đặc tương phản thay blur. Chỗ đứng thấp hoặc màn hình hẹp có thể làm chữ đè lên người: nếu phép thử cho thấy vậy, dời chỉ dẫn vào khoảng viền trống hoặc sát hàng điều khiển. Không thêm thuật toán dò mặt để đặt chữ.
- Seoul Four Cut, Magazine Cover và RBS Arcade dùng chung vị trí điều khiển, chữ hướng dẫn và thứ tự focus. Khác màu, chữ tiêu đề, hình khối viền và phản hồi tùy chọn; không khác số bước hoặc chất lượng ảnh do giao diện. Bản tĩnh và bàn phím là đường đầy đủ.

| Trạng thái | Nội dung khách thấy | Hành động |
|---|---|---|
| Xin quyền / chưa sẵn sàng | «Đang mở camera» hoặc lý do chưa mở được; không hiện ảnh cũ như video trực tiếp | Quay lại; hiện «Thử lại» khi phù hợp; không cho bắt đầu khi chưa có preview hợp lệ |
| Căn vị trí | «Đứng gọn trong vùng xem trước»; tiến độ theo lượt | Bắt đầu chụp; không có bước hướng dẫn bắt buộc |
| Đếm | Số lớn vào đúng vị trí chỉ dẫn; tiến độ không nhảy bố cục | Hủy đếm; không bấm lại để khởi động lần thứ hai |
| Đã nhận một tấm | Xác nhận «Đã chụp tấm …»; không nói đã lưu/nhận được ảnh | Nếu còn tấm, tiếp tục theo nhịp của lõi, không thêm lần xác nhận bắt buộc |
| Xem lại / chụp lại | Ảnh hiện tại và ô có thể thay; xác nhận rõ tấm nào sẽ được chụp lại | Chụp lại tấm đã chọn hoặc dùng ảnh này; giữ ảnh trước nếu thay thất bại |
| Gián đoạn | «Chưa chụp tấm này» nếu đếm bị gián đoạn; thông báo các tấm trước còn nếu đúng | Tiếp tục chủ động sau khi camera sẵn sàng; không tự chụp bù |
| Chuyển sang nhận | Tách «Đang lưu», «Đã lưu tại booth» và «Có thể nhận ảnh» | Dùng luồng nhận hiện hữu của thiết kế lõi; không hiện QR trước khi đủ điều kiện |

## Kiểm trước khi chọn chi tiết triển khai

- So mockup trên màn laptop mục tiêu, màn nhỏ hơn và tỷ lệ khác nguồn. Ở khoảng đứng chụp, kiểm cả nhóm, người thấp/ngồi và người ở mép. Không để chỉ dẫn hay nút che mặt; không đánh đổi vùng ảnh để đạt tỷ lệ preview trên giấy.
- Cho người chưa được hướng dẫn thử bắt đầu, hủy đếm và chọn một tấm chụp lại. Ghi thời gian tới thao tác đúng, lần bấm nhầm, lần hỏi nhân viên; kiểm bàn phím, ánh sáng thực, độ đọc số và trường hợp thiếu camera. Các phép này chưa chạy.
- Khi có bản thật, ưu tiên video trực tiếp, lớp điều khiển độc lập, thay nội dung theo mốc thay vì vẽ theo frame, không blur/particle trên camera. So với video-only theo [performance contract](../04-hieu-nang/performance-contract.md): mục tiêu p95 phản hồi ≤100 ms, dropped frame preview không tăng quá 2 điểm %; số chưa đo. Không thêm runtime trang trí vào đường chụp chỉ để đạt diện mạo theme.

**Để mở cho bước kế:** chốt vị trí chỉ dẫn bằng thử nghiệm đọc tại quầy, khoảng an toàn theo kích thước màn hình thực và phần khác biệt thị giác từng theme. Mọi thay đổi nghiệp vụ nằm ngoài phạm vi tài liệu này.
