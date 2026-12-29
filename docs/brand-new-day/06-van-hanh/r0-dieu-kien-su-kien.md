# R0 · Phiếu xác nhận điều kiện sự kiện

**Trạng thái: đã gom dữ kiện từ repo; R0 chưa qua.** Phiếu này để điền cùng ban tổ chức và đội trực, không phải biên bản thử máy. Đọc [bàn giao tổng hợp](../HANDOFF.md), [lộ trình R0–R5](../01-dinh-huong/session-07-lo-trinh-trien-khai.md) và dùng [phiếu kiểm sự kiện](kiem-tra-su-kien.md) khi đến lượt kiểm thực tế. Không dùng ảnh khách, phát QR thật, cấu hình đường công khai hay viết mã ở R0.

## 1. Thu dữ kiện tại chỗ

Mỗi dòng đang mở cần ghi nguồn xác nhận, người phụ trách thực và thời điểm xác nhận. Tài liệu legacy chỉ là manh mối; máy đang dùng để soạn tài liệu không mặc định là máy booth.

| Việc | Dữ kiện hiện có / chưa có | Đầu ra cần bổ sung và người xác nhận |
|---|---|---|
| **R0-01 · Sự kiện và mặt bằng** | Booth vật lý tại trường. Chưa có khu vực, lịch đón/dọn hoặc sơ đồ đã xác nhận. | Ban tổ chức + trưởng ca: dùng [phiếu khảo sát R0-01](#khảo-sát-r0-01) để ghi lịch, ranh gian và kết quả đi thử lối; chưa chọn bố trí nếu chưa đi kiểm. |
| **R0-02 · Thiết bị và mạng** | **Tạm hoãn theo yêu cầu người dùng.** Chưa xác nhận máy, camera, mạng khách hoặc cấu hình thực; chưa thử thiết bị. | Khi mở lại, kỹ thuật điền [phiếu kiểm kê bên dưới](#kiểm-kê-r0-02) trên cấu hình dự kiến dùng tại gian. Hoãn thu thông tin không có nghĩa miễn kiểm hoặc đánh dấu đạt. |
| **R0-03 · Nhân sự và ca** | Chưa có danh sách người trực hoặc quyền đã xác nhận. | Trưởng ca: ghi ai trực chính, ai thay, ai có quyền dừng/mở tuyến, ai xử lý sự cố dữ liệu và ai giữ đường nhận sau đóng gian. Chỉ ghi vai in nếu dự kiến mở; một người kiêm vai không phải hai người làm đồng thời. |
| **R0-04 · Quyền và vòng đời** | Link và thành phẩm dùng chung mốc **7 ngày từ lần phát hành đầu**; cấp lại không gia hạn. Chưa có quy trình trường duyệt trong hồ sơ. | Đầu mối trường: xác nhận đồng ý/từ chối và trường hợp cần người đại diện, phạm vi truy cập, xác minh cấp lại, xử lý ảnh chưa phát link, lịch xóa từng loại bản sao và đầu mối sự cố/yêu cầu quyền. Dẫn quyết định nội bộ, không ghi thông tin học sinh vào phiếu. |
| **R0-05 · Đường nhận sau đóng gian** | Chưa xác nhận nơi giữ máy, nguồn/mạng, người tiếp quản hoặc phương án khi khách không có đường nhận phù hợp. | Trường + trưởng ca + kỹ thuật: xác nhận khả năng giữ cùng máy hoặc lý do cần bàn giao, nơi lưu, người giữ và người dự phòng đến hạn của lượt có lần phát đầu muộn nhất. Ghi phương án đã được phép xem xét cho khách không điện thoại hoặc mất mạng; chưa có thì ghi điều kiện chặn, không hứa gửi qua kênh khác. Xem [hai phương án](../01-dinh-huong/session-06-kien-truc-he-thong.md). |
| **R0-06 · Diễn tập trên giấy** | [Biên bản](r0-50-ca-dien-tap.md#biên-bản-r0-06) có 6 ca trao đổi qua chat và 44 ca tự mô phỏng, chưa có xác nhận với đội trực. | Trải nghiệm/QA + đội trực: diễn lại các điểm còn chặn bằng mẫu có quyền, ghi hành vi thực tế và đề xuất một gói tĩnh, điểm giao cho R1. |

## 2. Chạy buổi diễn tập không cần phần mềm

1. Dùng mẫu có quyền, thẻ trạng thái giả và biển giấy. Một người đóng khách mới, một người trực, một người quan sát nếu có. Không cho xem đáp án trước; không quay hoặc thu thông tin định danh.
2. Đi qua J1–J6 để kiểm khách có biết cách từ chối, dừng, thay đúng ô và nhận ảnh riêng hay không. Chạy O1–O6 để kiểm ai dừng, ai tiếp quản và cần chứng cứ gì mới mở lại. Ưu tiên chạy với một người trực, rồi thêm người thay hoặc vai in nếu có.
3. Ghi một dòng mỗi ca: **mã ca · điều kiện · hành vi quan sát · vướng mắc · người xử lý · lần kiểm lại**. Kịch bản chưa diễn ghi **chưa chạy**. Kết quả bàn giấy không chứng minh camera, lưu, link hoặc máy in đã hoạt động.

## 3. Đầu ra để trình R1

Mang phiếu trên cùng sơ đồ mặt bằng, bảng vai/người dự phòng, quyết định của trường và biên bản J/O. Chỉ xác nhận R0 khi các điều kiện cần cho phạm vi được trình đã có nguồn xác nhận; nhánh tùy chọn chưa đủ điều kiện thì ghi rõ giữ tắt. Nếu chưa có ngày hoặc chưa phân công đầu mối, ghi chưa qua. Nếu đường nhận không khả thi, không đề xuất mở chụp cho khách thật; chỉ cân nhắc trưng bày mẫu có quyền, camera tắt.

**Việc có thể làm trong khi R0-02 tạm hoãn:** ban tổ chức xác nhận giờ và mặt bằng; trưởng ca chỉ định đầu mối và hẹn kiểm lối thật. R0 không thay việc chọn phương án, duyệt design doc, thống nhất kế hoạch ở R1 hoặc nghiệm thu ở các chặng sau.

## Khảo sát R0-01

**Trạng thái: chưa khảo sát thực địa.** Dùng thông tin được ban tổ chức xác nhận và sơ đồ giấy; không bật camera, dùng ảnh khách, phát QR thật hay mở lại kiểm kê R0-02 để đi khảo sát.

| Cần thu | Ai xác nhận | Hiện trạng |
|---|---|---|
| **Lịch** · Tên/ngày sự kiện, giờ được vào dựng, giờ đón khách, hạn ngừng nhận và giờ phải trả mặt bằng. | Ban tổ chức xác nhận khung giờ sử dụng; trưởng ca đề xuất giờ ngừng nhận, không ấn theo công suất chưa đo. | Chưa có lịch xác nhận. |
| **Vị trí và phạm vi** · Khu được cấp, trong/ngoài nhà, ranh và kích thước hữu dụng, cửa/lối thoát, phần không được đặt hàng, biển hoặc dây. | Ban tổ chức hoặc người phụ trách địa điểm xác nhận ranh và quy định; trưởng ca vẽ sơ đồ theo vị trí thật. | Chưa có vị trí hoặc sơ đồ xác nhận. |
| **Điện và ánh sáng** · Điểm cấp điện được phép, hướng đi dây không cắt lối, nguồn sáng và nguy cơ chói lúc dự kiến mở. Không cần kiểm kê model thiết bị. | Người phụ trách địa điểm xác nhận điểm cấp; trưởng ca kiểm tuyến dây và góc nhìn. | Chưa đi kiểm. |

**Đi thử một lượt bằng giấy.** Dùng băng giấy hoặc sơ đồ để đánh dấu ranh gian, đầu hàng, vị trí chụp, phương hướng khung dự kiến và chỗ trao ảnh. Dùng bảng giả thay màn riêng, không dán vật đánh dấu vào lối thoát. Ghi mỗi điểm: vị trí · quan sát · việc sửa · người kiểm lại.

1. **Từ lối chung vào hàng rồi ra:** đi theo cả hai chiều, thử có người chỉ xem hoặc rời hàng. Kiểm khách ngồi và đi cùng có lối tiếp cận tương đương; mô phỏng hàng tới mép được phép để thấy lúc nào phải ngừng gọi nhóm.
2. **Đứng hoặc ngồi ở vị trí chụp:** kiểm tầm nhìn/tầm với tới chỗ điều khiển dự kiến và độ chói. Đánh dấu vùng có thể lọt vào khung từ lối đi/hàng; đây chỉ là ước lượng bằng giấy, chưa thay kiểm khung thật trước mở chụp.
3. **Nhìn từ đầu hàng, cuối hàng và lối ra:** biển/mẫu công khai phải đọc được, còn bảng giả ảnh/QR riêng phải khuất. Kiểm chân biển, ghế và tuyến dây không làm hẹp lối an toàn.

**Quy tắc chọn sau khảo sát:** dùng [hai bố trí đã nghiên cứu](../02-thu-hut/06-khong-gian-thuc-te/bo-tri-va-van-hanh.md#hai-phương-án-mô-tả-để-chọn-theo-địa-điểm): vùng riêng phía trong khi có chiều sâu; khu chụp lệch bên khi đủ mặt ngang. Thử giao kín ngay tại quầy nếu không có chỗ/người cho điểm giao riêng. Nếu không bảo đảm lối an toàn, tiếp cận hoặc riêng tư, đổi vị trí hoặc chỉ trưng mẫu có quyền, không mở chụp.

**Đầu ra xác nhận:** lịch và ranh được ban tổ chức xác nhận, sơ đồ đánh dấu và kết quả đi thử do trưởng ca ghi, kèm nguồn và thời điểm. Chưa có các đầu ra này thì **R0-01 chưa qua**. Đạt khảo sát không thay kiểm camera, màn giao ảnh và lối đi trong cấu hình sẽ mở.

## Kiểm kê R0-02

**Trạng thái: tạm hoãn theo yêu cầu người dùng, chưa kiểm kê thiết bị thật.** Giữ phiếu để dùng khi quay lại; chưa chốt ngày kiểm. Không lấy máy đang soạn tài liệu làm máy booth; không cài driver, bật camera, phát QR hay cấu hình đường công khai để điền mục này. Khi mở lại, dùng cột cuối ghi giá trị quan sát, nguồn xác nhận, người kiểm và thời điểm; nếu chưa có, giữ nguyên trạng thái. Không ghi serial, mật khẩu mạng, token hoặc thông tin khách.

| Hạng mục | Dữ kiện cần lấy tại chỗ | Hiện trạng |
|---|---|---|
| **Máy chính và dự phòng** | Model, OS/build, trình duyệt/phiên bản, CPU/GPU/RAM, dung lượng trống ở nơi lưu dự kiến. Nếu có nhiều máy sẽ dùng, ghi máy yếu nhất để thử sau. | Chưa xác nhận máy. |
| **Camera và đường nối** | Model, driver/phiên bản đang dùng nếu có, cáp/cổng/adapter và nguồn; ghi cấu hình mong muốn tách khỏi cấu hình thực nhận sẽ đo ở R2. | Chưa xác nhận camera hoặc cổng. |
| **Màn, điện và vị trí** | Màn/độ phân giải/tỉ lệ hiển thị, chỗ đặt và nguồn ổn định, vị trí thiết bị không cắt lối đi. | Chưa xác nhận mặt bằng hoặc thiết bị. |
| **Hai đường mạng** | Ghi riêng mạng của máy quầy và mạng điện thoại khách dự kiến dùng; ai quản lý mỗi đường, điều kiện mất mạng cần thử ở R3. Có Internet trên máy quầy không chứng minh khách tải được. | Chưa xác nhận tuyến nhận hoặc mạng sự kiện. |
| **In, nếu dự kiến mở** | Model/driver đã có, cáp/cổng, khổ giấy và ai mang vật tư. Nếu không thuộc lần mở đầu, ghi tuyến in giữ tắt. | CP1000 chỉ là manh mối legacy; chưa xác nhận dùng. |

**Đầu ra kiểm kê:** một cấu hình mục tiêu có người xác nhận, cấu hình dự phòng nếu có, và danh sách phần thiếu có người xử lý trước bước thử. Kèm điều kiện còn mở từ R0-05 về nơi giữ máy/mạng sau giờ; không suy ra từ khả năng kết nối tại gian. Chưa đo video, lưu bền, tải ảnh hay in. Dùng [Session 04](../04-hieu-nang/session-04-kiem-chung-camera-va-motion.md) và [bộ nghiệm thu](10-event-playbook/nghiem-thu.md) sau khi qua các cổng tương ứng.