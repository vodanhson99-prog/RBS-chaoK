# Hand Frame Capture

Desktop Python booth **và** web photobooth (MediaPipe trên trình duyệt, 6-shot strip, QR download).

## Web photobooth

Dùng Node.js 26 LTS, webcam, **HTTPS hoặc localhost** (camera). Chạy `npm test` để kiểm tra luồng chụp, chọn ảnh và API.

```bash
npm install
npm run dev
```

Mở http://localhost:5173. Ở góc trên bên phải trang chủ, chọn **Tết** (đỏ vàng, mặc định) hoặc **RBS Lab** (trắng xanh). Trình duyệt nhớ giao diện cho các màn tiếp theo; lựa chọn không đổi khung ảnh in hay ảnh tải qua QR.

Kiểm thử chụp và tải ảnh qua bản build production:

```bash
npx playwright install chromium
npm run test:e2e
```

Bài test giả lập cắm lại camera, chặn kết nối ngoài localhost, dùng Fastify thật và dữ liệu tạm. Test kiểm URL bên dưới QR và tải JPEG trong phiên khách riêng; không thay cho quét QR bằng điện thoại, thử Canon hoặc thử tunnel.

### Deploy (một process)

API serve luôn `web/dist`. Từ thư mục gốc repo:

```bash
npm install
npm run build
npm start
```

1. Trên laptop, chọn khung 2, 4 hoặc 6 ô. Chọn khoảng cách giữa các tấm: **5 giây** (nhanh) hoặc **15 giây** (thong thả).
2. Giơ **chữ S lật ngược** để bắt đầu. Khi thấy đếm ngược, có thể hạ tay. Camera cần HTTPS hoặc localhost.
3. Khi xem lại, chọn đúng tấm cần chụp thay; các ô khác giữ nguyên. Căn ảnh rồi xác nhận để lưu và lấy QR.
4. Khách quét cùng QR `/p/:token` để tải strip, từng ảnh đã chốt hoặc bản story 9:16. Chỉ ảnh cuối cùng được đưa vào gói; liên kết cũ chỉ có strip vẫn tải như trước. QR hết hạn sau 48 giờ.

**Nhân viên:** mở `/staff` và nhập PIN từ `PRINT_STAFF_PIN`. Trong tab chụp trên laptop, bấm **Ghép staff**, nhập PIN rồi quét QR hoặc nhập mã ở mục **Booth trực tiếp**. Video không tiếng, lấy từ camera laptop; staff có thể chụp tay, hủy, chụp lại một ô, đổi camera hoặc tạm tắt cử chỉ. Khi nguồn camera đổi, ảnh đã chụp giữ nguyên. **Hàng đợi in** giữ lệnh in và nhịp mặc định 5/15 giây; nút kiểm tra camera tại đó chỉ kiểm thiết bị đang mở trang.

**Khung ảnh:** chọn 2/4/6 ô, tải PNG không xen kẽ, có vùng trong suốt (tối đa 8 MiB, cạnh không quá 4096 px và tổng không quá 8 triệu pixel), kéo hoặc nhập tọa độ rồi xem thử. Lưu nháp chưa hiển thị cho khách. Xuất bản đưa khung vào menu; ẩn chỉ loại khỏi lượt mới. Sao lưu thư mục `frames` bên trong `PHOTOBOOTH_DATA_DIR` cùng dữ liệu booth. Không sửa/xóa thủ công file phiên bản khi đang phục vụ lượt chụp.

**Điện thoại CLB:** ở trang chọn khung trên laptop, mở phần ghép điện thoại và dùng điện thoại CLB quét mã điều khiển. Mở trang qua địa chỉ HTTPS công khai của server để dùng khác Wi-Fi. Mã điều khiển chỉ dành cho CLB, không phải mã nhận ảnh. Không cần ghép lại mỗi lượt. Khi mất kết nối, dùng dấu S hoặc nút trên laptop.

**Yêu cầu in từ điện thoại:** Khách quét QR, chọn dải ảnh hoặc một ảnh lẻ, thêm sticker nếu muốn, nhập tên rồi gửi yêu cầu. Khách không cần PIN. Trong **Hàng đợi in**, nhân viên kiểm tra thanh toán trước khi duyệt hoặc từ chối. Máy in chỉ nhận lệnh sau khi duyệt; nếu in thủ công, dùng tệp đã lưu trong hàng đợi. Bản in giữ đúng ảnh khách gửi, không đổi ảnh gốc.

**In thủ công trên Windows:** Trong `/staff` → **Hàng đợi in**, bấm **Mở thư mục in trên máy booth**. File Explorer mở trên máy chạy API, kể cả khi bấm từ điện thoại. Chọn file JPG có tên hiển thị ở yêu cầu **Chờ in thủ công**. Nút mở thư mục không gửi lệnh in.
**Trạng thái in:** Trong **Hàng đợi in**, mỗi yêu cầu có nhãn **Chưa in** hoặc **Đã in**. In tự động chuyển sang **Đã in** khi gửi lệnh thành công, không xác nhận giấy đã ra. Nếu in thủ công, nhân viên xác nhận sau khi in; nút xác nhận không gửi thêm bản in. Trang kết quả trên booth và trang nhận ảnh qua QR tự cập nhật khi có ít nhất một bản của lượt chụp đã in.

**Triển khai:** chạy một tiến trình Node cho cả API và web, gắn lưu trữ bền vững cho `api/data` (hoặc `PHOTOBOOTH_DATA_DIR`). Lượt ghép ảnh và thao tác sửa trực tiếp cần giữ tab laptop đang mở. Để bật in, đặt `PRINT_STAFF_PIN` trong môi trường **server**; không đưa PIN vào `VITE_*`, Git hay mã QR. Tải ảnh không cần máy in hoặc PIN.

### Sự kiện: lưu trên Windows, QR qua Cloudflare Tunnel

1. Tạo một [Cloudflare Tunnel có hostname cố định](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/) và đặt origin `http://127.0.0.1:8787`. Tunnel không cần mở cổng router. Chỉ công khai GET/HEAD `/p/*`, `/remote`, `/api/health`, `/api/sessions/*` và asset cần thiết. Cho phép POST đúng `/api/sessions/<token>/print-request` (token 12 ký tự, ảnh JPEG tối đa 8 MiB) để khách gửi yêu cầu chờ duyệt. Các POST khác dành cho điện thoại chỉ gồm `/api/remote/claim`, `/api/remote/status` và `/api/remote/start`. Chặn các đường dẫn/phương thức còn lại ở lớp proxy hoặc Cloudflare; giữ `/staff`, `/api/staff/*`, `/api/print`, `/api/lan` và mọi thao tác ghi ảnh chỉ dùng local. Không bật cache cho `/p/*` hoặc `/api/*`.
2. Trên laptop cắm Canon, tạo thư mục dữ liệu ngoài repo, ví dụ `%LOCALAPPDATA%\RBSPhotobooth\data`. Đặt `PHOTOBOOTH_HOST=127.0.0.1`, `PHOTOBOOTH_DATA_DIR` trỏ tới thư mục đó và `PUBLIC_BASE_URL` bằng URL HTTPS công khai. Đặt `PRINT_STAFF_PIN` và `CANON_PRINTER_NAME` trong môi trường tiến trình; không đưa PIN vào repo. Chạy `npm run build`, rồi `npm start` trong phiên đăng nhập Windows có driver máy in.

**Checklist nghiệm thu trước khi phát QR cho khách** (dùng ảnh thử, không dùng ảnh khách):

- [ ] Trên laptop, mở `http://127.0.0.1:8787`, chụp ảnh và in. Xác nhận Canon ra ảnh đúng khổ, không chỉ thấy job trong hàng đợi.
- [ ] Chạy `npm audit --omit=dev --prefix api` và `npm audit --omit=dev --prefix web`; vá cảnh báo mức cao trước khi mở tunnel.
- [ ] Kiểm tra allowlist và rule **Bypass cache** rồi bật tunnel để thử. Tắt Wi-Fi trên điện thoại, dùng 4G quét QR và tải JPEG. Gọi lại URL strip (`/image`) và tệp trong bộ ảnh (`/bundle/story.jpg`) ít nhất hai lần: phản hồi phải có `Cache-Control: no-store` và không có `CF-Cache-Status: HIT`.
- [ ] Cũng qua 4G, quét mã ghép riêng của CLB và bấm chụp. Xác nhận laptop đếm ngược. Kiểm tra `/staff`, `/api/staff/*`, `/api/print` và thao tác ghi ảnh bị chặn ở proxy, không chỉ bị API từ chối do thiếu PIN.
- [ ] Ngắt Internet trên laptop, giữ Canon cắm USB. Chụp và in lượt mới qua localhost; QR công khai chưa tải được. Kết nối lại, dùng 4G quét lại đúng QR của lượt đó và tải ảnh.

QR công khai cần laptop và tunnel online; giữ máy chạy nếu muốn khách tiếp tục tải ảnh.

**Staff từ điện thoại:** dùng HTTPS nội bộ cùng mạng hoặc hostname staff riêng có kiểm soát truy cập, trỏ về cùng Fastify với laptop. Đặt `STAFF_ORIGIN` là origin HTTPS staff (không phải hostname QR) để QR ghép mở đúng trang. Chỉ cho truy cập `/staff` và `/api/staff/*` qua đường staff, kèm asset tĩnh của app; giữ allowlist QR public như trên. Giữ tab booth mở; nếu không nhìn được video, kiểm Wi-Fi có cô lập thiết bị hay không. WebRTC ưu tiên truyền trực tiếp; tùy chọn `STAFF_STUN_URL`, `STAFF_TURN_URL`, `STAFF_TURN_SECRET` cấu hình trên API để dùng STUN/TURN (TURN REST credential ngắn hạn). Tunnel HTTP không thay TURN. Không đưa secret vào Vite hoặc repo.

**Nghiệm thu trước sự kiện:** thử trên Safari iOS, Chrome Android và máy tính staff; kiểm video không tiếng, ảnh từng ô và mất mạng staff không tự chụp lại. Rút USB khi đang đếm ngược, đổi nguồn rồi xác nhận đúng ô còn thiếu và tải QR. Kiểm khóa PIN dừng video và hostname QR public từ chối `/staff`/`/api/staff/*`. Chỉ công bố hỗ trợ 4G sau khi thử relay thật. Test tự động: `npm run build`, `npm test`, `npx playwright test`. Camera giả không thay nghiệm thu điện thoại, USB, Canon hoặc 4G thật.

Ảnh lưu trên SSD laptop, không dùng cloud storage. Cloudflare chuyển tiếp dữ liệu khi khách mở QR. Link hết hạn sau 48 giờ; kiểm tra và dọn riêng bản sao trong `print-queue` theo chính sách sự kiện, sau khi đối soát các lệnh in.

### Cấu hình in ảnh trên Windows (Canon SELPHY CP1000)

API gửi lệnh in qua Windows Print Spooler và PowerShell. Máy in phải được cài driver và kết nối với **chính máy Windows đang chạy API**.

#### 1. Cài và kiểm tra máy in

1. Kết nối Canon SELPHY CP1000 bằng USB và bật máy in.
2. Cài driver Canon CP1000 nếu Windows chưa tự nhận.
3. Mở **Settings → Bluetooth & devices → Printers & scanners**.
4. Kiểm tra máy in xuất hiện và in thử một trang từ Windows trước khi chạy photobooth.

Lấy tên máy in chính xác bằng PowerShell:

```powershell
Get-Printer | Select-Object Name
```

Ví dụ:

```text
Name
----
Canon SELPHY CP1000
Microsoft Print to PDF
```

Dùng đúng giá trị trong cột `Name`, bao gồm cả khoảng trắng.

#### 2. Chạy API với tên máy in

Mở PowerShell tại thư mục project và đặt biến môi trường trước khi chạy:

```powershell
$env:CANON_PRINTER_NAME="Canon SELPHY CP1000"
npm run dev
```

Nếu chỉ chạy riêng API:

```powershell
$env:CANON_PRINTER_NAME="Canon SELPHY CP1000"
cd api
npm run dev
```

Biến `$env:CANON_PRINTER_NAME` chỉ tồn tại trong cửa sổ PowerShell hiện tại. Nếu đóng cửa sổ, cần đặt lại biến trước lần chạy tiếp theo.

Muốn lưu cấu hình lâu dài cho các cửa sổ PowerShell mới, dùng `setx` một lần:

```powershell
setx CANON_PRINTER_NAME "Canon SELPHY CP1000"
```

Sau khi chạy `setx`, hãy mở PowerShell mới rồi chạy `npm run dev`. Không cần dùng đồng thời `setx` và `$env:CANON_PRINTER_NAME`.

#### 3. Thực hiện lệnh in

1. Chụp ảnh trên photobooth.
2. Ở trang kết quả, nhấn **IN ẢNH**.
3. Nhập tên khách.
4. Nhân viên kiểm tra thanh toán.
5. Nhấn **XÁC NHẬN ĐÃ THANH TOÁN & IN**.

Ảnh được copy vào hàng đợi tại:

```text
api/data/print-queue/TenKhach-YYYYMMDD-HHMMSS.jpg
```

Nếu `CANON_PRINTER_NAME` được cấu hình, API sẽ gửi file này tới máy in. Nếu chưa cấu hình hoặc máy in chưa kết nối, ảnh vẫn được lưu trong `print-queue` để in thủ công.

#### 4. Xử lý lỗi thường gặp

- **Không thấy máy in trong `Get-Printer`**: cài lại driver, kiểm tra USB và thử in từ Windows.
- **Tên máy in không khớp**: copy lại chính xác tên từ cột `Name`, sau đó khởi động lại API.
- **Ảnh được lưu nhưng không tự in**: kiểm tra `CANON_PRINTER_NAME` trong đúng cửa sổ PowerShell đang chạy API.
- **In sai khổ hoặc có lề**: kiểm tra paper size và borderless setting trong driver Canon/Windows Printer Preferences.
- **API báo `Print failed`**: kiểm tra hàng đợi in của Windows, trạng thái máy in và xem máy in có đang bị Offline/Paused không.

QR thanh toán dùng file `web/public/payment-qr.png` (PNG, khuyến nghị 400×400px).

Các biến môi trường API:

- `PUBLIC_BASE_URL`: URL public để QR trỏ đúng khi deploy.
- `PORT`: cổng API, mặc định `8787`.
- `PRINT_STAFF_PIN`: mã nhân viên để mở tính năng in. Trên Windows, khi tiến trình không có biến này, API đọc giá trị đã lưu trong biến môi trường **User** của tài khoản chạy booth lúc khởi động. Biến đặt trực tiếp cho tiến trình luôn được ưu tiên (kể cả giá trị rỗng để tắt). Khi chưa đặt, không thu tiền in; khách vẫn tải ảnh bình thường.
- `CANON_PRINTER_NAME`: tên máy in Windows lấy từ `Get-Printer`. Không cấu hình máy in vật lý thì ảnh in được giữ trong hàng đợi.

Khung web nằm ở `web/public/frames/`; vị trí ô ảnh theo từng mẫu nằm trong `web/src/lib/templates.ts`.

## Desktop Python


## Yêu cầu

- Python 3.9+
- Webcam

## Cài đặt

```bash
pip install -r requirements.txt
```

Model MediaPipe đã nằm sẵn tại `models/hand_landmarker.task`. Nếu thiếu, tải lại:

https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task

## Chạy

```bash
python app.py
```

Tuỳ chọn:

```bash
python app.py --debug                     # bật overlay 21 landmark kèm số thứ tự
python app.py --frame frames/frame_01.png # chọn khung trang trí cụ thể
python app.py --frame none                # chụp không ghép khung
python app.py --keep-bottom 0.15          # giữ opaque 15% dưới đáy (khung nền đen full)
```

## Cách dùng

1. Đứng trước webcam (cửa sổ dạng gương).
2. Giơ **một đầu ngón trỏ** (trái hoặc phải).
3. Di chuyển tới mỗi góc khung hình, **giữ yên ~0.5s** để ghim góc (1 → 2 → 3 → 4).
4. Khi đủ 4 góc hợp lệ → đếm ngược **7 giây** rồi chụp tự động.
5. Ảnh lưu tại `captures/capture_YYYYMMDD_HHMMSS.jpg` (**1920×1080**, đã ghép khung trang trí, không có overlay MediaPipe).

## Khung trang trí

Đặt file PNG vào thư mục `frames/`; app tự dùng file đầu tiên theo thứ tự tên.
Trong lúc chạy, nhấn `M` để chuyển tuần tự qua tất cả file `.png` trong thư mục.
Tên khung đang chọn hiển thị ở góc trên bên phải của cửa sổ camera.

| File | Mô tả |
|------|-------|
| `frame_01.png` | Mặc định — viền tím than `#1E2347`, ô ảnh ở giữa |
| `frame_maroon.png` | Bản nâu đỏ `#540606` |
| `frame_old_black.png` | Bản nền đen full-bleed (cần `--keep-bottom 0.15`) |

- PNG **có alpha**: dùng trực tiếp kênh alpha.
- PNG **không alpha**: **vùng đen liền lớn nhất** được coi là cửa sổ ảnh — dùng được cả khi nền đen phủ toàn bộ lẫn khi ô đen nằm giữa viền màu. Các mảng đen nhỏ hơn (ruột logo) vẫn giữ nguyên.
- Khung được resize về đúng 1920×1080 trước khi ghép.

Nếu artwork có **dải đen thiết kế sẵn dính liền với nền đen**, dùng `--keep-bottom 0.15` để giữ opaque 15% dưới đáy. Mặc định tắt (`0`).

### Phím tắt

| Phím | Chức năng |
|------|-----------|
| `Q` / `Esc` | Thoát |
| `R` | Xóa góc đã ghim, vẽ lại |
| `M` | Chuyển sang khung PNG tiếp theo trong `frames/` |
| `D` | Bật/tắt overlay landmark |

## Ghi chú

- Chỉ cần **1 tay / 1 ngón trỏ**.
- Khung quá nhỏ / quá lớn / bị dẹt sẽ bị từ chối — nhấn `R` và vẽ lại.
- Sau mỗi lần chụp có cooldown ngắn.
