# Design system · đề xuất

**Cố định:** vị trí và thứ tự Chụp, Hủy, Chụp lại, Tiếp tục, Nhận ảnh; nhãn tiếng Việt; thứ tự focus; hộp an toàn camera; trạng thái lỗi và QR. Không đồng nhất bố cục Attract, mẫu khung hay nhịp reveal giữa các theme. Bố cục camera dành riêng vùng đếm/tiến độ ngoài hình, không đặt lớp trang trí lên mặt.

| Nhóm token | Ví dụ | Quyền đổi |
|---|---|---|
| Ngữ nghĩa | surface, foreground, action, on-action, focus, error, camera-gutter | Theme chọn màu; lõi kiểm tra cặp tương phản |
| Chữ | display, instruction, label, numeral, fallback | Theme chọn display; không giảm khả năng đọc nhãn |
| Hình học | safe-camera, action-min, edge-inset, focus-width, radius-frame | Lõi giữ vùng an toàn và đích bấm; theme đổi hình khối trang trí |
| Motion | immediate, feedback, reveal, easing-enter, easing-exit, allowed-axis | Advanced chọn từ danh sách, trong trần lõi |
| Xuất ảnh | trim, bleed, safe-face, safe-type, output-palette | Khung khai báo riêng; không lấy token UI để in |

Mục tiêu đề xuất: tương phản 4,5:1 cho chữ thường và 3:1 cho chữ lớn, đích bấm chính ít nhất 48 CSS px, chữ chỉ dẫn thử ở khoảng đứng thật, kiểm tra cả ngồi/đứng và ánh sáng mạnh. Dùng font dự phòng trước khi font tải; thử Ắ Ầ Ỗ Ữ Ệ Đ với chữ hoa, chữ thường và dấu tổ hợp. Không dùng màu, âm thanh hoặc hover làm tín hiệu duy nhất. [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

RBS giữ dấu nhận biết nhỏ ở header hoặc chân thành phẩm; không dùng watermark xuyên mặt. Không cần logo mới để thử. Bản tĩnh là bản đầy đủ, không phải trạng thái lỗi.
