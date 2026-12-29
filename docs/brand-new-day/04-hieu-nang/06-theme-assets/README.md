# Theme và tài nguyên: tải đúng lúc, chạy được khi mất Internet

## Bài toán, hiện trạng và phạm vi

Booth cần vào màn hình chụp nhanh, đổi theme không chặn nút chụp, và không tích lũy tài nguyên sau cả ngày. Nguyên nhân có thể là import tĩnh mọi theme, ảnh/font quá lớn, giải mã và upload texture cùng lúc, runtime hoạt ảnh, hoặc instance cũ không được dọn. Đây là giả thuyết cần đo, không phải lỗi đã xác nhận.

Mã cũ [`web/src/lib/theme.ts`](https://github.com/vodanhson99-prog/RBS-chaoK/blob/71d6175393fb9a9e15b03d5650c1e83fa5cdc752/web/src/lib/theme.ts) chỉ chọn `tet`/`lab` bằng `data-theme`, lưu lựa chọn trong `localStorage`; [`web/vite.config.ts`](https://github.com/vodanhson99-prog/RBS-chaoK/blob/71d6175393fb9a9e15b03d5650c1e83fa5cdc752/web/vite.config.ts) dùng plugin React. Không suy ra từ đó có lazy loading, atlas, offline hay rò rỉ. Bản mới được định hướng Svelte 5/Vite/TypeScript, PixiJS 8 và Rive chỉ theo nhu cầu. [Quy tắc gói theme](../../05-theme/quy-tac-goi-theme.md) phân biệt artwork và logic chụp; [tài liệu tải theme hiện hữu](../tai-theme.md) là nền để đối chiếu. Chưa có số đo thiết bị, phiên bản Vite/Rive chốt, cấu hình server hay chứng cứ cache thực tế.

## Phân phối và chọn theme

- Gói đầu: shell, điều khiển chụp, CSS/font tối thiểu, theme tĩnh dự phòng và danh mục nhỏ. Không import tĩnh tất cả component, Pixi hoặc Rive từ shell. Chỉ `import()` module được chọn qua bảng allowlist hoặc `import.meta.glob` với đường dẫn build nhận biết; không nhận đường dẫn module tùy ý từ gói do nhân viên tải lên. Dynamic import không bảo đảm một chunk riêng cho mỗi theme: phụ thuộc shared imports, cấu hình, CSS và kết quả build.
- Danh mục/manifest đề xuất: ID, phiên bản, tên, thumbnail, module allowlist ID, asset theo vai trò và biến thể, kích thước/hash, fallback, khả năng bắt buộc, bản runtime tương thích, quyền sử dụng. Đây là hợp đồng dữ liệu dự kiến, không phải tính năng sẵn có. Gói xuất/in phải chỉ rõ tỉ lệ, vị trí ô ảnh, khung và phiên bản; ghim phiên bản suốt lượt chụp. Không để manifest từ nguồn không tin cậy quyết định chạy mã hoặc truy xuất URL tùy ý.
- Khi chọn: giữ theme cũ và chụp khả dụng trong lúc tải; chỉ công bố theme mới sau khi asset bắt buộc, layout và font cần thiết sẵn sàng. Đánh số yêu cầu: lựa chọn cuối thắng; kết quả tải muộn bị bỏ và instance tạm được dọn. Import không có cơ chế hủy phổ quát: hủy fetch có hỗ trợ, còn kết quả import muộn phải bỏ an toàn. Thiếu trang trí: thông báo và dùng bản tĩnh; thiếu khung/tọa độ xuất: không cho xuất sai, giữ ảnh gốc và cho chọn lại.
- Prefetch là tùy chọn sau khi shell và camera sẵn sàng, lúc tab hiện, máy rảnh và không chụp/đếm ngược/xuất; khởi đầu tối đa **một theme dự đoán**, không tải ảnh in hay tất cả theme. Dừng lập lịch và hủy fetch hỗ trợ hủy khi khách tương tác, máy bận, tab ẩn, tài nguyên hạn chế hoặc mất mạng. Nếu không có tín hiệu đáng tin về tải máy thì bỏ prefetch. Đổi lại lần chọn đầu có thể chậm hơn; đo trước khi bật.
- [Vite glob import và CSS splitting](https://vite.dev/guide/features#glob-import) hỗ trợ tải trễ và CSS của chunk bất đồng bộ; [tối ưu chunk](https://vite.dev/guide/features#async-chunk-loading-optimization) có thể preload dependency khi gọi import. Phạm vi: tài liệu Vite hiện hành, chưa pin bản dự án mới; xác minh production output và Network, không coi preload dependency của một import là prefetch mọi theme. CSS tách file không đồng nghĩa tự gỡ style; scope selector cho từng theme.

## Cold start offline và phát hành an toàn

**Offline phải phân biệt:** Internet mất nhưng server Go/asset trên laptop vẫn chạy, so với server cục bộ cũng ngừng. Với trường hợp đầu, đề xuất đóng gói shell, manifest, theme dự phòng, font và toàn bộ dependency thiết yếu trên filesystem cục bộ do Go phục vụ; không phụ thuộc CDN, kể cả JS/WASM Rive. Trình duyệt mở mới, cache rỗng vẫn cần truy cập được server cục bộ và origin phù hợp camera/secure context. Đây là phương án ưu tiên, không cần service worker để bù cho Internet mất. Nếu server không chạy, không hứa booth hoạt động; khôi phục server, không giả vờ chụp thành công.

Tùy chọn service worker/Cache Storage chỉ khi yêu cầu chạy được lúc server cục bộ không sẵn và đã thiết kế vận hành: cần cài và nạp đầy đủ từ trước, đúng origin/secure context, kiểm tra quota/eviction, offline navigation và từng dependency, có phiên bản và rollback. Cache rỗng + server không chạy không thể cold start. Không cache ảnh khách, QR, API riêng tư hoặc dữ liệu phiên vào cache theme; kiểm tra policy cho từng request. [MDN Cache](https://developer.mozilla.org/en-US/docs/Web/API/Cache) nêu Cache Storage cần quản lý xóa/cập nhật riêng, có thể bị browser loại bỏ và không tự tuân theo HTTP cache headers.

Phát hành nguyên tử: chuẩn bị thư mục version mới đầy đủ, kiểm tra manifest và hash, sau đó chuyển con trỏ release; giữ bản cũ cho phiên và tab đang dùng, chỉ thu hồi sau khi chắc không còn tham chiếu. HTML/danh mục phải có chính sách revalidate phù hợp; asset URL có hash có thể cache dài. Kiểm thử tab cũ dynamic-import khi bản mới đã phát hành: chunk cũ phải còn hoặc có đường phục hồi rõ ràng, không tự reload giữa lượt chụp gây mất ảnh. Hash không thay thế xác thực nguồn phát hành.

## Font, SVG và atlas

- Font: tự host WOFF2 có quyền sử dụng, ưu tiên một family/ít weight; subset tiếng Việt chỉ khi kiểm tra đầy đủ chữ có dấu, chữ hoa/thường, số, ký hiệu, tên khách và dạng Unicode tổ hợp. Không subset theo một chuỗi ví dụ. Có fallback hệ thống dễ đọc, kiểm tra dấu, xuống dòng và layout cả trên màn hình lẫn ảnh xuất. Đặt font quan trọng trong gói offline; font trang trí chỉ tải khi cần. Font fallback có thể làm thay đổi bố cục; không xuất sản phẩm chưa duyệt nếu chữ bị cắt.
- SVG: bỏ metadata, nhóm/path thừa sau khi so sánh hình trước/sau, giữ `viewBox`, độ nét và accessibility; không xóa ID/defs được tham chiếu. Tài nguyên do bên thứ ba cung cấp cần quy trình kiểm duyệt, không nhúng trực tiếp SVG không tin cậy vào DOM. Với hình phức tạp, đo parse/raster/paint so với ảnh raster đúng kích thước; SVG nhỏ theo byte không mặc định rẻ khi vẽ.
- Pixi atlas/spritesheet hữu ích cho nhiều sprite cùng dùng và giảm chuyển texture/batch trong điều kiện phù hợp; không bảo đảm một draw call vì thứ tự vẽ, blend, shader, mask và giới hạn renderer có thể chia batch. Tách atlas theo theme/nhóm đồng thời sử dụng thay vì atlas khổng lồ kéo mọi theme vào bộ nhớ; padding phù hợp tránh bleeding. Theme ít phần tử hoặc CSS tĩnh thì không cần Pixi/atlas. Theo dõi draw calls, thời gian upload, bộ nhớ GPU và kích thước texture tối đa thực tế.
- DPR chỉ áp cho preview trang trí theo diện tích hiển thị; đề xuất thử trần **1–1,5**, so với 2 trên máy thật. 1920×1080 CSS px ở DPR 2 là 3840×2160 px, một buffer RGBA8 khoảng **31,6 MiB**, so với **7,9 MiB** ở DPR 1; chưa tính bản sao, mipmap và các lớp khác. Không dùng giới hạn preview để hạ độ phân giải file xuất/in. Atlas lớn có thể giảm request nhưng tăng tải ban đầu và bộ nhớ; chia nhỏ theo hành vi thực tế.

## Rive và vòng đời tài nguyên

Rive chỉ tải khi theme cần: cả module JS, WASM, `.riv` và asset phụ; giữ phiên bản runtime/WASM tương thích, self-host cùng release, không phụ thuộc CDN. Chọn Canvas hay WebGL theo khả năng asset và đo trên máy; `canvas-lite` chỉ khi không cần các tính năng nó bỏ qua. Theme tĩnh không tải Rive. Rive có thể preload WASM sau khi xác định sẽ dùng và lúc rảnh, không trên đường chụp; đo vì preload đổi độ trễ lấy băng thông/bộ nhớ. [Rive Web](https://rive.app/docs/runtimes/web/web-js), [preload/self-host WASM](https://rive.app/docs/runtimes/web/preloading-wasm) mô tả API và đánh đổi; ví dụ tài liệu dùng runtime v2, bản cụ thể RBS chưa chốt.

Phân biệt cache và quyền sở hữu:

| Tầng | Tác dụng | Khi rời theme |
|---|---|---|
| HTTP cache | Giữ response theo URL/header | Không đồng nghĩa đã giải phóng ảnh giải mã/GPU. |
| Cache Storage tùy chọn | Lưu response do ứng dụng quản lý | Xóa theo version/quota; không tự hết hạn theo HTTP header. |
| ES module map | Giữ module đã import trong môi trường | Không có API phổ quát unload; không thêm query ngẫu nhiên mỗi lần đổi. |
| Cache ứng dụng/decoded image | Giữ dữ liệu đã parse/giải mã | Bỏ tham chiếu, đóng bitmap/object URL theo chủ sở hữu; đặt giới hạn thực đo. |
| Pixi Assets/GPU | Texture, spritesheet, renderer | Hủy display object trước; unload asset chỉ khi chủ cuối cùng không còn dùng; không hủy texture chung đang dùng. |
| Rive instance/WASM | State machine, renderer, bộ nhớ runtime | Dừng và `cleanup()` instance; dọn listener ứng dụng. Không hứa WASM/module được unload tức thời. |

Thứ tự dọn: vô hiệu hóa callback và yêu cầu cũ; dừng ticker/timeline/animation, observer, timer và listener; hủy component/instance riêng; giải phóng asset theo sở hữu/tham chiếu; không dừng camera hoặc xóa ảnh gốc. Với atlas do Pixi Assets quản lý, chỉ unload sau khi mọi sprite dùng frame đã được hủy; không hủy texture chung qua destroy đệ quy. [PixiJS 8 quản lý tài nguyên](https://pixijs.com/8.x/guides/concepts/garbage-collection) giải thích `Assets.unload`, texture và GC; Context7 trỏ nguồn Pixi nhánh dev, vì vậy xác nhận API và hành vi trên bản 8.x thực tế trước áp dụng. JS heap giảm không chứng minh GPU đã giải phóng.

## Đo, bác bỏ và tác động khách

Các mức dưới là **đề xuất thử nghiệm**, không phải kết quả hay SLA. Chạy production trên đúng laptop, camera, độ phân giải, nguồn điện và bộ theme sự kiện; dùng ảnh thử được phép, không ghi ảnh khách vào telemetry.

1. So sánh cache rỗng/ấm, Internet tắt nhưng server cục bộ chạy: ghi thời gian mở đến shell/camera/chụp được, bytes/request theo JS, CSS, font, ảnh, WASM; đối chiếu output build. Lặp khi server cũng tắt để xác nhận giới hạn; kiểm tra URL và dependency thực sự local. Bác bỏ thiết kế offline nếu cache rỗng + local server chạy mà yêu cầu CDN hoặc thiếu asset bắt buộc.
2. Chọn theme lần đầu/lần sau và chọn liên tiếp, chụp khi đang tải, giả lập asset lỗi; ghi p50/p95 thời gian chọn đến sẵn sàng, long task, độ trễ thao tác chụp, decode/upload và bytes. So prefetch tắt/bật cùng điều kiện: bỏ prefetch nếu làm chậm thao tác chụp hoặc tăng đỉnh bộ nhớ mà không cải thiện p95 chọn theme đủ để chấp nhận.
3. Thử **300 lần đổi** qua ít nhất hai theme, gồm theme Pixi và Rive nếu được dùng, thêm chụp/quay lại và tab ẩn; chụp baseline và mẫu mỗi 50 lần sau khoảng nghỉ giống nhau. Ghi heap, số instance/listener/ticker/canvas, cache asset và GPU khi công cụ hỗ trợ; so xu hướng sau warm-up, không đòi số OS giảm tức thì. Bác bỏ cleanup nếu số instance/ticker còn sống tăng theo lượt, callback theme cũ vẫn chạy, hoặc bộ nhớ sau nghỉ tiếp tục tăng qua các mốc; điều tra bằng profiler thay vì kết luận chỉ từ một số heap.
4. So DPR 1/1,5/2, atlas/tách file và SVG/raster với cùng artwork: đo frame time, drop frame, peak memory, thời gian chọn, độ nét ở khoảng cách xem; kiểm tra file in, dấu tiếng Việt, fallback font và giảm chuyển động. Bỏ atlas/Pixi hoặc giảm DPR nếu chi phí lớn hơn lợi ích hay mất nét ảnh khách.
5. Kiểm tra chuyển release trong lúc tab cũ mở, mất mạng, cache bị xóa, font thiếu, WASM lỗi, thao tác chọn liên tiếp và rollback; theme lỗi phải có thông báo rõ, ảnh gốc còn nguyên, không âm thầm đổi khung đã duyệt. Người vận hành cần thấy lý do theme không dùng được; khách vẫn chụp/chọn lại, không thấy ảnh sai hoặc mất lượt.

**Giới hạn chứng cứ:** Tài liệu upstream xác nhận khả năng/cơ chế, không chứng minh tốc độ, giới hạn bộ nhớ hay tính đúng trên RBS. Argus lần tìm rộng thiếu bằng chứng do Brave/DuckDuckGo/Google CSE lỗi; truy vấn Rive trả nguồn chính thức nhưng cùng cảnh báo. Context7 trả tài liệu Vite và Pixi, chưa có bản Vite/Rive được khóa; đường Pixi spritesheet thử trực tiếp trả 404, dùng nguồn quản lý tài nguyên chính thức và kiểm tra lại theo bản triển khai. Chưa benchmark hay thay đổi sản phẩm.
