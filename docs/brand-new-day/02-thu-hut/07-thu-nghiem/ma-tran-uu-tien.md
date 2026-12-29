# Ma trận ưu tiên: 17 cơ chế, không cộng điểm

**Khuyến nghị:** thử **C01 thành phẩm mẫu** trước. C07 bản in mẫu là so sánh kế nếu gian có khả năng in đúng mẫu; nếu nút thắt nằm sau khi khách đã tiếp cận, ưu tiên sửa chỗ đứng, lời hướng dẫn và đường bỏ qua trước khi thử thu hút thêm. Không có ý tưởng bắt buộc triển khai từ bảng này.

## Đọc bảng

Tất cả ô bên dưới là ước lượng **[G] cho điều kiện RBS**, không phải benchmark, tỷ suất tăng trưởng hay số liệu thực địa. So với màn chờ tĩnh, chỉ đổi một cơ chế, chữ và các phương án thay thế vẫn truy cập được. Nhu cầu tương đối ký hiệu `T` thấp, `V` vừa, `C` cao, `—` không nhắm đến hoặc không tăng đáng kể, `?` chưa đủ thông tin. Không cộng hay lấy trung bình các ký hiệu.

- **Thu hút**: khả năng khiến nhóm chú ý và tiến gần ở đúng giai đoạn. **Dễ hiểu**: nhìn/nghe xong biết đây là booth chụp ảnh và bước tiếp theo. **Giúp hoàn tất**: plausibility giảm một rào cản đối với lượt chụp đã xác nhận/ảnh nhận được; `—` là không có cơ chế rõ, không phải đã đo hiệu ứng bằng 0. **Mới lạ**: tương đối với poster thường, chưa biết với từng nhóm học sinh.
- **Khả thi:** `C` dùng ngay bằng sẵn có/giấy/người trực; `V` cần thiết kế hoặc triển khai có giới hạn; `T` cần thêm điều kiện/công đáng kể. **CPU/RAM/GPU** là tải tăng thêm dự kiến trên cùng laptop, lần lượt theo thứ tự; `—/—/—` nếu cơ chế vật lý. Đo lúc chờ và lúc chuyển sang chụp trước khi duyệt. Tính riêng việc tạo nội dung, bảo trì và nhân sự trong bài phân tích cơ chế.
- **Riêng tư** là rủi ro còn lại sau giới hạn nêu trong bài; `C` nghĩa là cần điều kiện thực địa và có thể loại. **Gánh hàng** là nguy cơ tăng thời gian hoặc tụ tập, không phải công suất thực. **Tiếp cận** là tiềm năng với lối dùng bằng lời, chữ, nút hoặc hỗ trợ tương đương; không phải chứng nhận.
- **Bằng chứng**: `Gần` có nghiên cứu trực tiếp môi trường công cộng và đúng cơ chế gần nhất, nhưng không đo hoàn tất tại RBS; `Gián tiếp` chuyển từ lab, không gian khác hoặc can thiệp khác; `Mỏng` thiếu kiểm định gần cơ chế hoặc chủ yếu có mẫu sản phẩm. Đọc thiết kế và giới hạn ở hai bài cơ chế: [C01–C08](../03-attract-mode/co-che-tai-man-va-quay.md), [C09–C17](../03-attract-mode/co-che-co-tuong-tac.md). Đây là nhãn mức chuyển giao, không phải điểm chất lượng của cả bài báo.

## So sánh để chọn phép thử, không chọn tính năng

| ID · cơ chế | Thu hút | Dễ hiểu | Giúp hoàn tất | Mới lạ | Khả thi | CPU/RAM/GPU | Riêng tư | Gánh hàng | Tiếp cận | Bằng chứng | Xếp thử |
|---|---|---|---|---|---|---|---|---|---|---|---|
| C01 · Thành phẩm mẫu | V | C | V | T | C | T/T/T | T | T | C | Gián tiếp | Đầu tiên |
| C02 · Poster động nhẹ | V | V | ? | V | C | T/T/T | T | T | V | Gián tiếp | Khi thiếu chú ý |
| C03 · Theme showcase | V | V | ? | V | C | T/V/T | T | V | V | Gián tiếp | Sau C01; ít mẫu |
| C04 · Demo tự động | V | C | V | V | V | V/V/V | T | V | V | Gián tiếp | Khi chưa hiểu quy trình |
| C05 · Biển tương tác | V | V | ? | V | V | T/T/T | T | V | V | Gián tiếp | Khi thiếu dấu hiệu bắt đầu |
| C06 · Mascot phản hồi | V | V | ? | V | V | V/V/V | T | V | V | Mỏng | Chỉ thử nếu cần dẫn bước |
| C07 · Bản in đặt ngoài gian | V | C | V | T | C | —/—/— | T | T | C | Gián tiếp | Sớm, sau C01 |
| C08 · Trình diễn tự nguyện có người trực | V | C | V | V | V | —/—/— | T | V | C | Gần | Khi cần giải thích; có nhân sự |
| C09 · Gương riêng chủ động | — | C | V | V | T | V/V/V | C | V | V | Gián tiếp | Sau đồng ý và tách tầm nhìn |
| C10 · Silhouette giả lập, không quét người | V | T | ? | C | V | T/T/V | T | V | V | Gián tiếp | Chỉ thử nếu nói rõ không phải camera |
| C11 · Thử thách nhóm | V | V | ? | V | C | T/T/T | V | V | V | Gián tiếp | Sau khi bước vào; có chụp thường |
| C12 · Pose Roulette | T | V | V | V | C | T/T/T | T | V | V | Gián tiếp | Một thẻ, đường bỏ qua ngay |
| C13 · Phản hồi khi nhấn | T | C | V | T | C | T/T/T | T | T | C | Gián tiếp | Phản hồi ngắn, không thêm bước |
| C14 · Mở mẫu bất ngờ tự chọn | V | V | ? | C | V | T/T/T | T | V | V | Gián tiếp | Không ưu tiên trước luồng nhận ảnh |
| C15 · Thẻ robot/đạo cụ | V | V | ? | V | C | —/—/— | T | V | V | Gián tiếp | Đồ nhẹ, sạch, không bắt buộc |
| C16 · Tập thử không ảnh | V | C | V | V | C | —/—/— | T | V | C | Gián tiếp | Khi có dấu hiệu ngại bước vào |
| C17 · Minigame arcade tùy chọn | V | T | — | C | T | V/V/V | T | C | V | Mỏng | Hoãn; không chạy chung camera |

C08 được dự toán là **demo có người hướng dẫn bằng mẫu/cử chỉ, không mở camera công cộng**; dùng camera trong demo nội bộ là phép thử khác. C09 chỉ ở trạm chụp sau đồng ý, không phải phiên bản tăng chú ý ngoài lối đi. C10 ở bảng chỉ là mẫu hình dựng sẵn; kết quả silhouette được chiếu theo chuyển động người thật trong Looking Glass **không chuyển** sang biến thể này. C13 là phản hồi của hành động có chủ ý, không phải kích hoạt khi người đi ngang. C16 là tập khô bằng mốc và mẫu, không quay. C17 không bao giờ là cửa buộc qua để nhận ảnh.

## Thứ tự loại và giữ

1. **Loại trước khi so:** camera hoặc nhận diện ở lối đi, phát ảnh/QR khách cho hàng xem, giấu điều kiện đồng ý, ép cử chỉ hoặc chia sẻ, bảng xếp hạng ngoại hình, giả khan hiếm/PvP, và phương án không có cách tiếp cận tương đương. Không cho điểm cao thu hút bù rủi ro này.
2. **So theo rào cản hiện có:** thiếu người hiểu thì C01, C07, C02 hoặc C04; khách đã muốn vào nhưng ngại thì C16, lời mời C08 hoặc C09 đúng điều kiện; khi quầy bão hòa thì sửa trả ảnh và hàng thay vì kích cầu. C13 có thể là phản hồi dùng được, không phải dự báo làm thêm người đi ngang tới.
3. **Bằng chứng để giữ:** số nhóm hoàn tất/giờ, khả năng hiểu và quyền từ chối không xấu đi; không vượt giới hạn hàng và tải đo trên máy thật. Nếu chỉ tăng dừng nhìn hoặc giữ chân ở trò chơi, không coi đạt. Kết quả cạnh tranh ở trường khác hoặc của nhà cung cấp không thay được [phép thử tại gian](thu-tai-gian.md).