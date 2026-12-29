# Ngân sách chuyển động cho photobooth RBS

Tài liệu áp dụng cho laptop tại sự kiện, camera của câu lạc bộ, trạm in Windows và mã QR nhận ảnh. Ưu tiên chụp đúng khoảnh khắc, nhìn rõ hướng dẫn, dễ tham gia và bảo vệ học sinh; không giả định điện thoại là camera chụp. Các con số dưới đây là **ngưỡng thiết kế thử nghiệm**, chưa phải kết quả đo hay cam kết hiệu năng.

## Ba đồng hồ độc lập

- **Trang trí**: FPS của các lớp CSS, WAAPI, GSAP hoặc canvas. Mức 60 là trần thiết kế, không phải yêu cầu màn hình chạy 60 Hz hay đảm bảo compositor.
- **Video camera**: tốc độ và độ phân giải thực tế do thiết bị, trình duyệt và điều kiện ánh sáng quyết định. Giữ video xem trước trực tiếp nếu có thể; không ép vẽ từng khung video vào canvas chỉ để đạt FPS trang trí. [MDN về requestVideoFrameCallback](https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback) mô tả callback theo khung video được gửi tới compositor, không phải cam kết FPS cảm biến.
- **Suy luận cử chỉ**: mặc định tắt; chỉ chạy nếu nhân viên chủ động bật tính năng tùy chọn và sau khi có thông báo rõ. 5–8 lần/giây là trần đề xuất khi đang tạo dáng, không là FPS video hay chất lượng chụp; tối đa một phép đang chạy, bỏ khung cũ thay vì xếp hàng. Luôn có nút chụp vật lý/giao diện và bàn phím thay thế; không lưu ảnh hay dữ liệu cử chỉ để đo hiệu năng.

## Tám trạng thái

| Trạng thái | Ngân sách trang trí đề xuất | Camera và tính toán | Ưu tiên |
|---|---|---|---|
| 1. Chờ | 24–30 FPS cho chuyển động nhẹ, hoặc tĩnh | Gương xem trước chỉ là tùy chọn, mặc định tắt nếu chưa cần; suy luận tắt | Hấp dẫn mà không ghi hình liên tục vô ích |
| 2. Chọn chủ đề | Tối đa 60 FPS khi có chuyển đổi; sau đó nghỉ | Camera chỉ bật nếu đang cần xem trước; suy luận tắt | Nút phản hồi ngay, ảnh xem trước rõ |
| 3. Chọn khung | Tối đa 60 FPS khi chọn; không chạy đồng thời mọi thumbnail | Tương tự chọn chủ đề; suy luận tắt | Thấy khung tĩnh và lựa chọn hiện tại |
| 4. Tạo dáng | Mục tiêu 30–60 FPS trang trí, tùy máy | Video theo nguồn thực tế; cử chỉ mặc định tắt, nếu bật chỉ 5–8 Hz | Gương mượt và nút chụp đáng tin hơn hiệu ứng |
| 5. Đếm ngược | Tối đa 60 FPS, số rõ ngay cả khi tĩnh | Camera tiếp tục; tắt suy luận AI | Đếm theo thời gian thực, không phụ thuộc số khung hình |
| 6. Chụp | Giảm hoặc dừng hiệu ứng | Ưu tiên ảnh chất lượng cao nhất **thực sự có sẵn** qua camera và đường chụp được chọn; không suy đoán độ phân giải | Bắt khung đúng lúc; không chờ hoạt ảnh hoàn tất |
| 7. Chỉnh ảnh | Chỉ vẽ lại khi thao tác hoặc có thay đổi | Dừng camera khi khả thi và không còn cần chụp tiếp; thông báo, mở lại nếu chụp lại | Giữ ảnh và thao tác chỉnh mượt |
| 8. Mã QR | Hiệu ứng ngắn rồi tĩnh | Dừng track camera khi không còn cần; suy luận tắt | QR rõ, yên và quét được |

Chụp là thao tác ưu tiên: tại thời điểm chụp lấy ảnh từ nguồn sẵn sàng, phản hồi trạng thái lập tức, sau đó mới xử lý ghép/xuất bất đồng bộ; không chặn việc lấy ảnh bằng GSAP, chuyển cảnh, tải theme hay công việc mã hóa. Nếu ảnh chưa sẵn sàng hoặc lỗi thiết bị, báo rõ và cho chụp lại; không báo thành công giả. Worker/OffscreenCanvas chỉ dùng khi tương thích và có lợi qua đo đạc, không biến thành điều kiện để chụp.

## Hạ tải có điều kiện

Các ngưỡng sau là **điểm xuất phát cần hiệu chỉnh trên máy sự kiện**. Trong mỗi cửa sổ 5 giây khi trang đang hiển thị và đang có chuyển động, đo khoảng cách khung trang trí; nếu trên 20% khoảng cách vượt 1,5 lần chu kỳ mục tiêu, hoặc xuất hiện ít nhất hai tác vụ chính trên 50 ms, hạ một cấp. Đo riêng độ trễ từ nút chụp đến ảnh sẵn sàng và số khung video được trình duyệt báo; không quy lỗi camera thành FPS trang trí. Không đo cửa sổ tĩnh, khung đầu chuyển trạng thái hoặc tab ẩn như bị rớt khung.

1. Cắt hạt, blur, nền động và các thumbnail chạy song song; giữ trạng thái, nút và nội dung.
2. Hạn chế trang trí 30 FPS, giảm kích thước vùng vẽ/DPR; giữ độ phân giải ảnh chụp độc lập.
3. Nếu vẫn quá ngưỡng trong cửa sổ kế tiếp, chuyển sang giao diện tĩnh, tắt suy luận tùy chọn. Nếu video vẫn thiếu khung, báo nhân viên kiểm tra nguồn/cáp/ánh sáng; không tự động hạ chất lượng ảnh cuối mà không thông báo.
4. Phục hồi từng cấp chỉ sau 20 giây ổn định trong lúc đang hiển thị, ngoài thời điểm đếm ngược/chụp; tránh dao động. Nếu không có số đo đáng tin, chọn giao diện tĩnh thay vì tự nhận máy đủ mạnh.

Ưu tiên CSS/WAAPI cho chuyển động đơn giản; `transform` và `opacity` thường tránh layout/paint nhưng vẫn phải xem trace thực tế, tránh lạm dụng `will-change` và lớp lớn. [Hướng dẫn web.dev](https://web.dev/articles/animations-guide) mô tả cách kiểm tra layout, paint và dropped frames. Không bắt buộc WebGL toàn màn hình; canvas/Pixi/Rive là tùy chọn giới hạn vào vùng cần thiết.

## An toàn chuyển động và vòng đời

Tôn trọng [prefers-reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion): thay chuyển động trang trí, zoom, parallax bằng trạng thái tĩnh hoặc thay đổi tức thời; giữ số đếm, thông báo và chức năng. Có nút giảm/tắt chuyển động dễ tìm, không tự bật lại giữa phiên; không dùng hiệu ứng nhấp nháy nhanh. Xem [hướng dẫn Chrome về motion](https://developer.chrome.com/docs/modern-web-guidance/guides/ui-behaviors/motion) và [WCAG về nhấp nháy](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html); tránh flash là lựa chọn an toàn hơn chỉ tính ngưỡng.

Khi [tab bị ẩn](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API), dừng vòng trang trí và suy luận, tạm dừng đếm ngược/chụp chưa xảy ra; không để bộ hẹn giờ nền tự chụp người không biết. Khi trở lại, hiển thị trạng thái và yêu cầu bắt đầu lại đếm ngược. Xử lý lưu/xuất đã được xác nhận theo trạng thái riêng, không làm mất ảnh. Dừng camera khi rời phiên hoặc QR; trường hợp phải giữ camera vì quy trình chụp liên tiếp cần thông báo rõ và có quyền dừng.

## Đo trước sự kiện

Đo trên laptop, camera, màn hình, trình duyệt và nguồn điện thực tế, sau khi máy đã hoạt động đủ nóng; so sánh bản chỉ video với từng lớp hiệu ứng, AI tắt/bật và lúc xuất ảnh. Ghi p50/p95 độ trễ thao tác–phản hồi và thao tác–ảnh sẵn sàng, khoảng cách khung trang trí, video thực tế, long task, bộ nhớ, thời gian tải theme và lỗi chụp; chạy nhiều lượt chụp/chuyển theme, cả chế độ giảm chuyển động và tab ẩn. Công cụ Performance/Rendering chỉ cho biết những gì trình duyệt quan sát được, không chứng minh tốc độ cảm biến hay độ trễ màn trập vật lý. Không ghi khuôn mặt, ảnh hoặc định danh học sinh trong log. Chưa có benchmark của thiết bị RBS; điều chỉnh ngưỡng sau phép đo và kiểm thử người dùng.
