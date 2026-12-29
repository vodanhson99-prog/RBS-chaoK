# Looking Glass: thu hút chú ý mà không biến người tham gia thành màn trình diễn

## Kết luận thực dụng cho booth RBS

Nhìn thấy hệ thống phản ứng với mình có thể giúp người đi ngang hiểu rằng màn hình có tương tác. Nhưng kết quả của Looking Glass **không chứng minh** bật camera công khai sẽ tăng số lượt chụp tại trường. Booth RBS có máy ảnh của câu lạc bộ, laptop chụp, trạm in Windows và QR để nhận ảnh; đây không phải cửa kính chơi bóng hay dịch vụ selfie trực tuyến. Với học sinh, đặc biệt là người chưa thành niên, mặc định nên là màn hình chờ không hiển thị người qua đường; chỉ mở preview khi người tham gia chủ động vào vị trí và đồng ý theo quy định của trường. Không tự phát ảnh lên màn hình công khai.

Một hướng thử ít xâm lấn hơn: màn hình chờ dùng hình minh họa, ví dụ ảnh mẫu đã được phép, mô tả ngắn «Chụp cùng CLB – nhận ảnh bằng QR – có thể bỏ qua». Nhân viên có thể trình diễn bằng ảnh mẫu hoặc tình nguyện viên đã đồng ý. Đây là **đề xuất thiết kế**, chưa phải hiệu quả đã đo ở RBS. Preview, thao tác chọn ảnh và QR cá nhân cần tránh tầm nhìn của người không liên quan; có đường rút lui, không bắt người tham gia biểu diễn hay dùng cử chỉ cơ thể.

## Nghiên cứu gốc: so sánh chính xác cái gì?

Müller, Walter, Bailly, Nischt và Alt, [*Looking Glass: A Field Study on Noticing Interactivity of a Shop Window*, CHI 2012, tr. 297–306, DOI 10.1145/2207676.2207718](https://doi.org/10.1145/2207676.2207718). Đã đọc [toàn văn bản tác giả](http://joergmueller.info/pdf/CHI12MuellerLookingGlass.pdf), có thể truy cập qua HTTP, không phải HTTPS; [trang dự án của nhóm](https://www.unibw.de/usable-security-and-privacy-en/research/projects/looking-glass) công bố cùng tóm tắt. Không nhầm bài đầy đủ này với bài extended abstract có DOI khác.

Nghiên cứu tập trung vào việc **nhận ra tính tương tác**, không trực tiếp tối ưu sự vui thích hay số ảnh hoàn thành. Hệ thống dùng Kinect, ba màn hình đặt tại cửa kính một cửa hàng trung tâm Berlin trong ba tuần. Người đứng trước màn hình chơi bóng ảo bằng đường viền cơ thể. Sáu điều kiện kết hợp hai yếu tố:

- **Ba kiểu biểu diễn:** ảnh màu người được tách khỏi nền; hình bóng đặc; hoặc không hiện người, chỉ thấy bóng ảo phản ứng.
- **Hai cách bắt đầu:** phản ứng ngay khi người vào vùng nhìn camera, không có lời gọi; hoặc video trình diễn kèm chữ «Step Close to Play», chỉ chuyển sang chơi khi người đến gần trong khoảng 1 m. Mỗi video trình diễn dùng kiểu biểu diễn tương ứng.
- Điều kiện được cân bằng và tự đổi mỗi 30 phút. Màn hình có kích thước và vị trí khác nhau; tuần đầu nhóm di chuyển thử trước khi chọn ba cửa kính. Không nên xem các lượt là phép thử ngẫu nhiên độc lập trên một quần thể đồng nhất.

### 502 phiên và hai tỷ lệ trong abstract

Nhóm chọn **11 ngày liên tiếp** từ dữ liệu triển khai ba tuần để mã hóa thủ công. Log chọn cảnh có người được phát hiện trên 4 giây; các tương tác nối tiếp cách nhau dưới 20 giây được gộp thành một phiên, rồi rà soát thủ công. Tổng cộng **502 phiên tương tác**; đây không phải 502 người duy nhất, không phải 502 người đi ngang, cũng không phải số phiên chụp ảnh. Bài báo dùng đơn vị tương tác/phiên trong phân tích; phương pháp này bỏ các trường hợp dưới ngưỡng phát hiện và không trực tiếp đo toàn bộ lượt đi ngang.

| Điều kiện | CTA + video trình diễn | Phản ứng ngay | So sánh phản ứng ngay với CTA cùng kiểu |
|---|---:|---:|---:|
| Không hiện người | 67 | 60 | 60/67 − 1 ≈ −10,4% |
| Hình bóng | 59 | 87 | 87/59 − 1 ≈ **+47,5%**, abstract làm tròn +47% |
| Ảnh người | 79 | 150 | 150/79 − 1 ≈ **+89,9%**, abstract làm tròn +90% |

Các số trên là **số phiên quan sát được trong từng ô**, không phải tỷ lệ chuyển đổi theo số người đi ngang. +90% không có nghĩa tăng 90 điểm phần trăm, 90% khách chụp, hay tăng doanh thu; tương tự với +47%. Bài không cung cấp trong bảng mẫu số lượt người đi ngang theo từng điều kiện; không tự đặt baseline hay tính xác suất chuyển đổi. Việc đếm có thể chịu ảnh hưởng lưu lượng, vị trí, thời điểm, phiên lặp và cách phát hiện người. Điều kiện CTA khác phản ứng ngay không chỉ ở chữ, mà còn có video và ngưỡng khoảng cách kích hoạt khác; không thể quy toàn bộ chênh lệch cho việc bỏ CTA. Phân tích số tương tác theo ngày của tác giả báo cáo ảnh hưởng có ý nghĩa của tín hiệu tương tác, kiểu biểu diễn và tương tác giữa chúng; không suy ra từ bảng rằng từng cặp có ý nghĩa thống kê riêng nếu chưa có kiểm định tương ứng. [Nguồn: toàn văn, mục Field Study và bảng 3](http://joergmueller.info/pdf/CHI12MuellerLookingGlass.pdf).

### Lab 1,2 giây không phải độ trễ hệ thống

Trong lab có 16 người không thuộc ngành khoa học máy tính, thiết kế trong cùng người tham gia, bốn kiểu biểu diễn × hai trạng thái có/không tương tác, lặp 10 khối; đi theo đường cách màn hình 2 m, nhấn nút để cho biết màn hình có phản ứng với mình hay không. Thời gian tính từ lúc vào vùng nhìn camera đến lúc nhấn nút, dưới điều kiện đã được yêu cầu chú ý. Với điều kiện thực sự tương tác, thời gian trung bình: ảnh gương **1,2 giây**, hình bóng **1,6 giây**, avatar và hình trừu tượng đều **2,8 giây**. Ảnh và hình bóng nhanh hơn đáng kể hai kiểu sau; tác giả mô tả chúng hiệu quả tương tự nhau trong lab. Độ chính xác tương ứng lần lượt là 100%, 97,5%, 81,2% và 84,3% trong điều kiện tương tác. Các phép đo lặp này không phải tỷ lệ thành công của 16 người độc lập ngoài đường. [Nguồn: toàn văn, mục Lab Study](http://joergmueller.info/pdf/CHI12MuellerLookingGlass.pdf).

1,2 giây là thời gian **con người nhận biết và trả lời trong lab**, không phải độ trễ camera, giới hạn phản hồi kỹ thuật hay thời gian một học sinh sẽ dừng ở booth. Thực địa còn cần nhìn thấy màn hình, hiểu mục đích và quyết định có muốn tham gia. Kết quả lab không mâu thuẫn với thực địa: trong cửa hàng, ảnh thu được nhiều phiên hơn hình bóng, còn lab chủ yếu đo tốc độ và độ chính xác phân biệt phản ứng trong bối cảnh chú ý có kiểm soát.

### Landing và honeypot

- **Landing:** người đã đi qua mới nhận ra rồi quay lại. Tác giả ghi nhận trong các phiên được mã hóa, landing chiếm 18,5% ở điều kiện phản ứng ngay so với 8% ở điều kiện CTA; đây là tỷ lệ trong các phiên tương tác, không phải tỷ lệ mọi người đi ngang quay lại. Người dừng đột ngột có thể va vào nhóm đi sau; người muốn chơi cũng có thể bỏ cuộc nếu bạn tiếp tục đi. Bố trí chỗ dừng trước và sau biển chỉ dẫn, không ép người đi bộ quay đầu ở điểm hẹp.
- **Honeypot:** người đang tương tác làm người khác chú ý; người mới thường tìm vị trí nhìn được cả người chơi lẫn màn hình rồi có thể chơi phía sau, tạo nhiều hàng. Quan sát đó không bảo đảm đám đông luôn làm tăng tham gia, cũng không có nghĩa người xem đồng ý để ảnh họ hiển thị. Chừa đường lưu thông và vùng đứng xem tự nguyện; không xem đám đông là mục tiêu duy nhất.
- **Quyền riêng tư:** người được phỏng vấn có sở thích khác nhau: một số thích ảnh vì chân thực, một số thích hình bóng vì cảm thấy ẩn danh hơn; một số không thích bị camera quan sát. Hình bóng chỉ giảm lộ diện trong cách thể hiện, **không bảo đảm ẩn danh**: dáng, quần áo, vị trí hay người quen vẫn có thể nhận ra. Nghiên cứu giữ luồng ảnh độ sâu thay vì ảnh màu trong log vì lý do ẩn danh, nhưng cũng có ghi hình thủ công phục vụ quan sát. Đây là mô tả phương pháp nghiên cứu, không phải khuyến nghị RBS ghi hình khách hay người qua đường.

## Đối chiếu hai nghiên cứu thực địa khác

### Opinionizer: thấy người khác dùng giúp học, nhưng có thể gây ngượng

Brignull và Rogers, [*Enticing People to Interact with Large Public Displays in Public Spaces*, INTERACT 2003, toàn văn từ trang tác giả](https://yvonnerogers.com/wp-content/uploads/2014/07/brignull_rogers03_interact.pdf), quan sát màn hình cho người dự tiệc nhập ý kiến tại hai sự kiện xã hội. Ở tiệc ra mắt sách có khoảng 300 người đi qua trong hai giờ, khoảng 40 người nhập ý kiến; có người hỗ trợ và nhóm nghiên cứu chủ động nhập ban đầu. Tiệc đón nghiên cứu sinh có khoảng 150 người dự, hệ thống hoạt động 2,5 giờ, phỏng vấn 23 người đã dùng hoặc quan sát. Một số người ngại nhập vì lỗi gõ và sự lúng túng hiện công khai; người khác học bằng cách nhìn người dùng trước. Các phỏng vấn là mẫu nhỏ có chọn lọc; 40/300 không phải tỷ lệ chuyển đổi nhân quả và không thể đem áp vào booth trường.

**Khác Looking Glass:** không phải nhận ra phản hồi cơ thể, mà là chuyển từ nhìn xa sang quan sát gần rồi tham gia, với rào cản đánh giá xã hội. **Ứng dụng suy luận:** cho học sinh xem mẫu và biết các bước trước khi quyết định; nhân viên hỗ trợ kín đáo; cho nhóm bạn cùng vào hoặc chỉ đứng xem; không hiển thị công khai ảnh lỗi, khoảnh khắc chuẩn bị, tên hay QR. Lối sử dụng riêng tư không nhất thiết loại bỏ việc giao lưu: mọi người có thể cùng tham gia nếu họ muốn, nhưng không bắt buộc công khai kết quả.

### Encounters: honeypot là quá trình phụ thuộc không gian và xã hội

Wouters và cộng sự, [*Uncovering the Honeypot Effect*, DIS 2016, DOI 10.1145/2901790.2901796](https://doi.org/10.1145/2901790.2901796), phân tích quan sát và log của Encounters, một sắp đặt công cộng chuyển chuyển động cơ thể thành hình ảnh và âm thanh động. [Trang nghiên cứu KU Leuven](https://rxd.architectuur.kuleuven.be/research/thehoneypoteffect/) mô tả mô hình các đường đi và ảnh hưởng theo không gian, thời gian và xã hội, bao gồm động lực lẫn trở ngại tham gia. Bản đối chiếu này dùng tóm tắt của nhóm, không nêu cỡ mẫu hay khẳng định nhân quả. Xem [nghiên cứu Session 01 về hành vi nhóm](04-hanh-vi-nhom/tu-dung-xem-den-tham-gia.md#1-bằng-chứng-và-giới-hạn) để đọc đối chiếu toàn văn và phương pháp Encounters.

**Khác Looking Glass:** trọng tâm không chỉ là ai nhìn thấy phản hồi gương đầu tiên, mà là cách người xem di chuyển giữa các trạng thái và hoàn cảnh có thể hỗ trợ hoặc cản trở họ. **Ứng dụng suy luận:** cho phép đứng xem từ bên cạnh mà không lọt vào khung chụp; vạch khu vực xếp hàng không chắn lối; người hỗ trợ có thể giới thiệu một lượt mẫu có sự đồng ý nhưng không kéo hay gây áp lực cho người xem. Trải nghiệm biểu diễn nghe nhìn ngoài đô thị khác sự kiện học đường có ảnh cá nhân, nên không chuyển trực tiếp hiệu quả hay cách quay/chụp.

## Thử tại RBS mà không đánh đổi quyền riêng tư

1. **Trước sự kiện:** đặt biển dễ đọc ở hướng dòng người, giải thích ngắn booth làm gì, ai vận hành, ảnh được dùng và lưu thế nào, ai được xem, cách từ chối hoặc yêu cầu xử lý ảnh theo quy định trường. Xin phép phù hợp độ tuổi và quy trình nhà trường; không coi việc đi vào khu vực là đồng ý cho ảnh xuất hiện công khai. Bảo vệ QR nhận ảnh như đường truy cập cá nhân; không chiếu QR lên màn hình cho cả hàng thấy.
2. **Khi vắng khách:** dùng ảnh mẫu được phép hoặc nhân viên trình diễn có đồng ý; nêu rõ có thể xem, chụp cùng bạn hoặc bỏ qua. Preview chỉ bật theo hành động chủ động trong khu vực chụp, không tự chiếu hình người đi ngang. Không cần nhận diện khuôn mặt hay cử chỉ để thực hiện ý tưởng này.
3. **Khi có khách:** phân biệt khu vực xem, hàng chờ, vị trí chụp và lối thoát; đặt màn hình sao cho người chụp xem được mà người ngoài khó nhìn; bảo đảm đường đi và lối tiếp cận cho người dùng xe lăn. Không bắt chước mô hình nhiều hàng nếu làm tắc lối hay đưa người chưa đồng ý vào ảnh.
4. **Đánh giá nhỏ:** nếu được trường cho phép, so sánh theo các khoảng thời gian tương đương giữa biển tĩnh và mẫu trình diễn không nhận diện; ghi thủ công số người đi ngang trong phạm vi định nghĩa trước, số nhóm hỏi, số lượt bắt đầu và số lượt hoàn thành/in, cùng thời gian và tình trạng hàng. Không ghi tên, khuôn mặt hay theo dõi cá nhân để tính chỉ số. Nêu mẫu số và loại đơn vị cho từng tỷ lệ; phiên, nhóm và người là các đơn vị khác nhau. Thay phiên theo thời gian và ghi bối cảnh để giảm lệch, nhưng lượng khách, sự kiện sân khấu và nhân sự vẫn có thể gây nhiễu; không hứa mức tăng.
5. **Phản hồi an toàn:** hỏi tự nguyện và không nhận dạng xem hướng dẫn có dễ hiểu, có bị ngại hay thấy riêng tư không; không ép học sinh trả lời. Dừng hoặc điều chỉnh nếu khu vực đông gây cản trở hay có người không muốn xuất hiện.

## Điều chưa biết và giới hạn chuyển giao

Không có dữ liệu gốc nào ở trên đo số ảnh chụp xong, số bản in, số lần nhận bằng QR, sự đồng ý của phụ huynh hay mức thoải mái của học sinh RBS. Chưa biết lưu lượng, ánh sáng, kích thước khu vực, góc nhìn màn hình, khả năng camera và quy định cụ thể của trường. Looking Glass có người quay lại nhiều lần và bối cảnh cửa kính ba tuần; RBS là sự kiện thời gian ngắn, có nhân viên và mục đích nhận ảnh, nên hiệu ứng mới lạ, tương tác nhóm và rủi ro nhận diện có thể khác. Dùng các nghiên cứu để đặt giả thuyết về khả năng nhận biết và rào cản xã hội, không dùng chúng làm dự báo định lượng hoặc lý do mặc định bật camera.
