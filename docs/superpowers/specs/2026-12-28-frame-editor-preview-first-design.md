# Frame Editor mobile · Preview trước, chỉnh khi cần

**Trạng thái:** đã chọn một màn hình lấy preview làm trung tâm; tài liệu chờ duyệt. Không đổi theme, style bên ngoài Frame Editor, trình chỉnh ảnh của khách, luồng chụp hay API.

## Mục tiêu

Nhân viên tại `/staff` → **Khung ảnh** có thể tải PNG, xem khung đã ghép ảnh mẫu và lưu nháp trên điện thoại mà không mở phần chỉnh sửa. Chỉ hiển thị công cụ căn ô khi cần. Giữ đầy đủ chức năng hiện có và không thêm wizard, slider hay bước xác nhận cho đường đi thông thường.

## Phương án

- **Một màn hình, preview làm chính (đã chọn):** tải, xem và lưu trong cùng ngữ cảnh; dùng phần mở rộng tại chỗ cho thao tác hiếm. Phải phân cấp rõ để các công cụ phụ không đẩy preview xuống dưới.
- **Wizard Tải → Xem → Lưu:** dễ biết đang ở bước nào, nhưng thêm thao tác khi tự dò đúng và buộc quay bước khi cần thay PNG. Không chọn.

## Màn hình và trạng thái

- **Chưa có PNG:** vùng tải rõ ràng, hướng dẫn ngắn về PNG trong suốt; không hiển thị ô giả, tọa độ hay thứ tự. Danh sách khung hiện có vẫn mở được nhưng không chiếm đầu màn hình mobile. Tên khung vẫn cần trước khi lưu.
- **Dò thành công:** hiện thông báo số ô và preview sạch, không có viền chọn hay tay nắm che ảnh. **Lưu nháp** là thao tác chính khi đủ dữ liệu; **Chỉnh ô ảnh** là thao tác phụ ngay cạnh preview. Thay PNG vẫn nằm trong cùng màn hình.
- **Chỉnh ô ảnh:** bật viền, chỉ số và tay nắm kéo/resize; đóng lại trả về bản xem sạch, không mất chỉnh sửa. **Chỉnh chi tiết** mở số ô, chọn ô, X/Y/Rộng/Cao và thứ tự chụp; dùng được với bàn phím, không buộc kéo tay. Nếu dò không chắc, báo lý do và dẫn đến phần chỉnh, không ép hiện toàn bộ điều khiển.
- **Thay PNG đã chỉnh/lưu:** giữ vị trí cũ và đặt **Dùng ô đã dò** cạnh thông báo nếu có đề xuất mới. PNG lỗi giữ bản đang làm; không cho lưu nhầm trong khi tải đang xử lý.
- **Sau khi lưu nháp:** **Xuất bản** trở thành thao tác chính nếu có bản nháp chưa phát hành. Nếu bản đã phát hành và không có chỉnh sửa, hiển thị trạng thái thay vì kêu gọi xuất bản lại. Nhân bản và ẩn vẫn truy cập được qua nhóm thao tác phụ. Không tự lưu, xuất bản hay đổi khung cho phiên đang chụp.

## Phạm vi kỹ thuật và nghiệm thu

Giữ giao diện mobile một cột và token hiện tại; desktop giữ cùng thứ tự tác vụ, có thể đặt danh sách khung bên cạnh khi đủ chỗ. Nhãn, focus và thông báo phải rõ; trạng thái không chỉ phân biệt bằng màu. Người triển khai quyết định chi tiết căn lề và disclosure native phù hợp. Không coi việc đơn giản hóa màn hình là bằng chứng preview nhanh hơn; đo việc dựng lại preview khi kéo trước khi đề xuất thay đổi hiệu năng riêng.

Kiểm trên mobile và desktop: tải PNG hợp lệ → thấy preview sạch → lưu mà không mở phần chỉnh; mở chỉnh khi dò thất bại hoặc lệch; điều khiển kéo lẫn bàn phím; thay PNG không ghi đè ô đã sửa; lưu/xuất bản tách biệt; chức năng nhân bản/ẩn và khung đã ghim cho lượt chụp vẫn giữ nguyên.
