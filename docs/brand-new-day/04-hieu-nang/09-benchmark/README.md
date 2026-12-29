# Benchmark quầy: kế hoạch đo, không phải kết quả

## Vấn đề và quyết định

Giật preview, chờ ảnh hay nghẽn hàng in có thể cùng xuất hiện nhưng thuộc camera, browser, GPU, đĩa, Go/SQLite, mạng hoặc máy in. Thay công nghệ không tự chứng minh cải thiện. Đo toàn hành trình và từng tầng trên đúng máy sự kiện, cùng chất lượng ảnh, cùng theme và tải. Tài liệu này **chưa chạy benchmark**, không có cấu hình phần cứng hoặc số đo thực tế.

Mã cũ tại mốc `71d6175`: [`hien-trang.md`](../../01-dinh-huong/hien-trang.md) chỉ ra vòng lặp canvas/phát hiện tay, các bản ảnh trung gian và staff preview; `api/bundle.mjs`, `api/print-image.ps1` là đường lưu/in cũ. Đây là căn cứ chọn thí nghiệm, không phải số liệu hoặc khẳng định bản Go/Svelte mới đã có những điểm đó.

## Ba sổ tách biệt

1. **Ngân sách đề xuất**, cần chủ sự kiện duyệt sau pilot: p95 chạm nút đến phản hồi nhìn thấy ≤100 ms; preview theo nguồn, không yêu cầu FPS vượt FPS camera; p95 xuất xong ảnh ≤5 s cho bộ ảnh đã chốt; không mất hoặc lẫn ảnh; không tự in lại job chưa rõ trạng thái. Các ngưỡng thời gian là giả thuyết khởi đầu, không phải SLA hay đo được. Thời gian máy in vật lý và đường mạng ngoài báo riêng, không gộp thành lời hứa ≤5 s.
2. **Baseline**: ghi phiên bản cũ, máy, cấu hình, dữ liệu đầu vào, chất lượng xuất và từng metric bằng quy trình bên dưới. Nếu khác hành trình/số ảnh/độ phân giải, đánh dấu không so sánh trực tiếp. Baseline hiện tại: **chưa đo**.
3. **Kết quả**: từng lần chạy có raw log, phương pháp, cỡ mẫu, p50/p95/max, số lỗi/mẫu, nguyên nhân loại mẫu và điều kiện; hiện **chưa có**. Không điền ngân sách vào cột kết quả. Mẫu lỗi/timeout giữ trong mẫu tỷ lệ lỗi, không âm thầm bỏ khỏi báo cáo độ trễ.

## Chuẩn bị có thể lặp lại

Ghi commit/build production, Windows/browser/driver, CPU/GPU/RAM, nguồn điện và chế độ hiệu năng, màn hình/tần số quét, model camera/độ phân giải và FPS **thực**, máy in/giấy/driver, ổ đĩa và dung lượng trống, mạng LAN/WAN/tunnel, nhiệt độ môi trường, theme và ảnh đầu vào, codec/kích thước/chất lượng output, số khách/staff. Ghi phiên bản Svelte 5, Vite, Pixi 8, GSAP, Rive khi dùng, Go/SQLite và cấu hình journal/synchronous; AI mặc định tắt. Dùng ảnh thử được phép, không log ảnh, token QR hoặc dữ liệu cá nhân.

Cold = khởi động lại ứng dụng/browser, cache ứng dụng/HTTP được làm trống theo quy trình ghi lại; không gọi là cold OS cache nếu chưa kiểm soát. Warm = cùng phiên sau một lượt chuẩn, giữ cache. Idle = màn mời ở trạng thái ổn định 5 phút; ghi camera/animation nào đang bật. Không xóa dữ liệu sự kiện để tạo cold. Chạy ≥30 lượt độc lập cho latency mỗi điều kiện nếu khả thi, xáo thứ tự A/B, báo số thực tế và khoảng bất định; 30 mẫu không đủ khẳng định tail hiếm. Đo so sánh cùng đầu vào, xen kẽ A/B, giữ nhiệt và tải nền, không chỉ lấy lượt tốt nhất.

## Ma trận thực nghiệm

Ca 100 lần là phép đo chuẩn để so cấu hình; [ca 300 lần](../06-theme-assets/README.md) là bài mở rộng tìm tích lũy tài nguyên khi kết quả chưa rõ. Hai ca đều chưa chạy.

Mỗi ô ghi thành công/thất bại, thời gian, đỉnh và trạng thái cuối; nhóm đối chứng là cùng máy/cùng dữ liệu không bật yếu tố đang thử.

| Ca | Cách kích thích và đối chứng | Đo, kỳ vọng cần kiểm chứng |
|---|---|---|
| Cold / warm | Mở màn mời, bắt đầu lượt, tới preview; cold và warm riêng | Thời gian sẵn sàng, bytes tải, parse/decode, peak RAM; không nhầm cache với cải tiến thuật toán. |
| Idle | 5 phút tĩnh, rồi tương tác; so camera và motion bật/tắt | CPU/GPU, RAM, nhiệt, wakeups, thời gian đáp ứng; không chạy công việc vô ích khi không dùng. |
| Preview | Camera thật, theme tĩnh/động, bật/tắt staff | FPS nguồn và FPS hiển thị, tuổi frame, dropped frame, CPU/GPU, long task; frame mới thực sự, không đếm render lặp. |
| Theme | Từng theme cold/warm cùng nội dung; sau đó **100 lần đổi liên tục** rồi quay mặc định | thời gian đổi p50/p95/max, network/decode, số texture/listener/worker còn sống, RAM sau ổn định; ảnh cũ không lọt sang lượt sau. |
| Burst export | Nhiều yêu cầu xuất đồng thời: 1, 2, 4; cùng ảnh/độ phân giải; so tuần tự | thời gian hàng đợi và xử lý riêng, RAM đỉnh, I/O, lỗi; giới hạn đồng thời nếu đỉnh làm chậm preview hoặc lỗi. |
| Staff | Không xem, một và hai thiết bị xem; tách LAN với WAN nếu dùng | preview quầy/staff, băng thông, kết nối lại, CPU/GPU; không giả định WebRTC/SSE/WS luôn hoạt động. |
| In | Không in, một job, hàng 3 job; giấy thật và hết giấy | chờ hàng, gửi spooler, giấy ra, job không rõ; theo dõi riêng ảnh sẵn sàng và giấy thực tế. |
| QR đồng thời | 1, 5, 10 điện thoại/tác vụ tải cùng một bộ ảnh và nhiều bộ khác nhau, LAN/WAN khi có | p95 tải, băng thông, I/O, lỗi, đúng phiên; các mức là tải đề xuất, không phải công suất đã chứng minh. |
| Mất kết nối | Trong preview/export/in/tải QR, ngắt LAN riêng với internet/tunnel; phục hồi | tác vụ nào tiếp tục, thời gian hồi phục, lỗi hiển thị, trùng job, ảnh nguyên vẹn; ghi chính xác điểm ngắt. |
| Camera | Rút/cắm, từ chối quyền, nguồn dừng giữa lượt; thử lại với thiết bị thật | thời gian báo lỗi/phục hồi, frame cũ, số lần mở thiết bị, ảnh đã chụp được giữ. |
| Soak 8 giờ | Lặp chu kỳ mời/chụp/đổi theme/xuất/in giả lập có kiểm soát; xen staff và QR thật, nhật ký mỗi 15 phút | RAM/VRAM nếu công cụ hỗ trợ, handles, nhiệt/throttle, CPU/GPU, disk, lỗi, thời gian p95 theo từng giờ; dừng an toàn nếu quá nhiệt. Không thay kiểm thử giấy thật bằng in giả lập. |

## Đo và quy trách nhiệm

Xem [Session 04](../session-04-kiem-chung-camera-va-motion.md) để đọc bộ đếm preview và chuẩn hóa các mốc T0–T3 trước khi so motion. Bộ đếm khung bỏ và khoảng callback trả lời hai câu hỏi khác nhau.

Đặt mốc cùng mã lượt ẩn danh: thao tác, feedback đầu tiên, frame nguồn, frame hiển thị, chụp, bắt đầu/kết thúc compose/encode, lưu bền, QR sẵn, yêu cầu/hoàn tất tải, gửi in và giấy ra. Dùng đồng hồ đơn điệu cho độ trễ cùng máy; đồng hồ khác máy cần đồng bộ và ghi sai số. Nhân viên quan sát thời điểm giấy ra; spooler nhận job không chứng minh giấy đã in. Đo p95 theo từng loại sự kiện, không cộng các p95 để suy tổng p95.

Browser trace để phân biệt main thread, layout/paint, decode, GPU và frame; đo source camera riêng bằng thông số/khung thực. Chụp tiến trình browser, Go và spooler riêng cộng theo thời gian, không cộng RAM chia sẻ như RAM riêng; kiểm tra Windows CPU/GPU, I/O, nhiệt và mạng nếu công cụ/driver cho phép. DB log thời gian chờ/transaction tách khỏi encode và ghi file; mạng ghi kích cỡ, RTT, throughput, lỗi; máy in đo queue và giấy. Profile sâu có overhead: làm lượt đo ít công cụ trước, profile một mẫu tái hiện sau. Nếu metric không hỗ trợ, ghi **không đo được**, không suy từ số 0.

[MDN PerformanceLongTaskTiming](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceLongTaskTiming) mô tả tác vụ UI ≥50 ms, experimental/non-standard; tùy browser có hỗ trợ. Nó không cho đầy đủ nguyên nhân script hay toàn bộ frame. Không dùng thiếu long task để kết luận mượt; đối chiếu trace và frame timing. Tài liệu hiện hành, không cố định version browser; xác nhận trên browser được triển khai.

## Chọn phương án, bác bỏ và tác động khách

- Ưu tiên đo từng tầng trước khi thêm Worker, Pixi hoặc giảm chất lượng. Worker đáng thử khi trace cho thấy compose/encode tranh main thread; không mặc định tốt hơn nếu tăng sao chép và RAM. Giảm motion khi tải cao chỉ sau khi xác minh ngưỡng, không giảm chất lượng ảnh xuất lén.
- Bác bỏ giả thuyết rò theme nếu sau 100 lần và thời gian thu hồi hợp lý, tài nguyên trở về cùng mức ổn định trong nhiều lần lặp; bác bỏ lợi ích Worker nếu p95/đỉnh RAM không cải thiện hoặc ảnh khác. Nếu p95 vượt ngân sách hay bất biến dữ liệu sai, không gọi đạt dù trung bình tốt.
- Khách cần phản hồi ngay, thấy thời gian chờ trung thực và giữ ảnh; nhân viên cần phân biệt đang xử lý, lỗi và không rõ. Không đánh đổi an toàn ảnh lấy điểm số FPS.

## Nguồn và khoảng trống

Context7 `/mdn/content` xác nhận ngưỡng long task 50 ms, hạn chế attribution; MDN gốc ở trên là nguồn chính. Argus tìm tài liệu browser trả thiếu nguồn và lỗi một số engine; không dùng kết quả rỗng làm bằng chứng. Phần cứng, phiên bản browser, tải sự kiện và kết quả thực nghiệm chưa có; chỉ pilot trên cấu hình thật mới quyết định ngân sách và quy mô. Xem [ma trận sự cố](../10-failure-scenarios/README.md) cho tiêu chí dữ liệu và phục hồi.
