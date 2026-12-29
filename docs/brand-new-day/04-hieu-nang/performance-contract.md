# Performance contract · RBS Brand New Day

**Trạng thái: đề xuất để thiết kế theme và trải nghiệm; chưa có baseline thiết bị và chưa benchmark.** Không đổi [stack](../01-dinh-huong/stack-da-chon.md). Đối tượng là quầy chụp tại trường; điện thoại nhận ảnh hoặc hỗ trợ vận hành. Đọc cùng [quy tắc gói theme](../05-theme/quy-tac-goi-theme.md), [phương pháp đo](09-benchmark/README.md) và [phiếu sự kiện](../06-van-hanh/kiem-tra-su-kien.md).

## Ranh giới không được phá

- **Lõi booth sở hữu nguồn camera, đồng hồ đếm, quyết định chụp, ảnh, quyền và trạng thái lưu.** Theme chỉ nhận trạng thái để trình bày; không sở hữu track, không chặn chuyển trạng thái, không tự chụp, phát QR hay in. Tắt mọi hiệu ứng vẫn hoàn tất lượt bằng nút/bàn phím.
- Preview trực tiếp từ video; không vẽ lại video mỗi nhịp trang trí. Đếm bằng đồng hồ đơn điệu; khi đến hạn chỉ nhận frame đủ mới từ đúng nguồn của lượt. Không có frame hợp lệ thì báo chưa chụp, giữ ảnh đã có. Flash phản hồi sau khi nhận frame, không dùng flash làm tín hiệu đã lưu. Khi tab ẩn, đổi nguồn hoặc máy ngủ: hủy lần đếm chưa chụp, không tự chụp bù. Khách chủ động tiếp tục sau khi preview có frame mới.
- Trang trí, video và suy luận là ba nhịp độc lập. AI mặc định tắt; nếu được bật có thông báo, chỉ chạy lúc tạo dáng, một việc đang chạy, bỏ frame cũ. Tắt AI hoặc staff video không dừng preview. Hạ DPR, FPS và particle trang trí không đổi pixel, crop, chất lượng mã hóa hay nội dung của ảnh đã duyệt. Nếu thiết bị không đạt cấu hình ảnh yêu cầu, báo nhân viên; không thay đổi âm thầm.
- Theme tĩnh, font và khung đã phát hành phải mở qua máy local ngay cả khi Internet đứt và cache trình duyệt trống. Chỉ giữ một instance trang trí đang chạy. Kết quả tải đến muộn không được đổi theme đã chọn; mỗi lượt ghim bản khung đã duyệt. Thiếu trang trí thì dùng ảnh tĩnh; thiếu khung/tọa độ thật thì không mở lựa chọn đó cho lượt mới, không đổi đầu ra đã duyệt.
- QR chỉ khả dụng sau khi tệp và metadata bắt buộc đã được công bố nhất quán; lưu local thành công không đồng nghĩa điện thoại ngoài mạng tải được. Không gửi ảnh riêng qua cache dùng chung; không log QR, mã nhận, ảnh hay landmark. Trạng thái spooler không thay xác nhận giấy thực ra. Không tự in lại lệnh chưa rõ kết quả.

## Ngân sách thử nghiệm theo trạng thái

**Mọi số trong bảng là mục tiêu đề xuất, không phải kết quả đo hay cam kết.** CPU là tổng các tiến trình trình duyệt của profile booth, chuẩn hóa **100% = một lõi logic**, lấy p95 của mẫu 1 giây trong trạng thái. RSS là mức tăng của browser tree (cùng công cụ/quy ước, báo rõ chia sẻ trang) so với profile sạch đứng yên, ghi mức cao nhất theo mẫu 1 giây; không cộng nó với heap, texture hay RAM hệ thống như các khoản độc lập. GPU dùng tỷ lệ công việc/VRAM nếu công cụ cho phép; phần dưới dùng backing store làm chỉ báo tính toán, không coi nó là VRAM đã đo. AI và staff live tắt trừ hàng yêu cầu bật. Ngưỡng thời gian là p95 trừ khi nói khác.

| Trạng thái | CPU/RSS tăng mục tiêu | Trang trí và tải đồng thời | Mục tiêu khách thấy |
|---|---:|---|---|
| Chờ | ≤15% / 180 MiB | Tĩnh mặc định; không track, AI, worker xử lý ảnh hoặc ticker khi tĩnh | Nút bắt đầu phản hồi ≤100 ms |
| Chọn theme/khung | ≤55% / 240 MiB | Thumbnail tĩnh; tối đa một lượt chuẩn bị theme; không dựng renderer cho từng card | Báo đang tải ≤100 ms; theme local cache lạnh ≤1,5 s |
| Tạo dáng | ≤65% / 280 MiB | Một preview; trang trí ≤30 FPS Balanced; AI opt-in 5–8 Hz tối đa, không xếp hàng | Tỷ lệ frame rớt do trình duyệt tăng ≤2 điểm % so với video-only cùng nguồn; kỳ vọng FPS theo nguồn đo được |
| Đếm/chụp | ≤70% / 320 MiB | Dừng tải trước và AI; dừng nền/canvas động khi vào chụp; lấy frame trước encode | Sai lệch từ hạn đếm đến lấy frame ≤ lớn hơn giữa 100 ms và hai chu kỳ frame nguồn thực đo; không tính là độ trễ màn trập vật lý |
| Xem/chỉnh/chụp lại | ≤45% / 340 MiB | Vẽ khi thao tác; chỉ bật camera khi còn cần; giữ ảnh cũ tới khi thay ô thành công | Phản hồi chỉnh/chọn ô ≤100 ms |
| Ghép/xuất/lưu | ≤150% / 400 MiB | Một export đang chạy; kiểm tra kích thước; không giải mã mọi ảnh lớn cùng lúc | Báo tiến độ ≤100 ms; gói 6 ảnh 1080p thử nghiệm sẵn sàng local ≤5 s; ghi riêng ca 4K hoặc ảnh gốc |
| QR, không tải | ≤15% / 240 MiB | QR tĩnh; tắt camera và AI; dọn dữ liệu chỉ còn cần để sửa/nhận theo chính sách | QR ổn định, không hiện QR trước commit |
| Đỉnh vận hành: capture + staff live + in + tải ảnh | ≤100% / 360 MiB phía browser; backend Go ≤60% một lõi / RSS tuyệt đối ≤128 MiB | Một viewer staff (bắt đầu thử ~480p/15 FPS), một job gửi spooler, tối đa 4 tải ảnh đồng thời để đo vòng đầu; theo dõi thêm driver và tunnel ngoài Go | Giữ ngưỡng chụp như khi không tải; tải vượt sức bị từ chối rõ, không làm mất lượt hoặc phần ảnh đã lưu |

Các trạng thái không cộng ngân sách với nhau. Ghi riêng `cold shell`, `warm shell` và `video-ready`; mục tiêu mở shell local cache lạnh ≤1,5 s, ấm ≤600 ms, không tính chờ người dùng cấp quyền. Cho build production: JS lõi ≤150 KiB nén, CSS ≤35 KiB nén; tổng truyền trước thao tác đầu ≤400 KiB theo encoding triển khai, gồm font/ảnh mặc định. Không có GSAP/Pixi/Rive/WASM/AI trong đồ thị tải ban đầu nếu shell tĩnh không dùng. Kiểm từ manifest và Network, không dựa tên chunk. [Vite: backend integration](https://vite.dev/guide/backend-integration) và [build.modulePreload](https://vite.dev/config/build-options#build-modulepreload) là tài liệu upstream; chưa pin phiên bản Vite của bản viết lại, cần so manifest bản build thực tế.

## Quy tắc cho designer và người viết theme

| Tầng | Mặc định | Chỉ nâng khi |
|---|---|---|
| Lite / reduced motion | Bản tĩnh, đếm số rõ, không parallax/flash; giữ tín hiệu chụp và trạng thái | Không tự nâng vượt yêu cầu reduced motion hoặc lựa chọn tắt của người dùng |
| Balanced | CSS/WAAPI ngắn; thử tối đa một vùng renderer động, DPR ≤1 trên vùng đó | Thiết bị thật giữ ngân sách khi camera chạy; khi hết cảnh không còn loop |
| High | Hiệu ứng có chủ đích; trần đề xuất 60 FPS trang trí; thử DPR ≤1,5 vùng riêng | Chỉ mở sau xác nhận trên cấu hình sự kiện; không dùng làm yêu cầu màn hình/camera 60 FPS |
| Automatic | Bắt đầu Balanced hoặc Lite nếu chưa thẩm định thiết bị; chỉ điều chỉnh trang trí. AI opt-in có giới hạn tải riêng và dừng khi tranh tài nguyên; không đổi chất lượng ảnh | Dùng nhiều cửa sổ quan sát khi có tải hữu ích; phục hồi có hysteresis ngoài đếm/chụp, không vượt trần do nhân viên hoặc người dùng đặt |

Một bề mặt RGBA8 1920×1080 ở DPR 1 ≈7,91 MiB; DPR 1,5 ≈17,80 MiB; DPR 2 ≈31,64 MiB. Đây là phép tính một backing store, chưa tính texture, nhiều lớp, buffer swap hay driver. Hạn chế blur/backdrop-filter trên preview và canvas toàn màn hình; chọn subset font tiếng Việt đã thử, ảnh tĩnh nhẹ, vùng sprite nhỏ. Không làm thay chức năng hoặc bố cục ảnh xuất khi rớt xuống Lite. Xem [vòng đời tài nguyên](06-theme-assets/README.md), [ma trận motion](02-motion-engine/README.md) và [cơ chế thích nghi](07-adaptive-performance/README.md).

## Cách chấp nhận hoặc bác bỏ

So video-only với từng lớp trang trí/AI/staff và tải kết hợp, cùng máy/nguồn/ánh sáng/cấu hình ảnh; thu cả tình trạng nóng, electric source, browser/driver. Lấy p50/p95, số mẫu, tỷ lệ lỗi và xu hướng sau nghỉ; không quy mọi biến động là leak. CPU/RSS quá ngưỡng hoặc preview giảm vượt mục tiêu có lặp lại thì cắt hiệu ứng nặng trước khi thêm tính năng. Đo năng lượng Wh/h trên cùng cấu hình nguồn và độ sáng so với video-only/tĩnh; chưa đặt ngưỡng cứng W khi chưa chọn máy. Bác bỏ một giải pháp nhanh hơn nếu làm chụp nhầm, ảnh mờ hơn cùng đầu vào, mất/chồng ảnh giữa lượt, lệch mặt/khung, QR lộ, in trùng hoặc hỗ trợ bàn phím kém. Trace có overhead: chạy phép đo gọn để lấy KPI, trace riêng để quy nguyên nhân. Chỉ chốt ngân sách sau khi có baseline đổi theme 100 lần, lỗi camera/mạng và thử ca 8 giờ được duyệt.
