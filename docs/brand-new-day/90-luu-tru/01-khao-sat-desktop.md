# RBS Photobooth — Brand New Day

> **Lưu trữ · 28/12/2026 · vòng 1.** Yêu cầu lúc đó: khảo sát 10 rồi mở rộng khoảng 20 tổ hợp, ưu tiên viết lại, giảm tài nguyên máy và giúp người vận hành. Hướng desktop đã nhường chỗ cho booth web. Không dùng các ngưỡng RAM, CPU, thời gian và thứ hạng dưới đây như số đo hoặc cam kết. Bản ghi dưới đây giữ nội dung tư vấn lúc đó, chuẩn hóa trình bày Markdown. Nhận định định tính chưa qua benchmark; trạng thái mã và đường dẫn tính tại `71d6175`. Không phải đặc tả triển khai.

**Đề xuất ban đầu: viết lại hoàn toàn theo kiến trúc Desktop Native + Local-first + Web Companion.** Không mặc định giữ React, Node.js, Python, MediaPipe hay bất kỳ công nghệ cũ nào.

Đã tạo và chuyển sang nhánh `minhmice-brand-new-day` từ `main` (`71d6175`). Git không cho phép khoảng trắng trong tên nhánh. Chưa xoá hoặc sửa mã nguồn, chưa push.

Đã nghiên cứu bằng **Argus Web Search**, kết hợp Context7 và tài liệu chính thức của Microsoft, Nikon, Canon, Qt cùng các nền tảng liên quan.

#### Phạm vi tra cứu
- 41 · Truy vấn Argus
- 37 · Truy vấn có kết quả
- 20 · Combo công nghệ khảo sát
- 3 · Ứng viên ưu tiên

## 1. Dự án hiện tại đang lãng phí tài nguyên ở đâu?

Sau khi đọc mã nguồn, vấn đề đáng quan tâm nhất không phải React hay Node.js, mà là cách xử lý camera và ảnh.

| Vấn đề | Hiện trạng | Hướng viết mới |
|---|---|---|
| Nhận diện tay | Chạy theo `requestAnimationFrame` | Chỉ chạy khi cần kích hoạt |
| Camera | Yêu cầu 1920×1080 cho luồng video | Tách preview và ảnh chụp |
| Canvas | Đặt lại kích thước liên tục | Tái sử dụng bộ đệm |
| MediaPipe | Nhận diện cả khi đang chỉnh ảnh | Tạm dừng hoàn toàn |
| Bộ nhớ ảnh | Giữ nhiều canvas ảnh gốc trong RAM | JPEG trên SSD, thumbnail trong RAM |
| Ghép ảnh | Tạo thêm canvas cho từng ảnh | Xử lý tuần tự |
| In ảnh | Gọi PowerShell từ API | Tích hợp trực tiếp driver hệ điều hành |
| Staff live | WebRTC truyền video | Chỉ truyền khi nhân viên yêu cầu |
| Triển khai | Nhiều môi trường phát triển | Một ứng dụng cài đặt và chạy |
| Python và web | Hai ứng dụng riêng biệt | Một lõi xử lý duy nhất |

Các vị trí đáng chú ý:

- `web/src/lib/capture.ts:85` — vòng lặp xử lý camera.
- `web/src/lib/hands.ts:23` — khởi tạo nhận diện tay.
- `web/src/pages/Booth.tsx:273` — lưu ảnh gốc vào canvas.
- `web/src/lib/photoPack.ts:7` — xuất bộ ảnh.
- `api/print-image.ps1:1` — xử lý in.

#### Chi phí bộ nhớ ảnh chưa nén

Tính theo bộ đệm RGBA 4 byte/pixel, chưa bao gồm bản sao, GPU, giao diện và runtime.

| Độ phân giải | Một ảnh | Sáu ảnh |
|---|---:|---:|
| 640×360 | 0,88 MiB | 5,27 MiB |
| 1024×768 | 3 MiB | 18 MiB |
| 1280×720 | 3,52 MiB | 21,09 MiB |
| 1920×1080 | 7,91 MiB | 47,46 MiB |
| 3840×2160 | 31,64 MiB | 189,84 MiB |

Chỉ riêng việc quản lý vòng đời ảnh đã có tiềm năng tiết kiệm đáng kể RAM, chưa cần đổi ngôn ngữ.

Nguồn: [MDN Canvas](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/width), [MDN VideoFrameCallback](https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback), [Google MediaPipe](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker/web_js).

## 2. Hai phát hiện quan trọng về phần cứng

#### Nikon Webcam Utility đang giới hạn chất lượng

Theo [tài liệu chính thức Nikon Webcam Utility 1.1.1](https://downloadcenter.nikonimglib.com/en/download/sw/220.html):

- Độ phân giải đầu ra: **1024×768**.
- Tốc độ tối đa khoảng **10–15 FPS**.
- Máy ảnh có thể nóng và tự ngừng Live View khi sử dụng lâu.

Điều này nghĩa là yêu cầu webcam 1080p trong ứng dụng không đảm bảo nhận được ảnh 1080p thực sự.

**Hướng đáng nghiên cứu hơn:** điều khiển máy Nikon trực tiếp qua [Nikon SDK](https://sdk.nikonimaging.com/apply/), sử dụng Live View để tạo dáng và lấy JPEG gốc khi nhấn chụp, nếu model hỗ trợ.

#### Canon SELPHY CP1000 quyết định tốc độ phục vụ

Theo [thông số chính thức Canon](https://www.canon-europe.com/for_home/product_finder/printers/direct_photo/selphy_cp1000/specifications/), một bản in postcard mất khoảng **47 giây**, chưa tính xử lý giấy.

Vì vậy, không nên để khách đứng chờ máy in mới bắt đầu lượt tiếp theo.

Luồng vận hành mới nên tách biệt **chụp ảnh, nhận ảnh và in ảnh**. Khách mới có thể chụp trong lúc máy in đang xử lý lượt trước.

---

## 3. Nghiên cứu 20 combo công nghệ

Tiêu chí xếp hạng đề xuất:

| Tiêu chí | Trọng số |
|---|---:|
| RAM, CPU, GPU và điện năng | 35% |
| Camera và xử lý ảnh | 20% |
| Độ ổn định khi chạy sự kiện | 15% |
| Trải nghiệm người dùng | 15% |
| Cài đặt, triển khai | 10% |
| Khả năng bảo trì | 5% |

**Phạm vi nhận định**
Thứ hạng và mức tài nguyên dưới đây là **[INFERENCE] — đánh giá kiến trúc**, dựa trên tài liệu và đặc điểm kỹ thuật. Chưa phải benchmark trên laptop chạy booth. Không gán số RAM, CPU giả định cho từng framework.

### Nhóm A — Native hiệu suất cao

| Hạng | Combo | Tài nguyên dự kiến | Đánh đổi |
|---:|---|---|---|
| **1** | **C++23 + Win32 + Direct2D + Media Foundation + WIC + SQLite** | Rất thấp | Phát triển khó nhất |
| **2** | **Rust + Slint + windows-rs + WIC + SQLite + Axum** | Rất thấp | Tích hợp camera native cần công sức |
| **3** | **C# + .NET 10 + WinUI 3 + MediaCapture + SQLite + Kestrel** | Thấp | Phụ thuộc Windows |
| 4 | C++ + Qt 6 Widgets + Qt Multimedia + QPrinter + SQLite | Thấp | Đóng gói và giấy phép Qt |
| 5 | C++ + Qt Quick + GStreamer + libvips | Thấp–vừa | Nhiều thành phần multimedia |
| 6 | Rust + egui + wgpu + Media Foundation | Thấp | UI cảm ứng cần tinh chỉnh nhiều |
| 7 | Rust + Iced + windows-rs + image + Axum | Thấp | Phải tự tích hợp nhiều chức năng |
| 8 | C# + WPF + Direct3D + Media Foundation + SQLite | Thấp–vừa | UI hiện đại cần tùy biến |
| 9 | C# + WinForms + WIC + PrintDocument | Thấp | Thiết kế giao diện bị hạn chế |
| 10 | C# + Avalonia + Skia + GStreamer | Vừa | Đổi hiệu suất lấy đa nền tảng |

**Kết luận nhóm A:** phù hợp nhất nếu muốn booth nhẹ, chạy độc lập, kiểm soát tốt thiết bị USB và không cần trình duyệt để vận hành.

Nguồn: [Microsoft Media Foundation](https://learn.microsoft.com/en-us/windows/win32/medfound/audio-video-capture-in-media-foundation), [Direct2D](https://learn.microsoft.com/en-us/windows/win32/direct2d/direct2d-overview), [Rust for Windows](https://learn.microsoft.com/en-us/windows/dev-environment/rust/rust-for-windows), [Slint](https://docs.slint.dev/latest/docs/slint/guide/backends-and-renderers/backends_and_renderers/), [Qt Multimedia](https://doc.qt.io/qt-6/qmediacapturesession.html), [GStreamer](https://gstreamer.freedesktop.org/documentation/app/appsink.html).

### Nhóm B — Desktop lai, giao diện web

| Hạng | Combo | Tài nguyên dự kiến | Đánh đổi |
|---:|---|---|---|
| 11 | Tauri 2 + Rust + Vanilla TypeScript + SQLite | Thấp–vừa | Vẫn có WebView |
| 12 | Tauri 2 + Svelte + Rust + libvips | Thấp–vừa | Cần quản lý truyền dữ liệu native/web |
| 13 | Tauri 2 + SolidJS + Rust + Media Foundation | Thấp–vừa | Hai lớp xử lý |
| 14 | Wails + Go + Svelte + SQLite | Vừa | Camera Windows cần cầu nối native |
| 15 | C# + WebView2 + Vanilla TypeScript + Kestrel | Vừa | WebView2 tạo thêm tiến trình |

Tauri có ưu điểm không cần đóng gói nguyên trình duyệt Chromium riêng. Tuy nhiên, **bộ cài nhỏ không đồng nghĩa RAM thấp**.

Microsoft xác nhận WebView2 sử dụng kiến trúc đa tiến trình và có chi phí khởi động, bộ nhớ riêng.

Nguồn: [Tauri Process Model](https://v2.tauri.app/concept/process-model/), [Microsoft WebView2 Performance](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/performance), [Wails](https://v3.wails.io/quick-start/installation/).

### Nhóm C — Web kiosk và kiến trúc tối giản

| Hạng | Combo | Tài nguyên dự kiến | Đánh đổi |
|---:|---|---|---|
| 16 | Go + net/http + Vanilla JS + Edge Kiosk | Vừa | Phụ thuộc trình duyệt |
| 17 | Rust + Axum + Vanilla TS + OffscreenCanvas | Vừa | Camera vẫn qua Web API |
| 18 | C# + ASP.NET Core + Svelte + Edge Kiosk | Vừa | Phải duy trì cả browser và server |
| 19 | C++ + HTTP server nhúng + PWA + Web Workers | Vừa | Giao tiếp ảnh giữa hai lớp |
| 20 | Go + HTML server-rendered + SSE + camera native | Thấp–vừa | Preview từ native sang web cần tối ưu riêng |

Nhóm này phù hợp nếu muốn mọi thiết bị truy cập bằng trình duyệt và không muốn phát triển giao diện desktop riêng.

Nguồn: [Windows Kiosk](https://learn.microsoft.com/en-us/windows/configuration/kiosk/), [OffscreenCanvas](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas), [Axum](https://docs.rs/axum/latest/axum/struct.Router.html), [ASP.NET Core Kestrel](https://learn.microsoft.com/en-us/aspnet/core/fundamentals/servers/kestrel?view=aspnetcore-10.0).

---

## 4. Ba ứng viên đáng đầu tư nhất

Sau khi loại những phương án không phù hợp với mục tiêu tiết kiệm tài nguyên, còn ba hướng thực sự đáng cân nhắc.

#### A — C++ Native
**Ưu tiên hiệu suất tuyệt đối**

- C++23
- Win32
- Direct2D / Direct3D
- Media Foundation
- Windows Imaging Component
- Nikon SDK nếu tương thích
- SQLite
- Windows Print Spooler

Kiểm soát bộ nhớ, camera và GPU ở mức thấp nhất.

Đánh đổi: thời gian phát triển, bảo trì và độ phức tạp cao.

#### B — Rust Native
**Ưu tiên cân bằng dài hạn**

- Rust
- Slint UI
- windows-rs
- Media Foundation
- WIC
- Axum
- SQLite

Không cần WebView cho booth. Có thể dùng Rust cho cả camera, xử lý ảnh và server nhận ảnh.

Đánh đổi: tích hợp SDK phần cứng và thiết kế UI phức tạp hơn C#.

#### C — C# Native
**Ưu tiên vận hành thực tế**

- .NET 10
- WinUI 3
- MediaCapture
- MediaFrameReader
- WIC
- SQLite
- Kestrel
- Native Windows Printing

Hệ sinh thái Windows đồng nhất, thuận lợi cho camera, máy in và giao diện cảm ứng.

Đánh đổi: có chi phí runtime .NET và phụ thuộc Windows.

#### So sánh trực tiếp

| Tiêu chí | C++ | Rust | C# |
|---|---|---|---|
| Tiềm năng tiết kiệm RAM | Rất cao | Rất cao | Cao |
| Kiểm soát CPU | Rất cao | Rất cao | Cao |
| Tích hợp Windows | Rất tốt | Tốt | Rất tốt |
| Tích hợp Nikon SDK | Thuận lợi | Qua FFI | Qua interop |
| In Canon | Rất tốt | Tốt | Rất tốt |
| UI cảm ứng | Tốn công | Tốt | Rất tốt |
| An toàn bộ nhớ | Tự quản lý | Cao | Cao |
| Bảo trì | Khó | Trung bình | Dễ hơn |
| Đa nền tảng | Thấp với stack trên | Khá | Thấp với WinUI |

**Khuyến nghị sơ bộ:** Rust + Slint nếu đặt tài nguyên lên hàng đầu nhưng vẫn muốn bảo trì lâu dài; C# + WinUI 3 nếu đây là ứng dụng Windows phục vụ sự kiện thực tế với Nikon và Canon.

C++ chỉ nên thắng khi benchmark chứng minh lợi ích đủ lớn so với chi phí phát triển.

---

## 5. Những thay đổi kiến trúc quan trọng hơn việc chọn framework

### Camera theo nhu cầu

Thay vì chạy mọi chức năng suốt thời gian ứng dụng mở:

| Trạng thái | Camera | AI nhận diện | Xử lý ảnh |
|---|---|---|---|
| Chờ khách | Tắt hoặc standby | Tắt | Không |
| Chọn khung | Standby | Tắt | Thumbnail |
| Tạo dáng | Preview | Tùy chọn, 5–8 FPS | Không |
| Đếm ngược | Preview | Tắt | Không |
| Chụp | Ảnh chất lượng cao | Tắt | Một ảnh |
| Xem lại | Tạm dừng nếu thiết bị cho phép | Tắt | Ảnh đang chọn |
| Nhận QR | Không cần | Tắt | Xuất ảnh |
| In | Độc lập | Tắt | Hàng đợi |

Các mức FPS là mục tiêu thử nghiệm, không phải giới hạn đã xác nhận.

### Không xử lý ảnh lớn khi không cần

- Preview ở độ phân giải vừa đủ.
- Chỉ lấy ảnh đầy đủ tại thời điểm chụp.
- Giữ tối đa số bộ đệm video cần thiết.
- Không xếp hàng những frame đã lỗi thời.
- Lưu ảnh gốc xuống SSD và giữ thumbnail trong RAM.
- Chỉ giải mã ảnh đang chỉnh sửa.
- Xuất ảnh theo hàng đợi có giới hạn.
- Không dùng Base64 để truyền ảnh nội bộ khi có thể dùng dữ liệu nhị phân.

Microsoft có sẵn cơ chế [MediaFrameReader lấy frame mới nhất](https://learn.microsoft.com/en-us/windows/apps/develop/camera/process-media-frames-with-mediaframereader). Với xử lý ảnh lớn, [libvips](https://www.libvips.org/index.html) cũng đáng thử nghiệm nhờ cơ chế xử lý theo nhu cầu.

### Local-first thực sự

- Không cần Internet để mở booth.
- Không cần Internet để chụp.
- Không cần Internet để in.
- Không cần Docker, Redis hoặc database server riêng.
- SQLite lưu phiên chụp, trạng thái và hàng đợi.
- JPEG lưu trực tiếp trên SSD.
- QR công khai hoạt động khi có mạng.
- Điện thoại nhân viên dùng giao diện web nhỏ, không cần cài app.
- Khách không cần đăng nhập hoặc tải ứng dụng.

SQLite phù hợp với lưu trữ cục bộ và mô hình một ứng dụng quản lý ghi dữ liệu. [Tài liệu chính thức SQLite](https://www.sqlite.org/whentouse.html).

### Trải nghiệm vận hành

Mục tiêu nên là:

**Nhân viên:** mở ứng dụng, kiểm tra camera và máy in, bắt đầu sự kiện.

**Khách:** chọn khung, tạo dáng, chụp, nhận QR, rời booth.

**Máy in:** xử lý độc lập sau khi nhân viên duyệt.

Không yêu cầu nhân viên mở terminal, chạy npm, thiết lập biến môi trường hay khởi động nhiều chương trình thủ công.

---

## 6. Ngân sách tài nguyên đề xuất

Đây là **mục tiêu nghiệm thu ban đầu**, chưa phải kết quả đo được. Phạm vi tính gồm ứng dụng booth và server tích hợp, cần đo riêng driver, tunnel và các tiến trình phụ thuộc.

| Hạng mục | Mục tiêu |
|---|---:|
| RAM khi chờ | ≤ 100 MB |
| RAM khi preview | ≤ 200 MB |
| RAM khi chụp, ghép ảnh | ≤ 350 MB |
| CPU khi chờ | ≤ 1% |
| CPU khi preview không AI | ≤ 10% |
| Khởi động ứng dụng | ≤ 3 giây |
| Xuất bộ ảnh sau xác nhận | ≤ 2 giây |
| Phản hồi thao tác UI | ≤ 100 ms |
| Chạy liên tục | 8 giờ |
| Bộ nhớ tăng sau 100 lượt | ≤ 10% |

Cần benchmark cùng phần cứng, cùng nguồn camera, cùng độ phân giải và cùng chất lượng đầu ra trước khi kết luận stack nào nhẹ nhất.

---

## 7. Những thứ đề xuất không mang sang bản mới

Với định hướng viết lại từ đầu:

- Không tái sử dụng mã nguồn cũ.
- Không duy trì đồng thời Python desktop và web booth.
- Không mặc định sử dụng React, Node.js, Fastify hay Vite.
- Không mặc định giữ MediaPipe.
- Không mặc định giữ cơ chế nhận diện chữ S.
- Không giữ thiết kế giao diện cũ nếu không phục vụ trải nghiệm mới.
- Không phụ thuộc cấu trúc API hay định dạng dữ liệu cũ.
- Không tự động bê toàn bộ tính năng cũ sang.

Chỉ lấy bài toán thực tế làm căn cứ xây dựng lại sản phẩm. Nhánh `main` vẫn là bản tham chiếu để không mất công việc trước đây.

---

## 8. Quyết định cần làm rõ trước tiên

Đây là dự án thiết kế lại toàn bộ kiến trúc, không phải một đợt refactor. Thông tin quan trọng nhất còn thiếu là phần cứng triển khai thực tế. Nó quyết định khả năng dùng Nikon SDK, chất lượng ảnh, GPU acceleration và việc có nên bỏ hoàn toàn nền tảng web trên máy booth.

**Bạn dự định chạy photobooth mới trên những thiết bị cụ thể nào, gồm cấu hình máy tính, hệ điều hành, model máy ảnh và máy in thực tế?**
