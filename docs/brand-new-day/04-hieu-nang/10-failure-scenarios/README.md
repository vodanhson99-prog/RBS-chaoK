# Ma trận sự cố: giữ ảnh trước, phục hồi sau

## Phạm vi và bằng chứng

Quầy chạy tại chỗ: Svelte 5/Vite/TypeScript, camera MediaDevices, Canvas/Worker, Pixi 8/Rive theo nhu cầu; Go, SQLite và filesystem; staff qua SSE hoặc WebSocket/WebRTC; in Windows; QR qua tunnel. Đây là kiến trúc được chọn, **không chứng minh các cơ chế đề xuất dưới đây đã triển khai**. Chưa có thiết bị, phiên bản runtime, kết quả fault injection hoặc benchmark thực tế.

Đối chiếu mã cũ mốc `71d6175`: `api/bundle.mjs` kiểm tra session hết hạn sau khi nhận/ghi; `api/server.mjs` có ghi file tạm rồi rename cho một số dữ liệu; `api/print-image.ps1` ghi rõ exit 2 là chưa gọi `Print()`, lỗi khác mơ hồ. Không suy rộng rename thành giao dịch chung DB + ảnh + in, hoặc lệnh in thành giấy đã ra. [`hien-trang.md`](../../01-dinh-huong/hien-trang.md) ghi nguồn legacy và khoảng trống thiết bị.

## Bất biến dữ liệu đề xuất

- **Cách ly lượt:** ảnh, theme, QR, file xuất và job in gắn đúng ID lượt và phiên bản ảnh đã chốt; không hiển thị/tải/in ảnh lượt khác, kể cả sau retry hay khôi phục. QR hết hạn không trở thành đường truy cập ảnh khác.
- **Không mất, không báo thành công giả:** ảnh đã xác nhận lưu bền còn đọc được sau khởi động lại trong phạm vi lưu trữ cam kết; ảnh chưa lưu bền báo chưa an toàn. File dở dang không được công bố là thành phẩm; lỗi ghi/hết chỗ không thay thế bản tốt trước đó. Không hứa chống mọi hỏng ổ hoặc thảm họa khi chưa có backup kiểm chứng.
- **DB và file:** chỉ đánh dấu sẵn khi file đầy đủ, đúng phiên và đọc/kiểm tra được. Đề xuất staging, công bố file rồi ghi trạng thái, cùng quy trình đối soát file mồ côi và bản ghi thiếu file sau crash; trình tự cụ thể phụ thuộc filesystem, cơ chế flush và SQLite thực tế. SQLite transaction không bao gồm file ảnh ngoài DB. Không tự xóa dữ liệu không xác định khi đối soát.
- **Retry và in:** cùng yêu cầu có khóa định danh ổn định, kiểm tra trạng thái trước retry để không tạo nhiều kết quả/job logic. Với máy in vật lý không thể đảm bảo đúng một tờ khi đã gửi mà mất xác nhận: đánh dấu **không rõ**, đối soát giấy/hàng đợi với nhân viên trước khi in lại. Chỉ in lại sau xác nhận rõ ràng.
- **Quyền riêng tư:** không ghi URL QR/token/ảnh vào log; chỉ dùng ID nội bộ và dữ liệu thử được phép. Thời hạn truy cập, hạn giữ ảnh và xóa bản in là chính sách riêng; mất tunnel không tự xóa ảnh.

## Ma trận thử lỗi và cách xử lý

Mỗi hàng cần tái hiện trên dữ liệu thử, chọn thời điểm ngắt trước/trong/sau bước cam kết; ghi ID thử, cấu hình, thời điểm, trạng thái trước/sau, ảnh và job đối soát, log đã loại bí mật. Không gây mất điện thật trên dữ liệu sự kiện.

| Sự cố / nguyên nhân khả dĩ | Xử lý đề xuất; tác động khách | Đo và tiêu chí bác bỏ |
|---|---|---|
| Camera từ chối quyền, bận, rút dây, quá nhiệt hoặc ngừng frame | Ngừng đếm chụp, không dùng frame cũ; báo nhân viên, giữ ảnh đã chụp; chỉ mở lại sau thao tác/thiết bị sẵn sàng. Khách chờ hoặc chụp lại ảnh thiếu. | Ngắt trước/trong chụp; đo thời gian phát hiện/hồi phục, frame tuổi bao nhiêu, số thiết bị mở. **Sai** nếu ảnh cũ được chốt như ảnh mới hoặc mất ảnh trước đó. |
| GPU mất context, render/theme lỗi, Worker chết | Báo rõ và chuyển bản tĩnh hoặc đường render an toàn nếu đã kiểm chứng; giữ trạng thái lượt. Không mặc định fallback xuất được ảnh đúng. | Inject lỗi từng tầng; đo phục hồi, đối chiếu ảnh mẫu và theme. **Sai** nếu ảnh xuất sai nội dung, giao diện treo hoặc ảnh lượt trước lộ. |
| 100 lần đổi theme, tải theme trễ, response cũ về sau | Chỉ chấp nhận kết quả ứng với lựa chọn hiện hành; hủy/thu hồi tài nguyên phù hợp. Khách thấy đúng theme đã chọn. | Đảo thứ tự phản hồi, xem 100 lượt và RAM sau ổn định. **Sai** nếu theme cũ ghi đè hoặc tài nguyên tăng không dừng qua nhiều chu kỳ. |
| Export lỗi encode, Worker chết, hết RAM/đĩa hoặc bấm hai lần | Giữ bản gốc; hiển thị lỗi có thể xử lý; giới hạn đồng thời khi đo chứng minh cần; tránh công bố ảnh dở. Không tự giảm độ phân giải thành phẩm. | Dừng tại từng bước, tạo đĩa thử gần đầy, bấm lặp; so pixel/metadata, số file và bản ghi. **Sai** nếu báo sẵn với file thiếu hoặc mất bản gốc. |
| Tiến trình chết trong ghi file, DB commit hoặc mất điện | Khởi động đối soát trạng thái staging/file/DB; cách ly file mồ côi và báo nhân viên thay vì xóa ngay. Ảnh chỉ sẵn khi kiểm tra thành công. | Dùng dữ liệu thử; kill tại từng ranh giới, mô phỏng lỗi I/O, kiểm tra DB và file sau restart. **Sai** nếu ảnh từng báo lưu bền không đọc được, hoặc DB trỏ file dở. Mất điện thật chỉ thử trên máy và dữ liệu riêng, có người phụ trách. |
| SQLite bận/khóa, hỏng DB hoặc ổ đầy | Chặn xác nhận thành công, cho nhân viên biết; retry có giới hạn và chỉ khi xác định an toàn; cách ly/quy trình khôi phục từ bản sao đã kiểm tra. Khách không bị nhận ảnh sai. | Đo thời gian chờ, tỷ lệ lỗi, kiểm tra restore và ảnh liên kết. **Sai** nếu retry tạo trùng hoặc phục hồi báo thành công nhưng thiếu ảnh. Không đoán nguyên nhân từ một lỗi chung. |
| In hết giấy, offline, driver/spooler lỗi hoặc timeout sau gửi | Phân biệt chưa gửi, đã gửi và **không rõ**; giữ ảnh, thông báo nhân viên, kiểm tra hàng và giấy trước thao tác in lại. Khách biết ảnh an toàn dù phải chờ giấy. | Ngắt trước gửi, sau gửi và lúc in; so job ID, spooler và số tờ thật. **Sai** nếu timeout tự in thêm hoặc thông báo đã in chỉ dựa vào gửi. |
| QR hết hạn, tunnel hoặc internet mất, điện thoại không tải được | Giữ ảnh cục bộ; nói rõ link ngoài tạm lỗi/hết hạn, cho nhân viên lựa chọn giao ảnh được phép theo quy trình. Khôi phục tunnel không tự kéo dài thời hạn. | Kiểm tra LAN/internet tách biệt, quét bằng điện thoại ngoài LAN trước/trong/sau; đo thời gian hồi phục và đúng ảnh. **Sai** nếu trả ảnh người khác hoặc báo tải thành công khi không thể tải. |
| Nhiều điện thoại quét/tải, nhân viên xem cùng lúc, mạng chập chờn | Giới hạn công việc/băng thông khi có bằng chứng quá tải; ưu tiên chụp và giữ ảnh; thông báo chờ thay vì vô hạn. | 1/5/10 lượt tải, staff 0/1/2, ngắt/kết nối lại; đo p95, lỗi, đúng phiên và tài nguyên. **Sai** nếu chéo ảnh, nhân bản job hoặc preview không thể dùng mà không báo. |
| Mất điện/máy khởi động lại, 8 giờ nóng hoặc cạn tài nguyên | Ngưng nhận lượt khi không bảo đảm, khôi phục qua kiểm tra DB/file và đối soát in; không hứa phục hồi ảnh chưa lưu. | Soak 8 giờ trên thiết bị thật, ghi RAM, handles, nhiệt, lỗi và trạng thái từng giờ; sau restart đối soát. **Sai** nếu mất ảnh đã xác nhận bền hoặc rò liên tục gây dừng quầy. |
| Staff mất WebRTC/SSE/WS hay kết nối lại | Màn quầy độc lập tiếp tục nếu thiết bị/quyền cho phép; báo nhân viên trạng thái cũ, đồng bộ lại có kiểm tra phiên. | Ngắt riêng staff/LAN/WAN ở mỗi giai đoạn; đo độ trễ hồi phục. **Sai** nếu thao tác cũ tác động lượt mới hoặc ảnh staff nhầm phiên. |

## Lựa chọn và đánh đổi

Ưu tiên dừng an toàn, giữ bản gốc, đối soát thủ công khi trạng thái vật lý không xác định; tradeoff là nhân viên phải xử lý và khách chờ. Retry tự động chỉ hợp với thao tác chứng minh có thể lặp an toàn; không dùng với lệnh in mơ hồ. Fallback tĩnh có thể giảm giật nhưng không áp dụng nếu không thể bảo đảm bố cục và chất lượng xuất. Backup/restore cần chính sách riêng, kiểm tra được trên bản sao; không phải lý do xóa staging hoặc dữ liệu sự kiện tùy tiện.

Tiêu chí phát hành đề xuất: không có vi phạm bất biến trong toàn bộ ca đã thử, mọi ca không thử được đánh dấu rủi ro và người chịu trách nhiệm; thời gian phát hiện/phục hồi và tỷ lệ lỗi được ghi theo [kế hoạch benchmark](../09-benchmark/README.md), không thay bằng ngưỡng bịa. Không có lỗi trong một tập mẫu không chứng minh không còn lỗi.

## Nguồn chính và giới hạn

- [SQLite Atomic Commit](https://www.sqlite.org/atomiccommit.html): transaction nguyên tử theo giả định hệ điều hành/thiết bị; bài mô tả rollback mode, WAL dùng cơ chế khác. Hỗ trợ bất biến trong DB, **không** bảo đảm file ngoài DB hoặc flush phần cứng thực tế. Phiên bản SQLite và journal mode triển khai chưa biết; phải kiểm chứng thực tế.
- [Microsoft: printer queue offline](https://learn.microsoft.com/en-us/troubleshoot/windows-server/printing/new-printer-status-is-offline): ví dụ hàng đợi có thể báo offline trong tình huống cụ thể; không chứng minh mọi trường hợp offline cùng nguyên nhân hay job đã in. Bản Windows/driver tại sự kiện chưa biết.
- [MDN PerformanceLongTaskTiming](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceLongTaskTiming): quan sát tác vụ UI ≥50 ms nếu browser hỗ trợ; không xác định đầy đủ nguyên nhân giật. Context7 `/mdn/content` xác nhận API này có giới hạn; browser/version thực tế chưa biết.
- Argus tìm nguồn in được Microsoft Learn nhưng một số engine không phản hồi; truy vấn browser không có nguồn dùng được. Các đề xuất phục hồi, định danh, ưu tiên và bất biến là thiết kế cần triển khai và kiểm chứng tại RBS, không phải kết quả quan sát hay cam kết của các nguồn.
