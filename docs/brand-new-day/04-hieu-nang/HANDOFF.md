# HANDOFF · Session 02: web performance, camera và motion

**Phạm vi:** nghiên cứu cho bản viết lại booth local tại trường trên `minhmice-brand-new-day`. Stack giữ nguyên. Mã legacy chỉ dùng để đối chiếu. Không có bản triển khai mới, prototype, benchmark hoặc số thực nghiệm trong session này.

## Đề xuất mang sang session sau

| Điều cần giữ | Hệ quả cho người nhận bàn giao |
|---|---|
| Preview là `<video>` trực tiếp; theme không sao chép frame để trang trí | Thiết kế overlay độc lập với video. Kiểm thử đồng nhất crop, mirror và vùng an toàn bằng ảnh có chữ, không chỉ mặt người. |
| Lấy frame mới đúng nguồn, trước mã hóa và trình diễn shutter | Đếm theo thời gian, không phụ thuộc FPS. Ẩn tab, ngủ hoặc camera lỗi thì hủy lần đếm chưa chụp; giữ ảnh cũ và yêu cầu khách bắt đầu lại. |
| Ảnh chụp, trang trí và suy luận có ngân sách riêng | Theme có bản tĩnh đầy đủ; AI tắt mặc định và không nằm trên đường bắt buộc. Giảm tải không thay ảnh cuối. |
| Theme tải theo nhu cầu, có quyền sở hữu và cleanup | Designer nộp thumbnail, bản tĩnh, manifest bản phát hành, khung đầu ra độc lập, vòng đời hiệu ứng và điều kiện bỏ từng lớp. Bản đã duyệt giữ phiên bản. |
| Local-first, ảnh được công bố nhất quán, hàng đợi có giới hạn | Thiết kế giao diện khác nhau cho chưa lưu, đã lưu local, tải ngoài mạng chưa được, lệnh in đã gửi và đã nhận giấy. Không phát QR thành công sớm hay tự in lại khi chưa chắc. |

[Performance contract](performance-contract.md) là nguồn tổng hợp ngân sách **đề xuất**, không phải cam kết: shell local lạnh ≤1,5 s và ấm ≤600 ms; JS lõi ≤150 KiB nén; phản hồi thao tác ≤100 ms; Balanced ≤30 FPS trang trí; tỷ lệ dropped frame preview không tăng quá 2 điểm % so với video-only; một export đang chạy. Các số này để thiết kế và đặt giả thuyết, không dùng thay baseline. Ngưỡng chụp là thời điểm ứng dụng chấp nhận frame, không đo độ trễ màn trập hay độ trễ cảm biến–màn hình.

## Điều đối chiếu được trong mã trước khi viết lại

- [capture.ts](https://github.com/vodanhson99-prog/RBS-chaoK/blob/71d6175393fb9a9e15b03d5650c1e83fa5cdc752/web/src/lib/capture.ts) đặt lại canvas làm việc/overlay trên vòng rAF, vẽ frame lật và phát hiện tay đồng bộ. [Booth.tsx](https://github.com/vodanhson99-prog/RBS-chaoK/blob/71d6175393fb9a9e15b03d5650c1e83fa5cdc752/web/src/pages/Booth.tsx) lại vẽ lên overlay, chụp từ frame của vòng đó và tạo thumbnail data URL. Không dùng đường này làm mặc định; chưa đo mức tác động riêng của từng bước.
- [arcade.css](https://github.com/vodanhson99-prog/RBS-chaoK/blob/71d6175393fb9a9e15b03d5650c1e83fa5cdc752/web/src/arcade.css) và [tet-backdrop.css](https://github.com/vodanhson99-prog/RBS-chaoK/blob/71d6175393fb9a9e15b03d5650c1e83fa5cdc752/web/src/tet-backdrop.css) có keyframe lặp; đây là các ví dụ để so trạng thái tĩnh/động, không phải bằng chứng chạy trên GPU hay gây drop.
- [photoPack.ts](https://github.com/vodanhson99-prog/RBS-chaoK/blob/71d6175393fb9a9e15b03d5650c1e83fa5cdc752/web/src/lib/photoPack.ts) tạo canvas story 1080×1920 và mã hóa từng ảnh đã chọn; dung lượng bundle không đại diện cho bộ nhớ của các canvas, ảnh giải mã hay GPU. [staffLiveMedia.ts](https://github.com/vodanhson99-prog/RBS-chaoK/blob/71d6175393fb9a9e15b03d5650c1e83fa5cdc752/web/src/lib/staffLiveMedia.ts) thử tối đa 15 FPS và scale độ cao về khoảng 480 px; lỗi cấu hình sender bị bỏ qua nên phải đo đầu ra thực nếu giữ staff live.
- [server.mjs](https://github.com/vodanhson99-prog/RBS-chaoK/blob/71d6175393fb9a9e15b03d5650c1e83fa5cdc752/api/server.mjs) sweep phiên khi ghi mới và có tệp tạm dùng rename; [staff.mjs](https://github.com/vodanhson99-prog/RBS-chaoK/blob/71d6175393fb9a9e15b03d5650c1e83fa5cdc752/api/staff.mjs) là đường lưu job in. Không suy ra cùng cơ chế bảo đảm nhất quán giữa ảnh/DB của Go, hay xác nhận giấy đã ra.

## Phần cứng và điều chưa đo

- **Laptop booth:** chưa chốt máy yếu nhất, CPU/GPU/RAM, OS/browser, độ phân giải màn, driver/power mode, trạng thái nhiệt và nguồn điện. Chưa đo CPU/RSS/GPU, điện năng, cold/warm, độ trễ thao tác, 100 lần đổi theme, 8 giờ hay tải phối hợp.
- **Camera:** ghi model/firmware, cổng/cáp/driver, độ phân giải nguồn, `getSettings()`, kích thước video, cadence, chất lượng thật trong ánh sáng quầy và thời gian mất Live View. [Nikon Webcam Utility 1.1.1 Windows](https://downloadcenter.nikonimglib.com/en/download/sw/220.html) công bố 1024×768, khoảng 10–15 FPS tối đa với cấu hình tài liệu; không ngoại suy 1080p/60 FPS hoặc mọi model. Nếu khung video không đủ cho in, xác nhận model và [Nikon SDK](https://sdk.nikonimaging.com/apply/) trước khi quyết định điều khiển ảnh gốc; không tự thay stack hoặc hứa hỗ trợ trước.
- **In/mạng/lưu trữ:** chốt model Canon, khổ, driver Windows, thời gian gửi và ra giấy thật; đo dung lượng theo ảnh đại diện, đĩa và chính sách giữ tệp. Xác nhận tách quyền staff/booth/khách, luồng QR 4G qua tunnel và nhận lại khi mất Internet. Không dùng thời hạn legacy cho mọi loại bản sao.

## Tài liệu để tiếp tục

| Người nhận | Đọc trước |
|---|---|
| Theme và trải nghiệm | [Render](01-browser-rendering/README.md), [motion](02-motion-engine/README.md), [theme assets](06-theme-assets/README.md), [adaptive](07-adaptive-performance/README.md) |
| Camera và pipeline ảnh | [Camera](03-camera/README.md), [xử lý ảnh](04-image-processing/README.md), [bộ nhớ](05-memory/README.md) |
| Backend và vận hành | [Backend](08-backend/README.md), [tình huống lỗi](10-failure-scenarios/README.md), [phiếu sự kiện](../06-van-hanh/kiem-tra-su-kien.md) |
| QA | [Session 04: Kiểm chứng camera và motion](session-04-kiem-chung-camera-va-motion.md) để phân biệt khung đứng, khung bị bỏ và callback muộn; [benchmark](09-benchmark/README.md) để chạy từ video-only đến tải kết hợp, với cùng chất lượng ảnh. Xin duyệt trước nếu cần prototype benchmark; chưa có số đo để điền. |

**Bằng chứng:** dùng tài liệu gốc theo từng chủ đề; thông số API/nhà sản xuất chỉ chứng minh khả năng hoặc giới hạn công bố. Argus có truy vấn thiếu nguồn do engine không phản hồi; Context7 trả hướng dẫn Vite về phụ thuộc build và `modulepreload`, đối chiếu trong contract. Không dùng kết quả discovery hoặc số lý thuyết thay dữ liệu đo tại booth.
