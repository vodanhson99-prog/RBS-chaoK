# RBS Photobooth — Web-first, Experience-first

> **Lưu trữ · 28/12/2026 · vòng 2.** Yêu cầu lúc đó: xếp hạng lại cho web có nhiều theme, motion và transition để thu hút người chụp. Câu hỏi cuối đã được trả lời: chỉ làm booth tại sự kiện bằng máy ảnh CLB; chọn bảng stack ở mục 9. Không mặc định duyệt mọi tính năng. Bản ghi dưới đây giữ nội dung tư vấn lúc đó, chuẩn hóa trình bày Markdown. Nhận định định tính chưa qua benchmark; trạng thái mã và đường dẫn tính tại `71d6175`. Không phải đặc tả triển khai.

Với mục tiêu mới, **nên thay đổi hoàn toàn thứ tự ưu tiên công nghệ**. Không còn tìm cách xây dựng ứng dụng desktop nhẹ nhất, mà tìm stack web tạo được trải nghiệm hấp dẫn nhất trong giới hạn tài nguyên hợp lý.

**Combo đề xuất đứng đầu: Svelte 5 + Vite + TypeScript + GSAP + CSS native + PixiJS theo nhu cầu + Go + SQLite.**

Mục tiêu không phải làm một website có chức năng chụp ảnh, mà làm một **trải nghiệm giải trí tương tác khiến người đi ngang muốn dừng lại, chụp thử, rủ bạn bè và chia sẻ ảnh**.

Đã nghiên cứu thêm qua Argus Web Search, Context7, tài liệu framework, sản phẩm photobooth thương mại và nghiên cứu hành vi tương tác với màn hình công cộng.

---

## 1. Phát hiện quan trọng nhất: Làm sao để thu hút người chụp?

Có một nghiên cứu rất sát với bài toán này: [Looking Glass — CHI 2012](https://www.unibw.de/usable-security-and-privacy-en/research/projects/looking-glass).

Nhóm nghiên cứu đặt ba màn hình tương tác tại cửa hàng trong ba tuần, thu thập dữ liệu 502 phiên tương tác.

Kết quả so với màn hình quảng bá truyền thống có lời mời tương tác:

| Phương pháp thu hút | Mức tăng tương tác |
|---|---:|
| Hiển thị trực tiếp hình ảnh phản chiếu của người đi ngang | +90% |
| Hiển thị bóng người tương tác | +47% |
| Màn hình quảng bá thông thường | Mốc so sánh |

Nghiên cứu còn phát hiện:

- Người đi ngang cần khoảng 1,2 giây để nhận ra màn hình có thể tương tác.
- Khi một người bắt đầu tương tác, những người khác có xu hướng tập trung lại phía sau.
- Hình ảnh phản chiếu hiệu quả hơn hình đại diện mô phỏng.

Đây là kết quả nghiên cứu màn hình công cộng, **không phải cam kết RBS sẽ tăng 90% lượt chụp**. Nhưng nó cung cấp hướng thử nghiệm đáng giá hơn việc đơn thuần thêm animation.

Hai sản phẩm thương mại [Simple Booth](https://docs.simplebooth.com/customization-guide/experience-designer/pre-capture/start-screen) và [Booth.Events](https://help.booth.events/en/articles/13352297-how-to-create-your-own-attract-screen) cũng dành riêng một tính năng gọi là **Attract Screen** để thu hút khách giữa các lượt chụp.

### Điểm yếu hiện tại của RBS

Đọc lại frontend hiện tại:

- `web/src/pages/Home.tsx:49` — khách được đưa thẳng vào danh sách chọn khung.
- `web/src/lib/theme.ts:1` — chỉ hỗ trợ hai theme cố định.
- `web/src/components/TetBackdrop.tsx:1` — hiệu ứng trang trí viết riêng cho Tết.
- `web/src/main.tsx:3` — CSS của nhiều giao diện được import cùng lúc.
- `web/src/components/HowToPlay.tsx:13` — hướng dẫn có sẵn nhưng không xuất hiện trên trang chủ.
- `web/src/pages/Result.tsx:42` — chủ yếu phục vụ nhận ảnh và in ảnh.

Dự án hiện tại có nhiều chức năng, nhưng chưa biến chính những chức năng đó thành lý do để người khác muốn tham gia.

---

## 2. Xếp hạng lại 20 combo thuần Web

Lần này loại toàn bộ giải pháp yêu cầu cài ứng dụng desktop để sử dụng giao diện chụp.

### Tiêu chí mới

| Tiêu chí | Trọng số |
|---|---:|
| Khả năng sáng tạo giao diện và animation | 25% |
| Hiệu suất CPU, RAM, GPU | 20% |
| Khả năng mở rộng nhiều theme | 20% |
| Camera và xử lý ảnh | 15% |
| Trải nghiệm mobile, cảm ứng | 10% |
| Bảo trì và triển khai | 10% |

**Phạm vi nhận định**
Xếp hạng dưới đây là **[INFERENCE] — đánh giá mức độ phù hợp kiến trúc**, không phải kết quả benchmark. Không có framework nào tự động bảo đảm animation mượt hoặc thu hút nhiều khách hơn.

### S-Tier — Ưu tiên nghiên cứu sâu

| Hạng | Frontend | Motion & Graphics | Backend | Điểm mạnh |
|---:|---|---|---|---|
| **1** | **Svelte 5 + Vite** | **GSAP + CSS + PixiJS** | **Go + SQLite** | Cân bằng toàn diện |
| **2** | **Svelte 5 + Vite** | **GSAP + Rive** | **Rust + Axum** | Mascot và tương tác sống động |
| **3** | **SolidJS + Vite** | **GSAP + PixiJS** | **Go + SQLite** | Cập nhật trạng thái chi tiết |
| **4** | **React + Vite** | **Motion + GSAP** | **Go + SQLite** | Hệ sinh thái UI phong phú |
| **5** | **Vue 3 + Vite** | **GSAP + CSS + Rive** | **Go + SQLite** | Dễ tổ chức theme và component |

### A-Tier — Rất tốt cho từng nhu cầu

| Hạng | Frontend | Motion & Graphics | Backend | Điểm mạnh |
|---:|---|---|---|---|
| 6 | SvelteKit Static | GSAP + View Transitions | Go | Nhiều trang, chia sẻ URL |
| 7 | Svelte 5 | Motion Mini + CSS | Go | Tối giản, ít thư viện |
| 8 | Vanilla TypeScript | GSAP + Web Animations API | Rust | Kiểm soát tài nguyên |
| 9 | Preact + Vite | GSAP + PixiJS | Go | UI gọn, nhiều hiệu ứng |
| 10 | React + Vite | React Three Fiber + GSAP | Rust | Trải nghiệm 3D |
| 11 | Vue 3 | Vue Transition + Motion | Go | Phát triển nhanh |
| 12 | Svelte 5 | PixiJS + Rive | Go | Phong cách game tương tác |
| 13 | SolidJS | Motion + Web Animations API | Rust | Ít lớp trung gian |
| 14 | React + Vite | Motion + Rive | Fastify | Nhiều tương tác và mascot |
| 15 | Svelte 5 | GSAP + Three.js | Go | Theme điện ảnh, không gian 3D |

### B-Tier — Có tiềm năng nhưng không phải lựa chọn mặc định

| Hạng | Frontend | Motion & Graphics | Backend | Hạn chế với RBS |
|---:|---|---|---|---|
| 16 | Next.js | Motion + GSAP | Next.js Route Handlers | Nhiều tính năng server chưa cần |
| 17 | Nuxt | GSAP + Vue Transitions | Nitro | Thêm độ phức tạp cho kiosk |
| 18 | Astro + Svelte Islands | GSAP | Go | Luồng chụp cần trạng thái liên tục |
| 19 | Vanilla Web Components | CSS + Canvas + WAAPI | Go | Tự quản lý nhiều logic UI |
| 20 | PixiJS toàn màn hình | PixiJS + GSAP | Rust | Khó làm form, accessibility, QR và staff |

Việc xếp thấp Next.js, Nuxt không có nghĩa chúng chậm. RBS chủ yếu là ứng dụng tương tác liên tục với camera, không phải website nội dung cần tối ưu SEO hoặc server rendering trên mọi màn hình.

---

## 3. So sánh riêng các framework frontend

| Công nghệ | Motion | Đa theme | Tiềm năng nhẹ | Hệ sinh thái | Phù hợp RBS |
|---|---|---|---|---|---|
| **Svelte 5** | Rất tốt | Rất tốt | Rất cao | Tốt | **Ưu tiên 1** |
| **SolidJS** | Tốt | Rất tốt | Rất cao | Khá | **Ưu tiên 2** |
| **React** | Rất tốt | Rất tốt | Khá | Rất lớn | **Ưu tiên 3** |
| Vue 3 | Rất tốt | Rất tốt | Cao | Lớn | Rất tốt |
| Preact | Tốt | Tốt | Rất cao | Khá | Tốt |
| Vanilla TS | Tùy cách viết | Khó quản lý hơn | Rất cao | Không phụ thuộc | Tốt nếu ít màn hình |

### Tại sao chọn Svelte 5?

Svelte có lợi thế trong dự án cần nhiều thay đổi trạng thái giao diện và chuyển cảnh:

- Có transition và animation tích hợp.
- `crossfade` hỗ trợ chuyển một đối tượng giữa hai vị trí.
- Có thể kết hợp GSAP mà không cần chuyển toàn bộ hệ thống animation sang framework khác.
- Component có thể quản lý riêng CSS và vòng đời hiệu ứng.
- Phù hợp với cách đóng gói mỗi theme thành một module độc lập.

Nguồn: [Svelte Transition](https://svelte.dev/docs/svelte/svelte-transition), [Svelte Animate](https://svelte.dev/docs/svelte/svelte-animate).

**Nhưng không nên loại React chỉ vì cho rằng React nặng.** Nếu cần tận dụng hệ sinh thái component, Motion và thư viện 3D, React vẫn là ứng viên mạnh. Vòng lặp camera mới là nơi cần kiểm soát kỹ nhất.

---

## 4. Xếp hạng công nghệ animation

Phần này quan trọng hơn việc chọn framework frontend nếu muốn tạo khác biệt về trải nghiệm.

| Hạng | Công nghệ | Dùng cho | Chi phí dự kiến |
|---:|---|---|---|
| 1 | CSS Animations | Hover, nhấn, nền, chuyển động nhỏ | Rất thấp nếu dùng đúng |
| 2 | GSAP | Timeline phức tạp, chuyển cảnh điện ảnh | Thấp–vừa |
| 3 | Web Animations API | Animation điều khiển trực tiếp | Thấp |
| 4 | View Transitions API | Chuyển màn hình, chuyển theme | Thấp–vừa |
| 5 | PixiJS 8 | Particle, sprite, hiệu ứng game 2D | Tùy số lượng hiệu ứng |
| 6 | Rive | Mascot tương tác, hoạt hình theo trạng thái | Vừa |
| 7 | Motion | Gesture, spring, layout animation | Thấp–vừa |
| 8 | Anime.js | SVG, typography, hiệu ứng nhỏ | Thấp–vừa |
| 9 | Lottie | Animation vector dựng sẵn | Tùy độ phức tạp |
| 10 | Three.js | Không gian 3D, shader, vật thể phản ứng | Có thể cao |

#### Bộ công nghệ motion đề xuất

#### CSS Native — Nền tảng
Dùng cho phần lớn chuyển động thường ngày.

- Button feedback.
- Floating nhẹ.
- Fade và slide.
- Sticker.
- Nhịp đếm ngược.
- Phản hồi cảm ứng.

Ưu tiên `transform` và `opacity`.

#### GSAP — Đạo diễn chuyển động
Dùng khi nhiều thành phần cần phối hợp chính xác.

- Mở đầu theme.
- Chuyển trạng thái.
- Khung ảnh chuyển vị trí.
- Hiệu ứng xuất ảnh.
- Cảnh kết thúc.
- Chuyển động theo chuỗi.

#### PixiJS — Hiệu ứng đặc biệt
Chỉ tải khi theme cần.

- Pháo hoa.
- Cánh hoa.
- Confetti.
- Pixel particles.
- Hiệu ứng ánh sáng.
- Sprite tương tác.

#### Rive — Nhân vật
Chỉ tải khi theme có mascot.

- Robot hướng dẫn khách.
- Nhân vật phản ứng khi chụp.
- Biểu cảm khi đếm ngược.
- Hoạt hình chúc mừng.
- Tương tác theo trạng thái camera.

**Không nên tải cả bốn thư viện cùng lúc cho mọi theme.** CSS là mặc định. GSAP cho chuỗi chuyển động. PixiJS và Rive là tùy chọn.

Nguồn nghiên cứu:

- [GSAP Timeline](https://gsap.com/docs/v3/GSAP/Timeline/)
- [PixiJS Performance Tips](https://pixijs.com/8.x/guides/concepts/performance-tips)
- [Rive Canvas vs WebGL2](https://rive.app/docs/runtimes/web/canvas-vs-webgl)
- [Motion Animation](https://motion.dev/docs/animate)
- [Web.dev Animation Performance](https://web.dev/articles/animations-guide)

---

## 5. Làm nhiều theme mà không biến dự án thành đống CSS

Đề xuất xây dựng **Theme Engine**, không chỉ làm chức năng đổi màu giao diện.

Mỗi theme có thể sở hữu phong cách riêng nhưng dùng chung logic chụp, lưu ảnh, QR và in.

| Thành phần | Theme được thay đổi |
|---|---|
| Color | Bảng màu, độ tương phản |
| Typography | Font, kích thước, phong cách chữ |
| Background | Hình nền, video, gradient, pattern |
| Motion | Nhịp, easing, chuyển động |
| Transition | Cách chuyển giữa các trạng thái |
| Countdown | Kiểu đếm ngược |
| Shutter | Hiệu ứng chụp |
| Mascot | Nhân vật đại diện |
| Sticker | Bộ sticker riêng |
| Frame | Bộ khung ảnh tương ứng |
| Sound | Hiệu ứng âm thanh tùy chọn |
| Result | Cách trình bày thành phẩm |
| Share | Artwork dành cho story và chia sẻ |

Điểm quan trọng: người thiết kế theme không cần sửa logic camera hay backend.

#### Ba cấp độ xây dựng theme

| Cấp độ | Khả năng | Người thực hiện |
|---|---|---|
| Basic | Đổi màu, font, background, sticker, khung | Nhân viên CLB |
| Advanced | Tùy chỉnh motion, transition, countdown, artwork | Designer |
| Custom | Thêm mascot, shader, particle, tương tác riêng | Developer |

Theme do nhân viên tải lên nên giới hạn ở dữ liệu và tài nguyên được kiểm tra, không cho thực thi JavaScript tùy ý.

---

## 6. 15 concept theme có tiềm năng thu hút khách

Đây là các hướng sáng tạo đề xuất dành riêng cho môi trường CLB, học sinh, sinh viên và sự kiện. Chưa phải thiết kế đã chốt.

| Theme | Phong cách | Điểm thu hút |
|---|---|---|
| **RBS Arcade** | Pixel game | Chụp như vượt màn |
| **Seoul Four Cut** | Photobooth Hàn Quốc | Ảnh nhóm, sticker dễ thương |
| **Y2K Chrome** | Metallic, retro-futurism | Chữ chrome, flash máy ảnh |
| **Film 35mm** | Máy ảnh phim | Cuộn phim và ngày tháng |
| **Digital Camera 2007** | Máy ảnh compact | Hoài niệm, timestamp |
| **Tết Việt** | Văn hóa truyền thống | Bao lì xì, pháo hoa, lời chúc |
| **Robot Factory** | Robotics | Robot lắp ráp ảnh |
| **Dreamy Cloud** | Pastel | Mây, sao, chuyển động mềm |
| **Comic Rush** | Truyện tranh | Khung thoại, speed lines |
| **ID Card Lab** | Thẻ thành viên | Tạo thẻ cá nhân hóa |
| **Magazine Cover** | Editorial | Biến khách thành nhân vật trang bìa |
| **Photocard Studio** | Idol photocard | Bộ sưu tập ảnh cá nhân |
| **Graduation Day** | Kỷ yếu | Tên lớp, khóa, lời nhắn |
| **Sports Trading Card** | Thẻ vận động viên | Chỉ số vui, tên đội |
| **Secret Random** | Blind box | Mở khóa khung ảnh bất ngờ |

Trong số này, đáng thử nghiệm đầu tiên là **Seoul Four Cut, Magazine Cover, Photocard Studio, RBS Arcade và Secret Random**.

Lý do: mỗi theme tạo ra một loại thành phẩm khác biệt, thay vì chỉ đổi màu trang web.

---

## 7. Những tính năng có thể khiến khách muốn chụp nhiều hơn

### Thu hút khách mới

| Tính năng | Mục đích |
|---|---|
| Attract Mode | Thu hút người đi ngang |
| Interactive Mirror | Cho khách nhận ra họ có thể tương tác |
| Theme Showcase | Giới thiệu kết quả có thể nhận được |
| Group Challenge | Khuyến khích chụp cùng bạn bè |
| Pose Roulette | Giúp khách không biết tạo dáng |
| Mascot tương tác | Giảm cảm giác ngại khi bắt đầu |

Nếu dùng camera trong trạng thái chờ, chỉ xử lý tại máy, thông báo rõ camera đang hoạt động và không lưu hình người đi ngang.

### Khiến khách muốn chụp lại

- Khung ảnh bí mật.
- Bộ sưu tập photocard.
- Random pose theo nhóm.
- Thử thách bốn biểu cảm.
- Hai người chụp ghép cặp.
- Theme giới hạn theo sự kiện.
- Phiên bản ảnh đặc biệt mở khóa sau mỗi lượt.

### Khiến khách muốn chia sẻ

- Story 9:16 có sẵn.
- Dải ảnh photobooth.
- GIF hoặc video ngắn từ chuỗi ảnh.
- Photocard cá nhân hóa.
- Ảnh bìa tạp chí.
- Nút chia sẻ trực tiếp trên thiết bị hỗ trợ.
- Watermark RBS nhỏ, không che ảnh.

[Web Share API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Share_API) hỗ trợ chia sẻ nội dung tới ứng dụng do người dùng chọn trên các trình duyệt tương thích. Vẫn cần nút tải ảnh dự phòng.

**Không nên bắt khách đăng nhập, đăng bài hoặc chia sẻ công khai để được nhận ảnh.**

---

## 8. Làm animation nhiều nhưng máy vẫn nhẹ

Nguyên tắc: **hiệu ứng chỉ chạy khi thực sự mang lại giá trị cho khách.**

| Trạng thái | Motion đề xuất | Camera | Nhận diện tay |
|---|---:|---|---|
| Chờ khách | 24–30 FPS | Preview thấp nếu bật gương | Tắt |
| Chọn theme | Tối đa 60 FPS | Không bắt buộc | Tắt |
| Chọn khung | Tối đa 60 FPS | Không bắt buộc | Tắt |
| Tạo dáng | 30–60 FPS | Theo nguồn thực tế | 5–8 FPS nếu cần |
| Đếm ngược | Tối đa 60 FPS | Bật | Tắt |
| Chụp | Hạn chế hiệu ứng nền | Chất lượng cao | Tắt |
| Chỉnh ảnh | Theo thao tác | Tạm dừng nếu phù hợp | Tắt |
| Nhận ảnh | Hiệu ứng ngắn | Tắt | Tắt |

Đây là ngân sách chuyển động đề xuất, không phải số đo thực tế.

#### Kỹ thuật cần ưu tiên

- Lazy-load theme bằng dynamic import.
- Chỉ tải thư viện hiệu ứng khi theme yêu cầu.
- Cache tài nguyên của theme đang dùng.
- Giải phóng texture khi đổi theme.
- Dùng video trực tiếp làm preview thay vì sao chép toàn bộ camera sang canvas mỗi lần màn hình vẽ lại.
- Dùng `requestVideoFrameCallback` cho tác vụ phụ thuộc frame camera.
- Đưa xử lý ảnh sang Worker khi phù hợp.
- Giảm particle và độ phân giải hiệu ứng trên máy yếu.
- Tôn trọng `prefers-reduced-motion`.
- Không chạy background animation khi tab bị ẩn.
- Không để transition chặn thao tác chụp.

Một lưu ý quan trọng: View Transitions API có thể khiến video trông như đứng hình khi chuyển cảnh vì trạng thái cũ là ảnh chụp màn hình. Cần tách camera khỏi hiệu ứng chuyển trang mặc định.

Nguồn: [Vite Code Splitting](https://vite.dev/guide/features), [Chrome View Transitions](https://developer.chrome.com/docs/web-platform/view-transitions/same-document), [MDN OffscreenCanvas](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas), [MDN VideoFrameCallback](https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback).

---

## 9. Stack đề xuất sau khi nghiên cứu lại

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

Không mặc định cần Next.js, Tailwind, Docker, Redis, Electron, Kubernetes hoặc WebGL toàn màn hình.

## 10. Đo thành công bằng lượt khách, không chỉ FPS

Bản mới nên có các chỉ số vận hành ẩn danh:

- Số lượt bắt đầu chụp.
- Tỷ lệ hoàn thành lượt.
- Tỷ lệ bỏ giữa chừng.
- Thời gian trung bình mỗi lượt.
- Theme được chọn nhiều nhất.
- Tỷ lệ khách quét QR.
- Tỷ lệ yêu cầu in ảnh.
- Số lượt hoàn thành mỗi giờ.

Từ đó mới biết theme nào thực sự thu hút khách, thay vì chỉ đẹp theo cảm nhận của người phát triển.

---

### Quyết định quan trọng trước khi chốt stack

Mục tiêu hiện tại đã thay đổi từ **phần mềm photobooth tiết kiệm tài nguyên** sang **nền tảng photobooth web có trải nghiệm giải trí, nhiều chủ đề, có khả năng thu hút và giữ chân khách**.

Nhưng chạy trên web có hai mô hình vận hành rất khác nhau: website chạy trên máy booth ở sự kiện, hoặc website cho phép mọi người tự mở bằng điện thoại và chụp ở bất kỳ đâu. Hai mô hình này ảnh hưởng trực tiếp đến camera, hiệu năng, backend, lưu trữ và cách thiết kế trải nghiệm.

**Bạn muốn RBS chủ yếu thu hút người đi ngang tại gian hàng đến chụp bằng máy ảnh của CLB, hay muốn biến nó thành một nền tảng photobooth online mà bất kỳ ai cũng có thể truy cập và chụp bằng thiết bị của mình?**
