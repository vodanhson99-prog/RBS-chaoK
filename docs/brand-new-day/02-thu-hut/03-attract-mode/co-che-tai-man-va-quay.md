# Tám cơ chế thu hút tại màn hình và quầy

## Phạm vi và cách đọc

Đây là danh mục nghiên cứu cho gian trải nghiệm CLB robotics RBS, không phải thiết kế đã duyệt. Màn hình công cộng thông thường, một laptop hạn chế tài nguyên, camera của CLB; không giả định màn hình cảm ứng hay màn hình thứ hai. In Windows chỉ là lựa chọn nếu thiết bị sẵn có. Ảnh khách, QR nhận ảnh và thao tác cá nhân không xuất hiện trên màn hình công cộng. Camera mặc định tắt khi chờ; chỉ bật sau đồng ý rõ ràng và tuân thủ quy định nhà trường với người chưa thành niên. Không quay, đếm hay theo dõi người đi ngang. Xem thêm [mời khách](../moi-khach.md), [Looking Glass](../looking-glass.md), [đo hiệu quả](../../06-van-hanh/do-hieu-qua.md): không sao chép kết quả hoặc thiết kế thí nghiệm tại đó.

**Ký hiệu:** [N] kết quả quan sát/nghiên cứu nguồn; [S] thực hành hoặc ghi nhận của đơn vị; [G] giả thuyết RBS, không phải kết luận nghiên cứu; [T] đề xuất kiểm thử. Chi phí phần cứng và phát triển là tương đối so với thiết bị sẵn có, không phải báo giá; CPU/RAM/GPU là chiều hướng cần đo trên laptop thật, không phải benchmark. Mức thấp không có nghĩa bằng không.

### Cơ sở đối chiếu

- [N] [Veenstra và cộng sự, 2015, toàn văn](https://pure.hva.nl/ws/files/2152610/Should_public_displays_be_interactive_.pdf): màn hình đô thị lớn tại một quảng trường, ngày đầu chiếu vòng lặp, ngày sau thêm hai nút và game Breakout. Lượt xem trên 4 giây là 228/2.102 so với 257/1.676; nội dung thể thao tạo quan tâm, nội dung bãi đỗ xe ít hơn. Hai ngày liên tiếp, điều kiện thay đổi cả nút và game, quy mô màn hình khác gian trường: không tách được nguyên nhân, không dự báo hiệu quả RBS. Nghiên cứu dùng quan sát và quay video; RBS **không** sao chép cách thu thập đó.
- [N] [Machado Corral và cộng sự, 2021, toàn văn](https://www.frontiersin.org/journals/education/articles/10.3389/feduc.2021.675124/full): phân tích dữ liệu quan sát tại 47 trưng bày Science North, 4.835 khách; nhóm có tương tác với hướng dẫn viên có tỷ lệ hành vi engagement cấp Breakthrough cao hơn. Nghiên cứu hồi cứu, không phân nhóm ngẫu nhiên; không chứng minh một lời mời hay mức tăng khách vào quầy. Nguồn dùng video đã có quy trình riêng, không phải cách đo được phép của RBS.
- [S] [Te Papa, 2026, bài của bảo tàng](https://blog.tepapa.govt.nz/2026/03/19/people-screens-and-levers-digital-and-mechanical-interactives-at-work-at-te-papa/): khảo sát 19 khách đã dùng một trong hai trưng bày và 14 nhân viên; người xem thích cơ chế vật lý lẫn số, thất vọng khi thiết bị hỏng. Hai trưng bày khác nội dung và vị trí; mẫu nhỏ, không chứng minh vật lý tốt hơn màn hình hay ảnh in hút khách hơn. Nhân lực bảo trì nội dung số có thể bị đánh giá thiếu.
- [S] [W3C, hướng dẫn WCAG về dừng chuyển động](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html): chuyển động tự chạy có thể gây mất tập trung; các điều kiện của tiêu chí web quy định khả năng dừng/ẩn. Áp dụng nguyên tắc này thận trọng cho màn hình công cộng: không nhấp nháy, ưu tiên phương án tĩnh và cho phép nhân viên dừng; không tuyên bố đạt WCAG chỉ vì có tùy chọn tắt.

### Cách thử chung, không giám sát lối đi

[T] So sánh A/B theo khối thời gian tương đương; đảo thứ tự AB/BA giữa các buổi, giữ vị trí, người trực, âm lượng bằng không, thời lượng và điều kiện công bố như nhau. Không ghi số người đi ngang, nhìn, dừng, độ tuổi suy đoán, ảnh/video hoặc định danh. Sau khi khách **tự nguyện vào quầy**, người trực có thể ghi tổng số phiên bắt đầu và hoàn tất theo khối, không ghi từng người; hỏi một câu ngắn tùy chọn về hiểu hoạt động và khó chịu, không cần trả lời mới được chơi. Chỉ đo khi nhà trường cho phép; mẫu nhỏ chỉ tạo tín hiệu định hướng, không suy ra tỷ lệ thu hút từ người qua đường. So sánh cả thời gian nhân sự, lỗi, phản ánh khó chịu và khả năng vận hành; không dùng phiên hoàn tất làm mẫu số người đi ngang. Ưu tiên dừng biến thể nếu gây khó chịu, hiểu nhầm camera đang quay, lộ ảnh/QR hoặc vi phạm an toàn. Ngưỡng chọn phải thống nhất trước cùng người phụ trách; không bịa mức tăng hay ngưỡng thống kê.

## C01 — Mẫu thành phẩm

- **Nguyên lý [G]:** cho thấy ảnh mẫu hoàn chỉnh và chú thích “ảnh minh họa” ngay trên màn hình; khách hiểu đầu ra trước khi quyết định. Khác C07: mẫu là nội dung trên màn hình, không cần tờ in.
- **Nguồn/đối chiếu:** [N] [Veenstra](https://pure.hva.nl/ws/files/2152610/Should_public_displays_be_interactive_.pdf) thấy nội dung địa phương khác nhau có mức quan tâm khác nhau; không nghiên cứu mẫu ảnh thành phẩm. [S] [Te Papa](https://blog.tepapa.govt.nz/2026/03/19/people-screens-and-levers-digital-and-mechanical-interactives-at-work-at-te-papa/) nhấn mạnh trưng bày phải gắn câu chuyện: hỗ trợ tính dễ hiểu, không chứng minh tác động của mẫu.
- **Điều kiện/đối tượng:** hình do CLB tự tạo hoặc được phép, đủ lớn để nhìn; hợp khách muốn biết sẽ nhận gì, nhóm cần quyết định cùng nhau.
- **Chi phí:** phần cứng thấp, dùng màn hình sẵn có; phát triển thấp, chuẩn bị và kiểm duyệt hình. Ảnh tĩnh thường CPU/RAM thấp, GPU thấp; vẫn đo trên máy thật.
- **Phản tác dụng/riêng tư:** mẫu quá đẹp gây kỳ vọng sai; ghi rõ chỉ là ví dụ và mô tả khả năng thực. Không dùng ảnh khách thật nếu không có đồng ý riêng cho công khai; tránh ảnh trẻ em làm mẫu mặc định.
- **A/B [T]:** A khung trống, B cùng khung có thành phẩm minh họa; giữ chữ, vị trí và kích thước mẫu giống nhau. So lượt bắt đầu tự nguyện khi quầy sẵn sàng, lượt hoàn tất/giờ mở và phản hồi tự nguyện về đầu ra; đối chiếu hàng chờ và hiểu lầm. Xem [T1](../07-thu-nghiem/thu-tai-gian.md#3-thứ-tự-thử-và-quy-tắc-ra-quyết-định) để dùng cùng một đối chứng.

## C02 — Poster chuyển động

- **Nguyên lý [G]:** một chuyển động chậm minh họa hoạt động, sau đó giữ khung hình dễ đọc; không giả làm camera trực tiếp.
- **Nguồn/đối chiếu:** [N] vòng nội dung không tương tác trong [Veenstra](https://pure.hva.nl/ws/files/2152610/Should_public_displays_be_interactive_.pdf) vẫn có người xem nhưng không so sánh poster tĩnh/chuyển động. [S] [W3C](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html) cảnh báo chuyển động kéo dài gây xao nhãng; không suy ra mọi chuyển động làm tăng chú ý.
- **Điều kiện/đối tượng:** nội dung không âm thanh, hình và chữ rõ dưới ánh sáng thật; hợp người chỉ muốn xem nhanh. Có bản tĩnh, nhân viên chuyển sang bản tĩnh ngay khi cần; tránh chớp nháy.
- **Chi phí:** phần cứng thấp; phát triển thấp–vừa tùy sản xuất. Video mã hóa sẵn có thể tăng CPU hoặc GPU giải mã và RAM so với ảnh tĩnh; tùy phần cứng, không giả định tăng tốc hoạt động.
- **Phản tác dụng/riêng tư:** chuyển động liên tục gây mệt hoặc che thông tin; dùng nội dung tổng hợp, không ghi hình lối đi; camera vẫn tắt.
- **A/B [T]:** cùng poster và thông điệp, A tĩnh, B chuyển động nhẹ có đoạn nghỉ. Theo dõi phiên tự nguyện/khối, câu trả lời tùy chọn về hiểu và khó chịu, tải máy và lỗi; chỉ chọn B nếu hữu ích ổn định, không gây khó chịu hay ảnh hưởng thao tác chính.

## C03 — Trưng bày chủ đề

- **Nguyên lý [G]:** luân phiên các mẫu theo chủ đề robotics/CLB, cho thấy lựa chọn có thể tạo; có nhãn mô tả và không hứa chủ đề không tồn tại.
- **Nguồn/đối chiếu:** [N] [Veenstra](https://pure.hva.nl/ws/files/2152610/Should_public_displays_be_interactive_.pdf) ghi nhận nội dung thể thao địa phương được quan tâm hơn nội dung đỗ xe trong bối cảnh nghiên cứu. [S] [Te Papa](https://blog.tepapa.govt.nz/2026/03/19/people-screens-and-levers-digital-and-mechanical-interactives-at-work-at-te-papa/) ghi nhận sự gắn kết với câu chuyện là yêu cầu bảo trì; không chứng minh số chủ đề tối ưu.
- **Điều kiện/đối tượng:** quyền sử dụng hình rõ ràng, nội dung ngắn, đủ thời gian đọc; hợp nhóm sở thích khác nhau, khách muốn xem trước lựa chọn.
- **Chi phí:** phần cứng thấp; phát triển vừa vì biên tập, kiểm duyệt và cập nhật nhiều mẫu. Ảnh tĩnh luân phiên CPU/GPU thấp tương đối; nhiều tài nguyên nạp đồng thời làm tăng RAM.
- **Phản tác dụng/riêng tư:** thay quá nhanh hoặc quá nhiều lựa chọn gây rối; không dùng chủ đề có hình nhận diện khách, không hiển thị ảnh mới chụp.
- **A/B [T]:** A một mẫu chủ đề, B luân phiên các mẫu đã duyệt, cùng khoảng thời gian và lời giới thiệu. Ghi phiên/khối và hỏi tùy chọn khách có hiểu lựa chọn khả dụng; chỉ chọn B nếu hiểu tốt hơn mà không tăng lỗi hoặc việc bảo trì vượt nguồn lực.

## C04 — Demo tự động

- **Nguyên lý [G]:** vòng mô phỏng đã dựng sẵn các bước chọn, chụp minh họa và nhận kết quả, có chữ “demo”; dùng tài sản giả lập thay vì mở camera.
- **Nguồn/đối chiếu:** [N] [Veenstra](https://pure.hva.nl/ws/files/2152610/Should_public_displays_be_interactive_.pdf) so sánh vòng lặp với nút cộng game, không thử demo tự động của photobooth; [S] [Te Papa](https://blog.tepapa.govt.nz/2026/03/19/people-screens-and-levers-digital-and-mechanical-interactives-at-work-at-te-papa/) ghi nhận người dùng thất vọng khi trưng bày hỏng, nên ưu tiên demo có thể dừng và phục hồi dễ.
- **Điều kiện/đối tượng:** nội dung bám đúng trải nghiệm thực và cho phép người trực chuyển ngay sang phiên thật; hợp khách lần đầu hoặc nhóm quan sát trước khi quyết định.
- **Chi phí:** phần cứng thấp; phát triển vừa: dựng/kiểm tra video và duy trì đồng bộ với sản phẩm. Video dựng sẵn tránh chạy đồng thời toàn bộ luồng, nhưng CPU/GPU giải mã, RAM phụ thuộc codec và máy; đo khi chuyển sang trải nghiệm thật.
- **Phản tác dụng/riêng tư:** giả động tác chụp có thể khiến khách tưởng bị quay; ghi rõ camera đang tắt và video chỉ là minh họa. Không sử dụng dữ liệu phiên trước hoặc ảnh thật khi chưa được phép công khai.
- **A/B [T]:** A ảnh mẫu tĩnh, B demo cùng mẫu và thông tin; theo khối đo phiên tự nguyện, tỷ lệ khách tùy chọn mô tả đúng các bước, thời gian đổi sang phiên thật và lỗi. Chọn B nếu giảm nhầm lẫn và không khiến máy kém ổn định.

## C05 — Biển chỉ dẫn tương tác

- **Nguyên lý [G]:** màn hình thường hiển thị câu hỏi và hướng dẫn “muốn tìm hiểu, hỏi thành viên CLB”; phản hồi là đối thoại tự nguyện hoặc khách tự dùng điện thoại khi sẵn sàng, không cần chạm màn hình. Không cần QR công khai chứa ảnh riêng.
- **Nguồn/đối chiếu:** [N] [Veenstra](https://pure.hva.nl/ws/files/2152610/Should_public_displays_be_interactive_.pdf) nghiên cứu hai nút vật lý và trò chơi, không nghiên cứu biển hỏi đáp qua nhân viên hay điện thoại. [N] [Science North](https://www.frontiersin.org/journals/education/articles/10.3389/feduc.2021.675124/full) quan sát hướng dẫn viên giải thích và hỗ trợ trong trưng bày; không chứng minh hiệu quả biển này.
- **Điều kiện/đối tượng:** có người trực hoặc đường tìm hiểu không cần người trực được thông báo rõ; hợp người cần hỏi trước, không buộc có điện thoại. Không gọi nội dung chỉ tự chạy là tương tác thực.
- **Chi phí:** phần cứng thấp với màn hình sẵn có; phát triển thấp–vừa cho thông điệp và luồng thông tin, thêm nhân sự vận hành nếu có người trả lời. Màn hình tĩnh CPU/RAM/GPU thấp tương đối; trang điện thoại nếu dùng cần đo riêng, không giả định kết nối.
- **Phản tác dụng/riêng tư:** biển hứa tương tác mà không có ai trả lời làm khách hụt hẫng; không ép quét QR hoặc thu danh tính; QR riêng nhận ảnh chỉ xuất hiện riêng cho người có quyền nhận.
- **A/B [T]:** A lời giới thiệu thụ động; B cùng nội dung thêm câu hỏi và lời mời hỏi nhân viên. Giữ người trực và hành vi chào thống nhất; ghi tổng phiên, câu hỏi tự nguyện theo khối và tình huống không được đáp ứng, không ghi nội dung cá nhân. Chọn B nếu tăng hiểu biết được khách báo lại mà không quá tải hoặc gây áp lực.

## C06 — Mascot phản hồi giới hạn, không cảm biến

- **Nguyên lý [G]:** mascot hoạt họa theo lịch định sẵn hoặc nhân viên chủ động chọn trạng thái “sẵn sàng/đang phục vụ”; chỉ phản hồi sự kiện vận hành đã biết, tuyệt đối không phản hồi người đi ngang, ánh nhìn hay khuôn mặt.
- **Nguồn/đối chiếu:** [N] vòng nội dung không tương tác trong [Veenstra](https://pure.hva.nl/ws/files/2152610/Should_public_displays_be_interactive_.pdf) là tiền lệ nội dung tự chạy, không xác nhận mascot thu hút. [S] [W3C](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html) cảnh báo chuyển động gây xao nhãng; giữ bản tĩnh.
- **Điều kiện/đối tượng:** biểu cảm giới hạn, không nói như thể nhận biết cá nhân; hợp khách thích nhận diện CLB và nhóm trẻ, nhưng không suy đoán tuổi hoặc nhắm cá nhân.
- **Chi phí:** phần cứng thấp; phát triển vừa cho hình, trạng thái, điều khiển và kiểm thử; CPU/GPU phụ thuộc cách phát ảnh/video, RAM tăng theo tài nguyên; không cần suy luận AI, camera hay microphone.
- **Phản tác dụng/riêng tư:** “mình thấy bạn” tạo cảm giác giám sát sai sự thật; không dùng câu cá nhân hóa, không cảm biến hoặc lưu sự hiện diện; camera vẫn tắt.
- **A/B [T]:** A mascot tĩnh cùng thông điệp, B biểu cảm chậm theo lịch; so phiên tự nguyện, phản hồi tùy chọn về dễ hiểu/khó chịu, mức tải máy. B chỉ đáng chọn nếu cải thiện trải nghiệm mà không gây cảm giác bị theo dõi; nếu có hiểu nhầm, chuyển tĩnh.

## C07 — Bản in vật lý nhìn thấy được

- **Nguyên lý [G]:** một tờ mẫu đặt tại quầy chứng minh kích thước và chất liệu; khác C01 vì thấy bản vật lý, không đòi máy in chạy tại sự kiện.
- **Nguồn/đối chiếu:** [S] [Te Papa](https://blog.tepapa.govt.nz/2026/03/19/people-screens-and-levers-digital-and-mechanical-interactives-at-work-at-te-papa/) ghi nhận khách và nhân viên đánh giá các ưu điểm khác nhau của tương tác cơ học và số; không so sánh bản in ảnh với hình số. [N] [Veenstra](https://pure.hva.nl/ws/files/2152610/Should_public_displays_be_interactive_.pdf) cho thấy nội dung cũng quan trọng, không suy từ vật thể ra khả năng thu hút.
- **Điều kiện/đối tượng:** dùng bản in giả lập hoặc hình đã được phép công khai; đặt chắc, không chắn lối đi; phù hợp người thích xem vật thật, gia đình bàn bạc. Không hứa luôn có in nếu chỉ tùy chọn.
- **Chi phí:** phần cứng thấp nếu chỉ in sẵn, có chi phí giấy/in/giá đỡ; nếu in tại chỗ, máy in Windows, giấy, mực và nhân sự là chi phí bổ sung tùy chọn. Phát triển thấp cho mẫu; in trực tiếp cần tích hợp và vận hành vừa–cao. Mẫu tĩnh không tăng tải laptop; in tại chỗ có tải xử lý/hàng đợi và RAM phụ thuộc tệp, GPU thường không phải trọng tâm, cần đo thực tế.
- **Phản tác dụng/riêng tư:** người khác có thể nhìn hoặc lấy nhầm ảnh thật; chỉ trưng bày mẫu được phép, trao bản in khách trực tiếp và riêng tư nếu có in. Không lưu hay treo ảnh thật như mặc định.
- **A/B [T]:** A màn hình mẫu, B cùng màn hình thêm bản in mẫu cạnh quầy; cố định nhân viên và vị trí. Ghi phiên/khối, hỏi tùy chọn có hiểu in là tùy chọn không, tính chi phí vật tư; giữ B nếu giúp hiểu mà không gây nhầm chính sách in hoặc cản trở quầy.

## C08 — Nhân viên demo tự nguyện

- **Nguyên lý [G]:** thành viên đứng tại quầy minh họa bằng dữ liệu giả, trả lời nếu khách muốn; lời mời một lần, cho phép từ chối hoặc chỉ xem. Không bám theo, chặn đường hay thúc ép.
- **Nguồn/đối chiếu:** [N] [Science North](https://www.frontiersin.org/journals/education/articles/10.3389/feduc.2021.675124/full) thấy tương quan giữa tương tác hướng dẫn viên và hành vi engagement sâu ở khách đã tương tác với trưng bày; không phải thử nghiệm ngẫu nhiên và không đo hút người qua đường. [N] [Veenstra](https://pure.hva.nl/ws/files/2152610/Should_public_displays_be_interactive_.pdf) ghi nhận người xem cũng xem người khác thao tác game; không suy ra phải tạo đám đông hay dùng khách làm quảng cáo.
- **Điều kiện/đối tượng:** có thành viên được hướng dẫn về đồng ý, chính sách trẻ em, trả lời và nhường quyền quyết định; hợp khách có câu hỏi, nhóm muốn xem trước. Demo bằng ảnh giả không cần bật camera.
- **Chi phí:** phần cứng thấp nếu dùng laptop hiện có; phát triển thấp–vừa cho kịch bản và dữ liệu giả, nhưng chi phí nhân sự/đào tạo theo ca đáng kể. Tải CPU/RAM/GPU phụ thuộc thao tác demo; không chạy thêm phiên nền hoặc camera cho tới khi khách đồng ý.
- **Phản tác dụng/riêng tư:** người trực có thể vô tình gây áp lực, nói quá khả năng hoặc quay khách; hỏi “Bạn muốn xem thử không?”, chấp nhận “không”, giải thích trước khi bật camera, áp dụng quy định nhà trường với trẻ vị thành niên; không công khai ảnh/QR.
- **A/B [T]:** cùng nhân viên hiện diện, A sẵn sàng trả lời khi khách tự hỏi, B nói một lời mời nhẹ sau khi khách đã đến điểm xem và demo nếu đồng ý. Ghi tổng phiên tự nguyện, thời gian nhân viên và phản hồi khó chịu tùy chọn theo khối; không gọi hoặc đếm người ngoài quầy. Chọn B chỉ nếu có lợi ích rõ trong dữ liệu cho phép, không tăng khó chịu; dừng ngay nếu tạo áp lực.

## Trạng thái truy xuất

Hai truy vấn Argus độc lập về bảo tàng và signage đều suy giảm: một không có nguồn hữu dụng; truy vấn còn lại chỉ ra hai kết quả nhưng cả hai tải bị 403, các máy tìm kiếm Brave/DuckDuckGo/Google CSE không phản hồi. Do đó dùng tìm kiếm dự phòng để tìm nguồn, sau đó mở trực tiếp toàn văn nguồn tổ chức/bài gốc nêu trên. Không sử dụng snippet bị chặn làm bằng chứng. Không nguồn nào trực tiếp xác nhận hiệu quả tám phương án tại RBS; các A/B là giả thuyết kiểm tra trong ranh giới quyền riêng tư nêu trên.
