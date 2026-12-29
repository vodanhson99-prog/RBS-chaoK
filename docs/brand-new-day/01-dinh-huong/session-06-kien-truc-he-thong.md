# Session 06 · Kiến trúc hệ thống RBS Photobooth

**Trạng thái: nghiên cứu phương án, chưa duyệt thiết kế hoặc triển khai.** Tổng hợp [stack đã chọn](stack-da-chon.md), [bàn giao kỹ thuật](../04-hieu-nang/HANDOFF.md) và [bàn giao vận hành](../06-van-hanh/HANDOFF.md). Đây là booth vật lý: laptop CLB chụp và lưu cục bộ, điện thoại khách nhận ảnh riêng, in tùy chọn. Không thay stack, không đề xuất selfie từ xa, không lập hợp đồng API hay chọn driver/định dạng DB trong tài liệu này.

**Phương án nên đưa ra duyệt trước:** một backend Go trên máy được quản lý, dùng SQLite + filesystem local; tách đường điều hành và đường nhận ảnh ngay tại endpoint lắng nghe, không chỉ bằng tên màn hoặc quy tắc Tunnel. Sau giờ gian, ưu tiên tiếp tục vận hành **cùng máy** ở nơi đã được trường duyệt, chỉ giữ dịch vụ cần cho nhận ảnh. Điểm đánh đổi: ít chuyển dữ liệu và ít đầu mối phục hồi hơn, nhưng máy, ổ, nguồn và mạng vẫn là điểm lỗi chung. Nếu không có người và nơi duy trì đủ thời hạn, **chưa đủ điều kiện phát link với cam kết này**; không tự rút hạn hay thêm kênh giao ảnh khác.

## 1. Ranh giới trách nhiệm

```mermaid
flowchart LR
    K[Trình duyệt quầy và camera CLB] --> O[Đường điều hành cục bộ]
    S[Nhân viên có quyền] --> O
    G[Điện thoại khách] --> T[HTTPS và Tunnel đã duyệt]
    T --> R[Đường chỉ nhận ảnh riêng]
    O --> B[Backend Go]
    R --> B
    B --> D[SQLite và tệp ảnh cục bộ]
    B --> P[Windows Print Spooler nếu bật in]
```

Hai đường vào chia sẻ một backend và một nguồn trạng thái; **không** vì thế dùng chung tập tuyến hoặc quyền. Đây là sơ đồ trách nhiệm, không phải cấu hình mạng hay yêu cầu hai dịch vụ riêng.

| Ranh giới | Ai quyết định | Điều không được suy ra hoặc chuyển quyền |
|---|---|---|
| **Camera và phiên đang chụp** | Browser quầy điều khiển nguồn đúng, đồng ý trước preview, hủy đếm và giữ ô đã xong; theme chỉ trình bày. | Motion, trang nhận và yêu cầu in không điều khiển camera. Ô còn trên browser không phải ảnh đã lưu bền. Không tự chạy lệnh cũ sau nối lại hoặc tự chụp bù. |
| **Thành phẩm và quyền phát hành** | Backend kiểm đúng lượt, đúng bản thành phẩm/khung đã chốt; SQLite ghi trạng thái điều phối, tệp do ứng dụng quản lý ngoài static root. | Quyền ghi bản chụp không cấp quyền xem lượt khác. Không dùng tên tệp, số thứ tự hay HTML ẩn nút làm kiểm tra quyền. Tắt hiệu ứng không đổi ảnh đã duyệt. |
| **Đường khách** | Đề xuất listener/handler chỉ đăng ký trang nhận, tải, tài nguyên cần thiết và đề nghị in nếu được duyệt. Chỉ nối Tunnel vào đường này. Kiểm quyền và hạn ở từng tài nguyên/đề nghị. | Không đăng ký đường staff, sửa ảnh/khung, upload, camera, live hay gửi spooler. Một link trao quyền lấy thành phẩm của đúng lượt trong phạm vi đã duyệt, không xác nhận danh tính người cầm link. Không cache dùng chung, log URL nhận hoặc chuyển mã sang bên thứ ba. |
| **Đường staff và print** | Chỉ nhân viên được phân vai; ưu tiên thao tác tại quầy. Nếu sau này cho điện thoại staff, đó là tuyến hạn chế riêng đã duyệt, không dùng quyền link khách. Backend lưu yêu cầu, người trực đối soát giấy trước giao. | Đề nghị in của khách không có quyền gửi máy. “Đã gửi” không phải “giấy đã kiểm” hay “đã giao”. Trạng thái không rõ sau timeout/crash không được tự phát lại. |

Tunnel là lớp đưa request tới origin, **không** thay kiểm quyền của ứng dụng. Không trỏ origin public vào đường điều hành rồi dựa vào quy tắc path để làm rào duy nhất. Nghiệm thu từ mạng khách cả phần được phép lẫn phần cấm theo G01–G03; kiểm riêng khả năng nhân viên dùng quầy khi đường ngoài mất. Nếu mở lại chế độ nhận sau sự kiện, tắt chức năng chụp, kiểm soát staff và in thường ngày; mọi thao tác bảo trì/cấp lại cần quyền riêng đã duyệt, không đi qua trang khách.

## 2. Các điểm xác nhận: chụp, lưu, phát, giao và in

| Điểm xác nhận | Bằng chứng cần có | Nếu mất phản hồi hoặc khởi động lại |
|---|---|---|
| **Khung được nhận** | Ứng dụng quầy nhận khung đúng nguồn, đúng lượt/ô. Giữ ô cũ tới khi thay hợp lệ. Xem [T2 trong Session 04](../04-hieu-nang/session-04-kiem-chung-camera-va-motion.md). | Không dùng frame cũ hay suy từ hiệu ứng shutter. Giữ những ô còn truy cập được; không hứa phục hồi ảnh chỉ có trong bộ nhớ sau crash. |
| **Thành phẩm đã lưu cục bộ** | Tệp cuối đúng bản đã chốt, kiểm được và metadata bền tới mức đã nghiệm thu. Điểm xuất phát là [quy trình staging/ready](../04-hieu-nang/08-backend/README.md#sqlite-tệp-và-phục-hồi-khi-crash); chỉ phản hồi “đã lưu” sau bước xác nhận, không ngay lúc upload xong. | Kiểm lại trạng thái theo cùng lượt và cùng lần chốt. Nếu tệp hợp lệ nhưng metadata chưa hoàn tất, chỉ phục hồi đúng bản đang chờ hợp lệ; nếu đã hủy/thu hồi/hết hạn thì không tự đưa lại vào luồng giao. Nếu metadata báo sẵn sàng nhưng tệp thiếu/sai, khóa giao của ảnh liên quan và báo người trực. Không tạo thành phẩm thứ hai vì mất phản hồi, cũng không ghi đè nếu yêu cầu lặp mang nội dung khác. |
| **Link đã phát** | Một mốc phát hành đầu lưu bền, gắn với đúng thành phẩm; QR và sao chép lấy cùng link hiện hành. Việc mở được từ mạng khách là dấu hiệu riêng, không suy từ DB hoặc ảnh đã lưu. | Nếu đã ghi phát hành nhưng quầy mất phản hồi, khôi phục cùng trạng thái và mốc phát; không phát link thứ hai hoặc kéo dài hạn vì retry. Cấp lại là thao tác khác: xác minh theo chính sách trường, giữ cùng mốc hết hạn; nếu link cũ bị lộ thì thu hồi trước khi cấp mới. |
| **Khách nhận / giấy được giao** | Tải được và giấy đã kiểm/đã giao là hai nhánh riêng. Không suy khách đã lưu, đăng hoặc in từ lượt mở QR. Đơn in gắn cố định với bản thành phẩm và số bản được duyệt. | Nếu tiến trình dừng sau gửi lệnh nhưng chưa xác nhận, chuyển phần liên quan sang **chưa rõ**. Nhân viên đối soát từng bản; chỉ xử lý phần thiếu đã xác nhận, không gửi lại nguyên đơn hoặc thu thêm vì thiếu phản hồi. |

**Nhất quán khi phục hồi:** không dùng một cờ “xong” cho tệp, link và giấy. Không mở ảnh đang đối soát qua bất kỳ đường phụ nào. Khi phục hồi từ bản sao nếu được duyệt, áp lại hết hạn, thu hồi và quyết định xóa **trước khi** mở đường công khai; nếu không kiểm được các quyết định mới hơn bản sao, giữ cửa nhận đóng. Không hứa cứu dữ liệu khi hỏng toàn bộ vật mang tin hoặc khi bộ ảnh chưa từng được xác nhận. Chưa chốt cách giữ/khôi phục link có quyền mà không làm lộ trong log hay hồ sơ ca; cần duyệt cùng ranh giới lưu token và quy trình khôi phục.

## 3. Duy trì cùng đường nhận sau khi đóng quầy

**Chính sách hiện hành:** link và thành phẩm dùng chung mốc **7 ngày từ lần phát hành đầu**; có thể thu hồi sớm. Cấp lại không đặt mốc mới. Khi đến hạn, chặn truy cập mới vào mọi đường nhận và thực hiện xóa thành phẩm theo lịch/quy trình đã duyệt. Không suy file tạm, ảnh gốc, cache, spool, bản sao lưu hoặc bản người dùng đã tải đều biến mất ở thời điểm đó. Ảnh đã lưu mà chưa từng phát link cần quy trình riêng được trường duyệt; không bịa mốc phát, không giữ vô hạn. Xem [quyền riêng tư](../06-van-hanh/06-privacy/README.md) và [diễn tập đóng quầy](../06-van-hanh/session-05-dien-tap-van-hanh.md).

| Phương án | Lợi ích | Điều kiện và đánh đổi |
|---|---|---|
| **A · Một máy, chuyển sang chế độ chỉ nhận ảnh** | Không chép dữ liệu sang máy thứ hai; giữ một nơi thực thi quyền, mốc giữ và xóa. | Khuyến nghị nếu có chỗ và người chịu trách nhiệm duy trì máy/ổ/nguồn/mạng sau sự kiện. Nếu phải dời máy, diễn tập dừng và mở lại đúng địa chỉ; báo gián đoạn đã biết, không hứa tải liên tục nếu chưa kiểm. Máy tắt hoặc hỏng thì đường nhận không tự hoạt động. |
| **B · Bàn giao có kiểm soát sang máy do trường quản lý** | Có thể duy trì đường nhận nếu laptop phải trả hoặc không được giữ ngoài giờ. | Chỉ cân nhắc nếu A không khả thi; cần phê duyệt nơi lưu, người truy cập và cửa sổ chuyển. Bàn giao đồng bộ tệp, mốc phát/hạn, trạng thái thu hồi/xóa và quyền của link; một nguồn phục vụ có thẩm quyền tại mỗi thời điểm. Kiểm cùng URL từ mạng khách trước khi công bố; đối soát và xử lý bản sao theo chính sách. Không chạy hai bản ghi song song, tự mở lưu trữ cloud hoặc đổi link hàng loạt. |

A/B là **phương án để chọn**, không phải quyền sao chép hoặc di chuyển dữ liệu. Nếu không phương án nào đủ điều kiện, ghi thiếu tuyến duy trì và chuyển trưởng ca/trường xử lý trước khi mở. Khả năng kỹ thuật không thay quyết định phục vụ: mất WAN không phá khả năng chụp/lưu cục bộ, nhưng trưởng ca vẫn dừng nhận lượt mới nếu khách không có đường nhận phù hợp đã duyệt. Trách nhiệm duy trì bao gồm nguồn, mạng, dung lượng, theo dõi từ mạng khách và người xử lý khi gián đoạn, không chỉ bật Tunnel.

## 4. Bằng chứng cần có trước khi chọn cấu hình

Dùng các ca dưới đây để nối quyết định kiến trúc với [nghiệm thu C/G/I/T hiện có](../06-van-hanh/10-event-playbook/nghiem-thu.md). Đây là ca dự kiến với dữ liệu mẫu có quyền; **chưa chạy**. Không thử ngắt điện, mạng hoặc spooler đang phục vụ khách.

| Ca | Điều kiện đối chiếu và dấu hiệu đạt | Cổng liên quan |
|---|---|---|
| **A1 · Độc lập với Internet và in** | Khởi động nguội bằng tài nguyên local; đường ngoài và in tắt. Chụp thử, lưu, mở lại đúng ảnh; không báo khách tải được. Diễn vai thiếu tuyến nhận để xác nhận người trực không mời lượt thật mới. | C03, G02 |
| **A2 · Tệp và DB dừng lệch pha** | Dừng trước/sau ghi tệp cuối, commit sẵn sàng hoặc phản hồi lưu. Đối soát đúng lượt và đúng bản ghim; yêu cầu hoàn tất lặp không tạo bản thứ hai, ảnh thiếu không được giao, ảnh đã hủy không được phục hồi vào đường công khai. | C06, C07, C09 |
| **A3 · Không nhập chung quyền** | Với điện thoại mạng khách, kiểm trang/tải của đúng lượt, link sai/thu hồi, tài nguyên phụ, và việc đường khách không phục vụ thao tác điều hành hay trực tiếp in. Thử giao tiếp giữa hai lượt mẫu; không thấy dữ liệu lượt trước. | C02, G01, G03 |
| **A4 · Đóng gian, cấp lại và hết hạn** | Kiểm cùng URL sau khi tắt chức năng quầy và, nếu chọn B, qua bàn giao có kiểm soát. Link mẫu còn hạn ở ngày thứ ba; ngay trước hạn còn mở nếu chưa thu hồi, đúng hạn và sau hạn không mở/cấp thêm. Cấp lại sau xác minh không đặt lại mốc. Kiểm cả đường tải/thumbnails và bản sao nếu có. | C09, G04, O5 |
| **A5 · Ranh giới giao giấy** | Giả lập mất phản hồi sau gửi trên máy thử; restart không phát lại lệnh, số bản đã kiểm giữ nguyên, nhân viên chỉ xử lý phần thiếu đã đối soát. Tuyến số vẫn hoạt động độc lập khi đạt điều kiện. | I01–I04, O3 |
| **A6 · Tải tùy chọn không chèn lõi** | Dùng cùng đầu ra và cấu hình tĩnh; so chụp/lưu khi không tải và khi thêm tải QR/in, sau đó mới thử lớp tùy chọn đã duyệt. Giới hạn tải và kiểm ảnh nguyên vẹn; đo theo contract, không lấy ngưỡng đề xuất làm số thực. | T02, [Session 04](../04-hieu-nang/session-04-kiem-chung-camera-va-motion.md) |

Ba quyết định cần người có thẩm quyền: **trường** duyệt tuyến và người giữ dữ liệu sau sự kiện, xác minh/cấp lại và lịch xử lý ảnh chưa bàn giao; **trưởng ca** xác nhận khả năng A hoặc B với máy/điện/mạng thực, chế độ không in và kênh hỗ trợ đã công bố; **kỹ thuật/QA** chọn cách chứng minh lưu bền và thử các trạng thái chưa rõ trên cấu hình được chấp thuận. Chưa cần chọn schema, broker, dịch vụ lưu mới hay giao thức realtime để chốt ba điều này.

## 5. Nguồn và giới hạn

- [SQLite: Atomic Commit](https://www.sqlite.org/atomiccommit.html) mô tả transaction DB và giả định lưu trữ cho rollback mode; [SQLite WAL](https://www.sqlite.org/wal.html) mô tả chế độ khác. Không dùng hai nguồn này để suy rằng một tệp ảnh ngoài DB đã được commit cùng transaction hoặc đĩa Windows của RBS đã qua thử mất điện.
- [Cloudflare: cấu hình tunnel quản lý cục bộ](https://developers.cloudflare.com/tunnel/features/locally-managed-tunnels/configuration-file/) xác nhận hostname/path có thể định tuyến về origin; hỗ trợ tách đường vào, không thay quyền từng lượt hoặc bảo đảm host còn hoạt động. Chưa chọn chế độ quản lý, cấu hình, phiên bản connector hoặc tuyến được trường phê duyệt.
- [Nghiên cứu backend](../04-hieu-nang/08-backend/README.md) dẫn tài liệu spooler và giới hạn bằng chứng; [quy trình in](../06-van-hanh/04-printing/README.md) giữ giấy thực tế là bằng chứng giao. Không có phép kiểm với máy in RBS trong session này.
- Argus định vị tài liệu Tunnel dù một số engine suy giảm; Context7 đối chiếu SQLite và Cloudflare; đọc nguồn gốc cho phần áp dụng. Nguồn xác nhận ngữ nghĩa và giới hạn, không cung cấp SLA hay phê duyệt cho RBS.

**Bàn giao:** so A và B bằng khả năng duy trì cùng link trong 7 ngày, chọn phương án với trường và người dùng trước. Sau đó trình riêng design doc để duyệt; chỉ khi được duyệt mới lập kế hoạch triển khai. Xem [lộ trình Session 07](session-07-lo-trinh-trien-khai.md) để đặt thứ tự duyệt, thử và mở từng tuyến. Chưa phát link, cấu hình mạng, chuyển dữ liệu, viết mã hoặc chạy nghiệm thu.