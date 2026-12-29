# Bộ nhớ ảnh và vòng đời tài nguyên

## Vấn đề, nguyên nhân và hiện trạng

Một JPEG nhỏ trên đĩa có thể thành hàng chục MiB pixel sau giải mã; đồng thời có nguồn, crop, story, texture, buffer encoder và bản sao CPU/GPU. JS heap không thể hiện toàn bộ RAM hoặc GPU. Đỉnh sử dụng trong 6 ảnh và nhiều lần chụp lại đáng quan tâm hơn kích cỡ một file.

Mã cũ `web/src/pages/Booth.tsx` giữ mỗi ảnh nguồn trong `shotsRef`, tạo thumbnail bằng `renderCrop(...).toDataURL`, và trong `finishUpload` tạo một mảng canvas crop trước khi ghép; `web/src/lib/photoPack.ts` tạo canvas story 1080×1920, rồi giữ Blob story và từng ảnh đến khi gửi. Đây là quan sát mã, không chứng minh rò rỉ hay số byte thực tế. Tham khảo thêm [phân tích pipeline ảnh](../04-image-processing/README.md).

## Sổ tính ngân sách: ví dụ, không phải phép đo

Một surface RGBA 8-bit lý tưởng = rộng × cao × 4 byte; MiB = byte / 1.048.576. Ví dụ không tính padding, color format khác, mipmap, driver, canvas compositing, decoder, Blob, GC hay texture trùng CPU/GPU. Không nhân đôi vô điều kiện nếu cùng tài nguyên được chia sẻ; đo đỉnh thực.

| Độ phân giải một surface | Một bản | 2 bản | 4 bản | 6 bản |
|---|---:|---:|---:|---:|
| 640×480 | 1,17 MiB | 2,34 | 4,69 | 7,03 |
| 1280×720 | 3,52 MiB | 7,03 | 14,06 | 21,09 |
| 1920×1080 hoặc 1080×1920 | 7,91 MiB | 15,82 | 31,64 | 47,46 |
| 3840×2160 | 31,64 MiB | 63,28 | 126,56 | 189,84 |

Ví dụ 6 nguồn 1920×1080 (47,46 MiB) + 1 output cùng số pixel (7,91) + story (7,91) + 1 crop tạm cùng cỡ (7,91) = **71,19 MiB** pixel lý tưởng đồng thời; 6 crop tạm cùng cỡ thay 1 thành **110,74 MiB**. Không cộng đây thành tổng ứng dụng, không giả định crop thực luôn 1080p; nếu nguồn được lưu nén thay vì giữ canvas, peak decode phải tính theo lịch thực. Thumbnail cạnh dài 320, tỷ lệ 16:9: 320×180×4 ≈ 0,22 MiB/bản; 6 bản ≈ 1,32 MiB pixel, ngoài Blob/overhead.

Canvas backing store tăng theo bình phương DPR: 1920×1080 CSS px ở DPR 2 là 3840×2160 pixel, ~31,64 MiB cho một surface. Đề xuất thử giới hạn DPR trang trí 1–1,5, không áp vào canvas in; xét độ nét và máy thực. Không có giới hạn canvas, RAM hay GPU an toàn chung.

## Quyền sở hữu và giải phóng

| Tài nguyên | Vòng đời đề xuất |
|---|---|
| Nguồn ảnh | Mỗi ô giữ một nguồn hoặc Blob chất lượng đủ; ảnh cũ chỉ bỏ sau khi chụp lại thành công. Kết thúc/hủy lượt xóa tham chiếu theo chính sách lưu trữ và quyền riêng tư. Lưu JPEG trên SSD tiết kiệm RAM nhưng thêm I/O và suy hao nếu mã hóa lại; không coi JPEG là bản không mất mát. |
| Canvas làm việc | Tái sử dụng theo kích thước; đổi `width`/`height` chỉ khi cần vì reset trạng thái context; vẽ lại state sau đổi. Giới hạn một canvas crop/ghép tạm theo job; không tái dùng khi encoder vẫn cần nội dung. Sau hủy/hoàn tất, bỏ tham chiếu; đặt kích thước 0 có thể giải phóng backing store nhưng không bảo đảm thu hồi ngay. |
| `ImageBitmap`, `VideoFrame` | Transfer quyền theo job; bên sở hữu cuối `close()` sau dùng hoặc bỏ, kể cả lỗi/hủy. `transferFromImageBitmap` tiêu thụ quyền bitmap; không đóng lại như còn sở hữu. Không giữ frame camera trong hàng đợi vô hạn. |
| Blob và object URL | Blob sống khi còn tham chiếu; revoke URL khi UI không còn cần, không trước khi thao tác tải/lưu hoàn tất. Bỏ tham chiếu Blob sau gửi hoặc hết lượt; không log ảnh hoặc URL truy cập. |
| Texture Pixi 8 | Hủy display object khi hết dùng; chỉ unload/destroy texture source khi không còn sprite hoặc theme khác chia sẻ. `texture.source.unload()` giải phóng phần GPU nhưng giữ đối tượng/nguồn để dùng lại; cần tính chi phí upload lại. Dùng `Assets.unload` theo key khi không còn consumer. Không mặc định tiêu hủy tài nguyên dùng chung. |
| Sticker/artwork | Cache có trần số lượng/pixel; tái dùng asset đã decode khi còn nhu cầu, bỏ khi rời theme và không còn consumer. Không tạo một texture lớn cho từng bản sao sticker nếu có thể chia sẻ. |

Tham khảo [Canvas width](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/width), [ImageBitmap.close](https://developer.mozilla.org/en-US/docs/Web/API/ImageBitmap/close), [VideoFrame.close](https://developer.mozilla.org/en-US/docs/Web/API/VideoFrame/close), [URL.revokeObjectURL](https://developer.mozilla.org/en-US/docs/Web/API/URL/revokeObjectURL_static), [PixiJS 8 texture](https://pixijs.com/8.x/guides/components/textures). Context7 `/pixijs/pixijs`, truy vấn v8, dẫn tài liệu upstream nhánh `dev`; cần kiểm tra bản Pixi 8 thực tế khóa trong dự án khi triển khai.

## Thiết kế giới hạn và đánh đổi

Đề xuất khởi điểm để thử, không phải giới hạn đã xác nhận: một lượt tối đa 6 ảnh theo khung chọn; một job render/encode nặng đồng thời; hàng đợi tối đa một job đang chạy và một yêu cầu chờ, không xếp vô hạn. Khi hàng đợi đầy, vô hiệu thao tác tương ứng và báo đang xử lý, không bỏ ảnh đã duyệt. Với 2/4/6 ảnh, đọc từng nguồn, render vào output và giải phóng tạm trước nguồn kế tiếp; dùng buffer scratch theo kích thước thay vì `map` tạo đồng thời tất cả crop. Blob output có thể vẫn phải cùng tồn tại nếu giao thức gói yêu cầu; streaming chỉ giảm đỉnh khi cả client, transport và server hỗ trợ backpressure thực, không hứa zero-copy hoặc streaming khi dùng một Blob tổng.

Nguồn nguyên pixel trong lượt giữ được chất lượng và crop lại nhanh nhưng tăng RAM; nguồn nén/SSD giảm pixel thường trú, đổi lấy encode/decode, I/O, riêng tư và nguy cơ giảm chất lượng nếu JPEG. Tùy máy sau đo, tránh trộn ảnh của lượt trước; giữ bản gốc cho đến khi lưu và xác nhận thành công. Story xuất sau bản in, sticker vector/texture dùng lại, không nhân canvas theo mỗi sticker. Khi thiếu tài nguyên, giảm hiệu ứng trang trí hoặc hoãn story trước; không âm thầm giảm chất lượng bản in hay xóa ảnh khách.

## Đo và bác bỏ

Trên Windows booth và máy yếu nhất dự kiến, ghi cấu hình RAM/GPU, bản trình duyệt, độ phân giải camera thực, template, số sticker và 2/4/6 ảnh. Chạy cùng kịch bản chụp/chụp lại/ghép/in giả lập/đổi theme và kết thúc nhiều lượt; ghi peak process memory, JS heap, canvas/texture nếu công cụ cung cấp, thời gian decode/encode, số URL và frame còn sống, lỗi, và xu hướng sau thời gian nghỉ. Không ép GC như điều kiện hoạt động; nếu so sánh heap sau GC, ghi rõ môi trường và chỉ coi là chỉ dấu, không đại diện VRAM. Dùng cảnh giả hoặc người đã đồng ý, không lưu ảnh học sinh trong trace.

Bác bỏ việc giữ toàn bộ nguồn pixel nếu đỉnh hoặc tăng trưởng liên lượt vượt ngân sách được thống nhất trên máy yếu nhất; bác bỏ lưu nén nếu in thử thấy suy hao hoặc p95 thao tác vượt mục tiêu; bác bỏ Worker nếu tổng peak/tương tác xấu đi. Đề xuất 320 px thumbnail, hàng đợi 1+1 và DPR 1–1,5 phải kiểm tra lại nếu ảnh review khó nhìn, khách bị chờ hoặc video/preview giật. Không có số đo, mục tiêu RAM, p95 hay ngưỡng rò rỉ xác nhận cho RBS; chốt sau chạy thực nghiệm. Mọi nhánh thất bại phải giữ ảnh đã duyệt và thông báo rõ.

## Phạm vi bằng chứng

Tài liệu API MDN mô tả ngữ nghĩa, không cam kết thu hồi bộ nhớ ngay hay hiệu năng trên máy booth. Tài liệu Pixi upstream có phạm vi v8/dev như trên, không chứng minh cấu hình runtime cụ thể. Argus không trả nguồn hữu dụng, có engine lỗi một phần; đã đọc nguồn MDN trực tiếp và tra Context7. Không benchmark, không đo hardware/VRAM, chưa thử thiết bị nhận hoặc máy in.
