# Điểm xuất phát: mã hiện có, tài liệu cũ và giới hạn thiết bị

**Mốc đối chiếu: 71d6175.** Đây là nhận xét từ mã và tài liệu, không phải kết quả chạy. Dùng để tránh lặp lại chi phí cũ khi viết mới, không phải danh sách bắt buộc sao chép. Đường dẫn bên dưới tính từ gốc kho tại mốc này.

## Khách đang thấy gì?

| Vị trí | Quan sát được | Điều nên thử thay vì mặc định giữ |
|---|---|---|
| `web/src/pages/Home.tsx:49` | Trang chủ cho chọn khung, có ghép remote, chuẩn bị preview lần lượt; một số ảnh được chuyển thành PNG data URL. | Cho xem thành phẩm với người mẫu được phép trước; ảnh nhỏ làm sẵn, không giải mã cả danh mục trong mỗi lượt. Đưa ghép thiết bị về phía nhân viên. |
| `web/src/lib/theme.ts:1` | Hai lựa chọn cố định, ghi nhớ trên trình duyệt. | Tách theme mặc định của sự kiện khỏi lựa chọn tạm của nhóm. |
| `web/src/components/TetBackdrop.tsx:1` | Trang trí riêng cho Tết. | Mỗi gói tự quản lý trang trí, có bản tĩnh, không thêm nhánh trong lõi camera. |
| `web/src/main.tsx:3` và `web/src/App.tsx:1` | Trang đã tải theo nhu cầu nhưng nhiều CSS được nhập cùng lúc. | Không nhầm tách trang với tách tài nguyên theme. Đo phần tải trước sau khi thêm theme thứ ba. |
| `web/src/components/HowToPlay.tsx:13` | Có hướng dẫn dấu S, không gắn trên Home. | Thử lời mời một thao tác; hướng dẫn cử chỉ chỉ xuất hiện lúc cần. |
| `web/src/pages/Result.tsx:42` | Có xem ảnh, QR, in và thao tác tải. | Giữ việc nhận ảnh dễ thấy, không để hoạt ảnh trì hoãn mã QR hay làm lộ ảnh lượt trước. |

## Tải máy đáng đo

- `web/src/lib/capture.ts:85` và `web/src/pages/Booth.tsx:350`: vòng lặp theo màn hình tạo bản phản chiếu, đặt lại kích thước canvas, phát hiện tay rồi mới xét có cần cử chỉ. Nút tạm tắt kích hoạt không đồng nghĩa tắt suy luận. Đo riêng số khung camera mới, số lần phân tích, thời gian trên luồng giao diện và mức dùng GPU.
- `web/src/pages/Booth.tsx:210`, `web/src/lib/crop.ts`, `web/src/lib/photoPack.ts`: giữ canvas gốc, tạo thêm ảnh cắt, dải và story. Phân biệt dung lượng JPEG trên đĩa với các bản đã giải mã. Sáu bộ đệm RGBA 1920×1080 cần 47,46 MiB theo phép tính 6 × 1920 × 1080 × 4 / 1.048.576; không phải tổng RAM ứng dụng.
- `web/src/lib/staffLiveMedia.ts` đã cố giới hạn hình truyền đến nhân viên theo chiều cao khoảng 480 px và tối đa 15 FPS. Không suy ra giới hạn luôn có hiệu lực trên mọi máy. So phiên có và không có người xem thật.
- `api/print-image.ps1` gửi lệnh in; `api/bundle.mjs` lưu bộ ảnh. Thử đồng thời nhận ảnh, tải nhiều tệp và in để thấy tải đỉnh. Không giả định thay Node bằng Go sẽ tự giảm tải camera.

## Mâu thuẫn nên biết

`PRODUCT.md` và bản thiết kế 24/12 mô tả chụp gấp đôi rồi chọn. Tài liệu QA 27/12, README và `web/src/lib/boothTiming.ts` mô tả chụp theo số ô, thay từng tấm, nhịp 5 hoặc 15 giây. Đây là hai trải nghiệm khác nhau. Không mặc định biến cả hai thành yêu cầu. Ứng dụng Python vẽ tứ giác bằng tay là luồng riêng, không phải bằng chứng cần hai ứng dụng mới.

## Thiết bị là điều kiện, không phải giả định đã xác nhận

- [Nikon Webcam Utility 1.1.1 cho Windows](https://downloadcenter.nikonimglib.com/en/download/sw/220.html) nêu 1024 × 768, tối đa khoảng 10–15 FPS, khả năng nóng hoặc ngừng Live View. Đây là giới hạn của tiện ích được dẫn, không phải mọi camera Nikon. Yêu cầu 1080p trong web không bảo đảm 1080p thật. Ghi nhận độ phân giải nguồn, ảnh mẫu và nhiệt sau buổi chạy dài. [Nikon SDK](https://sdk.nikonimaging.com/apply/) cần đối chiếu model và thủ tục cấp quyền nếu muốn lấy ảnh gốc; chưa chọn hướng đó.
- [Canon SELPHY CP1000](https://www.canon-europe.com/for_home/product_finder/printers/direct_photo/selphy_cp1000/specifications/) công bố khoảng 47 giây cho postcard từ lúc bắt đầu in, không tính xử lý giấy, có thể khác theo dữ liệu và cách in. Sáu tấm cách nhau 15 giây đã mất 75 giây giữa tấm đầu và cuối. Không hứa cầm bản in dưới một phút cho mọi gói. Đo riêng lúc ảnh sẵn sàng, lúc lấy giấy và lúc quầy sẵn sàng đón nhóm kế.
- Mô hình hiện tại để ảnh trên máy, QR công khai qua tunnel, liên kết 48 giờ. Không suy ra ảnh và bản sao hàng đợi in đều bị xóa ở mốc đó. Tách thời hạn link, bản gốc, bản xuất, bản in và quy trình đối soát. Máy tắt hoặc mất mạng thì link ngoài không tự phục vụ được.

Chưa xác nhận máy tính, camera, máy in, mạng, thiết bị nhập và thời lượng sự kiện cụ thể. Mọi benchmark phải ghi cấu hình thật và dùng cùng chất lượng đầu ra.
