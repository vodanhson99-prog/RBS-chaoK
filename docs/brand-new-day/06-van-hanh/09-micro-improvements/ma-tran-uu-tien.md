# Ma trận chọn thử và phản chứng

Dùng với [32 đề xuất](README.md). Đây là **ưu tiên định tính để chọn thử**, không phải điểm đo hay quyết định triển khai. Tất cả bằng chứng thực địa RBS: **chưa có**. Rủi ro là điều có thể xảy ra do áp dụng sai, không phải xác suất đo được; tác động là mục tiêu giả định, không phải kết quả. Công là dự toán chuẩn bị một người: nhỏ ≤3 phút, vừa 4–5 phút; chưa tính thời gian phát sinh trong lượt. Chi phí vật tư giả định sẵn có, 0 đồng bổ sung; phải báo giá nếu thiếu. Chủ sở hữu là vai đề xuất, một người có thể kiêm vai nhưng không thể làm đồng thời hai nơi.

**Thứ tự:** A = thử trước khi xuất hiện tình huống tương ứng sau khi nền bắt buộc đạt; B = thử theo dấu hiệu thực; C = chỉ thử khi có điều kiện và năng lực. A không thay thế điều kiện an toàn bắt buộc. Không chạy toàn bộ cùng lúc. Nếu đo thấy hại, dừng ngay, ghi nguyên nhân không nhận diện và trả về phương án an toàn.

| Mã | Nhóm | Rủi ro khi áp dụng | Tác động giả định | Công | Bằng chứng | Vai chịu trách nhiệm |
|---|---|---|---|---|---|---|
| M01 | B | Dồn khách vào hàng | Gom nhóm rõ hơn | Nhỏ | Giả thuyết | Trực hàng |
| M02 | B | Đại diện lấn quyền cá nhân | Giảm tranh thao tác | Nhỏ | Giả thuyết | Trực booth |
| M03 | C | Kéo dài lời mời | Giảm áp lực tham gia | Nhỏ | Giả thuyết | Trực hàng |
| M04 | A | Biển gây hiểu nhầm đã mở | Dừng nhận khi có sự cố | Nhỏ | Giả thuyết | Trực booth |
| M05 | B | Hiểu nhầm quyền xóa | Rõ quyền dừng | Nhỏ | Giả thuyết | Trực booth |
| M06 | C | Thẻ thất lạc hoặc tăng việc | Gọi nhóm công bằng không dùng tên | Vừa | Giả thuyết | Trực hàng |
| M07 | B | Câu hỏi gây áp lực | Đặt ghế phù hợp | Nhỏ | Giả thuyết | Trực booth |
| M08 | C | Phiếu gây chặn chỗ đứng chờ | Tự tìm mẫu mà không cần hỏi | Nhỏ | Giả thuyết | Trực hàng |
| M09 | B | Áp lực tiết lộ nhu cầu | Tăng quyền chọn hỗ trợ | Nhỏ | Giả thuyết | Trực booth |
| M10 | B | Thêm thời gian | Tránh bắt đầu khi chưa sẵn sàng | Nhỏ | Giả thuyết | Trực booth |
| M11 | A | Nhãn sai cáp | Giảm kiểm nhầm khi ngắt kết nối | Nhỏ | Giả thuyết | Trực booth |
| M12 | A | Dùng nhãn cũ khi đổi máy | Chọn đúng nguồn camera | Nhỏ | Giả thuyết | Trực booth |
| M13 | B | Dựa mù vào vạch sau đổi bố trí | Lấy lại góc camera đã thử | Nhỏ | Giả thuyết | Trực booth |
| M14 | B | Nhầm bỏ qua với đã chốt | Rút ngắn sửa không cần thiết | Nhỏ | Giả thuyết | Trực booth |
| M15 | C | Tạo áp lực ngoại hình, chậm | Phát hiện phụ kiện bị cắt | Nhỏ | Giả thuyết | Trực booth |
| M16 | C | Hiểu mặc định là bắt buộc | Giảm lựa chọn trước chụp | Nhỏ | Giả thuyết | Trực booth |
| M17 | A | Bỏ quên mốc kiểm lại | Không kiểm mạng lặp theo mỗi câu hỏi | Nhỏ | Giả thuyết | Trực booth |
| M18 | A | Nhân viên sao chép mã | Giúp quét riêng tư | Nhỏ | Giả thuyết | Trực booth |
| M19 | B | Chiếm booth, lộ mã | Khách kiểm soát bàn giao | Nhỏ | Giả thuyết | Trực booth |
| M20 | B | Đầu mối trên thẻ lỗi thời | Dễ yêu cầu quyền sau sự kiện | Nhỏ | Giả thuyết | Trực booth |
| M21 | B | Hai khu bàn bị đặt lẫn | Không tự lấy/chạm giấy của nhóm khác | Nhỏ | Giả thuyết | Trực in |
| M22 | A | Nhận tiền khi không đủ năng lực | Dừng bán in nhưng vẫn chụp | Nhỏ | Giả thuyết | Trực in hoặc booth |
| M23 | A | Gửi sai số bản, tính phí sai | Rõ đơn trước gửi | Nhỏ | Giả thuyết | Trực in |
| M24 | A | Đánh dấu giao khi thiếu giấy | Đối chiếu từng bản | Nhỏ | Giả thuyết | Trực in |
| M25 | A | Lộ giấy lỗi | Hạn chế lộ ảnh | Nhỏ | Giả thuyết | Trực in |
| M26 | A | Phiếu che điều khiển an toàn | Ngăn người trực thứ hai gửi nhầm | Nhỏ | Giả thuyết | Trực in |
| M27 | A | Lẫn trang thử với đơn thật | Phát hiện xoay trang/sai lề | Nhỏ | Giả thuyết | Trực in |
| M28 | B | Nhầm tập huấn với nghiệm thu thật | Luyện phát hiện giao nhầm | Vừa | Giả thuyết | Trực in và booth, có thể cùng người |
| M29 | B | Ghi nội dung nhận diện | Chọn nguyên nhân xử lý | Nhỏ | Giả thuyết | Phụ trách ca |
| M30 | A | Tờ nhắc bị bỏ qua | Tránh ghi QR/URL vào phiếu | Nhỏ | Giả thuyết | Phụ trách ca |
| M31 | B | Cố định dây gây vấp | Giảm kéo nhầm dây | Nhỏ | Giả thuyết | Trực booth |
| M32 | C | Lộ thông tin, chậm hàng | Tìm bước khó hiểu | Nhỏ | Giả thuyết | Phụ trách trải nghiệm |

## Cổng kiểm tra theo tình huống

1. **Nền trước:** quyền tham gia, lưu bền vững, tách phiên, mã riêng tư và đối chiếu in phải đạt theo [phiếu vận hành](../kiem-tra-su-kien.md). Không thay bài kiểm tra nền bằng một dòng hạng A.
2. **Thử giấy và người trước:** chọn tối đa một thay đổi trên cùng một điểm chạm mỗi lượt thử để phân biệt tác động; dùng kịch bản sự cố và ảnh/đơn giả. Ghi thiết bị, vai, điều kiện và lệch so với ca so sánh, không ghi dữ liệu khách.
3. **Phản chứng riêng:** M04 thử nhận nhầm nhóm khi tạm dừng; M06 thử hai nhóm đến sát nhau; M11–M13 thử nhận cáp, hai nguồn và khôi phục góc; M17 thử tunnel hỏng sau lưu và chuyển người trực; M18–M19 thử người sau không thấy mã; M22 thử hết giấy vẫn chụp; M23–M26 thử nhiều bản, khay trống và phản hồi mất; M27 thử xoay giấy; M28 thử đặt nhầm giấy A/B. Không tự chụp bù hoặc in bù.
4. **Quyết định:** giữ nếu người thử hiểu, quan sát đáp ứng dòng kiểm tra và không gây sự cố hoặc cản tiếp cận; sửa nếu lời nói sai/người không hiểu; loại nếu trùng mục cũ hoặc tăng thời gian không có lợi ích quan sát được. Không suy ra hiệu quả định lượng từ giả thuyết hay vài lượt thử.
5. **Chưa đủ bằng chứng:** chưa có giá, thời gian thực, ca có khách, chính sách in/thanh toán, lưu/xóa, quy trình không điện thoại hay bố trí nhân lực được phê duyệt. Không tự lấp bằng điểm số hoặc lời hứa với khách.

Nguồn nguyên tắc, giới hạn ngoại suy và đối chiếu 24 mục cũ nằm trong [README](README.md#phương-pháp-thử-và-bằng-chứng). Các cải tiến đang được đề xuất, không phải hệ thống hiện có.
