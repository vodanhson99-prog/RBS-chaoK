# Nghiên cứu frontend cho RBS Photobooth

**Hướng đề xuất: “Arcade khung ảnh”.** Giữ Tết đỏ/vàng và RBS Lab trắng/xanh. Dùng pixel ở tiêu đề, viền và chữ số đếm ngược; dùng sans dễ đọc cho nút và hướng dẫn. Hai giao diện khác màu, không khác vị trí thao tác. Camera, ảnh thật và QR lần lượt là điểm nhìn chính của ba chặng. Đây là đề xuất để duyệt, chưa sửa UI.

## Kết luận nhanh

| Ưu tiên đọc | Dùng cho | Áp dụng vào RBS |
|---|---|---|
| [Van-de-Booth](https://github.com/Umeem26/Van-de-Booth) | Toàn luồng sự kiện | Chọn khung, chụp, duyệt từng ô, nhận ảnh; cấu hình máy in và vận hành tách khỏi luồng khách. |
| [Cham-Photobooth-Online](https://github.com/loocnguyn/Cham-Photobooth-Online) | Chọn khung, stack gần nhất | Cho khách phân biệt bố cục 2/4/6 ô bằng ảnh thu nhỏ đúng tỷ lệ bản xuất. |
| [ldr-photo-booth](https://github.com/patw77/ldr-photo-booth) | Duyệt và căn ảnh | Tách “Căn ảnh” khỏi “Chụp lại ô này”. Không chụp lại cả lượt vì một tấm hỏng. |
| [NES.css](https://github.com/nostalgic-css/NES.css) + [8bitcn-ui](https://github.com/TheOrcDev/8bitcn-ui) | Chất arcade | Mượn viền bậc, trạng thái nút và cách làm nổi bật một hành động. Không nhập stylesheet hoặc registry. |
| [Wayfinder Kiosk Sample](https://github.com/Atrius-Wayfinder/wayfinder-kiosk-sample) | Màn hình cảm ứng | Đặt nút chụp dưới camera, dễ với tới; kiểm tra zoom chữ 200%. |
| [FilePizza](https://github.com/kern/filepizza) + [qrcode.react](https://github.com/zpao/qrcode.react) | Bàn giao ảnh | QR lớn, vùng trắng đúng chuẩn, link dự phòng trỏ cùng `/p/:token`. Giữ thư viện `qrcode` đang có. |
| [WAI-ARIA APG](https://github.com/w3c/aria-practices) + [Playwright](https://github.com/microsoft/playwright) | Tương tác và kiểm chứng | Test focus khi đóng màn căn ảnh, thao tác bàn phím và luồng tải trên trình duyệt. |

**Cách đọc:** 50 repo GitHub, chia theo quyết định giao diện. Bài học ở cột cuối là đề xuất cho RBS, không phải khẳng định repo đã làm y hệt. Đối chiếu README, tài liệu hoặc source công khai; không chạy 50 repo, không đánh giá bảo trì chỉ theo sao và không mặc định được sao chép code/asset. Kho lưu trữ, dự án bêta hoặc ghi rõ giới hạn được đánh dấu khi biết.

## 01–13 · Photobooth và vận hành sự kiện

| # | Repo | Mẫu trong tài liệu và bài học cho RBS |
|---:|---|---|
| 1 | [Umeem26/Van-de-Booth](https://github.com/Umeem26/Van-de-Booth) | Kiosk Electron/React, xem lại từng ảnh, QR qua LAN, vùng vận hành có PIN. Dùng làm mẫu cho toàn luồng và ranh giới khách/nhân viên. |
| 2 | [loocnguyn/Cham-Photobooth-Online](https://github.com/loocnguyn/Cham-Photobooth-Online) | React 19/Vite; khung 2×1, 2×2, 2×3; chụp theo chuỗi hoặc từng ô. Mượn cách phân biệt bố cục và trạng thái từng ô. QR Live/Relay ở repo này dùng để mời người chụp, không phải nhận ảnh. |
| 3 | [angelcoquia/photobooth](https://github.com/angelcoquia/photobooth) | DSLR Nikon, webcam/HDMI, hàng đợi SELPHY, hotspot tải QR. Giữ nhận ảnh hoạt động khi in lỗi; hiển thị trạng thái camera riêng. |
| 4 | [patw77/ldr-photo-booth](https://github.com/patw77/ldr-photo-booth) | Duyệt chung từ xa, chụp lại và crop từng ô. Học cách giữ ngữ cảnh của ô đang sửa; không cần thêm phòng chụp từ xa. |
| 5 | [PhotoboothProject/photobooth](https://github.com/PhotoboothProject/photobooth) | Kiosk web tự lưu trữ, collage, QR, nhiều chế độ in. Phân biệt “Đã gửi lệnh in” với “Đã in xong”. |
| 6 | [momentobooth/momentobooth](https://github.com/momentobooth/momentobooth) | Kiosk cảm ứng, layout cố định hoặc chụp rồi chọn, định tuyến in. Khung ảnh của khách độc lập với cấu hình giấy và máy in. |
| 7 | [photobooth-app/photobooth-app](https://github.com/photobooth-app/photobooth-app) | Live preview khi đếm ngược, có thể tách camera xem trước và camera chụp. Nếu có hai nguồn, kiểm tra khung ngắm khớp ảnh xuất. |
| 8 | [pibooth/pibooth](https://github.com/pibooth/pibooth) | Kích hoạt bằng GPIO/phím/chuột/cảm ứng; in CUPS; QR qua plugin. Nút chụp và cử chỉ vào cùng một trạng thái; không kích hoạt lặp trong lúc đếm. |
| 9 | [robert-schmidt/open-photo-booth](https://github.com/robert-schmidt/open-photo-booth) | Preview lật gương, số lần chụp theo layout, chụp lại một ảnh. Hiện `Ảnh n/N` và xác định rõ ảnh nào đang được thay. |
| 10 | [IArchi/py-photobooth-simple](https://github.com/IArchi/py-photobooth-simple) | Kiosk cảm ứng, QR qua Wi‑Fi, ảnh vẫn lưu khi in lỗi. Đừng chặn QR chỉ vì máy in không sẵn sàng. |
| 11 | [tillheidrich/photobox-gallery](https://github.com/tillheidrich/photobox-gallery) | Bêta; tách kiosk, thư viện sự kiện và đồng bộ offline-first. Chỉ hiện mã có thể quét sau khi tệp thực sự sẵn sàng. |
| 12 | [philipptrenz/photo-booth](https://github.com/philipptrenz/photo-booth) | Electron/gPhoto2; thư viện điện thoại qua hotspot; README ghi không còn bảo trì tích cực. Học cách tách màn booth và màn điện thoại, nhưng dùng link riêng theo phiên, không mở cả thư viện sự kiện. |
| 13 | [codearafi-tech/potoyu](https://github.com/codearafi-tech/potoyu) | Webcam trình duyệt, lật gương, quyền truy cập, tiến độ, chụp lại. Phân biệt từ chối quyền, không thấy camera và camera sẵn sàng. |

## 14–26 · Arcade, kiosk và chữ tiếng Việt

| # | Repo | Mẫu trong tài liệu và bài học cho RBS |
|---:|---|---|
| 14 | [nostalgic-css/NES.css](https://github.com/nostalgic-css/NES.css) | Nút, khung, thanh tiến độ phong cách Famicom. Mượn đường viền bậc cho vỏ camera, không dùng font 8-bit cho hướng dẫn tiếng Việt. |
| 15 | [TheOrcDev/8bitcn-ui](https://github.com/TheOrcDev/8bitcn-ui) | Registry shadcn/ui có menu arcade, loading, retry. Mượn bố cục một nút chính và trạng thái thử lại; không nhập thêm registry. |
| 16 | [micah5/PSone.css](https://github.com/micah5/PSone.css) | Panel lõm và trạng thái nút lấy cảm hứng từ game PS1. Tham khảo độ nổi/chìm cho Lab, không lấy asset hay sao chép palette game. |
| 17 | [jdan/98.css](https://github.com/jdan/98.css) | Kiểu cửa sổ Win98 trên markup ngữ nghĩa. Nút chụp cần trạng thái bình thường, đang nhấn và bị khóa phân biệt được. |
| 18 | [propjockey/augmented-ui](https://github.com/propjockey/augmented-ui) | Góc cắt và viền HUD bằng CSS. Nếu cần thêm chất kỹ thuật cho Lab, chỉ dùng trên vỏ; giữ vùng nhấn và focus nguyên vẹn. |
| 19 | [bettergui/BeVietnamPro](https://github.com/bettergui/BeVietnamPro) | Font OFL tối ưu dấu tiếng Việt. Ứng viên nếu font hệ thống chưa đủ thống nhất; thử Unicode đầy đủ trước, không bắt buộc tải font mới. |
| 20 | [digital-go-jp/design-system-example-components-html](https://github.com/digital-go-jp/design-system-example-components-html) | Mẫu HTML/CSS/JS của cơ quan số Nhật Bản. Tham khảo nhãn, focus và phân cấp nút mà không nhập cả design system. |
| 21 | [OrbisK/tarmac-retro-games](https://github.com/OrbisK/tarmac-retro-games) | Arcade browser có đồng hồ chờ và cảnh báo trước khi về màn đầu. Nếu thêm reset kiosk, tách đồng hồ chờ khỏi bộ đếm chụp và không hiện ảnh khách trước. |
| 22 | [Atrius-Wayfinder/wayfinder-kiosk-sample](https://github.com/Atrius-Wayfinder/wayfinder-kiosk-sample) | Kiosk sân bay có Reach Mode, bàn phím và ví dụ phóng chữ 200%. Đặt nút thao tác gần mép dưới và kiểm tra điều khiển khi chữ lớn. |
| 23 | [jonathanjuliani/code-sample-snack-kiosk](https://github.com/jonathanjuliani/code-sample-snack-kiosk) | Mô phỏng kiosk tự thanh toán: chờ, khôi phục và thử lại. Với mỗi lỗi camera, chỉ ra một hành động phục hồi có nhãn rõ. |
| 24 | [UTDallasEPICS/Sci-Tech-Discovery-Center-Interactive-Signage](https://github.com/UTDallasEPICS/Sci-Tech-Discovery-Center-Interactive-Signage) | Kiosk bảo tàng dùng cảm ứng hoặc nút vật lý, có reset giữa lượt. Giữ cách chụp không cần làm dấu tay, không bắt chọn ngôn ngữ trước khi dùng. |
| 25 | [PolybiusBiotech/spacebar-kiosk](https://github.com/PolybiusBiotech/spacebar-kiosk) | Kiosk dọc, action xác nhận ở đáy, màn hoàn tất và báo hỗ trợ in. Nút chụp ở vị trí ổn định; lỗi in không có nghĩa lượt chụp thất bại. |
| 26 | [BelalSaqer/kiosk-blueprint](https://github.com/BelalSaqer/kiosk-blueprint) | Ví dụ kiosk dọc/ngang, tablet và điện thoại; tài liệu nêu vùng chạm 48 px. Chỉ tham khảo bố cục; repo ghi giữ mọi quyền. |

## 27–38 · Duyệt ảnh, crop, QR và tải điện thoại

| # | Repo | Mẫu trong tài liệu và bài học cho RBS |
|---:|---|---|
| 27 | [benhowell/react-grid-gallery](https://github.com/benhowell/react-grid-gallery) | Tách chọn ảnh khỏi bấm xem ảnh. Hữu ích nếu RBS chuyển sang chọn ảnh yêu thích; README ghi không còn bảo trì. |
| 28 | [AGPEIM/lenslink](https://github.com/AGPEIM/lenslink) | Luồng Pick / Reject / Unmark. Việc chọn hoặc bỏ chọn phải đảo được; không dùng cùng điều khiển với chụp lại. |
| 29 | [ncoevoet/facet](https://github.com/ncoevoet/facet) | Đánh dấu rồi mới xác nhận loại ảnh, có undo cho thao tác theo nhóm. Giữ ảnh cũ khi hủy chụp lại. |
| 30 | [ValentinH/react-easy-crop](https://github.com/ValentinH/react-easy-crop) | Crop trả cả phần trăm và pixel, có ví dụ khôi phục crop. Dùng tọa độ nguồn độc lập kích thước vùng xem; giữ `CropEditor` hiện có. |
| 31 | [dominictobias/react-image-crop](https://github.com/dominictobias/react-image-crop) | Crop hỗ trợ cảm ứng và bàn phím. Giữ nút dịch ảnh có nhãn bên cạnh canvas, không bắt buộc kéo. |
| 32 | [igordanchenko/react-photo-album](https://github.com/igordanchenko/react-photo-album) | Gallery responsive với `srcSet`. Tải thumbnail phù hợp vùng chọn; không tải ảnh gốc hàng loạt khi chỉ cần xem nhanh. |
| 33 | [igordanchenko/yet-another-react-lightbox](https://github.com/igordanchenko/yet-another-react-lightbox) | Lightbox hỗ trợ React 19, cảm ứng, bàn phím và thumbnails. Chuyển tới ô ảnh đánh số, không bắt khách chỉ biết vuốt. |
| 34 | [dimsemenov/PhotoSwipe](https://github.com/dimsemenov/PhotoSwipe) | Tài liệu v5 có tùy chọn trả focus khi đóng. Trả focus đúng thumbnail đã mở trình xem/căn ảnh. |
| 35 | [kern/filepizza](https://github.com/kern/filepizza) | QR chứa liên kết nhận tệp, đặt bên cạnh thao tác sao chép. QR và “Sao chép liên kết” của RBS phải cùng trỏ URL nhận ảnh. Không cần P2P. |
| 36 | [zpao/qrcode.react](https://github.com/zpao/qrcode.react) | QR SVG/canvas có tùy chọn lề; tài liệu nêu vùng trắng 4 mô-đun theo chuẩn. Dùng lề tương đương trong `qrcode` hiện có. |
| 37 | [schlagmichdoch/PairDrop](https://github.com/schlagmichdoch/PairDrop) | Màn nhận tệp có chia sẻ/lưu trên di động. Giữ nút tải dự phòng khi thiết bị không hỗ trợ chia sẻ tệp. |
| 38 | [ente/ente](https://github.com/ente/ente) | Link ảnh công khai không bắt cài app hay đăng nhập. `/p` mở thẳng ảnh của đúng lượt với nút tải có tên định dạng rõ ràng. |

## 39–50 · Component, accessibility và kiểm thử

| # | Repo | Mẫu trong tài liệu và bài học cho RBS |
|---:|---|---|
| 39 | [adobe/react-spectrum](https://github.com/adobe/react-spectrum) | React Aria có primitives tương tác thích ứng. Tham khảo tách logic bàn phím, cảm ứng và focus khỏi lớp giao diện. |
| 40 | [radix-ui/primitives](https://github.com/radix-ui/primitives) | Dialog không áp style, quản lý focus và Escape. Đọc làm chuẩn hành vi cho màn căn; thử HTML native trước. |
| 41 | [mui/base-ui](https://github.com/mui/base-ui) | Components React không style, gồm Dialog và Radio. Tham khảo semantics cho hộp thoại và bộ đổi theme; không cần cài cả bộ. |
| 42 | [shadcn-ui/ui](https://github.com/shadcn-ui/ui) | Component lấy source về, có thể sửa. Học cách thống nhất biến giao diện; không đưa Tailwind vào dự án chỉ để có vài nút. |
| 43 | [w3c/aria-practices](https://github.com/w3c/aria-practices) | APG cho modal dialog và radio group. Kiểm tra focus ban đầu, vòng Tab, Escape và focus sau khi đóng. |
| 44 | [w3c/wcag](https://github.com/w3c/wcag) | Nguồn chuẩn WCAG. Áp dụng tương phản, không dùng màu làm tín hiệu duy nhất, có phương án thay kéo và kiểm tra kích thước mục tiêu. |
| 45 | [whatwg/html](https://github.com/whatwg/html) | Chuẩn HTML cho `<dialog>`, radio và `<details>`. Ưu tiên hành vi native nếu đáp ứng yêu cầu; không thay nút bằng `div`. |
| 46 | [dequelabs/axe-core](https://github.com/dequelabs/axe-core) | Bộ quy tắc accessibility tự động. Dùng kiểm tra lỗi DOM/contrast trước; không thay test đọc màn hình, bàn phím hoặc camera thật. |
| 47 | [microsoft/playwright](https://github.com/microsoft/playwright) | Automation trên Chromium, Firefox và WebKit. Ưu tiên một smoke test chụp → duyệt → QR, và test safari iOS thực cho tải/chia sẻ. |
| 48 | [testing-library/react-testing-library](https://github.com/testing-library/react-testing-library) | Test qua DOM theo cách người dùng tìm điều khiển. Kiểm tra theo role/tên như “Chụp ảnh”, không phụ thuộc class trang trí. |
| 49 | [storybookjs/storybook](https://github.com/storybookjs/storybook) | Duyệt và test component cô lập. Mượn ma trận hai theme × trạng thái; chỉ cài Storybook khi cần duy trì bộ component riêng. |
| 50 | [argyleink/GUI-Challenges](https://github.com/argyleink/GUI-Challenges) | Bài mẫu UI dựa trên CSS và HTML native, gồm dialog. Tham khảo responsive và giảm chuyển động thay vì thêm thư viện animation. |

## Áp dụng vào dự án hiện tại

**Đã xem:** mã React 19/Vite, các route hiện hành, `PRODUCT.md`, `README.md`; mở trang chọn khung ở Chrome 1366×768 và mô phỏng mobile 390×844, theme Tết, sau khi 6 thumbnail tải xong. Mobile không tràn ngang ở kích thước đó, nhưng một khung chiếm phần lớn màn hình đầu, khó so 2/4/6 ô. Chưa chạy luồng camera thật, quét QR, in hoặc đo thời gian ngoài sự kiện.

| Màn / nguồn | Phát hiện | Thay đổi đề xuất |
|---|---|---|
| Chọn khung · [`Home.tsx`](https://github.com/vodanhson99-prog/RBS-chaoK/blob/71d6175393fb9a9e15b03d5650c1e83fa5cdc752/web/src/pages/Home.tsx) | Khách bấm thumbnail để vào chụp; nhãn `shots` và `PHOTO STRIPS` chưa nhất quán tiếng Việt. Home dựng preview tuần tự. | Để tên khung và “2 ô / 4 ô / 6 ô” nhìn thấy trước cuộn; tablet/desktop hiển thị các lựa chọn cạnh nhau, mobile dùng tile gọn hơn. Giữ bấm khung để vào chụp; chỉ thêm bộ lọc nếu danh sách dài hơn. Lỗi một mẫu không để cả danh sách ở `Loading…`. |
| Chụp · [`Booth.tsx`](https://github.com/vodanhson99-prog/RBS-chaoK/blob/71d6175393fb9a9e15b03d5650c1e83fa5cdc752/web/src/pages/Booth.tsx), [`drawOverlay.ts`](https://github.com/vodanhson99-prog/RBS-chaoK/blob/71d6175393fb9a9e15b03d5650c1e83fa5cdc752/web/src/lib/drawOverlay.ts) | `Ảnh n/N` đã có cấu trúc DOM, nhưng số đếm được vẽ giữa canvas; status chi tiết ở panel ẩn. Có hướng dẫn tiếng Việt trong [`HowToPlay.tsx`](https://github.com/vodanhson99-prog/RBS-chaoK/blob/71d6175393fb9a9e15b03d5650c1e83fa5cdc752/web/src/components/HowToPlay.tsx). | Một nút chính “Chụp ảnh”, một đường hủy rõ “Hủy đếm ngược”, hướng dẫn dấu S lật ngược ngay cạnh camera. Dùng số đếm DOM lớn trên dải riêng hoặc góc không che khách; không vẽ cả số DOM và số giữa canvas. Nguồn camera và trợ giúp Nikon chuyển xuống phần cài đặt thu gọn. |
| Duyệt · [`CropEditor.tsx`](https://github.com/vodanhson99-prog/RBS-chaoK/blob/71d6175393fb9a9e15b03d5650c1e83fa5cdc752/web/src/components/CropEditor.tsx) | Có crop, chụp lại và preview khung. Giao diện phải phân biệt chọn **ô để sửa** với chọn **ảnh yêu thích** nếu bổ sung pool ảnh. | Duyệt theo dãy ô đánh số. “Căn ảnh” và “Chụp lại ô này” không thay các ô khác; giữ ảnh cũ nếu hủy hoặc lỗi. Cung cấp điều khiển không cần kéo, giữ focus đúng ô. Nút chính “Xác nhận ảnh”. |
| Nhận ảnh · [`Result.tsx`](https://github.com/vodanhson99-prog/RBS-chaoK/blob/71d6175393fb9a9e15b03d5650c1e83fa5cdc752/web/src/pages/Result.tsx) | QR đang sinh với `margin: 1`; ảnh xem trước bị trình bày hai bản, nút in, tải và lượt mới cạnh tranh chú ý. | Một ảnh thành phẩm + một QR đen trên trắng, lề 4 mô-đun, không trang trí đè mã. Link dự phòng bên dưới. “In ảnh” chỉ khi bật, “Lượt mới” tách khỏi QR, không tự reset lúc khách đang nhận ảnh. |
| Điện thoại · [`Download.tsx`](https://github.com/vodanhson99-prog/RBS-chaoK/blob/71d6175393fb9a9e15b03d5650c1e83fa5cdc752/web/src/pages/Download.tsx) | Khi có gói ảnh, ZIP là nút nổi nhất; đã có ảnh lẻ, Story, chia sẻ, dòng hết hạn và luồng cho link cũ chỉ có strip. | Đưa “Tải dải ảnh” lên chính; Story 9:16, ZIP và từng tấm là tùy chọn. Giữ hạn thực tế và link cũ. Phân biệt lỗi mất mạng có thể thử lại với hết hạn nếu API cung cấp tín hiệu tương ứng. |
| Vận hành · [`Staff.tsx`](https://github.com/vodanhson99-prog/RBS-chaoK/blob/71d6175393fb9a9e15b03d5650c1e83fa5cdc752/web/src/pages/Staff.tsx), [`Remote.tsx`](https://github.com/vodanhson99-prog/RBS-chaoK/blob/71d6175393fb9a9e15b03d5650c1e83fa5cdc752/web/src/pages/Remote.tsx) | Nhân viên có hàng đợi in, kiểm camera và nhịp mặc định. Điện thoại CLB có luồng điều khiển riêng. | Tách nhãn “QR điều khiển · Dành cho CLB” khỏi “QR nhận ảnh · Dành cho khách”. Hiện sẵn sàng/mất kết nối bên cạnh nút điều khiển. Giữ cấu hình, PIN và lỗi máy in ở luồng vận hành. |

**Chốt nghiệp vụ trước khi sửa luồng:** [`PRODUCT.md` cũ](https://github.com/vodanhson99-prog/RBS-chaoK/blob/71d6175393fb9a9e15b03d5650c1e83fa5cdc752/PRODUCT.md) nói chụp `2N` tấm rồi chọn `N`, còn `Booth.tsx` hiện khởi tạo `BoothTiming(needed)` với `needed` bằng số ô và mở duyệt sau khi chụp đủ ô. Đề xuất đợt đầu giữ `N` tấm + chụp lại từng ô như hiện tại. Nếu chọn `2N`, thêm màn “Chọn N ảnh” riêng trước màn căn, và kiểm lại thời gian xếp hàng. Riêng khung 6 ô với nhịp 15 giây đã mất khoảng 80 giây đến tấm cuối (5 giây đầu + 5 khoảng nghỉ), chưa tính duyệt và tải. Không hứa hoàn thành dưới một phút cho mọi chế độ.

## Wireframe để duyệt

Ví dụ khung 4 ô theo luồng `N` tấm hiện tại. Chữ trong ngoặc vuông biểu thị vùng UI, không phải copy bắt buộc.

```text
01 / CHỌN KHUNG             02 / CHỤP
RBS Photobooth              Ảnh 2 / 4         Còn 5 giây
Chọn khung ảnh              ┌──────────────────────────┐
[2 ô]  [4 ô]  [6 ô]         │ Camera · không che mặt   │
[Đổi giao diện]             └──────────────────────────┘
                            [Chụp ảnh] / [Hủy đếm ngược]
                            Dấu S lật ngược · Nhịp 5 / 15 giây

03 / DUYỆT                   04 / NHẬN ẢNH
[1] [2 ✓] [3] [4]           Quét để nhận ảnh
[Ảnh ô 2]   [Dải ảnh]       [Ảnh thành phẩm] [QR]
[Căn ảnh] [Chụp lại ô 2]    [Sao chép liên kết]
[Xác nhận ảnh]              [In ảnh nếu bật] [Lượt mới]

05 / TRÊN ĐIỆN THOẠI
[Ảnh thành phẩm]
[Tải dải ảnh]
[Tải Story] [Tải ZIP] [Ảnh từng tấm]
Lưu ảnh trước [ngày giờ hết hạn]
```

**Màu thử:** Tết nền `#FFF6E4`, chữ `#15181D`, nút `#9F1D2A` + trắng. Lab nền `#FFFFFF`, cùng màu chữ, nút `#1749B7` + trắng. Các cặp chữ/nền đề xuất lần lượt đạt 16,57:1 / 7,83:1 cho Tết và 17,79:1 / 7,86:1 cho Lab. Đây không phải kết quả audit giao diện hiện tại. Dùng vàng Tết cho trang trí, không làm tín hiệu duy nhất. Giữ CSS, ảnh mẫu khung và font hiện có; không thêm dependency để đổi style.

### Thứ tự làm và kiểm tra

1. **P0 · Chụp và nhận ảnh.** Việt hóa hành động chính, hiện trạng thái camera và số đếm ngoài ảnh, tăng lề QR và làm rõ link dự phòng. Kiểm tra từ chối quyền, mất camera, hủy đếm, quét bằng Android/iPhone và tải khi in bị tắt. Báo trạng thái chuyển bước qua `aria-live` có chọn lọc, không đọc dồn từng khung hình.
2. **P1 · Chọn khung và duyệt.** Làm giảm chiều cao thumbnail ở mobile, phân biệt số ô, giữ thao tác chọn/chụp lại/căn ảnh độc lập. Kiểm tra 390×844, tablet ngang, 1366×768, zoom 200%, hai theme và `prefers-reduced-motion`. Mục tiêu nội bộ cho nút chụp/cảm ứng chính: ít nhất 48×48 CSS px; kiểm tra focus, các nhãn tiếng Việt và thao tác không cần kéo.
3. **P2 · Nhân viên và cải tiến lượt chụp.** Kiểm hai QR không thể nhầm, trạng thái điện thoại CLB, máy in lỗi không cản tải. Chỉ thêm luồng `2N` hoặc reset kiosk theo thời gian sau khi thống nhất nghiệp vụ và thử tại booth.
