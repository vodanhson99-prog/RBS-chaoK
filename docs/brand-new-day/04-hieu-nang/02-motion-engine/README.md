# Chọn motion engine cho booth

## Vấn đề và phạm vi

Booth phải phản hồi chụp, đếm ngược, xem camera và đọc mã QR trước khi đẹp. Mỗi vòng animation, canvas lớn, hiệu ứng blur, cập nhật layout hoặc thư viện tải sớm có thể tranh CPU/GPU, bộ nhớ và thời gian tải với các tác vụ đó; đây là **nguy cơ cần đo**, không phải lỗi hay số đo đã xác nhận tại RBS. Trang trí không quyết định trạng thái nghiệp vụ, thời điểm chụp, kết quả in hoặc sự thành công của phiên. Ngân sách trạng thái và hạ tải chi tiết: [motion.md](../motion.md).

Hiện trạng để đối chiếu: `web/src/components/TetBackdrop.tsx` tạo 7 cánh hoa, 6 tia sáng và các phần tử trang trí; `web/src/tet-backdrop.css` dùng nhiều animation vô hạn, có quy tắc tắt animation cho reduced motion. `web/src/pages/Booth.tsx` có canvas overlay và đường ghép ảnh. Đây là mã React cũ, không phải benchmark hay bằng chứng giải pháp mới Svelte chạy nhanh/chậm; không kết luận số FPS, tải GPU hoặc lỗi từ việc đọc mã.

## Quyết định

Mặc định CSS cho phản hồi đơn giản; Svelte transition cho phần tử vào/ra gắn với trạng thái; WAAPI khi cần điều khiển vòng đời bằng JS; View Transitions chỉ tăng cường chuyển cảnh khi hỗ trợ. GSAP chỉ tải theo nhu cầu khi timeline thật sự cần phối hợp nhiều đoạn. PixiJS 8 hoặc Rive chỉ tải cùng theme có nhu cầu cụ thể, không nằm trên đường khởi động hay đường chụp; cả hai có ảnh tĩnh thay thế. Canvas 2D phù hợp thao tác pixel/ghép ảnh sẵn có, không cần đưa mọi hiệu ứng vào canvas. WebGL/WebGPU là backend kỹ thuật, không phải lý do thêm engine; không bắt buộc GPU mới. Motion là **so sánh**, không đề xuất thêm dependency vào stack đã chọn.

## Ma trận hiệu ứng và vòng đời

| Công cụ | Chọn khi / không chọn khi | Kích hoạt, dừng và thu dọn | Giá phải trả và phương án giảm |
|---|---|---|---|
| CSS transitions / animations | Nút, viền, fade, chuyển trạng thái đơn giản; không dùng chuỗi phức tạp cần đồng bộ nghiệp vụ | Class/trạng thái điều khiển; bỏ animation hoặc đặt tĩnh khi ẩn, giảm chuyển động, chụp hoặc rời màn. Xóa phần tử/style theo vòng đời | Ưu tiên transform/opacity, không bảo đảm miễn layout/paint; tránh vô số animation vô hạn. Nếu quá tải bỏ trang trí, không bỏ trạng thái chọn |
| WAAPI | Điều khiển play/pause/cancel theo tương tác, hiệu ứng DOM ngắn; không cần cho hover đơn giản | Tạo `Animation` lúc có sự kiện; pause khi ẩn, cancel khi hủy/rời; giữ trạng thái cuối trong UI độc lập | Điều khiển rõ nhưng phải quản lý handle và kết thúc/hủy; nếu không hỗ trợ hoặc reduced motion thì cập nhật DOM tức thời |
| Svelte 5 transition/animate | Vào/ra thành phần hoặc danh sách Svelte theo trạng thái; không dùng làm đồng hồ chụp | Mount/unmount hoặc thay đổi danh sách kích hoạt; dọn tài nguyên tự tạo khi component hủy; chú ý outro có thể giữ DOM đến khi kết thúc | Đồng bộ UI thuận tiện nhưng dễ giữ tài nguyên quá lâu nếu buộc cleanup chỉ vào unmount; dừng vòng nặng ngay khi rời trạng thái nghiệp vụ. Reduced motion chuyển tức thời |
| View Transitions | Chuyển giữa màn chọn chủ đề/khung có ích cho định hướng; không dùng cho đếm ngược, camera trực tiếp, QR hoặc đường chụp | Feature-detect `document.startViewTransition`; cập nhật trạng thái dù API không có hoặc bị bỏ qua. Tắt chuyển động khi giảm chuyển động; không dựa vào hoạt ảnh để hoàn tất thao tác | Snapshot có thể che nội dung, tốn bộ nhớ; tránh snapshot camera riêng tư hoặc che live preview; fallback đổi màn tức thời và giữ focus hợp lý |
| GSAP | Timeline nhiều phần tử, đảo/seek cần thiết cho một theme; không thêm cho fade đơn | Import khi theme cần; quản lý timeline/context, pause lúc ẩn, `revert()` khi rời; dọn listener ngoài context | Thêm JS và chi phí bảo trì; thay bằng CSS/WAAPI hoặc tĩnh khi tải lỗi/áp lực |
| PixiJS 8 | Nhiều sprite, tương tác 2D trong vùng giới hạn, đã đo có lợi; không dùng phủ toàn trang chỉ để làm nền | Tải theo theme, bắt đầu ticker khi hiển thị; dừng ticker khi ẩn/chụp; hủy app và tài nguyên **do màn sở hữu**, không hủy texture dùng chung | Tốn khởi tạo GPU, texture và JS; giảm sprite, vùng vẽ, DPR; lỗi khởi tạo/mất context thì chuyển ảnh tĩnh, không chặn UI |
| Rive | Nhân vật/vector có state machine thực sự cần tương tác; không dùng nếu SVG tĩnh đủ | Tải runtime và `.riv` khi cần, phát theo trạng thái, pause khi ẩn/chụp, cleanup khi rời; kiểm soát tài nguyên asset và lỗi tải | Runtime/WASM và asset tăng tải; thay bằng poster tĩnh; nút chính vẫn là DOM có nhãn, bàn phím, không phụ thuộc canvas |
| Motion (chỉ so sánh) | Có thể biểu diễn animation/timeline cho UI; không thêm vào stack chỉ để nhân đôi CSS/WAAPI/GSAP | Nếu đánh giá độc lập trong tương lai: quản lý playback, cleanup theo phiên bản được chọn | Thêm dependency và cách làm thứ hai; không có benchmark hay quyết định dùng Motion ở RBS |
| Canvas 2D | Ghép ảnh, crop, hoặc vẽ lại theo tương tác; không redraw video mỗi frame chỉ để trang trí | Vẽ khi dữ liệu thay đổi; nếu có RAF thì hủy khi ẩn/rời; giải phóng bitmap, canvas và listener theo ownership | Pixel lớn tốn bộ nhớ; giới hạn vùng/DPR **trang trí**, không tự giảm ảnh chụp. Lỗi vẽ thì giữ ảnh gốc và thông báo |
| WebGL | Cảnh 2D nhiều đối tượng hoặc shader sau khi chứng minh cần; không cho nút/QR | Render khi cần, dừng loop; xử lý context lost/restored, giải phóng GPU resources do mình sở hữu | Driver/context và bộ nhớ GPU biến thiên; fallback Canvas 2D hoặc tĩnh, không coi khôi phục context là chắc chắn |
| WebGPU | Thử nghiệm riêng nếu tác vụ đồ họa đặc biệt chứng minh lợi ích; không là yêu cầu cho khách | Feature-detect adapter/device; dừng công việc và xử lý device loss, giải phóng tài nguyên theo ownership | Hỗ trợ phụ thuộc trình duyệt/thiết bị và môi trường; fallback WebGL/Canvas 2D hoặc tĩnh, tuyệt đối không chặn chụp |

Các hàng là lựa chọn theo bài toán, không phải bảng xếp hạng FPS. Canvas/Pixi/Rive không thay thế HTML ngữ nghĩa cho điều khiển thiết yếu. Không có cam kết `transform` luôn chạy trên compositor hoặc GPU luôn nhanh hơn CPU.

## Điều phối, an toàn và tải theo nhu cầu

1. Mỗi màn/theme sở hữu animation, ticker, listener, observer, canvas và asset của nó. Kết thúc theo **trạng thái nghiệp vụ**, không chờ outro; dừng tác vụ rồi giải phóng tài nguyên riêng. Với Svelte `onMount`, cleanup phải được trả về đồng bộ; nếu import/init bất đồng bộ hoàn tất sau khi rời màn, hủy kết quả vừa tạo thay vì gắn lại màn đã rời.
2. Chờ chỉ chạy nền nhẹ khi nhìn thấy; chọn theme/khung chỉ chạy hiệu ứng lựa chọn ngắn. Tạo dáng ưu tiên video và nút chụp; đếm ngược dựa thời gian thực, không dựa frame. Khi chụp dừng trang trí; chỉnh ảnh chỉ redraw theo thay đổi; QR tĩnh, rõ và quét được. Nhấn chụp không chờ transition, import, GPU hoặc hoạt ảnh hoàn tất.
3. Tab ẩn: dừng trang trí, tạm dừng/hủy đếm ngược chưa chụp; khi trở lại yêu cầu bắt đầu lại, không tự chụp. Không hủy công việc lưu/xuất đã xác nhận và không làm mất ảnh. Camera theo vòng đời phiên riêng, không mặc nhiên giữ track khi rời phiên.
4. `prefers-reduced-motion` và lựa chọn tắt chuyển động của khách đều đưa về tĩnh/tức thời, vẫn hiện số đếm, thông báo và nút. Không flash nhanh; không để hiệu ứng che khuôn mặt, chỉ dẫn hay QR. Trạng thái focus và thông báo không phụ thuộc chuyển động.
5. Gói đầu chỉ chứa UI cần để bắt đầu. Dynamic import GSAP/Pixi/Rive và asset theo theme thực sự chọn; không preload toàn bộ theme, WASM hay texture. Ảnh poster và điều khiển cốt lõi có sẵn trước khi tải engine; lỗi import, asset hoặc GPU giữ luồng chụp hoạt động và báo nhân viên nếu phần trang trí không khả dụng. Đo kích thước thực tế chunk nén, parse/execute và số request, không giả định tree-shaking tự loại hết phụ thuộc.
6. Điểm xuất phát **đề xuất, chưa đo**: animation trang trí lúc chờ 24–30 FPS hoặc tĩnh; trong cửa sổ 5 giây hiển thị và có chuyển động, nếu trên 20% khoảng cách frame vượt 1,5 lần chu kỳ mục tiêu hoặc có ít nhất 2 long task trên 50 ms, giảm một cấp: bỏ hạt/blur, rồi giới hạn 30 FPS và giảm vùng vẽ/DPR trang trí, cuối cùng tĩnh. Chỉ hồi từng cấp sau 20 giây ổn định ngoài đếm ngược/chụp. Không dùng ngưỡng này làm lời hứa hoặc thay cho đo video và độ trễ chụp riêng.

## Đo và tiêu chí bác bỏ

Trên đúng laptop, trình duyệt, camera, màn hình, nguồn điện và theme sự kiện: so A tĩnh/video với B thêm từng hiệu ứng, cùng cảnh và số lượt, cả lúc máy nóng. Ghi phiên bản ứng dụng/browser/GPU, kích thước chunk và thời gian tải, p50/p95 thời gian thao tác–phản hồi và thao tác–ảnh sẵn sàng, frame interval trang trí, long task, bộ nhớ theo thời gian, video frame quan sát được, tỉ lệ chụp lỗi và quét QR. Đo riêng thời gian import/init và chuyển theme; lặp nhiều phiên, kiểm tra tab ẩn, reduced motion, lỗi tải và mất context. Không ghi ảnh, khuôn mặt hay định danh học sinh. DevTools chỉ quan sát phía trình duyệt, không chứng minh FPS cảm biến hay độ trễ màn trập vật lý.

Bác bỏ lựa chọn engine hoặc hạ cấp nếu trên máy sự kiện hiệu ứng làm p95 chụp/phản hồi xấu đi có ý nghĩa so với A, tăng lỗi, làm QR khó quét, che chỉ dẫn, gây khó chịu, tăng bộ nhớ không ổn định qua các vòng vào/ra, hoặc không đáp ứng ngưỡng đội vận hành đặt trước thử nghiệm. Bác bỏ chính ngưỡng 5 giây/20% nếu nó hạ cấp sai khi khách thấy mượt, hoặc bỏ sót chậm chụp/video; hiệu chỉnh bằng dữ liệu, không tuyên bố đạt khi chưa đo. Quyết định cuối cùng cần cả kết quả đo lẫn quan sát khách và nhân viên.

## Nguồn, phạm vi và khoảng trống

Nguồn chính thức dưới đây xác nhận khả năng/cách dùng, **không xác nhận hiệu năng RBS**; tài liệu web được truy cập khi nghiên cứu, phiên bản trình duyệt tại sự kiện chưa xác định.

| Kiểm chứng | Nguồn chính và phạm vi | Kết luận / khoảng trống |
|---|---|---|
| Thuộc tính animation và chi phí render | [web.dev animations guide](https://web.dev/articles/animations-guide), web hiện hành | Hỗ trợ ưu tiên transform/opacity và kiểm tra trace; từng hiệu ứng vẫn cần đo |
| CSS/WAAPI và giảm chuyển động | [MDN Web Animations API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Animations_API), [reduced motion](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion) | API và lựa chọn truy cập được tài liệu hóa; chưa kiểm tra browser booth |
| Snapshot và fallback chuyển cảnh | [MDN View Transition API](https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API) | Same-document transition và snapshot được hỗ trợ theo tài liệu; kiểm tra phiên bản thực tế, không giả định mọi biến thể API đều có |
| Cleanup component | [Svelte lifecycle](https://svelte.dev/docs/svelte/lifecycle-hooks), Svelte 5; Context7 trả nguồn 5.59.2 | `onMount` chỉ nhận cleanup được trả đồng bộ; cần kiểm tra phiên bản khóa khi triển khai |
| Timeline cleanup | [GSAP context](https://gsap.com/docs/v3/GSAP/gsap.context/), GSAP 3 | `revert()` thu hồi animation thuộc context; listener ngoài context cần cleanup riêng |
| Pixi lifecycle | [Pixi ticker](https://github.com/pixijs/pixijs/blob/dev/src/ticker/__docs__/ticker.md), [application](https://github.com/pixijs/pixijs/blob/dev/src/app/__docs__/app.md), Pixi 8 theo Context7 | Có stop/remove/destroy; nguồn nhánh dev có thể thay đổi, cần xác nhận theo bản lock và ownership texture |
| Rive lifecycle | [Rive web parameters](https://rive.app/docs/runtimes/web/rive-parameters), tài liệu runtime web hiện hành | Có pause/stop và API vòng đời; runtime/asset cụ thể và chi phí tải chưa xác định |
| WebGL/WebGPU lỗi thiết bị | [MDN webglcontextlost](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/webglcontextlost_event), [MDN GPUDevice lost](https://developer.mozilla.org/en-US/docs/Web/API/GPUDevice/lost) | Có cơ chế báo mất context/device; phục hồi và hỗ trợ máy booth chưa xác minh |
| Motion so sánh | [Motion documentation](https://motion.dev/docs) | Nguồn tham khảo, không chọn dependency hoặc khẳng định hơn kém hiệu năng |
| Nhấp nháy | [WCAG 2.2: Three Flashes](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html) | Hạn chế rủi ro bằng cách tránh flash; kiểm thử tiếp cận thực tế vẫn cần |

Argus đã được gọi nhưng trả không đủ nguồn, các engine Brave/DuckDuckGo/Google CSE phản hồi một phần; không dùng kết quả tìm kiếm làm chứng cứ. Context7 trả tài liệu PixiJS, GSAP và Svelte như trên; trang MDN View Transition và Rive được mở trực tiếp. Chưa có phép đo hoặc kiểm tra thiết bị, khả năng trình duyệt, bundle và trải nghiệm khách tại RBS.
