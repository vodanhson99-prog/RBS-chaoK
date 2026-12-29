# Trải nghiệm nhân viên và bàn giao ca

**Đề xuất nghiên cứu, chưa được duyệt hoặc xác nhận đã có trong sản phẩm.** Dùng cho gian photobooth CLB robotics trong sự kiện trường; tập dượt theo thiết bị, nhân sự và chính sách thực tế trước khi áp dụng. [Hướng dẫn nhân viên mới](huong-dan-nhan-vien-moi.md) tự đủ để tập và trực. Không yêu cầu nhân viên xem video trực tiếp từ xa hoặc dùng terminal trong ca thường ngày.

## Mục tiêu và ranh giới

Giữ một người chịu trách nhiệm rõ cho mỗi làn: **đón/chụp**, **nhận ảnh số**, **thu tiền**, **in**, **giao bản in**. Đây là các trách nhiệm, không nhất thiết là năm người. Làn số và in không giữ khách ở camera. Bản số phải hoàn tất và được xác minh lưu bền tại máy trước khi báo đã lưu; kết nối công khai/tunnel hoặc máy in lỗi không đồng nghĩa ảnh cục bộ bị mất. Không tự chụp lại hay in lại.

Lộ trình nhanh đề xuất: giải thích và nhận sự đồng ý trước preview; chụp đúng số ô của lượt, cho chụp lại từng ô nếu cần; chốt, lưu bền, bàn giao QR riêng tư; giải phóng booth. Khách chỉnh ảnh trên trang nhận sau QR. Khung/phiên bản được cố định cho lượt; ảnh ở các ô hoàn tất được giữ nếu camera gián đoạn. QR nhận ảnh là thông tin cấp quyền truy cập, không phải mã lấy bản in; không để nhóm sau nhìn thấy hoặc ghi QR/URL/token vào sổ, log hay analytics. Sau bàn giao, xóa ảnh và mã khỏi màn hình chung trước khi mời lượt mới; thao tác đó khác với yêu cầu xóa dữ liệu đã lưu. Camera tắt khi nhàn rỗi. Không bắt buộc AI, cử chỉ, âm thanh hay chuyển động.

## Bố trí người và nghỉ

| Nhân sự | Phân công đề xuất | Giới hạn và lúc dừng |
|---|---|---|
| 1 người | Một người đón, chụp, bàn giao số; chỉ kiêm thu/in/giao khi chính sách rõ và có khả năng theo dõi. | Không nhận đồng thời việc không thể giám sát; tạm ngừng bán in riêng khi quá tải, chưa biết chính sách/công suất hoặc không xác minh được thanh toán. Khi đi nghỉ không có người thay: hoàn tất hoặc bàn giao an toàn lượt đang xử lý, tạm dừng nhận lượt mới, tắt camera; không bỏ mặc gian đang mở. |
| 2 người | Người A đón/chụp và bàn giao số; B phụ trách in, giao, thanh toán nếu được ủy quyền. | A không phải rời máy chụp để chờ in. Khi một người nghỉ, người còn lại chỉ nhận phạm vi đáp ứng được; dừng làn thiếu người, không tự nhận trách nhiệm thanh toán nếu chưa có quyền. |
| Nhiều người | Tách đón/hàng, chụp, hỗ trợ số, thu tiền, in/giao; cử một trưởng ca và người thay. | Mỗi làn có đúng một người chịu trách nhiệm tại một thời điểm, có thể có người hỗ trợ; không nhầm người hỗ trợ với người quyết định hoàn tiền hoặc thao tác kỹ thuật. |

Lập giờ nghỉ và người thay trước ca; người sắp nghỉ thông báo sớm, chuyển các việc dở bằng mẫu bàn giao bên dưới và được người nhận đọc lại. Nếu không có người đủ quyền, làn tương ứng tạm dừng; chỉ mở lại khi có người chịu trách nhiệm và điều kiện an toàn. Người trực lẻ được quyền tạm dừng bán in mà vẫn duy trì chụp nếu có thể thực hiện an toàn.

## Quyền và thiết bị: đề xuất, không khẳng định hệ thống đã hỗ trợ

Áp dụng quyền tối thiểu: mỗi người chỉ được tài nguyên và hành động cần cho vai trò, trong thời gian được giao. Mỗi tài khoản/cách xác thực phải có người chịu trách nhiệm; không chia sẻ PIN, tài khoản hoặc mã ghép. Trưởng ca chỉ định và thu hồi quyền theo ca. Nếu sản phẩm chưa tách quyền hoặc chưa có đăng nhập riêng, đây là **khoảng trống**: dùng kiểm soát vật lý và người có quyền giám sát, không tuyên bố đã phân quyền kỹ thuật. Không để thiết bị quản trị hoặc mã ghép ở vùng khách.

| Vai trò | Cho phép theo đề xuất | Không mặc định cho phép |
|---|---|---|
| Đón/chụp | Vận hành lượt tại máy địa phương, bật camera khi có đồng ý, xem trạng thái lưu tối thiểu, đóng màn hình khách. | Duyệt thư viện ảnh cũ, xuất hàng loạt, thay chính sách, thu tiền, hoàn tiền hoặc quản trị hệ thống. |
| Hỗ trợ ảnh số | Hướng dẫn khách quét riêng QR và xử lý đường nhận theo quy định; chỉ truy cập lượt cần hỗ trợ khi được khách đồng ý. | Chụp QR bằng điện thoại cá nhân, lưu URL hoặc xem ảnh các lượt khác. |
| Thu tiền | Đối chiếu thanh toán trên kênh chính thức được giao, theo đúng số tiền và đơn; chuyển trạng thái đã xác minh theo quy trình. | Tin ảnh chụp biên lai hay lời nói là bằng chứng duy nhất; tự hoàn tiền, thay giá hoặc truy cập ảnh khách. |
| In/giao | Xem mã công việc không cấp quyền tải và trạng thái từng bản; kiểm tra bản in vật lý, giao riêng. | Tự in lại trạng thái không rõ; xem dữ liệu ảnh khác, đổi giá hoặc xác nhận thanh toán nếu không được giao. |
| Trưởng ca | Phân công, tạm dừng/mở lại làn, xử lý chênh lệch theo chính sách; cấp/thu hồi quyền trong phạm vi thực sự được giao. | Tự đặt chính sách giữ ảnh, hoàn tiền hoặc xóa dữ liệu nếu ban tổ chức chưa ủy quyền. |
| Kỹ thuật được chỉ định | Kiểm tra cục bộ, kết nối và khôi phục theo quy trình được duyệt; chỉ truy cập dữ liệu cần thiết và có người giám sát. | Xóa dữ liệu để giải phóng chỗ, xuất ảnh để chẩn đoán, xem camera từ xa mặc định. |

Điện thoại nhân viên, nếu được phép, chỉ dùng tác vụ từ xa hạn chế theo quyền và trạng thái cần thiết, không phải quyền điều khiển máy địa phương hay quyền xem ảnh/camera. Trạng thái qua điện thoại có thể cũ hoặc mất kết nối; không coi mất điện thoại/tunnel là lỗi camera hay mất ảnh. Thao tác ảnh, camera và xác minh lưu dựa trên trạng thái đáng tin cậy tại máy booth. Không giả định điều khiển từ xa đã tồn tại; thiếu quyền hoặc không xác thực được thì gọi trưởng ca, không dùng tài khoản người khác.

## Dừng theo làn và khôi phục

| Sự cố | Dừng và bảo toàn | Mở lại khi |
|---|---|---|
| Camera ngắt giữa lượt | Dừng chụp lượt đó; giữ ô đã hoàn tất và khung phiên; báo khách, không tự chụp lại. Kiểm tra camera tại máy theo hướng dẫn thiết bị, chỉ tiếp tục/chụp thay theo lựa chọn khách. | Camera hoạt động, lượt tiếp tục không mất ô cũ; nếu không, trưởng ca quyết định cách hỗ trợ khách theo chính sách. |
| Chưa xác minh lưu bền hoặc thiếu dung lượng | Không báo đã lưu, không xóa ảnh khách, dừng nhận lượt mới nếu không bảo đảm lưu; báo kỹ thuật. | Người được giao xác minh lưu bền thành công và đủ dung lượng an toàn; không dùng kết quả gửi in hay tunnel làm bằng chứng lưu. |
| Mất mạng/tunnel, QR công khai không mở | Giữ bản đã lưu tại máy; tạm dừng giao qua đường công khai nếu không hoạt động, báo khách chưa nhận được qua kênh này. Tiếp tục chụp chỉ nếu lưu cục bộ được xác minh và có cách hỗ trợ tồn đọng riêng theo chính sách. | Kiểm tra lại từ mạng khách thực tế; xử lý lượt tồn riêng tư, không đưa mã cho nhóm khác. Không hứa thời hạn nhận/giữ chưa được phê duyệt. |
| Thu tiền không xác minh được | Dừng nhận tiền hoặc dừng bán in tùy phương thức; giữ trạng thái chưa xác minh, không hứa đã thu hoặc đã hoàn. | Người được ủy quyền đối chiếu kênh chính thức và chính sách; xử lý chênh lệch, ghi kết quả. |
| Máy in lỗi, thiếu vật tư, thiếu người | Ngừng bán in khi không bảo đảm năng lực; tách khỏi chụp. Bản đã gửi hoặc kết quả không rõ phải được kiểm tra, không tự gửi lại. | Người in kiểm tra máy, vật tư và từng việc tồn; trưởng ca cho phép mở lại khi có người và năng lực. |
| Nghỉ, mất an toàn hoặc không có người phụ trách | Dừng làn không được giám sát; nếu không ai trông booth, ngừng nhận nhóm mới, đóng màn hình riêng tư và tắt camera sau khi bảo toàn việc dở. | Có người đủ quyền nhận bàn giao và điều kiện an toàn. |

Từng bản in có trạng thái riêng: **chưa gửi → đã gửi/chờ kết quả → không rõ nếu mất xác nhận → đã kiểm tra giấy thực tế → đã giao**. Có thể có thất bại xác định; không gộp gửi lệnh với đã in, đã in với đã giao, hoặc không rõ với thất bại. Người in đối chiếu thiết bị, hàng đợi và giấy thực tế trong không gian riêng; nếu vẫn không rõ, giữ treo và báo trưởng ca. Chỉ quyết định in lại sau kiểm tra, xác nhận quyền và chính sách; ghi liên hệ giữa lần cũ và quyết định mới, không tự retry. Xử lý bản dư/hỏng theo quy định riêng tư đã được duyệt; chưa có thì giữ an toàn, báo trưởng ca.

## Thanh toán và chênh lệch

Trước khi nhận tiền, trưởng ca xác nhận chính sách giá, phương thức, hoàn/hủy, ai xác minh, công suất in và cách xử lý sự cố. Nếu thiếu bất kỳ điều kiện cần thiết: chưa bán in, giải thích cho khách; không tự hứa miễn phí, hoàn tiền hoặc thời điểm giao. Người được ủy quyền đối chiếu giao dịch trên kênh chính thức với số tiền và mã đơn không cấp quyền tải; không xem ảnh chụp màn hình phía khách là xác nhận duy nhất. Tiền mặt thực hiện theo quy định ban tổ chức, có kiểm đếm theo ca.

Khi số tiền, trạng thái giao dịch hoặc số bản không khớp: dừng hoàn tất phần tranh chấp, bảo quản thông tin tối thiểu, không thu lần hai/in lần hai tự động; báo trưởng ca. Trưởng ca hoặc người tài chính được ủy quyền đối chiếu chứng cứ trên nguồn chính thức, ra quyết định theo chính sách, ghi người quyết định, thời điểm và kết quả; nếu chưa rõ thì ghi **chưa giải quyết**, cho khách biết đầu mối và bước tiếp theo được phép. Không thu thập số điện thoại, tên hay ảnh giấy tờ làm mặc định; chỉ dùng kênh riêng được duyệt nếu trường hợp hỗ trợ bắt buộc cần liên hệ.

## Mẫu bàn giao ca và kiểm toán tối thiểu

Bàn giao trực tiếp hoặc qua kênh nội bộ được phê duyệt; không cần video. Người giao đọc, người nhận hỏi và đọc lại trạng thái bất thường, việc tiếp theo, người sở hữu và thời hạn theo chính sách. Người giao xác nhận đúng rồi mới chuyển trách nhiệm; nếu chưa có người nhận, làn chưa được tiếp quản phải tạm dừng.

| Trường | Nội dung cần bàn giao |
|---|---|
| Ca | Thời điểm; mã người giao/nhận theo phân công nội bộ; ai trực từng làn, ai có quyền xác minh tiền/quyết định sự cố. |
| Từng làn | Mở/tạm dừng; lý do, điều kiện mở lại; việc đang làm và người chịu trách nhiệm. |
| Booth và dữ liệu | Camera đang tắt/bật; máy/lưu cục bộ đã xác minh hay chưa; dung lượng an toàn/chưa rõ; mạng/tunnel và đường nhận số hoạt động/chưa rõ; không ghi ảnh hoặc mã truy cập. |
| Việc tồn | Mã công việc nội bộ không cấp quyền tải; trạng thái mỗi bản, số lượng theo từng trạng thái, việc tiếp theo, người phụ trách; ghi rõ kết quả không rõ. Không ghi QR, URL, token, ảnh hay thông tin khách. |
| Thanh toán | Mã đối soát nội bộ không cấp quyền tải, số tiền theo chính sách, đã/chưa xác minh hoặc tranh chấp, người được ủy quyền và bước tiếp theo; không ghi chi tiết tài khoản hay dữ liệu giao dịch nhạy cảm. |
| Quyết định và xác nhận | Sự cố, thời điểm, hành động, lý do, người quyết định, ai nhận trách nhiệm và xác nhận đọc lại; tồn đọng chưa có kết luận giữ nguyên chưa giải quyết. |

Mã công việc chỉ để vận hành, không phải mã tải ảnh; không đưa vào analytics thông thường nếu liên kết tới khách/ảnh. Nhật ký kiểm toán giới hạn hành động quản trị, cấp/thu quyền, mở/dừng làn, quyết định in lại, đối soát và chuyển ca; ghi thời điểm, vai trò/người thao tác nội bộ, hành động, kết quả, lý do và tham chiếu công việc tối thiểu. Không ghi ảnh, gương mặt, vân tay, QR, URL chứa quyền, PIN, token hoặc dữ liệu cá nhân khách vào analytics thông thường. Quyền xem, lưu giữ và xóa nhật ký do ban tổ chức quyết định; chưa có chính sách không tự đặt thời hạn. Không dùng nhật ký để khẳng định dữ liệu đã lưu bền nếu chưa có bằng chứng lưu.

## Cơ sở và điều cần xác minh

- [WHO, Communication During Patient Hand-Overs (2007)](https://cdn.who.int/media/docs/default-source/patient-safety/patient-safety-solutions/ps-solution3-communication-during-patient-handovers.pdf): đề xuất bàn giao chuẩn hóa, đủ thời gian hỏi đáp, đọc lại và chỉ trao đổi thông tin cần thiết. Nguồn thuộc môi trường y tế; mẫu ở đây là vận dụng cho sự kiện, không phải khuyến nghị riêng của WHO cho photobooth.
- [NIST, least privilege](https://csrc.nist.gov/glossary/term/least_privilege): giới hạn quyền và tài nguyên ở mức cần thiết cho nhiệm vụ. Ma trận trên là đề xuất vận dụng, không chứng minh sản phẩm có kiểm soát đó.
- Tìm qua Argus bị thiếu một số bộ máy; đã đọc trực tiếp cả hai nguồn. Cần kiểm chứng tại hiện trường: phân quyền hiện có, cách xác minh lưu bền, khả năng phục hồi cục bộ, quyền điều khiển camera, năng lực máy in, cách nhận tiền/đối soát, nhân sự nghỉ và chính sách lưu/xóa/hoàn. Không coi các đề xuất này là tính năng hay chính sách đã được duyệt.
