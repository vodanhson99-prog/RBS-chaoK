# Photocard Studio

**Đề xuất nghiên cứu, chưa duyệt.**

[Tham chiếu và giới hạn bằng chứng](../09-visual-references/eastasia-photobooth.md). Thiết kế bên dưới là đề xuất RBS, không phải bản sao.

## A. Creative concept

Thẻ ảnh sưu tầm thiết kế riêng cho nhóm RBS. Bạn thân muốn trao thẻ hoặc lưu trong ví; muốn thử biến thể mặt lưng chứ không bị ép thử để hoàn bộ. Cơ chế giả định: xem thành phẩm giúp khách dự đoán giá trị; cơ hội tạo biến thể là tự nguyện và không bao gồm ưu đãi giả. Điểm riêng: mặt lưng hiện cạnh mặt trước, không xoay 3D, gắn với vật phẩm **Thẻ 1 hoặc 2 ảnh; 4-up trên giấy nếu driver/cắt được xác nhận; Story có mặt lưng minh họa**. Không tự đề nghị chụp tiếp khi quầy đang đông.

## B. Art direction

Palette: #FCF0E8 · #372529 · #CC7088 · #7C627D (hai màu đầu là cặp nền/chữ cần kiểm tương phản, hai màu còn lại là accent). Chữ Be Vietnam Pro hỗ trợ dấu Việt, dùng bản có hồ sơ OFL; fallback theo hệ thống. Khung bo và mặt lưng đồ họa nguyên bản; không gắn fandom/idol trái phép, không hứa hologram khi in thường. Giữ khoảng trắng quanh mặt, chữ hướng dẫn và logo; không dùng đổ bóng dày. Texture/sticker tự tạo, không lấy trực tiếp từ hình tham chiếu. Màu sáng trên màn hình không bảo chứng màu giấy; in mẫu cùng vùng sáng/tối trước mở gian.

## C. Interaction & motion

Các thời lượng là trần thiết kế, không tham gia timing nghiệp vụ. CSS cho viền/opacity/translate cạnh ảnh; tốn thấp (một lớp, không blur hay canvas), 0 ms là thay trạng thái tĩnh gần như không có chi phí motion.

| Mốc / mục đích | Trigger | ms / easing | Vùng, tính chất và điều kiện dừng | Reduced / Lite |
|---|---|---|---|---|
| Idle | về trạng thái chờ | 0 / không | Dừng mọi lớp động khi không có lời mời chủ động | Giữ nguyên tĩnh |
| Attract Mode | được phép minh họa trên màn chờ | 240 / ease-out | Một lần trên ảnh mẫu, camera tắt; dừng khi bắt đầu hoặc ẩn tab | Dấu/nhãn tĩnh ngay / chỉ giữ phản hồi nút và xác nhận tĩnh |
| Button feedback | lõi nhận phím/chạm | 90 / ease-out | Đổi trạng thái trước, dừng khi nhả hoặc mất focus | Dấu/nhãn tĩnh ngay / chỉ giữ phản hồi nút và xác nhận tĩnh |
| Theme selection | lựa chọn sẵn sàng | 120 / ease-out | Chỉ viền hoặc nhãn; hủy khi đổi tiếp | Dấu/nhãn tĩnh ngay / chỉ giữ phản hồi nút và xác nhận tĩnh |
| Frame selection | preview đã có | 120 / ease-out | Không chờ animation mới bấm; hủy khi chọn khác | Dấu/nhãn tĩnh ngay / chỉ giữ phản hồi nút và xác nhận tĩnh |
| Camera entrance | preview nguồn hợp lệ | 120 / ease-out | Chỉ viền ngoài; dừng nếu mất camera | Dấu/nhãn tĩnh ngay / chỉ giữ phản hồi nút và xác nhận tĩnh |
| Countdown | mốc từ đồng hồ lõi | 100 / ease-out | Đổi chữ ngay, dừng khi hủy hoặc chụp; không animate camera | Dấu/nhãn tĩnh ngay / chỉ giữ phản hồi nút và xác nhận tĩnh |
| Shutter response | lõi xác nhận đã lấy ảnh | 90 / ease-out | Dấu chụp ở lề, không flash toàn màn; không phát nếu lỗi | Dấu/nhãn tĩnh ngay / chỉ giữ phản hồi nút và xác nhận tĩnh |
| Photo reveal | ảnh tạm được lõi cấp cho vùng xem | 140 / ease-out | Chỉ fade viền ngoài; dừng khi tiếp tục hoặc thay ảnh | Dấu/nhãn tĩnh ngay / chỉ giữ phản hồi nút và xác nhận tĩnh |
| Retake | khách chọn thay ô | 100 / ease-out | Viền ô; dừng khi xác nhận hoặc hủy, giữ ảnh trước | Dấu/nhãn tĩnh ngay / chỉ giữ phản hồi nút và xác nhận tĩnh |
| Final composition | bộ ảnh sẵn sàng | 200 / ease-out | mặt lưng hiện cạnh mặt trước, không xoay 3D. Khoảnh khắc riêng ở lề; ảnh và nút hiện ngay, hủy khi sang bước | Dấu/nhãn tĩnh ngay / chỉ giữ phản hồi nút và xác nhận tĩnh |
| QR reveal | lõi xác nhận ảnh có thể nhận | 0 / không | QR đứng yên, không trang trí lên vùng trắng; ẩn khi kết thúc | Giữ nguyên tĩnh |
| Session ending | lõi kết thúc hoặc timeout có cảnh báo | 0 / không | Xóa preview, QR và hiệu ứng ngay; về mẫu được cấp phép | Giữ nguyên tĩnh |

## D. Photo output

Thẻ 1 hoặc 2 ảnh; 4-up trên giấy nếu driver/cắt được xác nhận; Story có mặt lưng minh họa. Dùng bản xem trước đúng crop, không cắt tự động để phù hợp tỷ lệ khác. Camera, timer, chỉ dẫn, nút, hiệu ứng reveal và QR khách không in. Chỉ bố cục, ảnh, nền, dấu RBS ở chân và sticker đã duyệt được ghép; không watermark lên mặt. Bản điện thoại ưu tiên JPEG sRGB; bản in theo profile và bản thử riêng, đề xuất an toàn 5 mm từ mép cắt, bleed 3 mm chỉ nếu quy trình cần. Khổ 4×6 inch chỉ là profile thử; thử dấu Việt và người đứng sát hai mép, theo [quy tắc đầu ra](../06-photo-output/dau-ra.md).

## E. Technical profile

Basic; tải thumbnail JPEG/WebP, một bộ sticker/viền nhẹ và một font chia sẻ; mục tiêu tổng tải riêng ≤160 KiB, không gồm ảnh khách hay font dùng chung đã cache. Texture tĩnh tối đa 1 ảnh 1024² RGBA (~4 MiB giải mã); UI trang trí DPR 1 ở Lite, tối đa 1,5 nếu đã đo, không hạ độ phân giải ảnh xuất. CSS đủ; không cần GSAP, PixiJS, Rive. Fallback nền phẳng, chữ hệ thống, sticker bỏ được nhưng không đổi khung xuất đã ghim. Hạ tải khi mất khung hình hoặc người trực bật Lite; ẩn tab/đổi phiên dọn hiệu ứng. Rủi ro: lớp viền hoặc texture phủ preview; thử clip ngoài camera, không dùng filter trên video.
