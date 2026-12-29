# Session 08 · Bàn giao nghiên cứu RBS Brand New Day

**Trạng thái: kết thúc tổng hợp nghiên cứu, chưa duyệt thiết kế, chưa có bản mới để nghiệm thu.** Đọc trang này trước để biết điều gì đã chốt và việc nào làm tiếp; dùng [mục lục](README.md) để tra theo câu hỏi. Bàn giao không cấp quyền viết mã, dùng dữ liệu khách hoặc mở booth.

## Điều đã chốt và điều chưa chốt

| Mức | Nội dung |
|---|---|
| **Phạm vi** | Viết mới booth tại sự kiện trường với camera CLB; điện thoại khách dùng để nhận ảnh riêng, có thể yêu cầu in nếu tuyến in được mở. Không làm selfie từ xa. Giữ [stack đã chọn](01-dinh-huong/stack-da-chon.md); mã cũ là đối chiếu, không phải yêu cầu. |
| **Nhận ảnh** | Một link riêng mỗi lượt; QR và sao chép là cùng link. Link và thành phẩm dùng chung mốc **7 ngày từ lần phát hành đầu của lượt**; cấp lại sau xác minh không gia hạn. Duy trì đường nhận đến hạn của lượt có lần phát đầu muộn nhất. Không suy mốc đó áp cho ảnh gốc, cache, spool hoặc mọi bản sao. Xem [bàn giao vận hành](06-van-hanh/HANDOFF.md) và [vòng đời dữ liệu](06-van-hanh/06-privacy/README.md). |
| **Ràng buộc** | Camera tắt khi chờ, chỉ preview sau khi đủ điều kiện đồng ý và khách chủ động. Không lộ ảnh/mã lượt trước. Chụp–lưu không phụ thuộc WAN hay máy in, nhưng **không nhận lượt thật khi thiếu đường nhận phù hợp đã duyệt và đã thử**. Luồng thiết yếu không đòi AI, âm thanh, cử chỉ hay motion. |
| **Đề xuất, chưa duyệt** | Bắt đầu bằng booth tĩnh, một gói, giao ảnh số riêng; ưu tiên cùng máy ở chế độ chỉ nhận sau khi đóng gian nếu được trường duyệt và có người duy trì. In, motion và remote/live xét riêng. Gói, theme, số ô, nhịp, điểm bàn giao và phương án duy trì chưa được chọn cho phát hành. |

Nếu thấy tài liệu ghi **48 giờ**, không dùng làm cấu hình hiện hành: đối chiếu mục quyết định trong bàn giao vận hành và G04. Các nhãn Session trong bàn giao chuyên đề thuộc những đợt nghiên cứu khác nhau; dùng **tên chủ đề và đường dẫn** dưới đây để nhận diện tài liệu.

## Kết quả từng session

| Session | Đầu mối | Dùng để làm gì, không suy ra gì |
|---|---|---|
| **01 · Thu hút** | [Bàn giao hành vi](02-thu-hut/HANDOFF.md) | 17 cơ chế; ưu tiên so thành phẩm mẫu với khung trống. Bằng chứng từ nơi khác không phải mức tăng lượt chụp tại RBS. |
| **02 · Hành trình khách** | [Ca J1–J6](03-trai-nghiem/session-02-hanh-trinh-khach.md) | Kiểm hiểu, đồng ý, thay ô và giao ảnh bằng vai diễn; chưa có kết quả với khách. |
| **03 · Theme** | [Hướng sáng tạo](05-theme/01-creative-direction/session-03-theme-va-creative-direction.md) | So hai dải bốn ô trong cùng điều kiện; bìa một ảnh là phép thử gói riêng. Mẫu tĩnh không phải theme hoặc bản in đã duyệt. |
| **04 · Hiệu năng** | [Camera và motion](04-hieu-nang/session-04-kiem-chung-camera-va-motion.md) | Tách cảnh đứng, drop của video và callback muộn; đo video trực tiếp rồi đường chụp tĩnh. Chưa đo trên máy sự kiện. |
| **05 · Vận hành** | [Thẻ O1–O6](06-van-hanh/session-05-dien-tap-van-hanh.md) | Diễn dừng tuyến, bàn giao và mở lại; không thay kiểm kỹ thuật hay chính sách trường. |
| **06 · Kiến trúc** | [Ranh giới và phương án A/B](01-dinh-huong/session-06-kien-truc-he-thong.md) | Tách điều hành khỏi nhận ảnh; phân biệt lưu, phát, tải và giao giấy. Chưa chọn cách vận hành sau giờ gian. |
| **07 · Lộ trình** | [Chặng R0–R5](01-dinh-huong/session-07-lo-trinh-trien-khai.md) | Xác định điều kiện qua từng chặng; chưa có ngày mở hay cổng nghiệm thu đã qua. |

## Việc giao tiếp theo: hoàn thành R0, chưa bắt đầu R2

Dùng [phiếu xác nhận điều kiện R0](06-van-hanh/r0-dieu-kien-su-kien.md) để điền bằng chứng cùng trường và đội trực; chưa có xác nhận thực địa.

| Đầu mối cần có | Đầu ra phải mang vào buổi chọn phương án R1 |
|---|---|
| **Nhà trường / phụ trách dữ liệu** | Quy trình đồng ý, quyền truy cập và cấp lại, xử lý ảnh lưu mà chưa phát link, lịch xử lý các bản sao và đầu mối sự cố. Duyệt nơi lưu và tuyến nhận; tài liệu nghiên cứu không thay phê duyệt. |
| **Trưởng ca / kỹ thuật** | [Phiếu cấu hình sự kiện](06-van-hanh/kiem-tra-su-kien.md) với thiết bị/mạng/mặt bằng thật, người trực và người nhận trách nhiệm sau đóng gian. Đưa bằng chứng cùng máy khả thi hoặc lý do cần phương án bàn giao; nếu không phương án nào khả thi, ghi điều kiện chặn. |
| **Trải nghiệm / QA** | Diễn tập J/O với dữ liệu mẫu có quyền; ghi khách hiểu sai ở đâu, ai dừng tuyến và ai tiếp quản. Mang đề xuất một gói tĩnh và điểm giao cùng kết quả thực tế; không ghi diễn giấy thành chứng cứ lưu bền hoặc tải được. |

**Thứ tự tiếp nhận:** hoàn thành hồ sơ R0 → trình phương án và nhận lựa chọn → viết design doc, xin duyệt → lập kế hoạch chi tiết và thống nhất cách thực thi → mới triển khai. Sau đó dùng [20 ca nghiệm thu](06-van-hanh/10-event-playbook/nghiem-thu.md) và [checklist mở gian](06-van-hanh/10-event-playbook/mo-booth.md), không tạo bộ cổng song song. Nếu thiếu điều kiện, cắt in/motion trước; nếu thiếu điều kiện lõi, chỉ trưng bày mẫu có quyền, tắt camera và không nhận lượt. Chưa có baseline thiết bị, kết quả với khách hoặc phê duyệt mở ca trong bộ nghiên cứu này.