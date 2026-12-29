# In ảnh: từ yêu cầu đến đúng tay khách

**Đã chốt luồng yêu cầu in qua link riêng · chưa nghiệm thu máy in thật.** Nhận QR trước; khách tải ảnh hoặc chỉnh ảnh trên trang nhận, xác nhận phiên bản muốn in và gửi yêu cầu. Màn hình staff hiện có nhóm nhiều yêu cầu theo lượt; bản nguyên và bản sticker có thể cùng chờ. Bấm gửi lại cùng bản không tạo mục mới. Staff hỏi khách, chọn bản muốn in, bỏ bản không dùng mà không xóa ảnh tải, rồi xác nhận đủ tiền **một lần cho các bản đã chọn**. Bản gửi thêm sau đó không hưởng xác nhận cũ. Không tích hợp thanh toán; khách chỉ lấy ảnh số không qua quầy in.

**Phạm vi làm trước:** chỉnh ảnh sau QR, ghi nhận yêu cầu và xác nhận thủ công để chuyển sang **Được phép in**. Xác nhận này không tự gửi lệnh máy in. Không thêm công tắc bật/tắt hay thông báo đẩy. Dàn trang A4, ghép nhiều ảnh trên tờ, số bản và gửi lệnh thuộc giai đoạn sau; số liệu postcard không dùng để dự báo in A4. Tải ảnh giữ hạn 7 ngày.

## 1. Một nguồn ảnh, hai loại mã

- Đơn tham chiếu đúng lượt, đúng phiên bản thành phẩm đã duyệt, kiểu in, khổ/hướng và số bản. Nếu khách chỉnh ảnh để in, giữ phiên bản in đã xác nhận riêng; không ghi đè bản tải xuống. Yêu cầu đã gửi không đổi theo thao tác chỉnh tiếp. Thay đổi sau khi gửi là thao tác có kiểm soát, không sửa job đang chạy.
- Khách xem bản sẽ in và biết số tiền trước khi trả. Giá và thông tin nhận tiền phải được ban tổ chức chốt trước khi mở thu thật. Nếu hỗ trợ khách không có điện thoại, nhân viên thao tác với chính lượt đó, không duyệt quyền thay khách và không dùng thư viện ảnh chung. Không cần tên để gọi đơn.
- Mã nhận ảnh mở được ảnh, chỉ giao riêng. Mã lấy giấy chỉ dùng để đối chiếu đơn, không mở ảnh; cấp duy nhất trong phạm vi ca/sự kiện đang phục vụ, không lấy từ mã nhận ảnh. Gọi mã lấy giấy, không gọi tên/bật ảnh. Mã bị nghe thấy không đủ để giao: đối chiếu phiếu riêng hoặc biên nhận riêng tại quầy và số bản; nếu thiếu bằng chứng, chuyển trưởng ca, không đoán theo người đứng gần hoặc ngoại hình.
- Phân biệt **gửi lại cùng yêu cầu** (trả lại trạng thái đơn, không tăng số bản) với **đặt thêm** (khách xác nhận rõ số bản bổ sung). Hai nhân viên cùng duyệt một đơn không được khởi động hai lần.

## 2. Trình tự cho nhân viên

| Chặng | Việc phải làm | Câu nói với khách |
|---|---|---|
| Nhận yêu cầu | Kiểm khổ, file/phiên bản đã chốt, số giấy và công suất còn nhận. Báo khoảng chờ từ tồn theo **số bản**, không chỉ số đơn. | “Bạn vẫn tải ảnh số bình thường. In là lựa chọn thêm.” |
| Xác nhận thanh toán thủ công | Staff chốt danh sách bản và tổng tiền, rồi đối soát một khoản chuyển thực nhận hoặc đủ tiền mặt cho cả danh sách. Xác nhận chỉ áp dụng cho các bản đã chọn. Ảnh chụp màn hình không chứng minh tiền đã vào. Nếu chưa rõ thì giữ **Chờ thanh toán**, không cho phép in hoặc yêu cầu trả lần nữa. | “Đơn đang chờ xác nhận thanh toán.” |
| Duyệt và gửi (gửi máy ở giai đoạn sau) | Staff chỉ chuyển sang **Được phép in** sau khi xác nhận đã nhận tiền. Một người chịu trách nhiệm. Kiểm đúng máy, khổ/hướng, số bản. Ghi nhận dự định gửi từng bản trước khi liên hệ Spooler; lưu ID job nếu có để đối soát, không xem ID là giấy đã ra. | “Đơn đã được gửi, chưa sẵn sàng để lấy.” |
| Soát giấy | Chỉ xác nhận khi giấy đã ra; đối chiếu đúng khay, ảnh/phiên bản, chất lượng và số bản. Cất úp theo mã, tránh lẫn khi nhiều đơn. Ghi bản lỗi riêng, xử lý kín. | “Đơn đã sẵn sàng ở điểm lấy ảnh.” |
| Giao | Đối chiếu mã/biên nhận riêng và số lượng. Nếu giao một phần theo thỏa thuận, ghi số đã giao và còn thiếu; không đóng đơn còn thiếu. | “Đây là số bản đã kiểm; phần còn thiếu đang được xử lý.” |

## 3. Trạng thái không được gộp

**Đơn:** `Yêu cầu` → `Chờ thanh toán` → `Được phép in` → `Đang xử lý` → `Sẵn sàng toàn bộ / Sẵn sàng một phần` → `Đã giao` hoặc `Hủy/đối soát hoàn tiền`. Trạng thái tiền riêng: không áp dụng, chờ, đã xác nhận, đang hoàn, đã hoàn; “máy lỗi” không tự chuyển tiền sang đã hoàn.

**Mỗi bản:** `Chờ gửi` → `Đang gửi` → `Đã gửi máy` → `Giấy đã kiểm` → `Đã giao`. Nhánh riêng: `Chắc chắn chưa gửi`, `Chưa rõ kết quả`, `Giấy lỗi đã thu hồi`, `Hủy phần chưa in`. Khi khởi động lại mà còn `Đang gửi`, coi là `Chưa rõ kết quả` cho tới khi đối soát. Hủy hàng đợi không chứng minh giấy chưa ra; job biến mất cũng không chứng minh in thất bại. Máy tự tiếp tục job cũ sau sửa là một khả năng, không phải chỉ thị gửi lại.

### Mất phản hồi, kẹt giấy, hết giấy, offline

1. Dừng **gửi thêm**, giữ ảnh và trạng thái, ngừng bán in nếu không giữ được thời gian đã thông báo. Không hủy đồng loạt hoặc khởi động máy in liên tục. Dùng đúng hướng dẫn thiết bị khi xử lý giấy; không kéo giấy trái hướng dẫn.
2. Đối chiếu theo từng bản: đơn, lần gửi/ID và thời điểm, trạng thái Windows, bảng báo máy, giấy thực trong khay, giấy đã cất và đã giao. Nếu là đơn nhiều bản, đếm từng bản tốt, hỏng, thiếu và chưa rõ. Không in lại cả đơn.
3. Nếu có giấy đúng, ghi nhận và đóng đúng lần gửi; nếu xác nhận bản chưa gửi, hoặc bản hỏng đã thu hồi và chắc job cũ không còn có thể xuất, trưởng ca cho in đúng phần thiếu. Nếu **vẫn mơ hồ**, giữ trạng thái cần kiểm tra; áp dụng chính sách đổi/hoàn đã duyệt, không gửi lại theo suy đoán. In thủ công dùng đúng thành phẩm đã chốt, cùng sổ theo dõi và trách nhiệm xác nhận, không chạy song song đường tự động cho cùng bản.
4. Chỉ mở lại in khi giấy/vật tư đủ, lệnh không rõ được cô lập và một ảnh thử ra đúng. Nếu chưa giải quyết được, bàn giao đơn, loại vấn đề, mốc phải cập nhật cho khách và người chịu trách nhiệm; không ghi ảnh, mật khẩu, QR nhận ảnh hay thông tin thanh toán nhạy cảm vào phiếu bàn giao.

## 4. Công suất và nghiệm thu

Canon công bố **khoảng 47 giây/bản postcard 148 × 100 mm từ lúc bắt đầu in, không gồm thao tác giấy**; tốc độ thay đổi theo dữ liệu/cách in. `3600/47 ≈ 76,6 bản/giờ` chỉ là phép quy đổi khi giả sử lặp đúng nhịp công bố, không phải công suất đo được, trần vật lý, số nhóm/giờ hoặc thời gian khách cầm giấy. Ghi riêng: duyệt, gửi, giấy thực ra, kiểm xong, giao; đo cả đổi vật tư, tắc máy và nhân công. Xem [mô hình hàng đợi](../02-queue-management/README.md).

Trước khi bật in: in postcard ảnh thử chữ trái/phải, mặt sát vùng an toàn và hai đơn xen kẽ; dùng một đơn nhiều bản rồi mô phỏng mất phản hồi sau khi Spooler đã nhận và thao tác duyệt đồng thời. Kiểm xác nhận giấy, giao đúng, không trùng, gọi mã kín; mở lượt camera kế tiếp trong lúc in đợi hoặc lỗi. Nếu chưa qua, chỉ mở chụp/ảnh số trong phạm vi đã nghiệm thu.

## Nguồn và giới hạn

- [Canon Europe – SELPHY CP1000 Specifications](https://www.canon-europe.com/for_home/product_finder/printers/direct_photo/selphy_cp1000/specifications/) — nguồn hãng, mục Print Speeds và chú thích; xác nhận điều kiện của thông số, chưa xác nhận nhịp Windows/USB tại gian.
- [Microsoft Learn – Win32 `JOB_INFO_1`](https://learn.microsoft.com/en-us/windows/win32/printdocs/job-info-1) — nguồn nền tảng; `COMPLETE` không bảo đảm giấy đã in, `PRINTED` có thể bật ngay lúc gửi nếu port monitor không hỗ trợ TrueEndOfJob. Chưa xác nhận driver/port của máy sự kiện; lấy giấy thực làm bằng chứng vận hành.
- [Mã cũ: `staff.mjs`](https://github.com/vodanhson99-prog/RBS-chaoK/blob/71d6175393fb9a9e15b03d5650c1e83fa5cdc752/api/staff.mjs) phân biệt `sent`/`unconfirmed` trong staff nhưng gom `sent` và `printed` trong chỉ dấu công khai. Không lấy nhãn cũ làm chuẩn giao giấy. Tra cứu Argus gộp không có nguồn dùng được; hai nguồn hãng trên đã được đọc trực tiếp.
