# Hiệu năng thích ứng cho booth

## Quyết định và giới hạn

Mục tiêu là giữ thao tác chụp và xem trước đáng tin cậy khi laptop nóng hoặc tải thay đổi, không phải đạt điểm FPS bằng mọi giá. **Automatic chỉ điều chỉnh lớp trang trí**, không tự giảm độ phân giải camera, kích thước ảnh cuối, chất lượng JPEG, crop hay nội dung đã chụp. Nút Chụp/Start, bàn phím và nhân viên luôn thay thế cử chỉ. AI gesture tắt mặc định, chỉ bật khi có lựa chọn rõ ràng. Không có số đo phần cứng hoặc runtime RBS: tất cả mức, ngưỡng và chính sách dưới đây là **đề xuất để thử**, không phải kết quả benchmark hay cam kết.

Nguyên nhân có thể gồm main thread bận, render/GPU quá tải, camera/decoder chậm, inference, encode, thiết bị nóng hoặc tác vụ khác. FPS thấp không tự xác định thủ phạm. Tách quyền điều khiển thành ba trục độc lập:

1. **Trang trí:** DPR canvas trang trí, số particle, hiệu ứng và nhịp cập nhật; được Automatic điều chỉnh.
2. **Camera/ảnh:** stream, preview, chụp và xuất ảnh; không bị đổi bởi tier trang trí. Chỉ nhân viên đổi cấu hình camera có thông báo và kiểm tra lại khi thực sự cần; nếu nguồn không đáp ứng chất lượng in phải nói rõ, không giả vờ upscale tạo chi tiết.
3. **AI gesture:** lựa chọn riêng tắt mặc định; khi bật, dùng ngân sách và đo riêng, không ngầm bật vì chọn High. Nếu quá tải hoặc lỗi, báo cử chỉ tạm dừng và vẫn chụp bằng nút; không giảm chất lượng ảnh cuối. Không tự bật lại gesture do phục hồi tier.

## Đối chiếu đường cử chỉ hiện tại

`web/src/lib/capture.ts`, `runCaptureLoop`: khởi tạo landmarker trước vòng và ở mỗi `requestAnimationFrame` có video thì gán lại kích thước canvas, vẽ frame lật, gọi `detectForVideo` đồng bộ, gán lại kích thước overlay rồi gửi `onFrame`. Không kiểm `currentTime`, nên có thể phân tích cùng frame nhiều lần. `web/src/lib/hands.ts` đặt VIDEO, tối đa hai tay, thử GPU rồi CPU khi khởi tạo lỗi. `web/src/pages/Booth.tsx` mặc định và reset `gestureEnabled` về true; tạm dừng cử chỉ không ngăn vòng trên khởi tạo landmarker hay inference. Đây là quan sát mã cũ, **không phải số đo**.

Bản viết lại thay đổi có chủ ý: preview video độc lập, chỉ khởi tạo và chạy model khi được bật, ngừng tác vụ khi tắt/rời; đường chụp lấy frame nguồn riêng. Khi phân tích, ưu tiên callback frame video mới, fallback kiểm `currentTime` khi không có API, và giới hạn một inference đang chạy; bỏ frame khi bận, không tích hàng chờ. Dùng mã thế hệ để loại kết quả từ camera/phiên cũ, giải phóng frame chuyển cho Worker; giữ thời gian đầu vào tăng đơn điệu. Đo độ chính xác và độ trễ trước khi chọn tần suất mẫu, không mặc định mẫu thưa vẫn nhận cử chỉ đáng tin. Worker chỉ là lựa chọn sau khi kiểm thử hỗ trợ model/delegate, chi phí sao chép và tổng độ trễ; không hứa GPU Worker luôn hoạt động. Xem thêm [camera và ảnh](../camera-va-anh.md).

## Các mức và quyền ưu tiên

Các trị số sau là điểm khởi đầu cho theme thử nghiệm, **không phải ngưỡng an toàn đã kiểm chứng**. DPR là trần backing-store của canvas trang trí: `min(devicePixelRatio, trần)`; không thay DPR nội dung DOM, video hoặc canvas ảnh cuối. Tỷ lệ particle tính theo ngân sách do từng theme đặt, không phải số lượng chung.

| Chế độ | Trần DPR trang trí | Particle | Phạm vi | Đánh đổi |
| --- | --- | --- | --- | --- |
| Lite | 1 | 0%; nền tĩnh | Máy yếu, nóng, dự phòng lỗi | Ít sinh động, chữ/nút vẫn rõ |
| Balanced | 1 | 50% ngân sách theme | Mức khởi đầu thận trọng | Có thể chưa đủ mượt hoặc chưa đủ sắc |
| High | 1,5 | 100% ngân sách theme | Máy đã thử ổn định | Nhiều pixel, nhiệt, điện và tải GPU hơn |
| Automatic | Bắt đầu Balanced; chọn một trong ba mức | Theo mức đang hiệu lực | Tải thay đổi khi vận hành | Có độ trễ điều chỉnh, cần kiểm chứng tránh nhấp nháy |

Các trần không nâng DPR vượt thiết bị; chi phí pixel tăng xấp xỉ bình phương DPR nếu kích thước CSS giữ nguyên, nhưng hiệu năng thực còn phụ thuộc renderer. Không bắt buộc mọi theme có particle hay hiệu ứng tương ứng. Nhân viên có thể khóa Lite/Balanced/High hoặc chọn Automatic; hiển thị mức được yêu cầu và mức đang hiệu lực. Khóa thủ công ngăn tự tăng/giảm do telemetry, nhưng **không vượt** yêu cầu giảm chuyển động, ẩn tab hay bảo vệ context lỗi. Đây là cấu hình vận hành, không chuyển tùy tiện giữa lượt làm khách mất tập trung.

`prefers-reduced-motion: reduce` là ưu tiên tiếp cận độc lập: bỏ particle/chuyển động trang trí không thiết yếu, dùng trạng thái tĩnh hoặc chuyển cảnh nhẹ được kiểm thử; không tắt thông tin đếm ngược, trạng thái và phản hồi tương tác. Không xem nó là dấu hiệu máy yếu; High không ghi đè ưu tiên này. Nếu người dùng đổi tùy chọn khi đang mở trang, cập nhật ngay; khi bỏ ưu tiên, trả lại mức trang trí theo chế độ và điều kiện hiện hành.

## Tín hiệu, thiếu dữ liệu và điều khiển

| Tín hiệu | Đo thế nào | Giới hạn diễn giải |
| --- | --- | --- |
| Frame time UI | Khoảng giữa timestamp rAF liên tiếp khi trang hiện, theo cửa sổ; báo p50/p95 và tỷ lệ vượt ngân sách; phân biệt giai đoạn camera, countdown, encode | Chỉ là nhịp callback, không chứng minh FPS màn hình, thời gian GPU hay nguyên nhân; loại khoảng bị ẩn, ngủ, khởi tạo và chuyển trang |
| Long Tasks | `PerformanceObserver` với `longtask` nếu được hỗ trợ, đếm và tổng thời lượng trong cửa sổ | Ngưỡng 50 ms bỏ sót nhiều việc ngắn; không cộng chồng như thời gian mất thực và không xác định chính xác nguyên nhân |
| Long Animation Frames | Observer `long-animation-frame` nếu hỗ trợ; đếm, thời lượng và thông tin attribution khả dụng | Long frame trên 50 ms; có thể do nhiều tác vụ nhỏ. Không coi không có LoAF là không giật; Long Tasks và LoAF có thể chồng nhau, không cộng thành tổng |
| Video | `requestVideoFrameCallback` và chênh `presentedFrames` để đếm frame callback bỏ lỡ; nếu không có thì kiểm `currentTime` đổi | Đây không phải tổng frame camera mất; không so video 30 fps với rAF 60 fps rồi kết luận rớt 50% |
| AI | Đếm frame mới, đưa vào, bỏ do bận, hoàn tất, kết quả hết hạn; đo p50/p95 inference và tuổi kết quả | Không lưu pixel/landmark vào log; frame bỏ theo thiết kế không đồng nghĩa mất frame camera hay sai nhận diện |
| Khả năng | Feature detection, `hardwareConcurrency`, `deviceMemory` nếu có, DPR, viewport và hỗ trợ renderer | Giá trị có thể thiếu, làm tròn hoặc không phản ánh GPU/nhiệt; chỉ gợi ý ban đầu, không xếp hạng máy hay hứa năng lực |

Kiểm `PerformanceObserver.supportedEntryTypes` trước khi đăng ký. Không hỗ trợ hoặc không đủ mẫu ghi **không có dữ liệu**, không ghi 0; không mặc định nâng High. Không gửi tên thiết bị, ảnh, khuôn mặt, landmark hay định danh khách vào telemetry. Các bộ đếm phiên là tổng hợp ngắn hạn; chỉ giữ/xuất theo chính sách riêng tư và thỏa thuận vận hành.

**Hysteresis đề xuất cho thử nghiệm**, không mặc định đã phù hợp: đo cửa sổ 5 giây khi tab hiện và UI thực sự có animation; chỉ đánh giá nếu có ít nhất 120 khoảng rAF hợp lệ. Lấy ngân sách tham chiếu từ nhịp màn hình ổn định quan sát được khi rảnh trên máy thử, không giả định mọi màn hình 60 Hz; nếu chưa biết, không dùng ngưỡng tỷ lệ này để tự nâng. Cửa sổ xấu khi trên 20% khoảng rAF dài hơn 1,5 lần ngân sách; sau 2 cửa sổ xấu liên tiếp hạ một bậc. Cửa sổ tốt khi dưới 5% khoảng vượt 1,5 lần ngân sách; sau 6 cửa sổ tốt liên tiếp và tối thiểu 30 giây từ lần đổi trước mới tăng một bậc, tối đa High. Vùng giữa 5–20% hoặc thiếu mẫu reset chuỗi tốt/xấu; không chuyển mức. Sau mỗi lần đổi reset mẫu và bộ đếm chuỗi. Ngưỡng là giả thuyết cần hiệu chỉnh theo phân bố máy thực và độ nhạy khách; có thể tắt Automatic nếu không chứng minh lợi ích.

Chỉ đổi một nấc tại ranh giới an toàn; không tái tạo canvas hay đổi theme giữa countdown hoặc đang chụp/encode. Nếu tải khẩn cấp trong countdown, dừng phát sinh particle mới hoặc ngừng hoạt ảnh trang trí, giữ trạng thái chụp ổn định; áp mức đầy đủ sau đó. Việc bỏ qua frame trang trí không được làm sai đồng hồ đếm ngược: dùng thời gian đơn điệu và chính sách hủy khi tab ẩn, không đếm số frame.

## Gián đoạn và phục hồi

- **Tab ẩn/ngủ:** dừng vòng trang trí và inference, xóa cửa sổ đo/hysteresis; hủy countdown, không tự chụp khi trở lại. Theo chính sách camera của booth, dừng track khi ẩn và chỉ mở lại theo thao tác rõ ràng. Trở lại đợi frame camera mới hợp lệ trước khi cho chụp, bắt đầu đo lại; thời gian ẩn không phải frame chậm.
- **WebGL context loss:** dừng renderer liên quan, giữ DOM/preview camera và ảnh đã chụp độc lập; chuyển nền tĩnh, báo nhân viên nếu cần. Chỉ thử khôi phục renderer và tài nguyên sau sự kiện phục hồi tương ứng, có giới hạn thử; nếu không khôi phục được, giữ nền tĩnh/Lite. Không coi phục hồi context là phục hồi camera hay gesture, không dùng frame cũ để chụp. Kiểm thử sự kiện và tài nguyên với renderer thực tế.
- **AI lỗi, Worker treo hoặc kết quả cũ:** hủy/loại kết quả, đóng frame còn sở hữu, báo chế độ nút; không khởi động lại vô hạn. Khi đổi camera, hủy countdown và invalidation theo phiên, đợi nguồn mới. Không tự đổi nguồn hoặc âm thầm giảm ảnh cuối.
- **Tải vẫn cao ở Lite:** không hy sinh ảnh; báo nhân viên kiểm tra camera, ứng dụng khác, nguồn điện/nhiệt. Nếu không bảo đảm thao tác chụp chính xác, dừng lượt an toàn và giữ ảnh đã có thay vì xuất ảnh hỏng.

## Đo và tiêu chí bác bỏ

So sánh cùng laptop booth, camera, trình duyệt/phiên bản, nguồn điện, độ phân giải stream thực, theme và cảnh thử; đo khi máy nguội và sau vận hành nóng, với AI tắt/bật, từng mức cố định và Automatic. Lặp ở máy yếu nhất dự kiến, không quay học sinh khi chưa có phép. Ghi p50/p95 frame time, tỷ lệ khoảng vượt ngân sách, Long Tasks/LoAF nếu có, bộ đếm video và AI riêng, latency thao tác chụp, thời gian encode, nhiệt/CPU/bộ nhớ nếu có công cụ đo, số lần đổi tier và ảnh hưởng hình ảnh. So sánh với Balanced cố định trong cùng điều kiện; đo cả overhead telemetry và chất lượng bản in.

| Thử nghiệm | Bác bỏ hoặc sửa đề xuất khi |
| --- | --- |
| Automatic so Balanced | Không cải thiện p95/khả năng thao tác qua các lần lặp, hoặc overhead gây xấu đi; chuyển sang mức cố định đã thử. |
| Hysteresis | Liên tục đổi tier khi tải dao động, đổi đang đếm/chụp, hoặc tụt chất lượng sau một gián đoạn đơn lẻ; điều chỉnh ngưỡng/cooldown, hoặc tắt tự động. |
| DPR/particle | Giảm trang trí không cải thiện khi cùng tải, chữ/trạng thái khó đọc, hoặc khách phân tâm; điều tra camera/AI/encode thay vì giảm tiếp. |
| AI/Worker | Cử chỉ bỏ sót/sai kích hoạt, kết quả cũ gây chụp, tăng tuổi kết quả hoặc bộ nhớ/độ trễ hơn main thread; bỏ Worker hoặc tắt gesture. |
| Camera và ảnh | Bất kỳ tier nào làm đổi kích thước/quality/crop ảnh cuối, dùng frame cũ, hoặc khác bản in đối chứng ngoài biến thiên nguồn; không triển khai. |
| Khả năng tiếp cận/gián đoạn | Reduced motion vẫn có chuyển động không thiết yếu; ẩn tab gây chụp ngoài ý muốn; context loss khiến mất nút hoặc ảnh; không triển khai. |

Ngưỡng chấp nhận về độ trễ, sai cử chỉ và chất lượng in phải được nhóm sự kiện xác lập trước thử nghiệm; bảng này không khẳng định mục tiêu đã đạt. Khách có thể thấy ít trang trí hơn, nhưng luôn thấy trạng thái chụp rõ ràng và giữ cùng chất lượng ảnh đầu ra; không hứa mọi máy chạy mượt.

## Nguồn và mức tin cậy

- [MediaPipe Hand Landmarker, web](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker/web_js): nguồn chính, tài liệu hiện hành; VIDEO đồng bộ, ví dụ livestream xử lý frame mới. [Mã upstream `hand_landmarker.ts`](https://github.com/google-ai-edge/mediapipe/blob/master/mediapipe/tasks/web/vision/hand_landmarker/hand_landmarker.ts) mô tả `detectForVideo` chờ đồng bộ. Context7 đối chiếu tài liệu MediaPipe và gợi ý Worker. **Hỗ trợ** nhận định chặn luồng gọi; **chưa chứng minh** model, GPU, Worker hoặc hiệu năng trên máy RBS. Upstream `master` biến động; dự án cũ khai báo `@mediapipe/tasks-vision` `^1.0.1`, không coi mã master là phiên bản lock đã kiểm thử.
- [Chrome LoAF](https://developer.chrome.com/docs/web-platform/long-animation-frames): nguồn chính, trang nêu Chrome 123; **hỗ trợ** định nghĩa LoAF, Long Tasks và giới hạn attribution. Không chứng minh API hiện diện trên trình duyệt booth; phải feature-detect.
- [MDN requestVideoFrameCallback](https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback), [Page Visibility](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API), [reduced motion](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion), [WebGL context lost](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/webglcontextlost_event): tài liệu nền tảng, phiên bản trang hiện hành; hỗ trợ thiết kế theo khả năng, không thay thế kiểm thử tổ hợp browser/GPU/renderer thực.
- Argus trả nguồn Chrome nhưng tìm MediaPipe không có nguồn dùng được; một số engine tìm kiếm không phản hồi. Đã mở trực tiếp tài liệu Google và mã nguồn chính thức, dùng Context7 resolve/query cho MediaPipe. Chưa đo runtime, chưa kiểm bản release cụ thể, chưa xác nhận hỗ trợ API trên laptop sự kiện.
