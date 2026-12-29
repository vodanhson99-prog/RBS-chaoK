# Stack đã chọn cho web booth tại sự kiện

**Quyết định ngày 28/12/2026.** Viết mới trên nhánh `minhmice-brand-new-day`. Khách đến gian hàng RBS, tạo dáng trước camera CLB. Laptop chạy giao diện trên web. Điện thoại khách để nhận ảnh, không phải thiết bị chụp chính. Không xây nền tảng selfie công cộng từ xa. Không ràng buộc phải giữ mã, thiết kế hay định dạng cũ. Chưa có bản triển khai mới hoặc số đo trên máy sự kiện.

## Danh mục đã chọn

| Thành phần | Công nghệ ưu tiên |
|---|---|
| Frontend | **Svelte 5** |
| Build tool | Vite |
| Language | TypeScript |
| Styling | CSS Variables + Scoped CSS |
| Design system | Theme Engine riêng |
| Animation cơ bản | CSS + Web Animations API |
| Animation phức tạp | GSAP |
| Page transition | Svelte Transitions + View Transitions |
| Particle, game 2D | PixiJS 8, tải theo nhu cầu |
| Mascot | Rive, tải theo nhu cầu |
| Camera | MediaDevices API |
| Xử lý ảnh | Canvas + OffscreenCanvas + Worker |
| AI Gesture | Tùy chọn, không chạy mặc định |
| Backend | Go |
| Database | SQLite |
| Lưu ảnh | Local filesystem |
| Realtime | SSE hoặc WebSocket theo nhu cầu |
| Staff live | WebRTC khi cần |
| QR public | HTTPS + Cloudflare Tunnel nếu chạy local |
| In ảnh | Tích hợp Windows Print Spooler phía máy chủ local |
| Deployment | Một backend phục vụ cả frontend production |

**Không mặc định cần** Next.js, Tailwind, Docker, Redis, Electron, Kubernetes hoặc WebGL toàn màn hình. Không chọn lại stack desktop chỉ vì có thể tiêu thụ ít RAM hơn. Tiêu chí là đáp ứng tốt trên máy mục tiêu, thêm theme thuận tiện và không làm mất lượt chụp.

## Hiểu đúng các lựa chọn có điều kiện

| Chuyện cần giải quyết | Đề xuất dùng trước | Khi nào mới cần thêm |
|---|---|---|
| Chuyển động | CSS và chuyển cảnh sẵn có của Svelte | GSAP nếu nhiều lớp cần đồng bộ. Không để hai bộ điều khiển cùng sửa một thuộc tính. |
| Trang trí | Hình tĩnh, SVG, hiệu ứng ngắn | PixiJS khi có nhiều sprite; Rive khi nhân vật cần phản hồi theo trạng thái. Không tải tất cả trong mọi theme. |
| Trạng thái in | HTTP cho hành động và xem trạng thái | SSE nếu cần cập nhật một chiều liên tục; WebSocket khi cần hai chiều thường xuyên. Không truyền video bằng cả hai. |
| Nhân viên | Điều khiển rõ quyền, không có video khi chưa cần | WebRTC chỉ khi nhân viên được phép xem và đã mở xem. Không chuyển tiếp gương chờ. |
| Nhận ảnh | Tệp đã chốt trên SSD, mã nhận riêng từng lượt | Tunnel đưa các đường dẫn nhận ảnh được phép ra HTTPS khi khách dùng 4G. Không công khai giao diện điều hành. |
| In | Hàng đợi tại máy Windows có driver | Nếu driver chưa sẵn sàng, giữ yêu cầu để nhân viên xử lý; không tự gửi lại khi chưa biết trạng thái lệnh trước. |

## Ranh giới vận hành đề xuất

- **Web không đồng nghĩa phụ thuộc Internet.** Giao diện, font và tài nguyên các theme trình diễn cần có trên máy. Mất mạng ngoài không nên chặn chụp và lưu tại booth. Cần thử với bộ nhớ đệm trình duyệt trống.
- **Một backend không có nghĩa một tiến trình duy nhất trên máy.** Trình duyệt, driver, spooler, kết nối tunnel và relay nếu dùng vẫn tiêu tốn tài nguyên. Đo trên cả máy và tách từng nhóm khi tìm nguyên nhân.
- **Máy chủ local là nơi giữ quyền.** Không gửi PIN, bí mật dịch vụ hay khóa sửa ảnh vào gói frontend. Chỉ phục vụ tệp đủ quyền, không công khai nguyên thư mục lưu ảnh. Điện thoại khách, remote CLB và tài khoản nhân viên có ba phạm vi khác nhau.
- **Ảnh chụp là dữ liệu chính, hiệu ứng là tùy chọn.** Thiếu mascot, lỗi WebGL hay AI không được chặn chụp bằng nút. Không hiển thị QR sẵn sàng khi ảnh chưa lưu được. Một bản in được gửi đi không đồng nghĩa giấy đã ra.
- **Webcam không phải điều khiển thân máy.** Nếu cần JPEG gốc từ máy ảnh thay vì khung video, phải kiểm tra model, driver và phương thức điều khiển riêng; lựa chọn MediaDevices không tự giải quyết yêu cầu đó.

## Chưa chốt bằng quyết định stack

Phần cứng cụ thể; thiết bị nhập tại quầy; cam kết thời gian phục vụ; quy định bật camera khi chờ; thời hạn giữ từng loại ảnh; phiên bản trình duyệt; thứ tự theme phát hành; có giữ dấu S, sửa ảnh trên điện thoại, hình thức thu tiền hoặc staff live trong sự kiện đầu hay không. Cần quyết định riêng trước khi biến thành yêu cầu sản phẩm.

## Đối chiếu kỹ thuật

[Svelte transitions](https://svelte.dev/docs/svelte/svelte-transition) · [Vite tải module theo nhu cầu](https://vite.dev/guide/features) · [GSAP Timeline](https://gsap.com/docs/v3/GSAP/Timeline/) · [Go HTTP](https://go.dev/src/net/http/server.go) · [SQLite phù hợp khi nào](https://www.sqlite.org/whentouse.html) · [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/) · [Windows JOB_INFO_1](https://learn.microsoft.com/en-us/windows/win32/printdocs/job-info-1). Tài liệu nền tảng xác nhận khả năng riêng lẻ, không chứng minh tổ hợp này nhanh nhất.
