# Phiếu mở gian, xử lý lỗi và đóng ca

Dùng cho booth web tại sự kiện CLB. Đây là phiếu nghiệm thu đề xuất, **không phải biên bản đã kiểm thử**. Không đánh dấu đạt chỉ vì ứng dụng mở được. Dùng ảnh thử được phép, không dùng dữ liệu khách để diễn tập.

## Trước khi nhận nhóm đầu tiên

- [ ] Chỉ định người trực booth, người kiểm tra in và người tiếp nhận yêu cầu xóa. Chốt quy định tham gia của trường, đặc biệt với người chưa thành niên; thông báo rõ ai xem ảnh, lưu ở đâu, đến khi nào, cách từ chối và liên hệ. Chưa rõ quyền thì không mở chụp thật.
- [ ] Khu chụp có phông kín và đường ra riêng. Góc camera không quét hàng chờ; màn nhận ảnh không quay ra lối đi. Đèn đủ sáng, không bị phản chiếu; ghế và vị trí điều chỉnh được. Dây điện, bàn và lối đi an toàn.
- [ ] Ghi cấu hình thử: hệ điều hành, trình duyệt, CPU/GPU, RAM, nguồn điện, tỉ lệ hiển thị, camera, driver, độ phân giải và tốc độ **thực nhận**, model máy in, giấy và đường mạng. Không lưu định danh thiết bị khách.
- [ ] Khởi động lại máy khi không có Internet, kiểm tra dịch vụ local, mở theme đã chuẩn bị, chụp và lưu thử. Cố ý từ chối quyền camera rồi cấp lại. So bản tĩnh và bản có motion. Thử bằng chuột, bàn phím, cảm ứng nếu có.
- [ ] Dùng ảnh có chữ, người ở mép và vùng sáng tối. Chụp đủ các cỡ khung được công bố, thay một ô; kiểm tra đúng chiều, mép cắt, dấu tiếng Việt, thứ tự, sticker, bản số và bản giấy. Kiểm tra tiếp lượt kế không thấy dữ liệu cũ.
- [ ] Quét QR bằng thiết bị khách qua 4G, không chỉ Wi-Fi quầy. Thử iOS và Android nếu công bố hỗ trợ. Không có nút chia sẻ vẫn tải được. Dùng mã thử đã hết hạn và mã bị thu hồi: không xem được cả ảnh lẻ, story, tệp tải gộp và ảnh thu nhỏ.
- [ ] Nếu dùng đường truy cập công khai, chỉ mở tài nguyên khách cần. Trang và lệnh điều hành, ghi ảnh, in trực tiếp, sửa khung hoặc xem camera không được mở từ đường khách. Không cache ảnh riêng tư, HTML chứa mã hay API qua proxy, service worker hoặc CDN. Không ghi mã nhận vào analytics, log hay công cụ theo dõi bên thứ ba.
- [ ] In một bản **ra giấy**, kiểm tra hướng giấy, biên và màu. Nếu phải duyệt, gửi yêu cầu chưa duyệt và kiểm tra chưa in. Đóng staff live và kiểm tra hình ngừng trên thiết bị xem. Chưa thử được chức năng nào thì không quảng bá chức năng đó.

## Khi có sự cố

| Dấu hiệu | Việc người trực cần làm | Chỉ tiếp tục khi |
|---|---|---|
| Mất camera lúc đếm hoặc đổi tab | Dừng đếm; thông báo “Chưa chụp tấm này”; không tự chụp bù lúc quay lại. | Nguồn đúng, preview mới, các ảnh trước còn nguyên; khách chủ động tiếp tục. |
| Máy nóng, chuyển cảnh khựng | Chuyển sang bản tĩnh, tắt gương chờ, AI và xem live không cần thiết; kiểm tra nguồn và thông gió. | Các thao tác bấm, đếm, chụp, lưu ổn định; nếu camera quá nhiệt thì để nguội theo hướng dẫn thiết bị. |
| Mất Internet/tunnel | Phân biệt chưa lưu với đã lưu tại máy. Tạm ngừng hứa tải ngay. Chỉ phát mã chờ nếu có đường dẫn ổn định và quy trình nhận lại đã thử. | Điện thoại dùng mạng ngoài mở đúng ảnh thử. Không chuyển sang thư mục ảnh công khai. |
| Không ghi được ảnh, thiếu dung lượng | Ngừng nhận nhóm mới; không phát mã thành công, không dọn ảnh đang giữ cho khách để chữa cháy. | Khôi phục vùng lưu, ghi và mở lại được tệp thử, xác định rõ tình trạng lượt bị gián đoạn. |
| Lệnh in mất phản hồi | Giữ lệnh ở trạng thái cần kiểm tra, đối chiếu hàng đợi lẫn khay giấy, không gửi lần hai theo suy đoán. | Nhân viên xác nhận kết quả hoặc chủ động cho in lại với số bản rõ ràng. |
| Lộ ảnh, lẫn lượt hoặc người ngoài lọt khung | Ngừng chụp/giao ảnh liên quan, che màn hình, khóa quyền truy cập theo quy trình sự kiện, báo người phụ trách. | Đã xử lý theo quy định, kiểm lại bằng hai lượt thử tách biệt; không dùng ảnh sự cố làm ví dụ. |

## Sau ca

- [ ] Đóng camera, remote và đường xem của nhân viên; kết thúc phiên trình duyệt dùng chung. Đối chiếu lệnh in, trả giấy đúng nhóm, xử lý giấy hỏng kín đáo.
- [ ] Tách **hạn truy cập** khỏi **lịch xóa**. Chốt thời hạn cho ảnh tạm/bị loại, bộ đã duyệt, GIF, thumbnail, hàng đợi in, bản sao lưu và log trước khi mở gian. Không mặc định 48 giờ của hệ thống cũ áp dụng cho mọi bản sao. Ghi người chịu trách nhiệm và cách xác nhận đã xóa.
- [ ] Nếu còn thời gian nhận ảnh qua QR đã hứa, bảo đảm máy và dịch vụ cần thiết vẫn hoạt động, có người quản lý; thông báo trước thời gian ngắt. Khi hết hạn, đóng đường phục vụ không còn cần, thử lại mã mẫu từ 4G. Không thể thu hồi tệp khách đã tải về máy riêng.
- [ ] Bàn giao số lượt, lỗi theo nhóm nguyên nhân, trạng thái vật tư và việc cần xử lý, không đính kèm hình hay mã của khách.

**Vì sao phải kiểm tra thực:** [Windows Print Spooler](https://learn.microsoft.com/en-us/windows/win32/printdocs/job-info-1) có thể đánh dấu đã in ngay khi gửi tới thiết bị nếu port monitor không hỗ trợ TrueEndOfJob. [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/) kết nối đến dịch vụ gốc, không phải kho giữ ảnh thay laptop. [MDN getUserMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia) mô tả yêu cầu ngữ cảnh an toàn và cấp quyền thiết bị; không thay cho sự đồng ý tham gia.