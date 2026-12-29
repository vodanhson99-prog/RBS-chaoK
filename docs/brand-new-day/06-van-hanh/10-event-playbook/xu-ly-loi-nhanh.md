# Xử lý lỗi nhanh tại booth

**Dùng trong ca.** Che dữ liệu riêng và dừng đúng tuyến trước; không khởi động lại bừa khi chưa biết phiên/đơn đang ở đâu. Chỉ trưởng ca mở lại tuyến đã chặn. Chi tiết và phép thử: [50 kịch bản](../05-failure-scenarios/README.md).

| Dấu hiệu | Làm ngay | Nói với khách | Chỉ mở/tiếp khi |
|---|---|---|---|
| Lộ ảnh, QR, lẫn nhóm hoặc người chưa đồng ý vào ảnh | Che màn, ngừng chụp/giao liên quan, khóa liên kết nếu có quyền; báo đầu mối trường. Không gửi ảnh chụp màn hình cho nhóm chat. | “Chúng mình tạm dừng để kiểm tra quyền riêng tư của lượt này.” | Đã khoanh vùng, có quyết định của trường và hai lượt ảnh thử không lẫn. |
| Mất USB, preview đứng, máy ngủ, camera đang bận/nóng | Dừng đếm, giữ ô trước, kiểm cáp/nguồn đúng và làm theo hướng dẫn thiết bị. Không chụp bù. | “Lượt đang tạm dừng; tấm này chưa được xác nhận.” | Preview đúng nguồn có hình mới, ô trước còn; nhóm chủ động tiếp. |
| Mất điện, browser đơ, server khởi động lại | Dừng nhận, mở lại dịch vụ theo quy trình local; đối chiếu trạng thái từng lượt và bản in đang gửi. | “Chúng mình đang kiểm tra những ảnh đã lưu, chưa cần chụp lại.” | Mở được ảnh thử local; biết phần nào còn, thiếu hoặc chưa rõ; không tự chạy lệnh cũ. |
| Đĩa đầy, không ghi được, ảnh lỗi | Dừng nhận chụp; giữ dữ liệu đã có, không báo lưu hoặc tạo QR thành công giả. Không xóa ảnh khách để lấy chỗ. | “Ảnh lượt này chưa được xác nhận lưu.” | Có dung lượng an toàn; ghi và mở lại ảnh thử; trưởng ca xác định tình trạng từng lượt bị ảnh hưởng. |
| Mất mạng, QR hỏng, điện thoại không dùng được | Kiểm tra local trước; tắt lời hứa tải ngay; chỉ dùng kênh nhận riêng đã duyệt. Không mở thư mục chung. | Nếu đã kiểm: “Ảnh còn ở booth; hiện đường nhận này chưa hoạt động.” Nếu chưa: “Chúng mình đang kiểm tra ảnh và đường nhận.” | Tải được ảnh thử trên mạng khách hoặc tuyến dự phòng đã nghiệm thu; không trì hoãn giải phóng booth chỉ để sửa Internet. |
| Máy in hết giấy/kẹt/offline, lệnh chưa rõ | Dừng gửi/bán thêm, kiểm Windows, máy và giấy thực theo từng bản; không phát lại. | “Chưa xác nhận được bản giấy; ảnh số không bị ảnh hưởng nếu đường nhận đang hoạt động.” | Đã cô lập/đối soát job cũ, vật tư đủ và ảnh thử in đúng. |
| Thanh toán chưa rõ hoặc khách nhận thiếu | Giữ đúng đơn, đối soát nguồn nhận và từng bản; không yêu cầu trả lại, không in cả đơn lần nữa. | “Bạn chưa cần thanh toán thêm; bên mình kiểm tra đúng đơn và số bản.” | Người có quyền xác nhận kết quả và áp dụng chính sách hoàn/đổi đã duyệt. |
| Hàng tràn, dây lỏng, lối đi không an toàn hoặc không còn người trực | Tạm ngừng nhận, giữ lối thoát, gọi trưởng ca; vẫn xử lý phần đang mở nếu an toàn. | “Booth tạm dừng nhận lượt mới; nhân viên sẽ cập nhật tại đây.” | Lối đi/nguồn/nhân sự đã an toàn; giải quyết hàng đang chờ trước khi mời thêm. |

**Phiếu ghi:** giờ · tuyến ảnh hưởng · dấu hiệu quan sát được · đã chặn gì · trạng thái xác nhận được · người tiếp quản · mốc cập nhật. Không ghi tên, QR, ảnh, PIN hay số tài khoản. Sự cố dữ liệu theo [quy trình riêng tư](../06-privacy/README.md), không dùng phiếu chung thay hồ sơ hạn chế quyền của trường.
