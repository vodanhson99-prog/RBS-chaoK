# HANDOFF · Session 01 — Tâm lý hành vi và thu hút khách

**Trạng thái:** nghiên cứu bàn giấy, chưa thu dữ liệu RBS, chưa chạy thử booth, chưa có phương án triển khai được duyệt. Nhánh `minhmice-brand-new-day`. Chỉ mở rộng tài liệu; không viết mã, scaffold, cài dependency, xóa mã cũ, commit hoặc push.

## Đã nghiên cứu

- Đọc tài liệu định hướng, [Looking Glass](looking-glass.md), [mời khách](moi-khach.md), hành trình nhận ảnh/chơi tiếp, quy ước đo; đối chiếu `PRODUCT.md`, README và màn Home, Booth, Result cũ. Bản cũ vào từ danh sách khung, mở camera khi vào màn chụp, có dấu S/nút, retake từng ô và trả QR ở màn kết quả. Luồng đó là hiện trạng để học, không phải yêu cầu viết lại.
- Tám nhánh độc lập tra cứu chú ý và tò mò; ngại xuất hiện; hành vi nhóm; hai nhóm cơ chế attract mode; động lực replay/sưu tập; chia sẻ/ghi nhớ; không gian thật. Thêm đối chiếu bán lẻ, event activation, công viên và cách đo theo ca. Xem [mục lục](README.md) và [nguồn, mức đọc và suy giảm Argus](08-tai-lieu-tham-khao/README.md).
- So 17 cơ chế, tách phần cứng, công phát triển, tải dự kiến, tác dụng phụ, riêng tư và phép thử; [ma trận](07-thu-nghiem/ma-tran-uu-tien.md) không chấm điểm tổng. Các nhãn là đề xuất, không phải benchmark hay bằng chứng tăng trưởng.

## Quyết định người dùng đã xác nhận

- Booth vật lý tại trường, dùng camera CLB; điện thoại nhận ảnh qua QR riêng, có thể yêu cầu in. Không làm dịch vụ selfie từ xa.
- Viết mới từ đầu. [Stack đã chọn](../01-dinh-huong/stack-da-chon.md) giữ nguyên; không mặc định phải sao chép cử chỉ/chọn khung/luồng của bản cũ.
- Ưu tiên tự nguyện, quyền riêng tư, dễ dùng và máy hạn chế tài nguyên; không dark pattern, khan hiếm giả, ép chia sẻ, thao túng học sinh hoặc gây áp lực nhóm. Session này chỉ nghiên cứu, không chọn bố trí, tính năng, ngưỡng hay thời hạn giữ ảnh mới.
- Mọi triển khai sau này cần trình bày phương án, nhận lựa chọn, viết design doc và xin duyệt. Không tự chuyển các thí nghiệm dưới đây thành yêu cầu phát hành.

## Phát hiện đã đối chiếu

1. **Nhìn không đồng nghĩa hiểu hay tham gia.** Display blindness phụ thuộc kỳ vọng, vị trí và mục đích; theo dõi mắt trong nghiên cứu ghi nhận cả những cái liếc ngắn mà quan sát ngoài không thấy. Không dùng thời gian nhìn hoặc số lượt chơi màn chờ thay tỷ lệ có ảnh.
2. **Tính tương tác và an toàn xã hội là hai câu hỏi khác nhau.** Looking Glass thấy chênh lệch số phiên chơi ở cửa kính, không đo chuyển đổi chụp tại trường. Encounters và các trưng bày giúp giải thích vì sao người khác có thể hướng dẫn bằng hành động, nhưng đông/ngượng/lộ hình có thể làm khách né. Không dùng hình ảnh khách làm tín hiệu social proof.
3. **Quyền biết và quyền dừng có thể quan trọng hơn gợi ý “đừng ngại”.** Tách xem mẫu, tập không ảnh, chọn chụp và quyền nhận/chia sẻ; để nhóm tự phân vai và từng người tự đồng ý. Không xem người chỉ đứng xem hay đi một mình là phân khúc cần ép chuyển đổi.
4. **Chơi tiếp khác sửa ảnh; nhận ảnh khác công bố.** Ghi riêng retake, lượt mới tự báo, mở QR, lưu/gửi/đăng tự báo và nhận biết RBS. Không liên kết phiên, yêu cầu đăng, hoặc tạo đồ sưu tập phụ thuộc vào tài khoản hay độ hiếm.
5. **Gian có thể nghẽn sau chụp.** Máy in, trả ảnh hoặc đường ra có thể giới hạn số nhóm phục vụ. Đo hoàn tất/giờ mở, chờ và sử dụng máy ở điều kiện thật. Khi quầy bão hòa, tăng chú ý không còn là mục tiêu ưu tiên.

## Nên thử trước và điều còn là giả thuyết

| Ưu tiên | Giả thuyết chưa kiểm chứng | Khi nào giữ hoặc chuyển hướng |
|---|---|---|
| 1 · C01 | Thành phẩm minh họa đúng kết quả giúp nhiều nhóm hiểu và chủ động bắt đầu hơn cùng khung trống | Giữ nếu hoàn tất/giờ và các điều kiện an toàn tốt hơn hoặc ít nhất không xấu đi theo ngưỡng vận hành; chưa rõ thì dùng bản đơn giản và báo giới hạn. |
| 2 · Không gian và C07 | Biển đúng hướng, một chỗ xem bên hông và bản in mẫu đúng thực tế giúp hiểu; lối riêng giảm bị nhìn và nghẽn | Kiểm tra ngồi/đứng, chói, vùng lọt vào camera, đường ra/nhận ảnh. Không có chỗ riêng và lối tiếp cận thì đổi bố trí hoặc không mở phần chụp. |
| 3 · C08/C16, rồi C09 khi đủ điều kiện | Một lời mời nhẹ hoặc tập không ảnh giúp người đã tới tự quyết; gương riêng có thể hỗ trợ căn khung | Thử riêng từng thứ. Đo quyền từ chối, trợ giúp, hoàn tất và thời gian tới tấm đầu. Gương chỉ sau đồng ý và không phải thiết bị thu hút ngoài lối đi. |
| 4 · C02/C04 nếu còn vướng hiểu | Một nhịp motion/demo có nghĩa có thể rõ hơn cùng hình tĩnh | Chỉ giữ nếu giúp hiểu hoặc kết quả phục vụ, không đơn thuần kéo chú ý; có phương án tĩnh, đo tải trên máy thật. |
| Sau khi luồng cơ sở ổn | Theme thứ hai, photocard chọn trước hoặc dấu RBS nhỏ có thể làm kỷ niệm đáng giữ | Không mở khóa bằng số lượt, không ưu đãi khi đăng; đo riêng replay tự báo và ghi nhớ. Không chạy thử nếu hàng đã quá tải. |

**Không thử:** live mirror/silhouette của người đi ngang, nhận diện hay đếm người qua đường, màn công khai ảnh/QR khách, giả khan hiếm hoặc hàng giả, gọi tên hay lôi kéo, điểm ngoại hình, bắt thi đội/cử chỉ/chia sẻ, chuyển động chớp gây giật mình. **Hoãn:** minigame C17 trên máy chính, mascot nặng, hiệu ứng tách người. Chưa có bằng chứng lợi ích xứng chi phí và khả năng chiếm hàng; không hoãn việc sửa rào cản cơ bản để làm chúng.

## Ảnh hưởng tới session khác

- **Hành trình chụp/nhận:** tách cửa mời khỏi đồng ý và preview; giữ lối dùng thường, hủy và retake; xem trước/QR riêng; coi nhận bản in là nhánh tùy chọn không chiếm camera nếu mặt bằng cho phép.
- **Theme và thương hiệu:** dùng thành phẩm mẫu đúng khả năng thực, bản tĩnh trước, chữ dễ đọc và dấu RBS không che nội dung; đẹp trên màn không thay việc in thử và xem trên điện thoại.
- **Hiệu năng:** dùng ảnh mẫu được phép và máy sự kiện; đo idle, chuyển sang camera, xuất ảnh/in đồng thời, RAM và nhiệt. Không nâng yêu cầu thiết bị hoặc thêm cảm biến vì dự toán ma trận.
- **Vận hành và quyền riêng tư:** trường duyệt quy trình đồng ý, lưu/xóa, tiếp cận, khảo sát và xử lý hàng. Chỉ số lấy theo ca, không đo định danh. Bố trí và người trực là biến nghiên cứu, không mặc định là vấn đề giao diện.

## Câu hỏi còn mở và bước tiếp theo

- Điểm đặt thật có cho khách xem mẫu mà không nhìn thấy ảnh/QR riêng, người ngồi tiếp cận được và hàng không cắt lối thoát không?
- Khách đang mắc nhiều nhất ở bước hiểu, bước tiến vào, chụp hay nhận ảnh; thời gian mở/quầy sẵn sàng và nút thắt máy in là bao nhiêu?
- Trường cho phép đồng ý, trả ảnh và phản hồi tự nguyện với học sinh theo quy trình nào; ai phụ trách sự cố và bỏ dữ liệu đúng hạn?
- Laptop, màn, kiểu điều khiển, camera, ánh sáng, mạng và máy in nào sẽ dùng; có đủ nhân sự cho chỗ nhận riêng không?

**Bước tiếp:** chốt địa điểm và người chịu trách nhiệm cùng trường, diễn tập lối đi/khung chụp với tình nguyện viên đã đồng ý, lấy một ca cơ sở. Sau đó chọn **T1** trong [sổ tay thử tại gian](07-thu-nghiem/thu-tai-gian.md), xác định trước ngưỡng dừng và chỉ tiêu có ý nghĩa. Nếu kết quả không phân biệt được, ghi chưa đủ dữ liệu; không tự động chuyển sang gương hoặc chuyển động. Khi có quyết định sản phẩm thực sự, trình bày phương án riêng để người dùng chọn trước khi viết design doc.