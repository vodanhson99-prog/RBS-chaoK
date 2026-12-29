# Xử lý ảnh: từ khung camera đến bản in

## Vấn đề và hiện trạng

Mục tiêu là lấy ảnh đúng khoảnh khắc, chỉnh crop, ghép khung/sticker, xuất dải và story mà không làm giao diện đứng hoặc mất ảnh đã duyệt. Không có số đo thiết bị, trình duyệt hay thời gian xử lý RBS; mọi ngưỡng dưới đây là **đề xuất thử nghiệm**, không phải kết quả benchmark.

Đọc mã cũ: `web/src/pages/Booth.tsx` trong `snap` sao chép frame đã xử lý vào canvas nguồn, vẽ sticker lên nguồn rồi gọi `renderCrop(...).toDataURL('image/jpeg', 0.55)` làm thumbnail; ảnh cũ chỉ thay sau khi các bước thành công. `finishUpload` tạo toàn bộ canvas crop cùng lúc trước khi ghép. `web/src/lib/crop.ts` tạo canvas mới kích thước crop; thumbnail do đó không mặc định nhỏ. `web/src/lib/photoPack.ts` tạo story 1080×1920, mã hóa story và từng ảnh JPEG tuần tự, nhưng giữ các Blob cho đến khi gửi một body; giới hạn hiện hữu là 3 MiB/file và 12 MiB/gói, không phải giới hạn của thiết kế mới. `web/src/components/PickupStickers.tsx` mở ảnh thành canvas rồi xuất JPEG; mỗi vòng xuất lại từ JPEG có thể giảm chất lượng. Chi phí thực tế chưa đo.

## Đường xử lý đề xuất

1. Đảm bảo video có frame hợp lệ, chụp một lần với crop, mirror nhất quán preview và ảnh thật. Lưu nguồn hoặc bản trung gian có chất lượng phù hợp; không dùng thumbnail làm nguồn in. Giữ ảnh cũ đến khi ảnh chụp lại được xác nhận thành công.
2. Giữ crop và vị trí, góc, kích thước sticker dưới dạng dữ liệu riêng, không đóng dấu cố định ngay vào nguồn. Render từ nguồn với phép biến đổi thống nhất; thứ tự vẽ, layer, font và alpha phải giống preview và đầu ra. Ảnh in không giảm độ phân giải theo DPR trang trí.
3. Tạo thumbnail thực sự nhỏ: đề xuất cạnh dài tối đa 320 px, giữ tỷ lệ; chất lượng do thử ảnh quyết định. Dùng Blob/object URL thay data URL dài khi phù hợp; thay URL sau khi UI chuyển sang URL mới, revoke khi không còn dùng, kể cả hủy hoặc đổi lượt. Không revoke ngay sau load nếu người dùng vẫn cần lưu/mở ảnh. Không log nội dung ảnh.
4. Với 2, 4 hoặc 6 ảnh: dựng từng ô vào canvas đầu ra, giải phóng ảnh giải mã tạm sau mỗi ô; không cần giữ toàn bộ crop canvas. Story được dựng từ thành phẩm đã duyệt, fit không cắt mặt; nếu xuất riêng từng ảnh, xử lý từng ảnh theo thứ tự, có backpressure. Bảo toàn thứ tự và dữ liệu nguồn khi lỗi; xuất story tùy chọn không chặn bản in chính.
5. Encode JPEG từ canvas tổng hợp một lần cho mỗi sản phẩm cuối; PNG cho artwork alpha, WebP/AVIF chỉ khi đầu nhận đã kiểm chứng. Chất lượng JPEG khởi điểm thử 0,90–0,95, không coi thông số bằng nhau giữa encoder hoặc là cam kết chất lượng. Nếu tệp vượt giới hạn thực, thông báo và điều chỉnh từ nguồn, không nén lặp trên JPEG cũ. Chất lượng in phụ thuộc pixel, màu và in thử thực tế, không phải metadata DPI.

Canvas không tự bảo đảm loại ảnh yêu cầu: `toBlob()` có thể trả null; `OffscreenCanvas.convertToBlob()` có thể reject và dùng PNG nếu loại không hỗ trợ. Kiểm tra `blob.type`, kích thước và quyền origin-clean; không đổi đuôi PNG thành `.jpg`. Trước khi dùng ảnh từ nguồn khác phải xác minh CORS/origin-clean. Nguồn: [HTMLCanvasElement.toBlob](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob), [OffscreenCanvas.convertToBlob](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas/convertToBlob).

## Main thread hay Worker

Ưu tiên Canvas 2D bản đơn giản nếu đủ mượt. Nếu trace cho thấy ghép/encode gây nghẽn giao diện, thử OffscreenCanvas riêng trong Worker, giới hạn đề xuất một job ghép/xuất đồng thời và hàng đợi hữu hạn; đo cả thời gian tạo frame, chuyển, decode, render và encode. Không giả định Worker giảm tổng thời gian hay làm DOM video chạy trong Worker. Nếu thiếu API/khởi tạo Worker lỗi, dùng Canvas main thread theo từng tác vụ nhỏ và báo đang xử lý; vẫn cho hủy và giữ ảnh đã duyệt. Canvas hiển thị được chuyển qua `transferControlToOffscreen()` phải chuyển trước khi lấy context và chỉ một lần; không bắt buộc chuyển canvas UI. [MDN](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/transferControlToOffscreen).

Định rõ một chủ sở hữu cho từng `ImageBitmap`/`VideoFrame` khi transfer: gửi kèm transfer list; bên gửi không dùng đối tượng đã chuyển, bên nhận đóng sau khi dùng hoặc bỏ, kể cả lỗi/hủy. Không đóng khi bên nhận vẫn đang sử dụng; `transferFromImageBitmap` tiêu thụ quyền bitmap. [ImageBitmap.close](https://developer.mozilla.org/en-US/docs/Web/API/ImageBitmap/close), [VideoFrame.close](https://developer.mozilla.org/en-US/docs/Web/API/VideoFrame/close), [transferable objects](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects). Chỉ đưa `VideoFrame` vào thiết kế khi trình duyệt booth hỗ trợ và đo được lợi ích; phương án chụp Canvas vẫn tồn tại.

## Định dạng và metadata

JPEG phù hợp ảnh chụp không cần alpha, nhưng là lossy; WebP có thể hỗ trợ alpha, AVIF có thể tiết kiệm byte nhưng tốc độ encode/decode và tương thích phải đo trên máy và thiết bị nhận. Hỗ trợ hiển thị không chứng minh hỗ trợ encode Canvas; thử tạo Blob và xác nhận MIME, đọc lại trên app đích. Không thêm encoder AVIF hay thư viện chỉ vì file nhỏ hơn. PNG lớn hơn trong nhiều cảnh ảnh chụp nhưng hữu ích cho layer trong suốt.

Frame video/canvas là pixel, không phải file ảnh gốc EXIF. Với ảnh nhập từ file trong tương lai, xác định decoder đã áp orientation EXIF hay chưa trước khi xoay, kiểm tra đủ tám orientation, tránh xoay hai lần; không hứa metadata được xóa nếu chưa kiểm tra file. Bỏ GPS và metadata nhận diện không cần thiết theo chính sách riêng tư. [createImageBitmap orientation](https://developer.mozilla.org/en-US/docs/Web/API/Window/createImageBitmap).

## Đo, điều kiện bác bỏ và tác động khách

Dùng cùng cảnh thử không có dữ liệu học sinh, camera, máy Windows yếu nhất, phiên bản trình duyệt, kích thước khung, số sticker và 2/4/6 ảnh; đo cold/warm và máy nóng. Ghi p50/p95 từ bấm chụp đến phản hồi, đến ảnh xem lại, đến JPEG sẵn sàng; long task, dropped frame, kích thước Blob, đỉnh RAM/GPU và kết quả in, kèm số lỗi/hủy. So sánh Canvas main thread với Worker, JPEG/WebP/AVIF và số ảnh như nhau; ghi số lần lặp và khoảng phân tán, không đưa ảnh vào log.

Bác bỏ Worker nếu p95 tương tác không cải thiện đáng kể hoặc tổng thời gian/đỉnh RAM tăng vượt ngân sách thử; bác bỏ thumbnail 320 px nếu khách không nhận ra nét/crop hoặc khuôn mặt; bác bỏ codec nếu app nhận lỗi, màu sai hoặc thời gian chờ vượt giới hạn vận hành. Ngưỡng thời gian và ngân sách RAM cần chốt sau đo và in thử, không giả định con số đạt được. Khi xuất lỗi, hiển thị lý do, cho thử lại hoặc quay về ảnh tĩnh, không báo thành công giả, không xóa ảnh đã chọn.

## Nguồn và giới hạn chứng cứ

Các trang MDN trên là tài liệu API web đang công bố, không khóa phiên bản trình duyệt; cần kiểm tra bản Chromium/Windows được triển khai và các máy điện thoại nhận. Nguồn hỗ trợ ngữ nghĩa API, **không** chứng minh hiệu năng RBS. Argus tìm kiếm không trả nguồn hữu dụng và báo lỗi một phần engine; đã đối chiếu trực tiếp tài liệu MDN. Không có benchmark, đo phần cứng, chất lượng in hay xác nhận codec trên máy booth.
