# Thiết kế Staff Live và Frame Editor

- **Ngày:** 2026-12-18
- **Phạm vi:** Web photobooth RBS, không đổi app Python.
- **Trạng thái:** Đề xuất để duyệt, chưa triển khai.

## Mục tiêu và giới hạn

- Staff đứng sau booth thao tác chủ yếu bằng điện thoại; máy tính cũng dùng được. Staff phải nhìn được video trực tiếp từ camera booth, số đếm ngược và ảnh thu nhỏ theo ô để quyết định chụp lại.
- Đổi camera hoặc cứu lượt từ xa mà không tải lại tab booth, không mất ảnh đã chụp và không chụp sai ô.
- Người chuẩn bị sự kiện được thêm và chỉnh khung thủ công trong `/staff`, không sửa code, không triển khai lại.
- Giữ luồng khách đang chạy: chọn khung 2/4/6 ô; chụp bằng cử chỉ, nút tại booth hoặc remote cũ; xem lại rồi xác nhận để lấy QR. Giữ hàng đợi in, thử lại lệnh lỗi và mặc định nhịp 5/15 giây. Không đưa quyền điều khiển staff vào QR của khách hoặc remote chụp cũ.
- Không phát tiếng, ghi video, chia sẻ nguyên màn hình, quản lý ảnh lịch sử hoặc sửa ảnh đã giao. Chưa thêm trình vẽ khung, nhận diện ô tự động, phân quyền nhiều vai trò, bảng nhiều booth cùng lúc hay tạm dừng nhận khách toàn sự kiện.

## Phương án

| Quyết định | Phương án cân nhắc | Chọn |
|---|---|---|
| Staff đứng sau booth | Panel khóa PIN trong tab booth nhanh làm nhưng staff phải tới laptop; `/staff` điều khiển từ thiết bị riêng dùng được từ phía sau nhưng cần ghép thiết bị và báo trạng thái lệnh. | `/staff` ưu tiên điện thoại, hỗ trợ máy tính. Booth vẫn có thao tác tại chỗ khi mất kênh staff. |
| Hình từ camera | Chỉ trạng thái không đủ để căn góc; ảnh JPEG lặp dễ thử nhưng tốn tài nguyên khi gửi liên tục; chia sẻ màn hình mở rộng quyền và nội dung không cần thiết. | WebRTC một chiều từ camera đang chạy, cộng đếm ngược và thumbnail. Không yêu cầu mở camera lần hai. |
| Quản lý khung | Sửa `templates.ts` giữ ít code nhưng phải phát hành lại; trình thiết kế đầy đủ vượt nhu cầu. | Trình biên tập ô ảnh trên PNG ngay trong `/staff`, xuất bản bằng API và giữ pipeline ghép ảnh hiện có. |

## `/staff`: ba mục

```text
Booth trực tiếp | Khung ảnh | Hàng đợi in
Booth đã ghép • Camera USB • 3/6 • Chụp sau 4 giây
[Video camera]
[Ảnh 1] [Ảnh 2] [Ảnh 3] [Ô 4] [Ô 5] [Ô 6]
[Chụp tay] [Hủy đếm ngược] [Đổi camera]
```

- Trên điện thoại, trạng thái và video lên trước; điều khiển ngay dưới video, không phủ lên hình. Trên desktop, có thể đặt điều khiển cạnh video. Nút chính đọc được và đủ lớn để bấm; không dùng màu làm dấu hiệu lỗi duy nhất. Ảnh thu nhỏ bấm được, có nhãn theo số ô. Giữ tiếng Việt và phong cách UI đang có.
- `Booth trực tiếp` hiển thị trạng thái ghép, kết nối, nguồn camera đang dùng, ô hiện tại, đếm ngược và thumbnail của lượt đang mở. Không truyền ảnh hoặc video ở menu chọn khung. Rời mục trực tiếp sẽ dừng preview; quay lại cần xác thực phiên còn hiệu lực và đồng bộ lại trước khi bật nút.
- `Hàng đợi in` giữ hành vi hiện tại. Phân biệt **đã gửi máy in** với **đã in**; đánh dấu rõ lệnh lỗi hoặc chưa xác nhận. Không thêm nút in thử trong bản này.

## Booth trực tiếp

### Ghép và quyền điều khiển

1. Staff mở `/staff` và đăng nhập PIN hiện có. Trên máy booth, phải xác thực PIN để tạo mã/QR staff dùng một lần, hết hạn sau hai phút, hoặc thu hồi ghép. Chạm được vào máy booth không cấp các quyền đó. Không dùng QR nhận ảnh hoặc QR remote chụp cũ. Khi dùng cùng laptop, mở `/staff` ở tab/cửa sổ riêng, không rời tab chụp.
2. Mỗi booth có tối đa một thiết bị staff đang điều khiển/nhận video. Ghép lại trên booth thu hồi quyền cũ. Staff được ngắt ghép thiết bị của mình từ xa. Khóa bảng hoặc hết phiên PIN 15 phút phải dừng quyền điều khiển, signaling và media, kể cả khi không có sự kiện đóng tab; nếu mất kênh kiểm tra quyền, booth dừng truyền media. Trên cùng tab, staff nhập lại PIN để kết nối booth đã ghép, không cần đi lấy mã mới. Quyền nhận lại ghép chỉ giữ trong bộ nhớ tab, hết sau tám giờ kể từ lúc ghép hoặc khi thu hồi/ngắt ghép; tự nó không cấp quyền xem hay điều khiển. Đóng hoặc tải lại tab cần ghép lại.
3. Booth là nguồn sự thật về ảnh, camera, countdown và trạng thái lệnh. API kiểm tra quyền theo đúng booth. Lệnh gắn ID, lượt hiện tại, trạng thái hợp lệ, có hạn ngắn và có xác nhận từ booth. Lệnh trùng không chạy lại; lệnh từ lượt trước, khi mất kết nối hoặc hết hạn bị bỏ. Không tự gửi lại lệnh chụp sau reconnect.

### Hình và thao tác

- Video lấy từ track camera đã mở tại booth. Xem được trên trình duyệt điện thoại và desktop. Căn gương theo preview booth, không đổi hướng ảnh đầu ra. Không có audio track. Khi đổi camera, đồng bộ video phía staff sang track mới mà không yêu cầu ghép lại.
- Đếm ngược và tiến độ lấy từ booth, không suy ra ảnh đã lưu từ timer trên điện thoại. Thumbnail là bản nhỏ của ảnh đang có trong ô, kể cả sau chụp lại. Chỉ giữ trong bộ nhớ của hai tab; không ghi máy chủ, không đưa vào log, xóa khi đổi lượt, kết thúc, ngắt ghép hoặc khóa staff. Video không truyền hết ảnh gốc và không lưu lại.
- **Chụp tay:** dùng cùng đường chụp với nút booth, chỉ bật khi booth sẵn sàng; không bỏ qua kiểm tra an toàn trong lúc đổi camera, tải ảnh hoặc xử lý lệnh khác.
- **Hủy đếm ngược từ staff:** dừng toàn bộ đếm ngược đang chờ, không xóa ô đã lưu và không tự nối lại chuỗi, kể cả khi đang chụp lại. **Chụp lại:** chọn ô đã có ảnh trong lượt chưa xác nhận và chỉ bắt đầu khi không có đếm ngược. Nếu countdown đang chạy, staff phải hủy trước. Giữ ảnh cũ nếu hủy hoặc lỗi; chỉ thay ô đó khi chụp mới thành công. Khi xong, không tự bắt đầu ô kế; dùng thao tác chụp hiện có để tiếp tục.
- **Đổi camera:** liệt kê thiết bị từ laptop booth sau khi laptop cấp quyền, không lấy danh sách của điện thoại. Báo nguồn hiện tại và nguồn đã ngắt. Khi đổi giữa lượt hoặc camera rớt, hủy đếm ngược đang chạy, chặn chụp đến khi có hình từ nguồn hợp lệ; giữ khung, crop, ảnh cũ và vị trí chụp. Nếu mở nguồn mới thất bại, báo lỗi và cho chọn nguồn khác hoặc quay lại nguồn cũ nếu còn dùng được. Không tự chụp ngay sau khi khôi phục.
- **Tạm tắt cử chỉ:** chỉ áp dụng lượt hiện tại; không khóa nút chụp tay hay remote chụp cũ. Nhịp mặc định 5/15 giây chỉ áp dụng lượt mới. Không cho staff đổi khung giữa lượt hoặc xác nhận giao/in ảnh thay khách từ màn trực tiếp.
- Tách trạng thái **mất video** và **mất kết nối điều khiển**. Nếu chỉ video lỗi, hiện lỗi và nút kết nối lại video, không giả hiển thị hình đang chạy; vẫn cho hủy đếm ngược và đổi camera nếu trạng thái booth còn cập nhật. Nếu mất kênh điều khiển, bỏ countdown cũ, khóa nút từ xa; khách vẫn dùng booth theo luồng hiện tại. Sau reconnect đồng bộ lại lượt, ảnh thu nhỏ và trạng thái thật.

### Hạ tầng và dữ liệu

- Dùng API Fastify hiện có làm kênh signaling, trạng thái và xác nhận lệnh staff; tách quyền và giới hạn truy cập khỏi `/api/remote/*`. Tái dùng nhịp đồng bộ kiểu remote hiện tại nếu đủ đáp ứng; không cần đổi luồng remote cũ. Không lưu lệnh điều khiển, metadata lượt hay SDP/ICE vào đĩa hoặc log. Truyền thumbnail kích thước giới hạn qua kênh WebRTC đã ghép; bỏ ảnh cũ nếu lượt đổi trước khi nhận xong.
- Trình duyệt booth dùng một stream cho chụp và preview. Khi mất staff, dừng truyền không dừng camera của khách. Staff nhận video, không yêu cầu quyền camera/mic. Giới hạn video ban đầu ở khoảng 480p/15 fps để ưu tiên chụp và nhận diện trên laptop; bitrate thích ứng do WebRTC xử lý.
- README hiện chặn `/staff` và `/api/staff/*` tại tunnel public. Giữ nguyên ranh giới đó. Điện thoại dùng origin HTTPS nội bộ hoặc hostname staff riêng có lớp kiểm soát truy cập, cộng PIN; hostname public của khách không mở thêm route staff. Host staff và booth local trỏ về cùng API, nhưng mỗi client gọi signaling theo origin tương ứng. Không đưa PIN, khóa ghép hoặc token vào URL lưu log. Nếu dùng QR, mã dùng một lần đi qua phần fragment hoặc nhập tay.
- Mặc định thử kết nối WebRTC trực tiếp; TURN là đường dự phòng khi NAT, mạng khách hoặc 4G chặn kết nối trực tiếp. Tunnel HTTP không thay TURN. Hỗ trợ cấu hình STUN/TURN và cấp thông tin relay ngắn hạn cho phiên đã ghép; không nhúng bí mật dài hạn vào frontend. Không tuyên bố dùng được khác mạng nếu chưa cấu hình và thử TURN. Không cần chuyển dữ liệu ảnh sang lưu trữ cloud.

## Frame Editor

1. Staff mở **Khung ảnh**, tạo mới hoặc nhân bản khung. Nhập tên, tải PNG, chọn 2/4/6 ô. Kéo/đổi kích thước trực tiếp; có nút chọn ô và ô nhập tọa độ/kích thước để căn chính xác bằng bàn phím hoặc màn hình nhỏ. Thứ tự ô trong editor là thứ tự chụp.
2. Xem thử bằng ảnh mẫu, dùng cùng cách ghép với booth để lộ sai crop, viền che hoặc ô đặt lệch. Bản đầu dùng PNG có vùng trong suốt để ảnh hiện qua; không tự xóa nền. Không dùng ảnh đang chụp làm mẫu.
3. **Lưu nháp** không đổi menu khách. Khi sửa khung đã xuất bản, bản hiện hành vẫn phục vụ khách cho đến lúc xuất bản bản sửa. **Xuất bản** tạo phiên bản mới; **Ẩn** bỏ khung khỏi danh sách chọn của lượt mới. Khung mặc định trong repo vẫn có sẵn và có thể nhân bản thành khung tùy chỉnh. Không xóa vĩnh viễn trong bản đầu.
4. Mỗi lượt giữ đúng một phiên bản khung từ lúc bắt đầu đến lúc ghép xong. Hình PNG của phiên bản đã xuất bản dùng URL cố định theo phiên bản, không ghi đè; Home thấy danh sách mới khi mở lại, booth đang chụp không bị ép đổi. QR đã tạo không đổi. Tránh lặng lẽ chọn khung khác nếu URL khung đã ẩn hoặc lỗi; báo không còn dùng được và đưa khách về chọn khung.

### Lưu và kiểm tra

- Dùng thư mục dữ liệu bền vững `PHOTOBOOTH_DATA_DIR` trên máy chạy API cho PNG và metadata JSON; không cần DB. Lưu trạng thái theo lần ghi nguyên tử; chỉ cập nhật mục public sau khi asset và metadata hợp lệ. Nếu hai staff sửa cùng bản nháp, từ chối lưu đè phiên bản đã thay đổi và yêu cầu tải lại.
- Tái dùng cấu trúc slot tọa độ chuẩn hóa của `web/src/lib/templates.ts` và pipeline `loadTemplateAssets`/ghép strip. Server kiểm tra quyền PIN, đúng PNG giải mã được, kích thước file và số pixel giới hạn theo nhu cầu khung in, tên và số ô hợp lệ; từng ô phải có diện tích dương và nằm trong biên. Không chấp nhận đường dẫn do người tải chỉ định. Cảnh báo vùng bị PNG che trong preview. Tách asset/dữ liệu đã xuất bản khỏi nháp: public không liệt kê hoặc tải nháp.
- Quyết định giao cho người triển khai: tên route và file, giới hạn PNG cụ thể dựa trên asset hiện có, cụm control cho editor, cách gộp polling và signaling. Không để những lựa chọn này đổi quyền, chính sách giữ ảnh hay hành vi trong lượt.

## Nghiệm thu

- **Điện thoại thật:** Safari iOS và Chrome Android mở `/staff`, ghép một booth laptop, thấy video không tiếng, countdown chạy và ảnh thu nhỏ cập nhật đúng. Máy tính staff làm được cùng thao tác. Bản đầu bắt buộc nghiệm thu trên cùng mạng qua HTTPS; 4G không chặn phát hành. Chỉ công bố hỗ trợ 4G sau khi thử trên mạng di động qua cấu hình relay thực tế.
- **Giữ lượt:** chụp 2 ô, đang đếm ngược thì rút camera. Trên điện thoại chọn nguồn khác, kiểm tra preview mới, chụp tiếp đúng ô, xác nhận QR. Thử chụp lại thất bại và thành công; các ô khác không đổi. Cắt mạng staff rồi nối lại; không lặp lệnh chụp, booth vẫn điều khiển tại chỗ.
- **Quyền và riêng tư:** khách không tạo/thu hồi ghép từ máy booth nếu thiếu PIN. QR nhận ảnh, remote cũ, mã đã dùng/hết hạn và staff đã khóa không lấy được video/thumbnail hoặc gửi lệnh. Thử hết hạn phiên rồi nhập lại PIN trên cùng tab; ghép lại từ booth phải thu hồi thiết bị cũ. Hostname public chặn route staff; dừng media và xóa thumbnail khi lượt hoặc phiên kết thúc.
- **Khung:** tạo khung PNG 2/4/6 ô, kiểm tra preview và ảnh ghép kết quả, thử reload/restart để xác nhận dữ liệu còn. Nháp không xuất hiện, xuất bản xuất hiện, ẩn không còn ở Home; xuất bản bản sửa trong lúc đang chụp không đổi khung của lượt đó. Từ chối PNG lỗi/quá giới hạn, tọa độ ngoài biên và lưu đè nháp cũ.
- **Hồi quy:** remote chụp cũ, nút booth, cử chỉ, QR tải JPEG và hàng đợi in vẫn hoạt động. Chạy kiểm thử API/UI cho quyền, lệnh sai lượt, khôi phục camera và phiên bản khung; kiểm tra thiết bị thật riêng cho WebRTC, tháo/cắm camera và mạng.
