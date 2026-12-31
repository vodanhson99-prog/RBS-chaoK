# RBS Photobooth · Brand New Day

Photobooth cho sự kiện của CLB Robotics. Khách chụp tại gian, chọn ảnh và ghép thành phẩm trên máy booth hoặc điện thoại. Khách nhận ảnh qua link riêng, có thể tải JPEG hoặc yêu cầu in. Staff đối soát tiền thủ công; hệ thống **chưa dàn trang A4 và không gửi lệnh tới máy in**.

## Chạy cục bộ

Cần **Node.js 24+**, **Blood 0.0.28 Windows x64** ([bản phát hành](https://github.com/anomalyco/blood/releases/tag/v0.0.28), giải nén vào `%LOCALAPPDATA%/blood/sdk/0.0.28` hoặc thêm `bin` vào PATH), PowerShell 7, Python 3 để tải SQLite, LLVM/LLD, Visual Studio C++ Build Tools và Windows SDK và camera mà trình duyệt truy cập được. Chạy từ gốc repo:

```sh
npm ci
npm ci --prefix web
npm run build
```

Tạo file `.env` tại gốc repo, mỗi dòng dạng `TÊN=giá_trị` cho `RBS_OPERATOR_PASSWORD` và `RBS_STAFF_PASSWORD`. Mặc định hai giá trị phải khác nhau và dài ít nhất 12 byte mỗi giá trị. File được ưu tiên hơn biến môi trường. Không commit mật khẩu.

Chỉ khi chạy thử trên máy, thêm `RBS_LOCAL_MODE=true` vào `.env` để dùng mật khẩu giống nhau, mỗi giá trị tối thiểu 8 byte. Tùy chọn này chỉ có hiệu lực khi public origin là loopback. Ai biết mật khẩu chung cũng đăng nhập được staff. Không dùng với tunnel hoặc tại sự kiện.

Tạo một thư mục dữ liệu riêng ngoài repo, rồi thay đường dẫn mẫu:

```sh
npm start -- -data "/duong-dan-rieng/rbs-data"
```

| Địa chỉ | Dùng để |
| --- | --- |
| `http://127.0.0.1:3000/booth` | Frontend Astro: đăng nhập máy booth, mở camera và chụp. |
| `http://127.0.0.1:3000/staff` | Frontend Astro: đăng nhập staff, xử lý yêu cầu in và quản lý link nhận ảnh. |
| `http://127.0.0.1:8888` | Blood API loopback; không mở trực tiếp cho người dùng hoặc Internet. |

Dùng hồ sơ trình duyệt riêng cho staff và booth. Cấu hình mặc định phát QR trỏ về `127.0.0.1`; để thử cục bộ, mở link trên chính máy chạy server. Điện thoại quét QR mặc định sẽ không truy cập được.

### Thử qua Wi-Fi bằng HTTPS

Dùng chứng chỉ dev có IP Wi-Fi của máy trong SAN, được thiết bị thử tin cậy. Giữ khóa riêng ngoài repo. Dùng hai mật khẩu khác nhau, tối thiểu 12 byte, trong `.env`; không dùng mật khẩu chung cho LAN.

```powershell
$env:RBS_BIND_HOST = '192.168.1.109' # Thay bằng IP Wi-Fi của máy
$env:RBS_OPERATOR_ORIGIN = "https://${env:RBS_BIND_HOST}:3443"
$env:RBS_BACKEND_ORIGIN = 'http://127.0.0.1:8889'
$env:RBS_TLS_CERT = 'C:\duong-dan-rieng\lan.crt'
$env:RBS_TLS_KEY = 'C:\duong-dan-rieng\lan.key'
npm run dev -- -data 'C:\duong-dan-rieng\rbs-lan-data'
```

Thiết bị cùng Wi-Fi mở origin HTTPS trên. Chỉ cho phép cổng frontend qua firewall; giữ cổng Blood ở loopback. Dùng thư mục dữ liệu riêng nếu chạy song song với bản loopback.

## Luồng sử dụng

Staff chọn chế độ chụp cho lượt mới: mặc định thêm hai tấm dự phòng, hoặc chỉ chụp đủ số ô. Booth lưu từng tấm trong lúc chụp. Nếu trang tải lại, staff mở khóa để tiếp tục từ ô chưa lưu; ảnh chỉ còn trong bộ nhớ có thể phải chụp lại.

1. **Chụp tại booth.** Chọn dải 2, 3, 4 hoặc 6 ô. Ở bước xem lại có thể chụp lại từng tấm và chọn giữ ảnh cũ hoặc dùng ảnh mới trước khi chuyển giao.
2. **Chọn và ghép ảnh.** Quét QR chỉnh ảnh hoặc chọn **Chỉnh trên máy này**. Nếu dùng điện thoại, giữ trang booth mở đến khi điện thoại nhận đủ ảnh. Chọn ảnh cho từng vị trí, căn ảnh hoặc thêm sticker, rồi xem và xác nhận thành phẩm.
3. **Nhận ảnh.** Mở link nhận ảnh riêng để xem và tải JPEG đã chốt. Nếu ghép trên máy booth, màn cuối hiển thị QR nhận ảnh, link và lựa chọn tải ngay. QR chỉnh ảnh và link nhận thành phẩm là hai bước khác nhau.
4. **Yêu cầu in.** Tuyến in mặc định tạm ngưng. Sau khi staff bật, khách có thể yêu cầu in bản đã chốt hoặc tạo thêm bản có sticker, không thay ảnh tải xuống. Gửi lại cùng một bản không sinh yêu cầu trùng.
5. **Duyệt và giao bản in.** Staff đối chiếu mã bản, xác nhận tổng tiền một lần sau khi thực nhận tiền mặt hoặc chuyển khoản. Chỉ tải bản được duyệt để in thủ công. Kiểm tra giấy và giao đúng nhóm rồi mới đánh dấu đã giao. Có thể ngừng nhận yêu cầu in mới mà không dừng chụp hoặc tải ảnh.

## Dùng tại sự kiện

Chỉ thử bằng ảnh mẫu đến khi trường duyệt quy trình sử dụng ảnh, quyền truy cập dữ liệu và cách vận hành. Astro phục vụ frontend trên cổng `3000`, Blood API nghe loopback trên cổng `8888`. Nếu dùng Tunnel, chỉ trỏ vào Astro/public guest ingress; không đưa Blood `8888` ra Internet. Dùng origin HTTPS cố định, tên miền viết thường, không có path, dấu `/` cuối hoặc `:443`:

```sh
npm start -- -data "/duong-dan-rieng/rbs-data" -public-origin https://photos.example.org
```

Kiểm tra trên điện thoại thật qua mạng khách sẽ dùng: mở QR, chọn và chốt ảnh, tải JPEG, rồi thử gửi và duyệt yêu cầu in. Tạo được QR trên booth chưa chứng minh Tunnel hoạt động. [Hướng dẫn chạy và diễn tập](docs/brand-new-day/01-dinh-huong/chay-brand-new-day.md) có tuyến xử lý cho Windows và các bước kiểm tra trước giờ mở.

### Đóng booth và giữ link nhận ảnh

Ngừng tiến trình đang chạy, sau đó chạy lại với cùng `-data`, `-public-origin` , thêm `-receive-only`:

```sh
npm start -- -data "/duong-dan-rieng/rbs-data" -public-origin https://photos.example.org -receive-only
```

Chế độ này không mở booth/staff và không nhận yêu cầu in mới. Giữ máy, mạng và Tunnel hoạt động đến khi link cuối hết hạn. Mỗi link nhận ảnh có hạn **7 ngày kể từ lần phát đầu**; cấp lại không kéo dài hạn đó.

SQLite (`booth.sqlite`) và tệp ảnh nằm trong thư mục `-data`. Không đặt thư mục này trong vùng web phục vụ, không công khai link QR và không đưa dữ liệu khách vào Git. **Hết hạn link chỉ chặn truy cập, không tự xóa ảnh.** Xử lý ảnh, bản sticker và bản sao theo quy trình trường duyệt. Không dùng luồng xác nhận tiền để thu thật khi chưa chốt giá, đối soát và cách in A4.

## Cấu trúc repo

| Đường dẫn | Nội dung |
| --- | --- |
| `web/src/app/` | Booth, ghép ảnh, nhận ảnh và màn staff. |
| `web/src/capture/` | Giao diện chụp camera và các trạng thái đếm ngược, gián đoạn, lỗi. |
| `web/test/` | Ca Chromium cho luồng sản phẩm và màn chụp. |
| `backend/main.blood` | Điểm chạy Blood API; một listener loopback. |
| `backend/store.blood`, `backend/draft.blood`, `backend/delivery.blood` | Lưu ảnh và phiên, khôi phục dữ liệu, phát và kiểm tra link. |
| `backend/http/` | Tuyến HTTP cho booth, khách và staff; xác thực và phân quyền. |
| `backend/print.blood` | Yêu cầu in theo phiên bản và xác nhận thanh toán theo nhóm. |
| `.agent/skills/` | Kỹ năng cục bộ cho agent, không phải chức năng runtime. |
| `docs/brand-new-day/` | Nghiên cứu, thiết kế, hướng dẫn vận hành và nghiệm thu. |

Frontend dùng **Astro, React và TypeScript**. Backend dùng **Blood, SQLite và hệ thống tệp cục bộ**. Astro phục vụ booth, staff và các trang khách; host khách công khai không mở tuyến booth/staff. Bản dựng Astro nằm trong `web/dist-astro/`; Blood executable nằm trong `backend/booth.exe`.

## Phát triển và kiểm thử

| Lệnh ở gốc repo | Kết quả |
| --- | --- |
| `npm run build` | Kiểm tra Astro/React/TypeScript và dựng frontend cùng `backend/booth.exe`. Lần đầu cần mạng để tải thư viện native. |
| `npm start -- -data <duong-dan>` | Chạy backend với frontend đã build. |
| `npm run dev` | Build rồi mở app với backend thật; cần cấu hình mật khẩu. |
| `npm run preview` | Chạy riêng giao diện thử màn chụp tại `/preview/`, không thay cho luồng booth thật. |
| `npm test` | Kiểm thử Blood native cho phiên, HTTP và yêu cầu in. |
| `npm run test:e2e` | Build rồi chạy ca Chromium cho app và màn chụp preview. |

Cài Chromium một lần trước khi chạy E2E:

```sh
npm exec -- playwright install chromium
npm test
npm run test:e2e
```

Bài thử tự động dùng camera giả lập và dữ liệu tạm. Không thay cho nghiệm thu camera thật, điện thoại thật qua Tunnel, khôi phục sau mất điện trên Windows và vận hành in tại quầy.

## Tài liệu và lịch sử

- [Mục lục Brand New Day](docs/brand-new-day/README.md) — định hướng, kiến trúc, trải nghiệm, hiệu năng và vận hành.
- [Playbook sự kiện](docs/brand-new-day/06-van-hanh/10-event-playbook/README.md) — mở/đóng booth, chuyển ca, xử lý lỗi và ca nghiệm thu.
- [Quyền riêng tư và vòng đời dữ liệu](docs/brand-new-day/06-van-hanh/06-privacy/README.md) — việc cần trường duyệt trước khi dùng ảnh thật.
- [Mốc React/Fastify và Python cũ](https://github.com/vodanhson99-prog/RBS-chaoK/tree/71d6175393fb9a9e15b03d5650c1e83fa5cdc752) — chỉ để đối chiếu; mã và dữ liệu legacy không chạy hoặc tự di chuyển trên nhánh này.
