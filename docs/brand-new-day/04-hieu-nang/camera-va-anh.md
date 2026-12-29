# Camera, khung hình và chất lượng ảnh photobooth

## Phạm vi và quyết định

Photobooth chạy trên laptop của câu lạc bộ, lấy hình từ camera gắn vào máy; máy Windows in ảnh và điện thoại nhận ảnh bằng QR là các công đoạn khác. Không thiết kế đây thành nền tảng selfie từ xa. Các đề xuất dưới đây là giả thuyết kỹ thuật cần đo trên đúng laptop, camera và trình duyệt sự kiện, không phải kết quả benchmark.

Ưu tiên **video trực tiếp để xem trước**, lớp hướng dẫn riêng và chỉ tạo ảnh tĩnh khi chụp. Nhận diện tay là tùy chọn **tắt mặc định**; nút Chụp/Start, bàn phím và hỗ trợ nhân viên vẫn hoàn thành toàn bộ lượt. Lưu ảnh hay tải ảnh lên chỉ diễn ra theo thao tác và thông báo rõ ràng, không suy ra sự đồng ý lưu từ việc cấp quyền camera. Không gửi khung hình xem trước hoặc landmark ra mạng chỉ để chạy giao diện.

## Đối chiếu mã hiện tại

- `web/src/lib/capture.ts` yêu cầu video lý tưởng 1920×1080, 16:9, không âm thanh; chọn nguồn theo ID chính xác khi có, và có nhánh thử lại nguồn mặc định nếu không chọn nghiêm ngặt. Đây là **mong muốn**, không bảo đảm camera thực phát 1080p. `snapshotMirrored` vẽ ảnh lật vào canvas; không nên giả định hàm này chính là đường chụp đang được Booth dùng.
- `runCaptureLoop` tạo hand landmarker rồi dùng `requestAnimationFrame`: mỗi vòng đặt lại kích thước canvas làm việc, vẽ video lật, chạy `detectForVideo` đồng bộ, đặt lại kích thước overlay rồi gọi `onFrame`. Điều này làm cả hiển thị lẫn xử lý tay phụ thuộc vòng JS và có thể xử lý lại cùng khung hình; chi phí thực tế cần đo, không suy đoán định lượng.
- `web/src/pages/Booth.tsx` vẽ frame đã lật lên overlay, vẽ mask và giao diện; tới hạn đếm ngược thì `snap` sao chép frame vào canvas ảnh, thêm sticker và tạo thumbnail JPEG. Do đó đường chụp hiện tại dùng frame đã lật từ vòng xử lý, không phải ảnh gốc camera độ phân giải đầy đủ được bảo đảm. `gestureEnabled` hiện khởi tạo và đặt lại là `true`; yêu cầu tắt mặc định của bản viết lại là thay đổi hành vi có chủ ý. Vòng landmarker hiện vẫn được khởi tạo trước khi có frame, kể cả khi cử chỉ bị tạm dừng.
- Booth đã xử lý `devicechange`, track `ended`, hủy đếm và giải phóng stream trong một số đường lỗi; cần giữ các bảo đảm đó khi tách preview khỏi vòng nhận diện. Không coi quan sát mã này là bằng chứng rằng mọi tình huống tab bị ẩn hoặc đổi thiết bị đã được xử lý đầy đủ.

## Luồng xem trước và chụp

1. Sau khi người tham gia chủ động bắt đầu, yêu cầu quyền camera trong ngữ cảnh an toàn; hiển thị trạng thái đang xin quyền và cho phép hủy giao diện. Promise xin quyền có thể chưa hoàn tất nếu người dùng bỏ qua hộp thoại. Khi kết quả cũ về sau một lần hủy hoặc đổi nguồn, dừng ngay các track của stream cũ; không gắn lại stream đó vào phiên mới. [MDN: getUserMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia).
2. Hiển thị `<video>` trực tiếp, lật ngang bằng trình bày nếu muốn có cảm giác như gương; đặt mask, chữ, đồng hồ và sticker trong lớp riêng, đồng bộ crop và tỷ lệ với video. Lật CSS chỉ đổi cách hiển thị, **không** tự lật pixel khi vẽ video vào canvas. Kiểm tra trên máy thực tế: video trực tiếp là lựa chọn để thử trước, không bảo đảm luôn nhanh hơn canvas ở mọi trình duyệt/GPU.
3. Sau khi video có frame hợp lệ và kích thước khác 0, mới cho chụp. Đến thời điểm chụp, lấy một frame hiện hành vào canvas độc lập, áp dụng đúng crop, phép lật và sticker theo chính sách ảnh; giữ ảnh cũ cho đến khi thay thế thành công. Không dùng thumbnail nén làm ảnh nguồn để in.
4. Xem lại, chụp lại và xác nhận trước khi lưu/chia sẻ. Thời điểm nhân viên in và gửi ảnh theo luồng sự kiện phải được giải thích riêng; cho phép hủy, xóa lượt theo chính sách sự kiện, đặc biệt với học sinh vị thành niên.

**Gương là lựa chọn sản phẩm:** đề xuất preview như gương, ảnh lưu mặc định cũng như preview để tránh bất ngờ; hiện rõ lựa chọn lật/không lật trước khi xác nhận. Ảnh không lật giúp chữ trên áo đọc đúng nhưng khác preview; nếu chọn cách đó phải báo trước và hiển thị kết quả chính xác. Lật lớp camera một lần, không lật ngược chữ, khung thương hiệu hoặc sticker; crop và tọa độ sticker phải quy đổi cùng hệ tọa độ. Kiểm tra bằng bảng chữ và vật không đối xứng, không chỉ nhìn khuôn mặt.

## Nguồn camera và kích thước thật

`ideal` chỉ là ưu tiên; sau khi có stream đọc `track.getSettings()` để biết cấu hình đang áp dụng, và `video.videoWidth`/`video.videoHeight` sau khi có dữ liệu để biết kích thước dùng vẽ. Đối chiếu cả hai vì không nên suy ra frame đang vẽ chỉ từ constraint. `getConstraints()` là yêu cầu, không phải kết quả; [MDN giải thích constraints, capabilities, settings](https://developer.mozilla.org/en-US/docs/Web/API/Media_Capture_and_Streams_API/Constraints). ID `exact` có thể thất bại nếu rút camera hoặc nguồn không đáp ứng; lựa chọn nguồn do nhân viên chỉ định không được âm thầm chuyển sang webcam khác. Nói rõ lỗi và cho chọn lại. Phân biệt quyền bị từ chối, thiết bị không có, thiết bị bận và ràng buộc không khả thi theo [MDN getUserMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia).

Giới hạn kích thước canvas theo độ phân giải nguồn và kích thước bản in thực cần, không phóng đại ảo thành chi tiết mới. Ví dụ một buffer RGBA 1920×1080 chiếm khoảng 7,9 MiB chưa tính bản sao, GPU, ảnh mã hóa và các canvas khác; bốn buffer cùng cỡ đã khoảng 31,6 MiB. Chỉ thay `width`/`height` khi kích thước thực sự đổi, vì thay kích thước reset canvas/context. Đặt trần số ảnh của một lượt theo số ô khung, trần pixel và bộ nhớ theo máy đã thử; khi vượt hoặc encode thất bại, thông báo và giữ ảnh đã chụp. Không tồn tại một ngưỡng canvas tối đa an toàn chung cho mọi máy/trình duyệt.

## Đồng bộ frame và giới hạn công việc

Preview trực tiếp không cần vòng canvas cho từng frame. Nếu cần phân tích tay hoặc đồng bộ overlay theo video, ưu tiên `requestVideoFrameCallback` (rVFC) khi có: callback theo frame được gửi tới compositor, tối đa theo nhịp thấp hơn giữa video và nhịp vẽ; callback chạy trên main thread, có thể trễ một lần v-sync và không bảo đảm đồng bộ hoàn hảo. `mediaTime` là thời gian media, `presentedFrames` hỗ trợ nhận biết frame bỏ lỡ giữa các callback, còn `expectedDisplayTime` dùng để ước lượng thời điểm hiển thị. Không diễn giải chênh lệch `presentedFrames` là tổng số frame camera bị mất ở mọi tầng. [MDN: requestVideoFrameCallback](https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback).

Nếu không có rVFC, dùng `requestAnimationFrame` khi tab hiện và video có dữ liệu; chỉ phân tích khi `currentTime` thay đổi và đủ khoảng thời gian tối thiểu. Đây là fallback xấp xỉ, không bảo đảm nhận đủ từng frame. Hủy callback tương ứng khi đổi nguồn, ẩn tab hoặc rời màn hình; khởi tạo lại mốc thời gian khi quay lại. Không dùng bộ đếm callback làm đồng hồ đếm ngược: đếm từ thời gian đơn điệu, nhưng hủy hoặc yêu cầu bắt đầu lại nếu tab bị ẩn để không chụp bất ngờ khi trở lại.

Với nhận diện tay bật tùy chọn, áp dụng **latest-frame-wins**: tối đa một tác vụ phân tích đang chạy; khi bận, bỏ frame mới hoặc chỉ giữ một frame chờ mới nhất và giải phóng frame chờ cũ. Không tích hàng đợi frame lịch sử. Chặn kết quả cũ bằng mã thế hệ phiên/thiết bị; kết quả đến sau khi đổi camera không được kích hoạt chụp. Tách đường chụp khỏi tốc độ phân tích: nút chụp và preview vẫn hoạt động khi nhận diện chậm hoặc không tải được. Mức lấy mẫu, độ phân giải phân tích và thời gian giữ cử chỉ là tham số cần thử với người thật và đo sai kích hoạt; không tự công bố một FPS là đủ.

## Worker, OffscreenCanvas và quyền sở hữu buffer

Chỉ chuyển công việc nặng sang Worker sau khi đo thấy nghẽn main thread. [MDN OffscreenCanvas](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas) mô tả canvas có thể dùng trong Worker và là transferable; điều đó không chứng minh toàn bộ pipeline camera hay mô hình tay tự chạy ngoài main thread, hoặc luôn giảm thời gian tổng. Video DOM vẫn thuộc main thread; cần cơ chế chuyển frame tương thích và đo cả chi phí tạo/chuyển/đóng frame, vẽ, encode và bộ nhớ.

- Nếu chuyển quyền điều khiển canvas hiển thị bằng `transferControlToOffscreen()`, thực hiện trước khi lấy context và chỉ một lần cho canvas đó; thao tác sai gây `InvalidStateError` ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/transferControlToOffscreen)). Một canvas offscreen riêng để xử lý ảnh là lựa chọn khác, không bắt buộc chuyển canvas UI.
- Với transferable, bên gửi không tiếp tục sử dụng đối tượng đã chuyển quyền; xác định rõ bên nào sở hữu từng frame và khi nào hoàn tất. Đóng `ImageBitmap` hoặc `VideoFrame` ở bên đang sở hữu sau khi dùng hay bỏ; không đóng trước lúc bên nhận hoàn tất. Nếu dùng `transferFromImageBitmap`, quyền sở hữu bitmap được chuyển cho canvas nhận; không đóng hoặc tái sử dụng như còn thuộc ứng dụng. [MDN OffscreenCanvas](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas) mô tả đường bitmap này.
- Mọi đường hủy, thay frame chờ, lỗi Worker, đổi camera và kết thúc phiên phải giải phóng frame đang sở hữu, bỏ kết quả cũ, dừng Worker khi không còn cần. Không giữ hàng đợi không giới hạn. Khi thiếu API hoặc Worker/model không hoạt động, quay lại preview video + chụp nút; không âm thầm mất ảnh.

Không hứa zero-copy toàn tuyến: chuyển quyền một đối tượng không chứng minh decoder, chuyển pixel, GPU hay encoder không sao chép. Chỉ nhận phương án Worker nếu đo tổng thể tốt hơn hoặc giảm nghẽn tương tác mà không tăng đáng kể độ trễ, nhiệt hay lỗi.

## Chất lượng ảnh, metadata và bản in

Ảnh chụp từ video là pixel của luồng video đã thương lượng, không mặc định là file gốc hay ảnh tĩnh độ phân giải cảm biến của máy ảnh. Không hứa 1080p hoặc chất lượng máy ảnh chuyên dụng nếu webcam utility chỉ xuất thấp hơn. Giữ bản nguồn canvas chưa nén trong lượt chỉnh sửa, crop từ nguồn, ghép khung/sticker rồi mã hóa JPEG một lần cho đầu ra; thumbnail nhỏ chỉ phục vụ xem lại. [MDN `toBlob`](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob) mô tả tham số chất lượng từ 0 đến 1, định dạng và trường hợp callback nhận `null`; giá trị chất lượng không tương đương thang chất lượng cố định giữa các encoder. Nếu file cuối vượt giới hạn, báo rõ và chọn kích thước/chất lượng dựa trên bản in thử, không lặp nén nhiều lần trên JPEG đã nén.

Pixel từ video/canvas không phải bản gốc có EXIF của máy ảnh: không dựa vào nó để giữ orientation, thời gian hay metadata khác. Nếu sau này cho nhập file ảnh, xử lý orientation theo đường decode thực tế, tránh xoay hai lần; kiểm tra metadata đầu ra thay vì hứa mọi tag luôn bị xóa. Không đưa GPS hay metadata nhận diện không cần thiết vào ảnh chia sẻ. Kiểm tra màu, ánh sáng, vùng cắt và độ nét trên máy in thật, đặc biệt chữ và mặt ở rìa; độ phân giải pixel và kích thước in quyết định mức chi tiết, thông số DPI metadata không tạo thêm pixel.

## Gián đoạn và riêng tư

- Tab ẩn, laptop ngủ hoặc thiết bị bị rút: hủy countdown, khóa Chụp khi chưa có frame mới, thông báo rõ. Chính sách đề xuất cho khu vực công cộng là dừng camera khi tab ẩn/rời booth; nếu muốn giữ camera phải thông báo và kiểm thử, không nhầm ẩn video với dừng thu. Khi trở lại, chỉ mở lại theo thao tác rõ ràng, kiểm tra quyền, `readyState`, kích thước và frame mới trước khi cho chụp.
- Khi đổi camera: vô hiệu hóa chụp, hủy countdown và callback cũ, dừng track cũ, bỏ kết quả Worker cũ; mở nguồn mới, đợi frame mới, rồi mới bật chụp. Trình tự có thể cần giải phóng nguồn cũ trước do giới hạn phần cứng. Nếu mở thất bại, hiển thị lựa chọn thử lại; không dùng frame cuối của nguồn cũ làm ảnh mới.
- Quyền camera chỉ cho phép truy cập luồng tại thiết bị; nó không đồng nghĩa đồng ý chụp, lưu, tải lên hoặc phát cho nhân viên từ xa. Hiển thị chỉ báo đang xem, giải thích ai nhìn thấy màn hình đặt nơi công cộng, có tùy chọn rời/hủy. Không ghi log pixel, thumbnail hay landmark; không giữ frame chờ sau kết thúc phiên. Ảnh đã xác nhận tuân theo chính sách lưu/xóa và đồng ý phù hợp với nhà trường; không khẳng định việc tắt preview sẽ xóa ảnh đã tải lên hay máy in đã nhận.
- WebRTC cho nhân viên nếu được bật là kênh riêng có sự đồng ý, chỉ rõ ai xem, khi nào phát và tắt; không mặc định phát preview. Camera lỗi không được thay bằng ảnh cũ trông như video trực tiếp.

## View Transition và video đang chạy

[Chrome: same-document View Transitions](https://developer.chrome.com/docs/web-platform/view-transitions/same-document) nêu trạng thái cũ là ảnh chụp, còn `::view-transition-new` là biểu diễn **live** của trạng thái mới; lớp chuyển cảnh phủ lên trang. Vì vậy, khi preview nằm trong phần cũ hoặc bị overlay che, người dùng có thể thấy khung hình đứng hoặc bị che trong khoảng chuyển cảnh; không kết luận cả video và cả hai phía đều luôn đóng băng. Không bọc toàn màn hình camera vào chuyển cảnh dài khi đang tạo dáng/đếm ngược. Ưu tiên cập nhật riêng điều khiển ngoài preview hoặc bỏ chuyển cảnh lúc chụp; kiểm tra cấu trúc thật vì chỉ đặt `view-transition-name: none` trên video không tự chứng minh video thoát khỏi ảnh chụp của root. Thử camera chuyển động thật, quay màn hình và quan sát khi bắt đầu/kết thúc transition; có fallback cập nhật DOM bình thường và tôn trọng giảm chuyển động.

## Kế hoạch đo để bác bỏ đề xuất

Dùng cùng laptop và camera câu lạc bộ, nguồn điện, ánh sáng, độ phân giải thực, trình duyệt/phiên bản và khung ảnh. So sánh cùng cảnh, cùng thời lượng giữa bản hiện tại và bản thử: video trực tiếp với overlay, canvas vòng hiện tại; tắt/bật nhận diện, main thread/Worker khi có. Lặp cả máy yếu nhất dự kiến, máy nóng sau vận hành và camera thay thế. Không ghi hình học sinh vào công cụ đo nếu chưa được phép; dùng nhân viên tình nguyện hoặc cảnh thử.

| Phép thử | Chỉ số và cách bác bỏ |
| --- | --- |
| Độ mượt và độ trễ preview | Đếm rVFC, khoảng `presentedFrames`, `mediaTime`, thời gian callback và các tác vụ dài; quay đồng thời đồng hồ/đèn vật lý cùng màn hình bằng camera ngoài để ước lượng độ trễ đầu-cuối. Nếu video trực tiếp không cải thiện hoặc trễ hơn rõ rệt trong các lần lặp, không áp đặt phương án vì lý thuyết. Không dùng FPS callback làm độ trễ camera-to-screen. |
| Chụp đúng thời điểm | So sánh mốc nhấn/đếm ngược với chuyển động và ảnh đã lưu; kiểm tra khung hình không cũ, crop, chữ, sticker, lật và độ phân giải thực. Thử nhiều lần ở nguồn 30 fps và nguồn thực tế khác; ghi phân bố độ trễ, không chỉ trung bình. |
| Phân tích tay | Đo thời gian phân tích p50/p95, số frame phân tích/bỏ, tuổi kết quả và sai kích hoạt/mất nhận diện trên tư thế, ánh sáng, chiều cao khác nhau. Nếu bỏ frame làm tương tác không đáng tin, giảm tính năng hoặc tắt; nút chụp luôn sẵn. Không lưu landmark nhận dạng để đo. |
| Worker và tài nguyên | Đo độ trễ tương tác, thời gian tạo/chuyển frame, encode, CPU, nhiệt, bộ nhớ đỉnh và sau nhiều lượt; quan sát số frame đang sở hữu tối đa. Nếu copy/transfer làm tệ hơn hoặc bộ nhớ tăng không hồi phục, bỏ Worker hoặc sửa quyền sở hữu trước khi dùng. |
| In thật | In cùng ảnh ở vài mức kích thước và chất lượng JPEG; so sánh mặt, chữ, dải màu, artefact và kích thước file. Nếu ảnh không đạt ở nguồn thực, cải thiện ánh sáng/nguồn hoặc kích thước in thay vì hứa tăng độ nét bằng upscale. |
| Gián đoạn | Đang đếm thì ẩn tab, ngủ máy, rút camera, đổi nguồn, thu hồi quyền và quay lại. Đạt khi không tự chụp frame cũ, không mất ảnh đã xác nhận, giải phóng track/frame cũ, thông báo và phục hồi theo thao tác. Thử hủy khi hộp xin quyền còn mở rồi cấp quyền muộn. |
| Transition | So sánh video chuyển động khi bật/tắt transition, bao gồm trường hợp preview nằm trong root snapshot. Nếu người dùng thấy khựng/che gây nhầm chụp, bỏ transition ở pha đó; kiểm tra `prefers-reduced-motion`. |

Các ngưỡng chấp nhận cụ thể phải được nhóm vận hành chọn trước từ máy thực tế và chất lượng in mong muốn; tài liệu này chưa có dữ liệu đo, chưa chứng minh tiết kiệm CPU, giảm latency hay cải thiện tỷ lệ tham gia. Kết quả tìm kiếm trực tuyến bị thiếu một số nguồn do lỗi công cụ tìm kiếm; các điểm API chính ở trên được đối chiếu bằng tài liệu MDN và Chrome trực tiếp, nhưng khả năng hỗ trợ của tổ hợp máy ảnh/trình duyệt sự kiện vẫn cần thử tại chỗ.
