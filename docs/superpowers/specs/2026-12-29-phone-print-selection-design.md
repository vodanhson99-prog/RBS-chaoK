# RBS · Xem ảnh qua QR và chọn nhiều bản để in

**Trạng thái:** đã duyệt để đồng bộ tài liệu và lập kế hoạch; chưa triển khai.

## Mục đích và phạm vi

Khách rời chỗ chụp ngay sau khi chốt ảnh và nhận QR. Trên điện thoại, khách xem/tải ảnh hoặc yêu cầu in. Trang trí bằng sticker là tùy chọn, không phải bước bắt buộc. Không chỉnh ảnh ở booth, không nhận diện người ngoài và không dùng sticker như biện pháp kiểm soát quyền riêng tư. Quy tắc hiện hành về ảnh đủ điều kiện phát QR vẫn giữ nguyên.

Không làm trình chỉnh ảnh đầy đủ, dàn trang A4, số bản cho mỗi ảnh, thanh toán tích hợp, thông báo đẩy, công tắc staff hoặc gửi lệnh máy in trong phạm vi này. Hạn link và thành phẩm vẫn là 7 ngày từ lần phát hành đầu; yêu cầu in không gia hạn quyền truy cập.

## Phương án đã cân nhắc

- **Một xác nhận cho các bản khách chọn trong cùng lượt — đã chọn.** Staff hỏi khách, chọn đúng các bản và đối soát một tổng tiền. Phục vụ được cả khách chỉ muốn một bản lẫn khách muốn đồng thời bản nguyên và bản sticker, không phải đối soát từng món.
- **Xác nhận từng yêu cầu — không chọn.** Linh hoạt hơn nếu mỗi người trả riêng, nhưng lặp thao tác và dễ bỏ sót khi cùng khách muốn nhiều bản.
- Quy tắc cũ mỗi lượt một yêu cầu không còn phù hợp vì loại trừ trường hợp khách muốn cả hai bản. Giữ chống trùng cho **cùng một lần gửi**, không gộp các phiên bản khác nhau.

## Luồng đã chốt

1. **Khách:** quét QR, xem/tải bản đã chốt. Bấm **Yêu cầu in** ngay nếu ưng ảnh, hoặc thêm sticker trên điện thoại, xem trước rồi gửi bản chỉnh. Có thể gửi bản nguyên trước rồi gửi bản sticker như yêu cầu thứ hai. Mỗi yêu cầu giữ đúng phiên bản đã xem; chỉnh tiếp không đổi yêu cầu cũ. Gửi lặp cùng một bản không tạo mục trùng.
2. **Staff:** dùng màn hình hiện có, thấy các yêu cầu của cùng lượt và xem trước từng bản. Hỏi khách muốn in bản nào, chọn một hoặc nhiều bản, kể cả cả hai. Có thể bỏ bản không dùng; bỏ yêu cầu không xóa thành phẩm tải qua QR và không đụng yêu cầu khác.
3. **Thanh toán:** staff chốt danh sách bản và tổng tiền với khách, nhận đủ tiền mặt hoặc xác minh khoản chuyển đã vào, rồi xác nhận **một lần cho danh sách đã chọn**. Chỉ các bản được chọn chuyển sang **Được phép in**. Xác nhận không gửi lệnh tới máy in. Chưa đủ hoặc chưa rõ tiền thì chưa cho phép in.

## Mặc định đề xuất

- Giai đoạn này bản sticker phục vụ yêu cầu in; nút tải trả bản đã chốt ban đầu. Không thêm nút tải bản sticker riêng nếu chưa có nhu cầu.
- **Bỏ yêu cầu** kết thúc xử lý yêu cầu đó, không đồng nghĩa xóa ảnh tức thì. Không cho thao tác bỏ đơn chưa thanh toán xóa nhầm xác nhận tiền hoặc bản đã được phép in; nếu đã nhận tiền thì xử lý theo quy trình chênh lệch/hoàn tiền được duyệt.
- Danh sách đã xác nhận tiền không tự thay đổi. Nếu khách gửi thêm bản sau đó, bản mới vẫn chờ; chỉ được in sau một lần xác nhận riêng cho phần phát sinh. Không thu lại cho bản đã xác nhận. Giá, quy trình hoàn tiền và thời điểm mở thu thật do ban tổ chức chốt trước khi vận hành.

## Dấu hiệu đạt

- Khách gửi bản nguyên không cần mở trình sticker; gửi thêm bản sticker tạo đúng một yêu cầu thứ hai. Bấm lặp, tải lại hoặc mất phản hồi rồi thử lại không tạo bản trùng; bản tải xuống và ảnh của lượt khác không đổi.
- Staff có thể chọn một bản và bỏ bản kia, hoặc chọn cả hai. Khi chọn cả hai, một xác nhận đủ tiền cấp quyền cho cả hai; nếu chỉ chọn một, bản kia không được cấp quyền. Lượt khác và bản đến sau không bị kéo vào cùng xác nhận.
- Thử cả tiền mặt và chuyển khoản, thiếu/chưa rõ tiền, và hai staff cùng xác nhận. Không xác nhận hai lần, không thu lại và không gửi lệnh máy in. Bỏ yêu cầu không làm hỏng link tải ảnh.

Sau khi duyệt, đồng bộ quy tắc mới vào HANDOFF, hành trình nhận ảnh, quy trình in và các ca G03/I02. Chi tiết trình bày, quy tắc lưu bản in tạm theo chính sách đã duyệt và cách thực hiện chống trùng để người lập kế hoạch quyết định.
