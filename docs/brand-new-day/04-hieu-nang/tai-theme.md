# Tải theme theo nhu cầu và quản lý tài nguyên

Phạm vi là photobooth chạy trên laptop tại sự kiện, với Svelte 5, Vite và TypeScript. Mục tiêu là vào màn hình chụp nhanh, đổi theme không làm nghẽn thao tác chụp, không để tài nguyên tăng mãi trong một buổi. PixiJS 8 và Rive chỉ là lựa chọn khi theme thật sự cần; giao diện cơ bản không phụ thuộc chúng. Đây là đề xuất thiết kế, không phải số đo của máy RBS.

## Phân chia tải

1. Gói khởi động chỉ gồm giao diện nền, điều khiển camera/chụp, typography và theme dự phòng tĩnh. Tải danh mục nhỏ gồm mã theme, tên, thumbnail nhỏ, phiên bản và đường dẫn tài nguyên; danh mục không import sẵn toàn bộ component hoặc runtime nặng.
2. Khi người dùng chọn, tải bất đồng bộ module, CSS và tài nguyên của theme đó. Có trạng thái đang tải, giữ theme cũ/nút chụp hoạt động; chỉ chuyển khi theme mới sẵn sàng. Nếu chọn liên tiếp, bỏ kết quả cũ về mặt giao diện, giải phóng instance không dùng và chỉ áp dụng lựa chọn mới nhất; thao tác chụp không phải chờ tải.
3. Chỉ cân nhắc tải trước một theme tiếp theo lúc rảnh và có đủ tài nguyên; không tải trước trong lúc tạo dáng, đếm ngược hoặc chụp, khi tab ẩn, hay khi máy quá tải. Thumbnail và ảnh chất lượng in là tài nguyên khác nhau; không giải mã tất cả ảnh in để hiển thị danh sách.
4. Theme lỗi mạng, thiếu asset, không tương thích hoặc lỗi renderer: báo ngắn gọn và dùng khung tĩnh mặc định; ảnh gốc, chụp lại và các nút tiếp tục hoạt động. Không xóa ảnh hoặc âm thầm thay nội dung ảnh cuối; cho người dùng xác nhận trước khi xuất nếu theme không đầy đủ.

[Vite: import theo glob](https://vite.dev/guide/features#glob-import) cho phép danh sách module được nạp trễ mặc định; danh mục cần được thiết kế sao cho build nhận biết các đường dẫn hợp lệ. [Vite: CSS code splitting](https://vite.dev/guide/features#css-code-splitting) mô tả CSS của chunk bất đồng bộ được tách và tải trước khi chunk chạy, tùy cấu hình build. Không mặc định kết luận mỗi theme luôn có chunk/CSS riêng: shared import, CSS dùng chung và cấu hình có thể thay đổi kết quả. Kiểm tra output production và Network thay vì chỉ quan sát dev server. CSS theme cần được giới hạn phạm vi để không rò style khi đổi theme; tách tải không đồng nghĩa tự gỡ CSS cũ.

## Cache khác giải phóng module

- **HTTP cache** giữ bản tải về theo header và URL; dùng tên asset có hash/phiên bản, chính sách cache phù hợp, và bảo đảm HTML/danh mục được cập nhật khi triển khai. Không lưu ảnh học sinh, QR cá nhân hay nội dung riêng tư trong cache tài nguyên theme.
- **ES module đã import** được trình duyệt giữ theo module map trong vòng đời môi trường. Không có API phổ quát để buộc unload module; bỏ tham chiếu instance hoặc xóa cache ứng dụng không bảo đảm giải phóng mã module. [MDN: dynamic import](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/import) giải thích cache module; tránh tạo URL ngẫu nhiên mỗi lần đổi theme vì có thể tích lũy module.
- **Cache ứng dụng/renderer** có thể giữ dữ liệu đã giải mã, texture hoặc instance; quản lý theo quyền sở hữu, giới hạn số theme đang hoạt động và giải phóng khi rời. Có thể giữ thumbnail và một số asset dùng chung có giới hạn để đổi lại nhanh; quyết định dựa trên đo bộ nhớ, không hứa rằng xóa tham chiếu làm bộ nhớ hệ điều hành giảm tức thì.

## Dọn theo vòng đời

- **Svelte/CSS/WAAPI**: mỗi theme sở hữu listener, observer, animation, timer và đối tượng tạm của mình; dừng/hủy khi rời theme hoặc tab ẩn. Ngừng công việc bất đồng bộ còn hiệu lực hoặc bỏ kết quả đến muộn; không để callback cũ gắn lại tài nguyên.
- **GSAP**: gom timeline/tween theo phạm vi theme; khi rời, dừng và hoàn nguyên thay đổi bằng context phù hợp, đồng thời tự dọn listener/timer ngoài GSAP. [GSAP context](https://gsap.com/docs/v3/GSAP/gsap.context/) mô tả `revert()` để dọn các animation được ghi nhận; nó không tự chứng minh mọi tài nguyên khác đã được giải phóng.
- **PixiJS 8**: chỉ tải runtime khi theme cần; dừng ticker, hủy đối tượng và renderer thuộc theme. Texture tải qua Assets thì unload khi không còn ai dùng; texture được chia sẻ chỉ giải phóng sau khi chủ sở hữu cuối cùng rời. `texture.source.unload()` giải phóng tài nguyên GPU để có thể nạp lại, khác với hủy hẳn và khác xóa HTTP cache. [PixiJS: quản lý tài nguyên](https://pixijs.com/8.x/guides/concepts/garbage-collection) nêu chi tiết `destroy`, `Assets.unload` và GC; kiểm tra đúng bản v8 dùng thực tế, không trông chờ GC tự động để bảo đảm đỉnh bộ nhớ.
- **Rive**: chỉ tải runtime, WASM và `.riv` khi cần; tạm dừng khi không hiển thị, gọi `cleanup()` khi instance không còn dùng, và giải phóng listener/bộ đệm do ứng dụng sở hữu. [Tài liệu Rive Web](https://rive.app/docs/runtimes/web/web-js) mô tả cleanup và các lựa chọn renderer. Kiểm tra renderer và tính năng cụ thể của asset; không bắt buộc WebGL toàn màn hình và có ảnh tĩnh thay thế khi không hỗ trợ.

Dọn theo thứ tự: ngăn callback tiếp tục tạo việc, dừng timeline/ticker, tháo listener, hủy instance riêng, rồi thu hồi asset không còn dùng. Nếu khung mới dùng chung texture với khung cũ, không unload tài nguyên đang được tham chiếu; phân biệt tài nguyên chung và riêng. Không hủy camera hoặc ảnh đã chụp khi đổi theme.

## DPR, texture và giới hạn thực tế

Kích thước backing store tăng theo bình phương DPR: 1920 × 1080 CSS pixel ở DPR 2 tương đương 3840 × 2160 pixel. Một buffer RGBA 8-bit thô gần 31,6 MiB; DPR 1 gần 7,9 MiB. Đây chỉ là phép ước lượng một buffer, chưa tính nhiều lớp, bản sao CPU/GPU, mipmap, định dạng nén, driver hoặc texture trung gian. Giới hạn DPR vùng trang trí theo máy, thử bắt đầu tối đa 1–1,5 rồi đo; giữ canvas xuất ảnh chất lượng in tách biệt và không mặc định giảm chất lượng ảnh cuối. Chọn kích cỡ asset theo diện tích sử dụng, tránh giải mã nhiều ảnh độ phân giải in cho thumbnail; giới hạn canvas và số texture đồng thời. Giải mã ảnh và upload GPU cũng có thể tạo khựng, kể cả khi HTTP cache đã ấm; [PixiJS textures](https://pixijs.com/8.x/guides/components/textures) lưu ý chi phí chuẩn bị/upload lần đầu.

## Kịch bản đo và nghiệm thu

Trên đúng laptop và camera sự kiện, dùng bản production và dữ liệu thử không có ảnh học sinh:

1. Đo khởi động cache lạnh, rồi cache ấm: bytes JS/CSS/ảnh/WASM tải ban đầu, số request, thời gian đến khi giao diện sẵn sàng và camera sẵn sàng. Kiểm tra theme chưa chọn và Pixi/Rive không bị kéo vào đường khởi động ngoài ý muốn.
2. Đo chọn theme lần đầu/lần hai, từ thao tác đến hiển thị đầy đủ; ghi p50/p95 qua nhiều lượt, thời gian decode/upload, long task và độ trễ nút chụp trong lúc tải. Mạng chậm/mất kết nối và asset lỗi phải còn đường chụp và theme tĩnh.
3. Chuyển luân phiên nhiều theme, chụp và quay lại hàng chục lần; so sánh heap snapshot, số canvas/context, listener/ticker, bộ nhớ đồ họa nếu công cụ hỗ trợ, và xu hướng sau thời gian nghỉ/GC. Heap JS không phản ánh đầy đủ GPU; số đo bộ nhớ có thể dao động và không tự chứng minh rò rỉ.
4. Đo DPR 1, 1,5, 2 trên thiết bị thực; so sánh dropped frames, độ nét preview, thời gian xuất và chất lượng ảnh xuất. Kiểm thử giảm chuyển động, tab ẩn, mất context, đổi theme nhanh và chụp trong lúc theme đang tải; xác nhận QR và chức năng chụp không phụ thuộc hoạt ảnh.

Ngưỡng dung lượng, thời gian và bộ nhớ phải được chốt sau khi có số đo trên thiết bị thật; các giới hạn DPR trên là giả thuyết khởi đầu, không phải kết quả hay bảo đảm hiệu suất.
