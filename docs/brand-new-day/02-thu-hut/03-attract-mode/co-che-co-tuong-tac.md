# C09–C17: Cơ chế thu hút có tương tác

## Cách đọc và ranh giới

Đây là danh mục giả thuyết để lựa chọn thử tại gian vật lý của CLB robotics, không phải cam kết tính năng hay bằng chứng tăng lượt khách. **[N]** kết quả nghiên cứu trong bối cảnh và phương pháp nêu rõ; **[S]** mô tả ca thực tế của đơn vị vận hành/nhà cung cấp, không phải chứng minh hiệu quả; **[G]** giả thuyết cho RBS; **[T]** phép thử đề xuất, không phải kết quả. Mức CPU/RAM/GPU chỉ là dự đoán tương đối trên cùng laptop: thấp/vừa/cao, không phải benchmark hay yêu cầu cấu hình. Phát triển cũng chỉ ước lượng tương đối, không đồng nghĩa chi phí thiết bị. Đo trên máy và stack hiện có trước khi quyết định.

**Quy tắc chung:** không quay, đếm hay theo dõi người đi ngang; camera CLB mặc định tắt khi chờ. Chỉ mở camera sau lời giải thích rõ và sự đồng ý chủ động của mọi người trong khung, tuân thủ quy định nhà trường đối với trẻ vị thành niên; người không đồng ý có đường chơi không camera. Bố trí vùng riêng, kiểm tra khung và nền trước khi bật, tắt ngay khi hết phiên hoặc có người lọt khung; không phát ảnh camera lên màn công cộng. Không mặc định lưu, đăng, gửi, in hay tạo QR ảnh; các hành động đó phải được chọn riêng theo luồng hiện có. Có quyền dừng, bỏ qua, chơi một mình/ngồi và không bị đòi giải thích. Không dùng ánh chớp mạnh, âm thanh bất ngờ hay áp lực trước đám đông.

Tham khảo phân tích [Looking Glass](../looking-glass.md), [mời khách](../moi-khach.md), [chụp lại](../../03-trai-nghiem/chup-lai.md), [nhận và chia sẻ](../../03-trai-nghiem/nhan-va-chia-se.md), và [đo hiệu quả](../../06-van-hanh/do-hieu-qua.md). Đặc biệt không lặp lại suy luận mức tăng +90% như dự báo cho RBS.

## Nguồn và phạm vi thực chứng

- **[N] Lykke và cộng sự, PULSE (2021)**, [toàn văn](https://www.frontiersin.org/journals/education/articles/10.3389/feduc.2021.675007/full): phỏng vấn đi cùng 34 nhóm/108 người tại một trung tâm khoa học Đan Mạch, gồm gia đình và nhóm học sinh. Chơi toàn thân và phối hợp được nhắc như động lực; một số người ngại khiêu vũ hoặc vận động; tập trung vào trò chơi có thể lấn át suy ngẫm nội dung. Điểm số có thể khuyến khích thử lại, còn cạnh tranh giữa nhóm ít là động lực tự thân. Nghiên cứu định tính tại một triển lãm, không xác định tác động nhân quả lên lượt ghé booth; PULSE có chụp ảnh và ghi âm trong nghiên cứu, **không phải quy trình RBS**.
- **[N] Horn và cộng sự, DeepTree (2016)**, [bản thảo toàn văn do đại học lưu trữ](https://eprints.whiterose.ac.uk/id/eprint/103112/1/loe_jrst_2016.pdf): 247 trẻ 8–15 tuổi phân tích tại hai bảo tàng, cặp bạn/bé cùng gia đình được phân ngẫu nhiên giữa hai bản bàn tương tác, video và nhóm đối chứng; sau phiên cố định khoảng 10 phút, một số chỉ số hiểu cây tiến hóa cao hơn nhóm đối chứng. Video khác nội dung/cách trình bày, và bài đo học tập không đo sức hút gian booth; không suy ra mọi nút bấm hay trò chơi đều tăng thu hút.
- **[N] Selinda Research Associates, Geometry Playground (2012)**, [báo cáo đánh giá toàn văn](https://www.exploratorium.edu/sites/default/files/pdfs/GPGFinalReport90.pdf): nghiên cứu tự nhiên, chủ yếu định tính, phỏng vấn/quan sát có chọn chủ đích ở ba địa điểm, 354 nhóm. Tương tác người chăm sóc–trẻ gần gũi thường gặp hơn tại bàn và cấu trúc nhỏ; một gợi ý thao tác còn thiếu có thể làm hạn chế trải nghiệm. Không phải thử nghiệm ngẫu nhiên, không khái quát thành mức tăng lượt tham gia. Đánh giá do bên nghiên cứu thực hiện cho triển lãm.
- **[S] Reflex Arc, National Media Museum Games Lounge**, [mô tả dự án gốc](https://reflexarc.co.uk/projects/national-media-museum): nhà cung cấp mô tả Kinect biến hình người thành silhouette pixel tương tác với bóng ảo; nguồn không công bố thử nghiệm hiệu quả hoặc bảo đảm quyền riêng tư. Đây là ví dụ về hình thức, **không chấp nhận sao chép cách quét khu vực công cộng**.

## C09 — Gương tương tác cục bộ có chủ đích

- **Nguyên lý / đối tượng:** [G] khách đã chọn vào vùng riêng thấy bản xem gương và hiệu ứng đổi theo thao tác; phù hợp người muốn thử trực quan, nhóm nhỏ có đủ đồng ý. Người ngại xuất hiện dùng C13/C16. Đây là phiên có ý định, không phải camera attract-mode tự chạy.
- **Cơ sở / giới hạn:** [S] Games Lounge cho ví dụ biến chuyển động thành phản hồi trực quan; không chứng minh gương riêng tư hút khách hơn. [N] PULSE ghi nhận có người ngại biểu diễn trước người khác; không coi xuất hiện trên màn là hấp dẫn với tất cả.
- **Điều kiện:** giải thích trước khung hình, hiệu ứng, thời điểm camera bật/tắt; hướng màn vào vùng riêng; mọi người trong khung đồng ý, kiểm tra quy định trường. Không có đồng ý hoặc không kiểm soát được khung thì không bật; có nút dừng nhìn thấy rõ.
- **Thiết bị:** camera CLB, laptop, màn hình quay vào trong, che vùng ngoài khung. **Phát triển:** vừa nếu chỉ tận dụng preview/hiệu ứng sẵn có; cao nếu cần tách nền hoặc nhận dạng chuyển động mới. Không đề xuất đổi stack.
- **Tải dự kiến:** CPU vừa; RAM vừa; GPU vừa–cao tùy xử lý/video; kiểm tra trên thiết bị thật. **Phản tác dụng:** trễ hình, vô tình lộ người phía sau, khách thấy bị soi. **Riêng tư:** không livestream ra ngoài; không ghi hoặc tạo ảnh nếu chưa chọn chụp riêng; đóng preview và tắt camera sau phiên.
- **[T] Thử / quyết định:** trước hết so hướng dẫn căn khung tĩnh với quyền chọn xem gương thường sau đồng ý, theo [T3](../07-thu-nghiem/thu-tai-gian.md). Chỉ nếu bản gương thường hữu ích mới thử riêng hiệu ứng nhẹ, giữ nguyên quy trình. Hỏi khách có hiểu camera bật lúc nào và thấy thoải mái không; ghi lỗi khung/trễ không kèm ảnh. Dừng nếu lộ người ngoài, khó tắt hoặc gây khó chịu. Không kết luận tỷ lệ thu hút từ nhóm tự chọn.

## C10 — Silhouette tổng hợp, không quét người qua đường

- **Nguyên lý / đối tượng:** [G] nhân vật robot dạng bóng **được vẽ/sinh sẵn**, đổi tư thế bằng nút hoặc bàn phím; phù hợp khu vực công cộng, khách ngại máy ảnh và khách chỉ muốn bấm thử. Không dùng bóng của người đi ngang, không dùng cảm biến vị trí hay theo dõi họ.
- **Cơ sở / giới hạn:** [S] Games Lounge dùng silhouette Kinect của người thật để điều khiển bóng ảo; đó là tham khảo thẩm mỹ, không phải chứng cứ cho nhân vật tổng hợp. [N] DeepTree cho thấy một giao diện tương tác cụ thể hỗ trợ một số kết quả học tập, không chứng minh bóng tổng hợp thu hút khách.
- **Điều kiện:** nhãn rõ «nhấn để robot đổi dáng», nhân vật mặc định chạy nhẹ hoặc đứng yên; mọi nội dung công cộng là dữ liệu tổng hợp, không giả làm người đang hiện diện.
- **Thiết bị:** màn laptop và phím/nút hiện có. **Phát triển:** thấp–vừa cho vài hình và trạng thái; cao nếu hoạt hình phức tạp. **Tải:** CPU thấp; RAM thấp; GPU thấp–vừa tùy hiệu ứng. **Phản tác dụng:** khách tưởng bị quay hoặc không hiểu hình liên quan thao tác. **Riêng tư:** camera tắt, không cảm biến/ghi hình.
- **[T] Thử / quyết định:** mời khách đã tự đến bấm và hỏi robot có làm theo không, có nghĩ hình lấy từ camera không. Giữ nếu thao tác dễ hiểu và không gây hiểu nhầm camera; sửa nhãn/hình hoặc bỏ nếu hiểu sai kéo dài.

## C11 — Thử thách nhóm hợp tác

- **Nguyên lý / đối tượng:** [G] hai bạn tự chọn ghép hai vai đơn giản, ví dụ một người chọn động tác robot, người kia chọn đạo cụ; cũng cho một người tự làm cả hai vai. Không bắt ghép với người lạ, không xếp hạng nhóm.
- **Cơ sở / giới hạn:** [N] PULSE báo cáo nhóm coi phối hợp là một điểm vui, nhưng một số người ngại vận động và không phải mọi nhóm thích thi đấu; kết quả chỉ tại triển lãm đó. [N] Geometry Playground gợi ý bàn và vật nhỏ có thể hỗ trợ tương tác gần, không bảo đảm hiệu quả ở hội trường trường học. Xem thêm [hành vi nhóm](../04-hanh-vi-nhom/tu-dung-xem-den-tham-gia.md).
- **Điều kiện:** câu hướng dẫn một bước; chọn vai linh hoạt, không đòi vận động hay mời gọi gây áp lực; có lối đơn/ngồi và quyền bỏ qua. Nếu dẫn tới chụp phải xin đồng ý riêng từng người theo quy định trường.
- **Thiết bị:** thẻ vai/đạo cụ hoặc phím và màn hiện có. **Phát triển:** thấp nếu dùng thẻ; vừa nếu thêm tương tác màn hình. **Tải:** CPU/RAM/GPU thấp với thẻ hoặc hình tĩnh. **Phản tác dụng:** vai bị chiếm, người thứ hai thành khán giả, nhóm mất thời gian. **Riêng tư:** không camera ở phần thử thách; không nêu tên, chấm cá nhân, hay ghi hình.
- **[T] Thử / quyết định:** cho các nhóm tự nguyện và khách đơn chọn chơi; hỏi mỗi người có được chọn vai và có biết dừng không; nhân viên ghi tổng lượt hoàn tất tự nguyện và vướng mắc không kèm danh tính. Giữ khi cả vai đơn lẫn nhóm hoạt động, không tạo ùn chờ; đổi vai hoặc bỏ nếu một người luôn bị loại hay lối đơn thất bại.

## C12 — Vòng quay gợi ý tư thế

- **Nguyên lý / đối tượng:** [G] khách nhấn để nhận gợi ý ngẫu nhiên nhẹ như «robot chào»; chọn lại, tự chọn, ngồi hoặc bỏ qua. Đây là gợi ý, không nhận diện/chấm đúng sai tư thế.
- **Cơ sở / giới hạn:** [N] PULSE mô tả trò quen thuộc giúp hiểu tác vụ, nhưng có người ngại nhảy; không khảo sát vòng quay pose booth. Không suy ra ngẫu nhiên làm tăng ghé thăm.
- **Điều kiện:** bộ tư thế an toàn, không ép tiếp xúc cơ thể, không phụ thuộc khả năng đứng; giải thích đây là gợi ý và không phải điều kiện để chụp. Không đếm ngược tạo sức ép.
- **Thiết bị:** thẻ giấy rút ngẫu nhiên hoặc laptop/phím. **Phát triển:** thấp cho thẻ và một tập gợi ý nhỏ. **Tải:** CPU/RAM/GPU thấp. **Phản tác dụng:** tư thế khó hoặc không phù hợp, khách ngại, vòng quay kéo dài. **Riêng tư:** camera tắt khi quay; nếu sau đó chọn chụp thì thỏa điều kiện đồng ý riêng.
- **[T] Thử / quyết định:** cho khách tự nguyện thử thẻ gợi ý rồi hỏi họ có dễ đổi/bỏ qua và tư thế có thoải mái; ghi số lần yêu cầu đổi theo lượt, không nhận dạng. Giữ khi các lựa chọn đều an toàn, khách hiểu quyền từ chối; loại tư thế gây khó chịu hoặc bỏ cơ chế nếu khách thấy bị ép.

## C13 — Nút/phím tạo hiệu ứng tức thời

- **Nguyên lý / đối tượng:** [G] một nút làm robot sáng viền hoặc đổi biểu cảm; phù hợp khách tò mò, kể cả người không muốn camera, với thao tác bàn phím thay thế.
- **Cơ sở / giới hạn:** [N] DeepTree nghiên cứu hoạt động chạm và khám phá có chủ đề trong thời gian cố định; chỉ ủng hộ tính khả thi của tương tác có phản hồi trong bối cảnh đó, không chứng minh hiệu ứng một nút làm tăng lượng khách. [N] Geometry Playground lưu ý thiếu một chỉ dẫn nhỏ có thể khiến khách không biết làm gì.
- **Điều kiện:** nhãn hành động rõ, phản hồi nhìn thấy ngay, không chớp nháy, có khả năng thao tác ngồi/bàn phím, không phụ thuộc âm thanh.
- **Thiết bị:** phím laptop hoặc nút hiện có, màn hình. **Phát triển:** thấp nếu tái dùng hiệu ứng có sẵn. **Tải:** CPU/RAM/GPU thấp, có thể tăng theo hiệu ứng. **Phản tác dụng:** độ trễ hoặc hiệu ứng mơ hồ, bấm liên tục gây phân tâm. **Riêng tư:** không camera, không log cá nhân.
- **[T] Thử / quyết định:** mời khách tự đến nhấn, hỏi họ dự đoán và nhận ra phản hồi gì; nhân viên ghi lỗi điều khiển và phản hồi chủ quan. Giữ nếu điều khiển dễ hiểu và không gây trễ tác vụ chính; giảm hiệu ứng hoặc bỏ nếu không rõ nhân quả hay máy chậm.

## C14 — Hé lộ bất ngờ có lựa chọn

- **Nguyên lý / đối tượng:** [G] nút «Mở hiệu ứng bất ngờ» hiển thị một hình robot vui; khách biết trước loại nội dung và có thể bỏ qua, không phải phần thưởng ngẫu nhiên gây thúc ép.
- **Cơ sở / giới hạn:** [N] PULSE ghi nhận kết hợp quen thuộc và khác thường trong bối cảnh triển lãm tạo tò mò; không kiểm tra hiệu ứng hé lộ có chọn tham gia. Không lấy ví dụ này làm bằng chứng cho sự bất ngờ vô điều kiện.
- **Điều kiện:** nói rõ sẽ hiện hình/hiệu ứng, không âm thanh lớn hay chớp; nội dung phù hợp trường học, có nút đóng, không bắt xem mới được tiếp tục.
- **Thiết bị:** màn hình hoặc thẻ giấy gập. **Phát triển:** thấp. **Tải:** CPU/RAM/GPU thấp cho ảnh tĩnh. **Phản tác dụng:** người dùng giật mình, tưởng bị dẫn dụ hoặc thất vọng vì kỳ vọng không rõ. **Riêng tư:** không bật camera, không dùng ảnh người thật hoặc thông tin cá nhân làm bất ngờ.
- **[T] Thử / quyết định:** hỏi khách tự chọn mở xem mô tả có đúng kỳ vọng, có dễ đóng và có khó chịu không. Giữ nếu không có yếu tố bất ngờ gây hại và nội dung không cản đường chính; đổi cách thông báo hoặc bỏ nếu gây khó chịu/lừa kỳ vọng.

## C15 — Nghi thức token robot / đạo cụ vật lý

- **Nguyên lý / đối tượng:** [G] chọn một token robot hoặc đạo cụ, đặt vào khay như lời mời bắt đầu; chơi độc lập hoặc theo nhóm, không phải đặt cọc hay đổi thông tin. Cũng có thể dùng thẻ in thay vật nhỏ.
- **Cơ sở / giới hạn:** [N] đánh giá Geometry Playground ghi nhận các đơn vị bàn/đạo cụ hỗ trợ tương tác gần giữa người lớn và trẻ trong bối cảnh cụ thể; không nghiên cứu token robot hay nghi thức làm tăng lượt vào.
- **Điều kiện:** vật nhẹ, cạnh an toàn, sạch và phù hợp tuổi/quy định trường; không bắt buộc chạm hoặc mang đi; có lựa chọn chỉ trỏ. Người trực hoàn trả/khử vệ sinh theo quy định.
- **Thiết bị:** token/thẻ và khay, không cần thêm điện tử. **Phát triển:** thấp đối với đồ vật thủ công; kết nối cảm biến nếu có là phương án riêng, không mặc định. **Tải:** CPU/RAM/GPU không đáng kể nếu hoàn toàn vật lý. **Phản tác dụng:** mất vật, tranh giành, nguy cơ vệ sinh hoặc hiểu nhầm phải trả phí. **Riêng tư:** không số seri gắn danh tính, không ghi mượn theo cá nhân.
- **[T] Thử / quyết định:** khách tự nguyện chọn thẻ hoặc chỉ trỏ, nhân viên hỏi quy tắc có rõ và kiểm tra vật có dễ dùng/an toàn. Giữ nếu tự phục vụ được và bảo trì vừa sức; thay thẻ lớn hoặc bỏ nếu vật gây mất an toàn/tranh giành.

## C16 — Thử miễn phí, tập trước không chụp

- **Nguyên lý / đối tượng:** [G] bảng và lời mời nói thật «Thử miễn phí; có thể tập không chụp, không cần đăng ký»; khách thử điều khiển/đạo cụ khi camera tắt, sau đó tự quyết định có bắt đầu phiên ảnh hay không. Phù hợp người dè dặt, khách đơn và nhóm muốn biết cách dùng.
- **Cơ sở / giới hạn:** [N] Geometry Playground nhận thấy đôi khi chỉ thiếu một gợi ý khiến trải nghiệm bị hạn chế; điều này gợi ý hướng dẫn cụ thể, không chứng minh chữ «miễn phí» làm tăng chuyển đổi. Không được gắn điều kiện ẩn hay coi sự im lặng là đồng ý.
- **Điều kiện:** chỉ quảng cáo miễn phí nếu đúng toàn bộ lượt thử; không bắt cung cấp liên hệ, chụp, chia sẻ hay mua; nói rõ tập không chụp không mở camera. Nếu muốn xem gương riêng thì đó là lựa chọn tách biệt C09, không gọi là camera tắt.
- **Thiết bị:** bảng, đạo cụ hoặc bàn phím/màn hiện có. **Phát triển:** thấp nếu là bản tập không camera. **Tải:** CPU/RAM/GPU thấp tùy nội dung. **Phản tác dụng:** lời hứa mơ hồ, nhân viên thúc ép hoặc camera tự bật làm mất tin tưởng. **Riêng tư:** tập không chụp = camera tắt, không ảnh và không thu thập thông tin; mọi bước tiếp theo cần đồng ý riêng theo quy định.
- **[T] Thử / quyết định:** mời người tự nguyện nhắc lại tập có chụp không, có phải đăng ký/mua không; quan sát trực tiếp trạng thái camera của thiết bị, không giám sát khách. Giữ khi câu trả lời đúng và thực tế vận hành đúng; dừng ngay nếu camera bật ngoài ý muốn hoặc lời hứa không đúng. Xem [chụp lại](../../03-trai-nghiem/chup-lai.md) cho trải nghiệm sau lựa chọn chụp.

## C17 — Minigame arcade nhẹ, tùy chọn và có giới hạn

- **Nguyên lý / đối tượng:** [G] trò một nút điều khiển robot nhặt biểu tượng, kết thúc rõ ràng và có thể thoát bất kỳ lúc nào; dành cho người thích chơi, không yêu cầu chơi để tiếp cận chụp. Không bảng xếp hạng, không phạt thua, không quà ngẫu nhiên.
- **Cơ sở / giới hạn:** [N] PULSE ghi nhận điểm số thúc đẩy một số lượt chơi lại, đồng thời hoạt động có thể chiếm hết chú ý; không chứng minh trò arcade giúp giới thiệu CLB. [N] Geometry Playground thấy một số khách ở lại lâu tại một đơn vị, nên lưu ý nguy cơ chiếm màn hình. Đây là hai bối cảnh khác, không ước tính thông lượng booth.
- **Điều kiện:** chỉ mở khi màn và nhân sự rảnh; đặt giới hạn thời lượng/lượt theo sức chứa thực tế, cho dừng ngay và không tự chạy lại khi có hàng chờ; dành ưu tiên vận hành cho luồng chụp. Có phiên bản phím đơn, không yêu cầu phản xạ nhanh, không chiếm lối đi; có thể tắt hoàn toàn vào giờ đông.
- **Thiết bị:** laptop/màn và bàn phím sẵn có; không thêm máy arcade. **Phát triển:** vừa so với nút hiệu ứng vì cần luật, trạng thái kết thúc và quay lại; cao nếu thêm đồ họa/vật lý phức tạp. **Tải:** CPU thấp–vừa, RAM thấp–vừa, GPU thấp–vừa tùy đồ họa; kiểm tra đồng thời với luồng chính trên máy thực. **Phản tác dụng:** giữ màn quá lâu, hàng chờ, át thông điệp CLB hoặc giật máy. **Riêng tư:** không camera, không lưu điểm theo người, không quay người chơi.
- **[T] Thử / quyết định:** thử ngoài giờ cao điểm với khách đồng ý, nhân viên ghi thời gian chiếm màn theo phiên và sự cố/trễ của tác vụ chính, không nhận diện hay đếm người qua đường. Thử lại khi có hàng đợi thực tế theo giới hạn đã công bố. Chỉ giữ nếu thoát được ngay, hàng chờ không bị chặn và tác vụ chính không suy giảm đáng kể theo ngưỡng đội vận hành đặt trước; tắt trong giờ đông hoặc bỏ nếu gây nghẽn. Việc thử lại ảnh sau phiên ảnh thuộc [chụp lại](../../03-trai-nghiem/chup-lai.md), không nhầm với replay trò chơi.

## Đo thử có trách nhiệm

[T] Chỉ ghi số lượt thử **đã tự nguyện tham gia**, thời gian chiếm thiết bị và sự cố cần vận hành; không ghi tuổi, mặt, tên hay hồ sơ cá nhân. Hỏi ngắn sau khi khách đồng ý, chấp nhận không trả lời; không dùng camera hoặc nhân viên đếm người qua đường để làm mẫu số. Mẫu tự chọn có thiên lệch, không suy ra tỷ lệ người đi ngang bị thu hút. Nếu cần so sánh có kiểm soát và đã vượt các điều kiện bảo vệ, dùng phương án trong [đo hiệu quả](../../06-van-hanh/do-hieu-qua.md); chỉ thực hiện phép thử khi trường cho phép và đã kiểm tra điều kiện an toàn.

**Truy xuất:** đã tìm bằng Argus với nhiều truy vấn; SearXNG trả kết quả một phần, các engine brave, duckduckgo và google cse không sẵn sàng, một số truy vấn không có nguồn. Vì tìm kiếm suy giảm, dùng tìm kiếm dự phòng để tìm tài liệu; đã mở các nguồn gốc được dẫn ở trên. Không dùng trang ScienceDirect bị 403 hay bản HAL bị chặn làm bằng chứng.
